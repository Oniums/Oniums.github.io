---
title: Telink Matter SDK 的构建过程
description: 从一次 west build 的输出追到链接器，看看 Zephyr 配置、Matter 静态库和 Telink 驱动怎样进入最终镜像。
date: 2026-08-02 23:55:00
categories:
  - 搭建教程
tags:
  - Telink
  - Zephyr
  - Matter
  - west
  - CMake
  - 固件构建
---

在 Telink Matter 工程里跑一次 `west build`，通常会得到一个 `zephyr.bin`。文件名里只有 Zephyr，里面却已经包含了应用、Matter 和芯片驱动。它们各自编译成目标文件或静态库，链接器再把需要的部分放进同一个 `zephyr.elf`，最后才转换成 BIN。

<!-- more -->

启用 MCUboot、签名或出厂数据后，构建脚本还可能按 Flash 地址合并镜像。这一步发生在应用链接完成之后，查问题时要分清是链接阶段少了某个模块，还是打包阶段漏了某份文件。

## 构建用到了哪些仓库

| 组成部分 | 主要职责 |
|---|---|
| 产品应用 | 按键、传感器、状态机和产品逻辑 |
| Matter | 配网、设备模型、Cluster 和安全通信 |
| Zephyr | 线程、定时器、内存、日志、驱动框架和构建系统 |
| OpenThread | Thread 网络协议 |
| Telink 驱动与 HAL | 通过芯片外设和射频接口实现上层操作 |
| 工具链 | 编译、链接和文件格式转换 |

以下目录和文件关系按 2026 年 8 月 2 日的公开仓库整理。

```text
Zephyr workspace
├── zephyr/                       # RTOS、驱动框架、west manifest
├── modules/hal/telink/           # Telink HAL、适配层和底层依赖
├── modules/lib/openthread/       # OpenThread
├── modules/lib/openthread_telink_lib/  # 某些配置使用的 Telink OpenThread 库
└── matter/                       # connectedhomeip，Matter SDK 与示例应用
```

各版 SDK 的目录名可能不同，具体路径要看 `west.yml`。它列出了要取哪些仓库、放在哪个目录、使用哪个 revision。Telink 的环境准备流程用 `west update` 和 `west blobs fetch hal_telink` 取回源码模块及 HAL 所需文件。

## west build 调用了哪些工具

Telink 的公开 Matter 示例通常从类似命令开始：

```bash
source scripts/activate.sh
west build -b <board> -- -DFLASH_SIZE=<size>
```

这条命令会依次调用几套工具。

```text
west build
  ↓
CMake 配置应用和 Zephyr
  ├── 读取 CMakeLists.txt
  ├── 合并 prj.conf / Kconfig
  ├── 解析 board 与 Devicetree overlay
  └── 生成 Ninja 构建规则
  ↓
GN + Ninja 编译 Matter 库
  ↓
Ninja 编译应用、Zephyr、OpenThread、驱动和 HAL
  ↓
链接为 build/zephyr/zephyr.elf
  ↓
objcopy 转换为 build/zephyr/zephyr.bin
  ↓
按配置执行签名、OTA 或多镜像合并
```

## Zephyr 的应用入口

以公开的 Matter Telink 示例为例，应用目录里通常能看到：

```text
telink/
├── CMakeLists.txt
├── prj.conf
├── boards/
├── src/
└── *.zap 或其他数据模型文件
```

这些文件分别回答不同问题：

- `CMakeLists.txt`：哪些源码要参与编译，还要加载哪些构建模块；
- `prj.conf`：要打开哪些 Zephyr、Matter、网络和驱动功能；
- board 与 overlay：芯片、内存、GPIO、UART、Flash 分区等硬件描述；
- ZAP 或数据模型文件：Matter Endpoint、Cluster、Attribute 和 Command；
- `src/`：应用自己的 C/C++ 代码。

Matter 示例中的 Telink `common.cmake` 先整理配置和 overlay，把 `config/telink/chip-module` 加入 `ZEPHYR_EXTRA_MODULES`，再调用 `find_package(Zephyr ...)`。从这里开始，Zephyr 的构建系统就能找到这个 Matter 模块。

