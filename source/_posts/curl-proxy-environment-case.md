---
title: 改了 HTTPS_PROXY，curl 为什么还在连旧端口？
date: 2026-12-16 15:40:00
categories:
  - 问题排查
tags:
  - Linux
  - curl
  - Bash
description: 代理已经切到新端口，旧终端里的 curl 仍然报连接失败。用两个空闲的本地端口做对照，看看大小写变量、启动脚本和进程继承各影响哪一步。
---

终端里看了一眼 `HTTPS_PROXY`，端口是新的。代理程序也在新端口监听。紧接着跑 curl，报错里写的却是旧端口。

这一次，两个端口都能在同一个终端里找到。大写的 `HTTPS_PROXY` 已经改过，小写的 `https_proxy` 还留着旧值。把小写变量只改给下一条命令，原来失败的请求就通了。

<!-- more -->

## 用两次连接失败验证

在 Linux 上找两个没有服务监听的本地端口，下面假设是 18080 和 18081。两条命令使用独立的环境，不会改动当前终端的代理设置，也不用真的启动一个代理。目标地址用保留的 `.invalid` 域名。

```bash
env -i PATH="$PATH" \
  https_proxy=http://127.0.0.1:18080 \
  HTTPS_PROXY=http://127.0.0.1:18081 \
  curl -q -sS --max-time 2 -o /dev/null https://example.invalid/
```

再来一次，只去掉小写的那一行。

```bash
env -i PATH="$PATH" \
  HTTPS_PROXY=http://127.0.0.1:18081 \
  curl -q -sS --max-time 2 -o /dev/null https://example.invalid/
```

我用 curl 8.5.0 跑了这两条命令。第一次报连接 `127.0.0.1` 的 **18080** 失败，第二次报 **18081** 失败。两次退出码都是 7。只看“成功还是失败”，这次实验就白做了。

`env -i` 让命令从空环境起步，只补回寻找程序需要的 `PATH` 和试验变量。`-q` 放在 curl 的第一个参数位置，跳过默认配置文件。这样可以排除已有的 `NO_PROXY`、`ALL_PROXY` 和用户配置干扰。

## HTTPS_PROXY 和 http_proxy 有个不对称的地方

[curl 手册的环境变量说明](https://curl.se/docs/manpage.html#ENVIRONMENT)给出了优先级。在这里的 Linux 环境下，同时存在两种写法且值都非空时，小写优先。访问 `http://` 目标时还有个例外，curl 只认小写的 `http_proxy`。

| 访问的目标 | curl 查找的协议专用变量 |
| --- | --- |
| `https://example.com` | 先 `https_proxy`，再 `HTTPS_PROXY` |
| `http://example.com` | `http_proxy` |

变量名由**目标网址**的协议决定。例子里 `https_proxy` 的值以 `http://` 开头，描述的是到代理这一段怎么连。协议专用变量都没有配置时，还有 `ALL_PROXY` 这样的后备项。目标如果命中了 `NO_PROXY` 的排除列表，又可能根本不走代理。[everything curl 对这些变量的说明](https://everything.curl.dev/usingcurl/proxies/env.html)

## 在出错的终端里查，不把凭据一起打出来

我以前会直接打印整个环境。代理地址里如果带了用户名和密码，贴一张终端截图就可能全发出去了。现在只看几个变量有没有导出、端口是否一致。下面这段 Python 读取子进程能继承的环境，省略地址、用户信息和绕过列表的内容。

```bash
python3 - <<'PY'
"""只输出代理变量的状态和显式端口，不打印原始值。"""
import os
from urllib.parse import urlsplit

for name in ("https_proxy", "HTTPS_PROXY", "http_proxy", "HTTP_PROXY",
             "all_proxy", "ALL_PROXY", "no_proxy", "NO_PROXY"):
    value = os.getenv(name)
    if not value:
        print(name, "未设置" if value is None else "空值")
    elif name.lower() == "no_proxy":
        print(name, "已设置")
    else:
        try:
            url = value if "://" in value else "//" + value
            port = urlsplit(url).port
            print(name, port if port is not None else "未写端口")
        except ValueError:
            print(name, "格式需要检查")
PY
```

如果已经确认大写变量里的代理是要用的那个，可以把小写值临时对齐，目标换成自己平时访问的地址。这条命令只影响这一次调用。

```bash
https_proxy="${HTTPS_PROXY:?请先确认大写代理变量}" \
  curl -q -sS --max-time 10 -o /dev/null -w '%{http_code}\n' https://example.com/
```

拿到 HTTP 响应后，先确认目标没有被 `NO_PROXY` 排除，再对照代理端的连接记录。状态码本身无法证明走了哪条路径，也不能替业务登录做验收。

## 新窗口好了，原来的任务为什么还不行

我这次碰到过两份旧值。一份在 Bash 启动脚本靠前的位置，后面又有新赋值覆盖它。另一份已经被运行中的开发工具保存下来。新开一个登录终端看起来一切正常，从旧工具启动的任务却还能复现。

[Bash 执行外部命令时会传递已导出的环境](https://man7.org/linux/man-pages/man1/bash.1.html)。在一个新终端里执行 `export`，改不到旁边那个已经运行的进程。不同启动方式读的初始化文件也可能不同。

我会先在报错的任务入口跑一遍端口检查，再去新终端跑一遍。两边不同，就沿着启动它的终端、编辑器或任务服务往上查。修正旧赋值以后，让对应的启动进程重新加载环境，再从原入口重试。只有原来那条命令也用了新端口，这个问题才算查完。
