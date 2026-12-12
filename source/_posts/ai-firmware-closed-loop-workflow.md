---
title: 用 AI 辅助 Zephyr 和 Matter 固件调试
description: 脚本负责构建、采集串口和跑回归测试，AI 根据日志分析故障。烧录前要核对镜像和调试器，连续失败时也要知道何时停下。
date: 2026-07-28 13:20:00
categories:
  - 搭建教程
tags:
  - AI
  - Telink
  - Zephyr
  - Matter
  - 串口调试
  - 自动化测试
---

调试 Zephyr 和 Matter 固件时，可以让 AI 分析代码和串口日志，用脚本构建固件、跑回归测试。烧录要单独确认。编译器能检查代码，却不知道调试器接的是哪块板，也不知道板上的配网信息能不能擦。

<!-- more -->

## 一轮调试从哪里开始，到哪里停

每一轮按下面的状态机运行。

```text
理解需求
  -> 读取工程规则与代码流
  -> 修改产品代码
  -> 静态检查
  -> full build
  -> 人工烧录授权门
  -> 烧录明确目标
  -> 只读串口采集
  -> 执行测试动作
  -> 对照成功锚点
  -> 修复或结束
```

给每轮调试定好时限、重试次数和退出条件。如果新一轮只会生成相同的日志，就先停下，查清还缺哪条信息。反复烧录既消耗写入寿命，也可能改变板上的测试状态。

## 用固定脚本构建固件

产品仓库提供统一的脚本入口。这样换了应用或板型，也能复用同一套参数检查。

```text
scripts/build.sh
  --app <name>
  --full | --incremental
  --out <directory>
  --dry-run
```

脚本负责解析这些参数。

- SDK 与应用路径；
- Board 和 Flash 配置；
- Matter 环境激活；
- west build 参数；
- 输出目录和日志；
- 预期制品；
- 退出码和失败阶段。

让 AI 先运行 `--dry-run`，核对脚本选中的配置。完整构建通过后，保存以下信息。

```text
source commit:
build mode:
board:
artifact path:
artifact size:
artifact sha256:
build log:
```

构建目录里可能还留着上一次的镜像。除了检查退出码，还要核对文件修改时间。

## 把串口和测试板对应起来

几块测试板重新插拔后，串口的枚举顺序可能会变。可以在本地保存一份映射表，把每块板的端口和调试器记在一起。

```yaml
boards:
  bench-a:
    board: <telink-board>
    runner: <runner>
    programmer_id: <local-id>
    serial: /dev/serial/by-id/<stable-name>
    baud: 115200
```

映射文件应留在本地或受控测试环境，不在公开日志中暴露唯一设备标识。

AI 在烧录前必须输出并确认：

```text
目标板:
制品 SHA256:
runner:
是否擦除:
预期影响:
```

默认使用普通 `west flash`，不要把全片擦除设为自动默认动作。擦除可能清除配网、校准和测试状态，需要单独授权。

## 单独授权烧录和擦除

读日志、改代码和写入设备会影响不同的对象，权限也可以分开给。

```text
build / inspect / hash     自动允许
open serial read-only      自动或一次授权
flash known artifact       每轮明确授权
erase / recover / unlock   高风险单独授权
factory commands           默认禁止
```

没拿到烧录授权时，流程就停在这里，列出通过构建的镜像和待确认的测试板。

## 串口只读采集

pySerial 可以列出串口并提供 miniterm。用于自动分析时，更推荐只读采集脚本：

```python
from datetime import datetime, timedelta
import serial

deadline = datetime.now() + timedelta(seconds=60)

with serial.Serial("/dev/serial/by-id/<stable-name>", 115200, timeout=1) as port:
    while datetime.now() < deadline:
        line = port.readline()
        if line:
            print(line.decode("utf-8", errors="replace").rstrip())
```

采集器不调用 `write()`，避免测试脚本意外发送命令。需要交互测试时，应使用独立、白名单化的命令层。

日志保存前应移除：

- 密钥、证书和配网凭据；
- QR、PIN 和 verifier；
- Thread Dataset；
- 唯一设备地址；
- 内部服务器和仓库信息。

## 从日志判断测试走到了哪一步

只搜 `error` 容易漏掉一种常见故障，设备没有报错，却一直没等到某个回调。可以给每项测试列出预期出现的事件。

```text
boot
  -> platform init
  -> network init
  -> attach / commissioning
  -> application ready
  -> test action
  -> expected state / report
```

测试结果应输出：

```text
最后成功阶段:
第一个失败阶段:
直接证据:
当前推断:
仍缺少的证据:
下一项最小实验:
```

比如底层已经报告发送成功，业务回调迟迟没来，记录里就应该保留这段空白。

## 修复后的回归测试

每次修复至少经过：

1. 格式和静态检查；
2. full build；
3. 制品哈希记录；
4. 目标场景复测；
5. 一项相邻正常场景；
6. 重启后再次验证；
7. 工作树和 diff 审查。

复杂项目可以进一步接入 Zephyr Twister。Twister 支持 hardware map、串口、flash timeout 和自定义 flash command，可以把多块测试板映射到明确平台与端口。

## 控制器示例

控制器只管切换状态，把构建、烧录、采集和判断留给相应的脚本。

```text
if source_changed:
    run_static_checks()
    full_build()

if build_passed:
    collect_artifact_manifest()

if flash_approved:
    verify_target_mapping()
    flash_without_erase()
    capture_serial_read_only()
    evaluate_anchors()

if evidence_supports_fix:
    run_regression()
else:
    stop_and_report_gap()
```

每轮调试保留 Git diff、构建日志和串口记录。AI 的摘要如果漏掉了某个错误码，还能回到原始记录里查。

## 什么时候停止自动重试

出现以下任一情况应停止自动循环：

- 目标板或串口身份不确定；
- 当前制品哈希与批准的不一致；
- 构建连续重复失败但没有新证据；
- 烧录器提示解锁、恢复或全片擦除；
- 串口出现可能包含安全材料的数据；
- 设备表现出异常复位或供电问题；
- 操作范围扩展到 SDK、工厂区或其他产品。

## 参考资料

- [Zephyr Building, Flashing and Debugging](https://docs.zephyrproject.org/latest/develop/west/build-flash-debug.html)
- [Zephyr Twister Hardware Testing](https://docs.zephyrproject.org/latest/develop/test/twister.html)
- [pySerial Tools](https://pyserial.readthedocs.io/en/stable/tools.html)
- [Matter SDK Basics](https://project-chip.github.io/connectedhomeip-doc/getting_started/SDKBasics.html)