## Kconfig 和 Devicetree 各自提供哪些输入

- **Kconfig / `prj.conf` 决定要不要某个功能。** 例如是否启用 Bluetooth、OpenThread、日志或 MCUboot。
- **Devicetree 决定硬件是什么、地址在哪、引脚怎样接。** 例如某个 UART、GPIO 或 Flash 分区的位置。

CMake 配置阶段会把这些输入转换成后续编译能使用的结果，例如：

```text
build/zephyr/.config          # 最终生效的 Kconfig
build/zephyr/zephyr.dts       # 最终合并后的硬件描述
build/zephyr/include/generated/...  # 生成的配置头文件
```

修改 `prj.conf` 或 overlay 后，先看上述生成文件有没有变化。哪些代码参与编译、驱动使用哪个地址，往往在配置阶段就已经确定了。

## Matter 的 GN 构建怎样接入 Zephyr

Matter SDK 大量使用 GN 和 Ninja，Zephyr 这边则由 CMake 组织构建。Telink 把两边的衔接逻辑放在 `config/telink/chip-module` 里。

1. 把 Zephyr 的编译器、编译选项和 Kconfig 结果转换为 Matter GN 参数；
2. 通过 CMake `ExternalProject` 调用 GN 和 Ninja 编译 Matter；
3. 把生成的 Matter 静态库加入 Zephyr 最终链接。

日志里可能出现两次 Ninja 调用，它们的输出最终会参与同一个应用的链接。

```text
Matter 源码
  -> GN 生成规则
  -> Matter 静态库 ───────────┐
                              │
应用源码 -> 目标文件 ─────────┤
Zephyr   -> 内核与子系统库 ───┼─> zephyr.elf
OpenThread -> 网络协议库 ──────┤
Telink HAL -> 驱动/底层库 ─────┘
```

静态库把一批编译好的目标文件放在一起。链接器根据程序引用的符号，从中选取所需的目标文件，解析函数之间的调用关系。

## Zephyr 在哪里调用 Telink 驱动

上层应用通常调用的是通用 API，例如 Flash、Bluetooth 或 IEEE 802.15.4 API。Zephyr 的 Telink 驱动负责把这些通用动作翻译成具体芯片函数。

下面分别沿 Flash、蓝牙和 IEEE 802.15.4 的接口往下找。

### Flash 读写

```text
应用 / Settings / 存储模块
  ↓ Zephyr Flash API
zephyr/drivers/flash/soc_flash_tlx.c
  ↓
flash_read_page()
flash_write_page()
flash_erase_sector()
  ↓
Telink HAL / 芯片 Flash 驱动
```

`soc_flash_tlx.c` 最后注册的是 Zephyr `flash_driver_api`，但函数内部已经在调用 Telink 的 `flash_*` API。也就是说，上层看到统一的 Zephyr 接口，底层执行的是 Telink 芯片操作。

### BLE Host 与 Telink Controller

```text
Matter commissioning / Zephyr Bluetooth Host
  ↓ HCI 命令和数据
zephyr/drivers/bluetooth/hci/hci_tlx.c
  ↓
tlx_bt_controller_init()
tlx_bt_host_send_packet()
  ↓
Telink BLE Controller 与射频底层
```

反方向收到 HCI Event 或 ACL 数据时，Telink 适配层会把数据送回 Zephyr 的 `bt_recv()`。所以这条链是双向的：Zephyr Host 向下发命令，Controller 向上交事件。

这也解释了一个常见现象：应用和 GATT 代码可能都在 Matter/Zephyr 上层，但 BLE Controller 的核心实现未必位于同一个源码目录。

### OpenThread 和 2.4 GHz 射频

```text
Matter
  ↓
OpenThread
  ↓ Zephyr IEEE 802.15.4 Radio API
zephyr/drivers/ieee802154/ieee802154_tlx.c
  ↓
rf_set_chn()
rf_set_rxmode()
rf_set_txmode()
rf_tx_pkt()
  ↓
Telink RF / DMA / IRQ 底层
```

