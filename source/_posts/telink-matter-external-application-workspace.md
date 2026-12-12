---
title: 在 Telink Matter SDK 之外维护应用工程
description: 把产品代码放在独立仓库里，保留原有的 west 构建方式。升级 SDK 时，可以单独检查应用依赖和上游变化。
date: 2026-07-28 13:50:00
categories:
  - 搭建教程
tags:
  - Telink
  - Matter
  - Zephyr
  - west
---

在 SDK 的 example 目录里改应用，最初几次构建很方便。等到升级 SDK，示例本身也改了，合并时就得逐项分辨哪些是产品逻辑，哪些是上游变化。把应用放进独立仓库后，仍然可以用同一套 west 工作区编译它。

<!-- more -->

## SDK 和产品仓库的目录布局

```text
vendor workspace
├── matter/
├── zephyr/
├── modules/
└── toolchain/

product repository
├── apps/
│   └── sensor/
│       ├── src/
│       ├── include/
│       ├── boards/
│       ├── prj.conf
│       ├── Kconfig
│       ├── CMakeLists.txt
│       └── data-model/
├── scripts/
├── docs/
└── out/              # ignored
```

SDK 提供 SoC、HAL、Zephyr、OpenThread、Matter 和平台适配；产品仓只保存业务代码与可复现配置。

## 应用移到仓库外能解决哪些问题

- SDK 可以固定到明确版本，默认只读；
- 产品提交不会混入大量第三方源码变化；
- 多个产品可以共享同一套 SDK；
- `prj.conf`、board overlay 和数据模型的责任更清楚；
- CI 只需要检出产品仓并准备对应 SDK；
- SDK 升级可以作为显式迁移任务单独验证。

迁移时最费工夫的是找出示例隐含的依赖。源码复制过去后，原来由父目录传进来的配置、头文件路径和 CMake target 也得逐一核对。

## 先把 SDK 自带的示例编过

迁移前记录好以下信息，后面用同一套环境做对照。

- SDK 发布版本或 commit；
- Matter、Zephyr 和 OpenThread 的配套关系；
- 编译器与 Python 环境；
- Board target；
- Flash 大小和构建参数；
- 原始 example 的成功构建命令。

在原版 SDK 上完整构建一次 example，留好日志。如果原版就编不过，先处理环境问题，迁移后就少一项干扰。

Matter 官方构建说明要求先执行仓库的环境激活脚本；Telink 官方示例同样使用 `source scripts/activate.sh` 和 `west build`。

## 给 west 指定外部应用和构建目录

激活环境后，把应用目录和输出目录分别传给 west。

```bash
SDK_ROOT=/opt/vendor/telink-sdk
APP_ROOT="$PWD/apps/sensor"
OUT_DIR="$PWD/out/sensor-build"

cd "$SDK_ROOT/matter"
source scripts/activate.sh

cd "$SDK_ROOT"
west build -p always \
  -b <telink-board> \
  -s "$APP_ROOT" \
  -d "$OUT_DIR" \
  -- -DFLASH_SIZE=<size>
```

这条命令里要分清三条路径。

- `-s` 指向产品应用；
- `-d` 指向产品仓生成目录；
- west 仍在准备好的 SDK workspace 中解析 Zephyr modules。

不同应用和构建类型应使用不同输出目录，避免 CMake cache 串用。

## 产品仓应该保存什么

### 应用代码

包括入口任务、传感器管理、状态机、LED、按键、升级和产品业务模块。

### Zephyr 配置

- `prj.conf`：Kconfig 功能选择；
- `boards/<board>.overlay`：产品 GPIO、UART、I2C、ADC 等映射；
- 产品 Kconfig：只描述应用自己的选项。

### Matter 数据模型

保留 ZAP 或 Matter IDL 源文件，以及可重复执行的生成脚本。生成文件可以提交，但不能只提交生成结果而丢失源模型和生成命令。

### 构建包装脚本

包装脚本负责：

- 验证 SDK 位置和版本；
- 激活环境；
- 解析应用与 Board；
- 区分 incremental 和 full；
- 使用独立输出目录；
- 输出日志和制品位置；
- 在失败时返回非零退出码。

脚本不应该悄悄修改 SDK 源码，也不应把用户机器上的绝对路径写进仓库配置。

## 处理 SDK 接口依赖

应用通常会依赖三类接口：

```text
Zephyr API
  -> kernel / driver / settings / logging

Matter API
  -> server / clusters / platform

Telink platform API
  -> board / power / flash / BLE / radio adaptation
```

对照原示例的 include、CMake target 和 Kconfig 逐项找依赖。SDK 里的文件直接通过已有 target 和头文件路径引用，省得在应用仓库再维护一份副本。

如果产品确实需要 SDK 补丁，建议采用：

1. 固定 SDK commit；
2. 在产品仓保存最小补丁；
3. 构建前检查补丁适用性；
4. 构建完成或失败后可恢复；
5. 在升级 SDK 时重新审查补丁。

通用修复尽量反馈给上游。仅和产品有关的差异优先放在应用侧，升级 SDK 时就能少维护一套补丁。

## 迁移验证顺序

```text
原始 example full build
  -> 外部最小应用 build
  -> Board overlay 与外设
  -> Matter 数据模型
  -> 产品模块逐层迁移
  -> full build
  -> flash 和串口启动
  -> 配网 / 网络 / 应用行为
  -> 低功耗与 OTA
```

每迁移一部分就构建一次。出错时，对照上一轮通过的日志，通常能判断是哪项配置、接口依赖或业务逻辑引入了变化。

## SDK 的分发范围

产品仓可以记录 SDK 版本和依赖关系，但不应重新发布无权分发的厂商 SDK、工具链或第三方凭据。CI 中的 SDK 获取方式也需要遵守供应商许可。

## 参考资料

- [Matter Building Guide](https://project-chip.github.io/connectedhomeip-doc/guides/BUILDING.html)
- [Matter Telink Example](https://project-chip.github.io/connectedhomeip-doc/examples/bridge-app/telink/README.html)
- [Zephyr Application Development](https://docs.zephyrproject.org/latest/develop/application/index.html)
- [Matter SDK Repository](https://github.com/project-chip/connectedhomeip)
