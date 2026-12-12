---
title: Matter 设备重启前后的 BLE 随机静态地址
description: Matter 配件重启后，手机扫到的蓝牙地址可能变了。把重启、断开连接和重新广播分开测试，才能看清地址何时更新。
date: 2026-08-17 14:35:00
categories:
  - 无线协议
tags:
  - Matter
  - Bluetooth LE
  - Commissioning
  - Privacy
  - Random Static Address
---

Matter 配件重启后，手机扫到的 BLE 地址可能和上次不同。对使用 BLE 做配网发现的设备，Matter 要求每次启动时生成新的随机静态地址。仅凭地址变了，无法判断 Flash 里的数据丢了。

<!-- more -->

## 地址在哪个时刻改变

测试时要把设备重启、断开连接和重新开始广播分开记录。

- BLE 广播必须使用 **LE Random Device Address**；
- 具体使用 Bluetooth 定义的 **Random Static Address**；
- 地址必须至少在每次设备启动时更换；
- 同一次启动期间，配网重试、断开重连或重新开始广播，不要求再次换地址；
- 永久固定的 Public Address，或者跨重启保持不变的“伪随机地址”，都不满足这项 Matter 配网要求。

对照启动时刻，地址变化应该落在下面的位置。

```text
每次启动生成一个新的 Random Static Address
              ↓
本次启动期间保持稳定
              ↓
下一次启动重新生成
```

## Matter 对配网广播地址的要求