OpenThread 负责 Thread 协议，但它不会自己操作 Telink 的射频寄存器。Zephyr 的 IEEE 802.15.4 驱动实现标准 Radio API，再调用 Telink 的 RF、DMA、定时器和中断接口。

把三条链放在一起，就能看到稳定的分层：

```text
产品 / Matter / OpenThread
        ↓ 通用接口
Zephyr 子系统和 driver API
        ↓ 芯片适配
Telink Zephyr driver
        ↓ 厂商 API
Telink HAL、驱动源码或静态库
        ↓
芯片外设与射频
```

## 构建日志里的静态库

### Telink HAL 与 BLE/芯片底层库

Zephyr 的 manifest 会把 `hal_telink` 放到 `modules/hal/telink`。较新的公开 HAL 结构中，`hal_v2` 还会获取 Telink 的公开 `tl_ble_sdk` 仓库，并针对目标 SoC 链接对应的静态库。

以 TL323X 为例，公开文件中可以看到两种容易遇到的命名：

- 原始 SDK 的 `proj_lib/liblt_TL323X.a`；
- Zephyr 集成流程中的 `lib_zephyr_tl323x.a`。

具体名字和生成方式会随分支、SDK 发布版发生变化，不要只靠文件名判断版本。更可靠的方法是查看当前 `hal_telink` 的 `CMakeLists.txt`、实际链接命令和最终 map 文件。

同一个 `tl_ble_sdk` 里既能找到 GPIO、Flash、UART、I2C 等驱动源码和头文件，也可能有以静态库交付的协议栈、控制器或优化实现。查看源码和复用库文件时，要分别核对各部分的许可。

### 可选的 OpenThread Telink 库

`openthread_telink_lib` 提供 OpenThread 头文件和相应的库，例如下面这些文件。

```text
libopenthread-ftd-extended.a
libopenthread-ftd-reduced.a
```

是否链接这套 OpenThread 实现取决于相应的 Kconfig 选项。排查 BLE Controller 时，应回到前面那组 Telink 底层库。

因此，当日志或 map 文件里看到一个 `.a`，先问三个问题：

1. 它是芯片驱动/BLE Controller，还是 OpenThread？
2. 是当前配置主动选择的，还是只存在于工作区但没有参与链接？
3. 它有哪些公开头文件和源码，哪些实现只有二进制？

## 链接器怎样生成 zephyr.elf

编译器通常一次只编译一个源码文件，产生许多 `.o` 目标文件；Matter、Zephyr、OpenThread 和 HAL 也可能先整理成多个 `.a` 静态库。

链接阶段会：

- 找到 `main` 和系统启动入口；
- 解析一个函数对另一个函数的引用；
- 按 linker script 安排代码、只读数据、RAM 数据和保留区；
- 丢弃没有被使用的部分；
- 生成带符号和段信息的 `zephyr.elf`。

如果想知道某个驱动函数有没有进入当前镜像，优先查这些文件。

```text
build/zephyr/zephyr.map
build/zephyr/zephyr.elf
```

map 文件适合追踪“某个符号来自哪个 `.o` 或 `.a`”；ELF 则可以配合 `nm`、`readelf`、`objdump` 和调试器继续分析。

## ELF、BIN 和 merged.bin 的区别

常见产物可以这样理解：

| 文件 | 主要用途 |
|---|---|
| `zephyr.elf` | 包含代码、数据、地址和调试符号，适合调试与分析 |
| `zephyr.bin` | 从 ELF 中提取出的原始二进制，常用于烧录 |
| `zephyr.map` | 记录内存布局、符号和来源，适合查大小与调用来源 |
| `merged.bin` | Telink 后处理得到的最终入口文件；内容取决于配置 |

公开的 Telink `process_binaries.py` 中，如果当前配置没有额外镜像需要合并，`merged.bin` 可以只是指向 `zephyr.bin` 的链接。启用不同功能后，它也可能负责：

- 把 MCUboot 与签名后的应用放到各自 Flash offset；
- 合入出厂数据分区；
- 生成 OTA 或 DFU 需要的文件。

