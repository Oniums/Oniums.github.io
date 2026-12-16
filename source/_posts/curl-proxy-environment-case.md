---
title: curl 代理环境变量的优先级与旧端口排查
date: 2026-12-16 15:40:00
categories:
  - 问题排查
tags:
  - Linux
  - curl
  - Bash
description: Linux 下同时设置 https_proxy 和 HTTPS_PROXY 时，curl 优先使用小写变量。通过两个本地端口复现冲突，再检查 Bash 启动脚本和进程继承的环境。
---

代理服务换了端口，终端里的 `HTTPS_PROXY` 已经更新，curl 访问 HTTPS 地址时仍在连接旧端口。

这个终端还导出了小写的 `https_proxy`，值指向旧端口。在 Linux 上，curl 优先读取小写变量。只给下一条命令传入更新后的 `https_proxy`，请求就恢复了。

<!-- more -->

## 用两个空闲端口复现变量冲突

在 Linux 上找两个没有服务监听的本地端口，下面假设是 18080 和 18081。两条命令使用独立的环境，不会改动当前终端的代理设置，也不用真的启动一个代理。目标地址用保留的 `.invalid` 域名。

```bash
env -i PATH="$PATH" \
  https_proxy=http://127.0.0.1:18080 \
  HTTPS_PROXY=http://127.0.0.1:18081 \
  curl -q -sS --max-time 2 -o /dev/null https://example.invalid/
```

第二次只去掉小写变量，保留大写变量和相同的请求参数。

```bash
env -i PATH="$PATH" \
  HTTPS_PROXY=http://127.0.0.1:18081 \
  curl -q -sS --max-time 2 -o /dev/null https://example.invalid/
```

用 curl 8.5.0 运行这两条命令，第一次连接 `127.0.0.1` 的 **18080** 端口，第二次连接 **18081** 端口。两个端口都没有服务监听，所以退出码都是 7。报错里显示的端口能直接区分两次请求采用的配置。

`env -i` 让命令从空环境起步，只补回寻找程序需要的 `PATH` 和试验变量。`-q` 放在 curl 的第一个参数位置，跳过默认配置文件。这样可以排除已有的 `NO_PROXY`、`ALL_PROXY` 和用户配置干扰。

## HTTP 和 HTTPS 目标的变量优先级

[curl 手册的环境变量说明](https://curl.se/docs/manpage.html#ENVIRONMENT)给出了优先级。在这里的 Linux 环境下，同时存在两种写法且值都非空时，小写优先。访问 `http://` 目标时还有个例外，curl 只认小写的 `http_proxy`。

| 访问的目标 | curl 查找的协议专用变量 |
| --- | --- |
| `https://example.com` | 先 `https_proxy`，再 `HTTPS_PROXY` |
| `http://example.com` | `http_proxy` |

变量名取决于**目标网址**的协议。例子里 `https_proxy` 的值以 `http://` 开头，表示 curl 通过 HTTP 连接代理。没有设置协议专用变量时，curl 还会检查 `ALL_PROXY`。目标如果命中了 `NO_PROXY` 的排除列表，请求可能直接发往目标服务器。[everything curl 的代理变量说明](https://everything.curl.dev/usingcurl/proxies/env.html)

## 在报错进程中检查代理端口

代理地址可能包含用户名和密码。下面的 Python 脚本只打印子进程能继承的变量状态和端口，省略地址、用户信息和绕过列表的内容。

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

拿到 HTTP 响应后，先确认目标没有被 `NO_PROXY` 排除，再对照代理端的连接记录。HTTP 状态码本身无法证明请求经过指定代理或业务登录成功。

## 定位启动脚本和常驻进程中的旧值

这次在两处发现了旧端口。Bash 启动脚本前面有一条旧赋值，后面的新赋值覆盖了它。已经运行的开发工具还保留着旧环境。新开的终端能正常访问，从原来的工具启动任务仍会失败。

[Bash 执行外部命令时会传递已导出的环境](https://man7.org/linux/man-pages/man1/bash.1.html)。在一个新终端里执行 `export`，改不到旁边那个已经运行的进程。不同启动方式读的初始化文件也可能不同。

分别从报错的任务入口和新终端运行端口检查。两边结果不同时，沿启动顺序检查终端、编辑器或任务服务的环境配置。修正旧赋值后，让对应进程重新加载配置，再从原入口执行同一条命令，核对实际连接端口。