[Matter 1.6 Core Specification](https://csa-iot.org/wp-content/uploads/2026/06/23-27349-011_Matter-1.6-Core-Specification.pdf) 第 5.4.2.5.5 节“Advertising Address”（PDF 第 319 页）给出了两个 `SHALL` 级要求：

1. 待配网设备的 BLE 广播使用 LE Random Device Address；
2. 地址至少在每次启动时更换。

`SHALL` 表示强制要求。这一节同时引用了 Bluetooth Core Specification 对 Static Device Address 的定义，因此还要核对随机地址的子类型。

这项要求适用于使用 BLE 发现待配网节点并进行配网的 Matter 设备，范围也包括使用这条路径的非 Thread 产品。

## Random Static 中两个词的含义

- **Random**：地址不是永久分配的 Public Address，而是随机生成的 Random Device Address；
- **Static**：地址初始化后，在当前启动或电源周期中保持稳定，不进行定时轮换。

按照 [Bluetooth Core Specification 的 Device Address 定义](https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/Core_v6.3/out/en/low-energy-controller/link-layer-specification.html)，Random Device Address 还可以细分为三类：

| 地址类型 | 地址高两位 `[47:46]` | 生命周期特点 | Matter 配网广播是否指定使用 |
|---|---:|---|---|
| Random Static Address | `11` | 初始化时随机生成，当前电源周期保持不变 | 是 |
| Resolvable Private Address，RPA | `01` | 由 IRK 和随机数生成，可周期轮换并被授权设备解析 | 否 |
| Non-resolvable Private Address，NRPA | `00` | 无法通过 IRK 解析，通常用于更短期的隐私场景 | 否 |

Public Device Address 则是另一大类，通常来自固定的设备身份分配，不属于 Random Device Address。

因此，看到扫描工具显示 `Random` 还不够。要判断 Matter 要求是否真正满足，至少还要确认：

1. 地址类型确实是 Random Static；
2. 地址位 `[47:46]` 为 `11`；
3. 当前启动期间地址稳定；
4. 下一次启动后地址发生变化。

## 同一次启动内的地址稳定性

地址一直固定，附近的观察者就容易跨时间关联同一台待配网设备。反过来，如果手机扫到地址 A，准备连接时设备已换到地址 B，刚才的扫描结果就用不上了。随机静态地址把更换时机放在启动时，兼顾了这两个问题。

常见场景可以这样判断：

| 场景 | 地址是否应变化 |
|---|---|
| 手机第一次扫描到设备 | 使用本次启动生成的地址 |
| 配网连接失败，手机重新扫描和连接 | 通常不变 |
| 设备停止后重新开始 Matter 广播，但没有重新启动 | 通常不变 |
| 设备重新启动，再次进入待配网状态 | 必须换成新的随机地址 |
| 恢复出厂并重新启动 | 必须换成新的随机地址 |
| 从 Flash 读取上次保存的 Random Static Address | 跨启动不变，不符合该项要求 |
| 由芯片 UID 确定性计算地址 | 即使格式是 Random Static，跨启动不变仍不符合要求 |

## 为什么 Matter 不把 BLE MAC 当作永久设备身份？

BLE 让手机在附近找到配件并建立临时配网通道。配网完成后，设备在 Fabric 中有自己的运行身份。

典型的 Matter over Thread 首次配网可以简化为：

```text
二维码或手动码
  ↓
通过 Discriminator 缩小待配网设备范围
  ↓
BLE 广播、连接和 BTP 传输
  ↓
PASE 建立临时安全会话
  ↓
设备证明、NOC/Fabric 配置、Thread Dataset
  ↓
设备接入 Thread
  ↓
通过 IPv6 建立 CASE
  ↓
CommissioningComplete
```

进入正常运行阶段后，Controller 通过 Matter Fabric、Node ID、证书和 CASE 识别并访问设备，通信承载变成 Thread 上的 IPv6。BLE 配网地址不需要承担永久设备索引的职责。

这也解释了为什么 Commissioner 或手机 App 不应把 BLE MAC 当作 Matter 设备的长期主键。设备重启后，App 应重新扫描待配网广播，并使用 Onboarding Payload、Discriminator 和 Matter Service Data 完成目标匹配。

还要分清下面几种地址和身份：

| 名称 | 所属层次 | 是否受本文这条要求约束 |
|---|---|---|
| 待配网设备的 BLE Advertising Address | Bluetooth LE | 是 |
| 手机或 Commissioner 自己的 BLE 地址 | Bluetooth LE | 不是这条设备侧要求的对象 |
| Thread Extended Address / EUI-64 | IEEE 802.15.4 / Thread | 否 |
| Matter Node ID、Fabric ID、NOC | Matter | 否 |
| 厂商私有 Device ID | 产品应用协议 | 否，但不能替代 Matter 身份 |

## Project CHIP 各平台的实现

在 Project CHIP 的平台适配代码中，可以找到几处启动时生成随机静态地址的实现。

- [Zephyr 平台 BLEManagerImpl](https://github.com/project-chip/connectedhomeip/blob/0f267927e02ce234ec75a7a4970104a73bcc06dc/src/platform/Zephyr/BLEManagerImpl.cpp) 创建 Random Static Identity；
- [ESP32 NimBLE BLEManagerImpl](https://github.com/project-chip/connectedhomeip/blob/0f267927e02ce234ec75a7a4970104a73bcc06dc/src/platform/ESP32/nimble/BLEManagerImpl.cpp) 生成并设置新的 Static Random Address；
- [Silicon Labs EFR32 BLEManagerImpl](https://github.com/project-chip/connectedhomeip/blob/0f267927e02ce234ec75a7a4970104a73bcc06dc/src/platform/silabs/efr32/BLEManagerImpl.cpp) 特别处理了“同一次启动内重新初始化 BLE 不能误换地址”；
- [Bouffalo Lab BLEManagerImpl](https://github.com/project-chip/connectedhomeip/blob/0f267927e02ce234ec75a7a4970104a73bcc06dc/src/platform/bouffalolab/common/BLEManagerImpl.cpp) 直接按 once per boot 生成 Random Static Address。

这些实现可以用来对照目标平台的代码。量产固件最终用的地址，还要看编译选项、应用配置和实际广播。

如果某台产品一直显示固定地址，可能存在多种原因：

- 使用了旧版 SDK 或厂商自己的 BLE 平台层；
- 把 Public Address 直接用于 Matter 广播；
- 把 Random Static Address 持久化到了 Flash；
- 扫描工具显示的是系统解析后的身份，而不是当前空口地址；
- 当前看到的是厂商私有 BLE 服务，不是 Matter Commissionable Advertising。

不能仅凭“地址固定”立即断言整台产品不合格，但它足以触发一次针对实际 Matter 广播的合规检查。

## 厂商私有 BLE OTA 为什么可能需要稳定地址？

有些设备除了 Matter 配网，还提供厂商私有 BLE OTA、产测或维护服务。手机 App 可能希望设备重启后仍能被识别，于是产品会设计一个稳定的 BLE Identity。

这和 Matter 配网地址的目标不同：

- Matter 配网强调临时发现与隐私，要求每次启动更换地址；
- 厂商私有服务可能强调重连和设备索引，希望身份稳定。

工程上不能因为私有 OTA 需要稳定地址，就直接让 Matter 配网广播永久使用同一个 MAC。也不能为了满足 Matter 地址轮换，就让依赖固定 MAC 的私有 App 在升级后失去设备。

可选设计要结合控制器能力和隐私模型评估，例如：

- 为 Matter 配网和私有服务使用不同的 BLE Identity 或 Advertising Set；
- 让私有 App 每次重新扫描、重新发现 GATT，而不是缓存旧地址和 Handle；
- 在受保护的应用协议中确认设备身份，不把可被长期跟踪的永久标识直接放进明文广播；
- 明确规定两种模式何时启用，避免同一个广播同时承担冲突的身份目标。

无论私有 OTA 采用哪种识别方式，都要单独核对 Matter 配网广播是否满足地址要求。

## 怎样在设备上验证？

最小验证不需要先做完整 Matter 配网。使用能够显示 BLE 地址类型和原始广播数据的扫描工具，记录多次启动即可。

建议至少执行下面这组测试：

| 测试 | 操作 | 预期结果 |
|---|---|---|
| 地址类型 | 检查 Matter `0xFFF6` Service Data 对应广播的地址类型 | Random Static |
| 位格式 | 检查地址位 `[47:46]` | `11` |
| 启动内稳定性 | 同一次启动中停止/恢复广播、断开并重新扫描 | 地址不变 |
| 跨启动随机性 | 连续重启设备至少 5 次 | 每次地址都不同 |
| 配网匹配 | 每次重启后重新扫码和扫描 | Commissioner 仍能选中正确设备 |
| 完整配网 | 完成 PASE、Thread Attach、CASE 和 CommissioningComplete | 地址变化不影响完整配网 |

测试记录应同时保存：

- 启动序号；
- 广播地址和地址类型；
- Matter Service Data；
- Discriminator；
- 是否成功建立 BLE 连接和 BTP；
- 最终是否到达 CommissioningComplete。

地址测试可以独立完成。要判断整轮配网的结果，还得继续看 PASE、Thread 入网和 CASE 的记录。

## 实现检查清单

如果正在开发 Matter 设备，可以用下面的清单快速审查平台层：

- [ ] 使用密码学安全随机源生成 48-bit 地址的随机部分；
- [ ] 设置 Random Static Address 规定的高两位；
- [ ] 排除规范禁止的全 0 或全 1 随机部分；
- [ ] 在 BLE 广播启动前完成地址初始化；
- [ ] 同一次启动中不因配网重试或 BLE 子系统重复初始化而换地址；
- [ ] 不从 Flash 恢复上一次启动的 Matter 配网地址；
- [ ] 不使用芯片 UID、序列号或量产固定地址确定性生成跨启动地址；
- [ ] App 不把 BLE MAC 或旧 GATT Handle 当作永久设备身份；
- [ ] 把 Matter 配网 BLE、厂商私有 BLE 和 Thread 地址分别测试；
- [ ] 用真实设备记录跨启动地址，而不是只检查配置项或源码。

对同一台设备，分别留一组断开重连和一组重新启动后的广播记录。前一组用来看地址在本次启动中是否稳定，后一组才用来检查启动时有没有重新生成地址。

## 参考资料

- Connectivity Standards Alliance, [Matter 1.6 Core Specification](https://csa-iot.org/wp-content/uploads/2026/06/23-27349-011_Matter-1.6-Core-Specification.pdf), §5.4.2.5.5, Advertising Address.
- Bluetooth SIG, [Bluetooth Core Specification 6.3, Vol 6, Part B, §1.3.2](https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/Core_v6.3/out/en/low-energy-controller/link-layer-specification.html), Random Device Address.
- Project CHIP, [connectedhomeip](https://github.com/project-chip/connectedhomeip/tree/0f267927e02ce234ec75a7a4970104a73bcc06dc), BLE platform implementations.