要确认 `merged.bin` 包含哪些内容，直接看当前配置触发了哪些打包动作。要确认 Matter 或 OpenThread 是否编进了应用，则回到 ELF 和 map 文件里查符号。

## 按构建产物反查配置

1. 看应用 `CMakeLists.txt`、`prj.conf` 和 board overlay，确认构建入口；
2. 看 `build/zephyr/.config` 与 `zephyr.dts`，确认最终配置；
3. 在构建日志或 `build.ninja` 中找 `chip-gn`，确认 Matter 子构建；
4. 在 `zephyr.map` 中搜索目标函数或 `.a` 文件名，确认它是否进入最终 ELF；
5. 看 `process_binaries.py` 的日志和输出，确认是否又做了签名或镜像合并。

定位某个外设时，再沿着一条窄链向下追：

```text
应用调用
  -> Zephyr API
  -> Telink Zephyr driver
  -> Telink 头文件中的函数声明
  -> 对应 .c 或 .a
  -> 最终 map 文件中的来源
```

`west update` 按 manifest 获取项目，工作区里可能同时有 Zephyr、Telink 的分支、HAL 和其他模块。某个库即使已经下载到本地，也可能被 Kconfig 或 CMake 条件排除。最终链接命令和 map 文件能告诉你它有没有被用到。

## 一次普通构建的执行顺序

在这套工程里，Matter 用的是 Zephyr 的线程、网络、存储、蓝牙和驱动接口。多核等特殊架构可能额外生成可执行镜像，普通的单应用构建则沿下面的路径生成固件。

```text
west 找齐工作区
  -> CMake 组织 Zephyr 应用
  -> Kconfig 和 Devicetree 确定配置
  -> GN/Ninja 编译 Matter
  -> Ninja 编译其余模块
  -> 链接器把应用、Matter、Zephyr、OpenThread 和 Telink 底层装进 zephyr.elf
  -> 转成 zephyr.bin
  -> 需要时再签名或合并为最终镜像
```

编译完成后，把 map 文件和镜像一起保存。以后查驱动来源，可以从 map 文件定位到当时参与链接的目标文件。至于启动、配网、BLE、Thread、Flash、低功耗和 OTA 的运行情况，仍然要看真机日志、抓包或功耗测量。

## 参考资料

- [Telink Matter Developer Guide](https://doc.telink-semi.cn/doc/en/software/res/sdk/matter/telink_matter_developer_guide_en/)
- [Zephyr：Application Development](https://docs.zephyrproject.org/latest/develop/application/index.html)
- [Zephyr：Build System](https://docs.zephyrproject.org/latest/build/cmake/index.html)
- [Zephyr：Modules](https://docs.zephyrproject.org/latest/develop/modules.html)
- [Matter SDK：connectedhomeip](https://github.com/project-chip/connectedhomeip)
- [Matter Telink 构建桥接模块：CMakeLists.txt](https://github.com/project-chip/connectedhomeip/blob/master/config/telink/chip-module/CMakeLists.txt)
- [Matter Telink 平台实现](https://github.com/project-chip/connectedhomeip/tree/master/src/platform/telink)
- [Matter Telink 镜像后处理：process_binaries.py](https://github.com/project-chip/connectedhomeip/blob/master/scripts/tools/telink/process_binaries.py)
- [Telink Zephyr Fork](https://github.com/telink-semi/zephyr)
- [Telink Zephyr Flash Driver](https://github.com/telink-semi/zephyr/blob/develop_v3.3/drivers/flash/soc_flash_tlx.c)
- [Telink Zephyr Bluetooth HCI Driver](https://github.com/telink-semi/zephyr/blob/develop_v3.3/drivers/bluetooth/hci/hci_tlx.c)
- [Telink Zephyr IEEE 802.15.4 Driver](https://github.com/telink-semi/zephyr/blob/develop_v3.3/drivers/ieee802154/ieee802154_tlx.c)
- [Telink HAL](https://github.com/telink-semi/hal_telink)
- [Telink BLE SDK](https://github.com/telink-semi/tl_ble_sdk)
- [Telink OpenThread Library](https://github.com/telink-semi/openthread_telink_lib)
