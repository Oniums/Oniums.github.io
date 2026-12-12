---
title: BLE 连接后的 GATT 服务发现、读写与订阅
description: 手机连上 BLE 外设后，要先找到服务和特征。读取一次数据和持续接收更新，涉及不同的 GATT 操作。
date: 2026-08-02 15:00:00
categories:
  - 无线协议
tags:
  - Bluetooth LE
  - BLE
  - GATT
  - ATT
  - 入门
---

蓝牙调试工具显示 Connected 时，手机和外设之间已经建立了 BLE 链路。要读到温度，还得找到温度计提供的服务和特征。如果希望温度变化时手机能自动收到新值，还得订阅通知。

<!-- more -->

## 手机连接温度计的过程

把一次常见的通信按时间排开，就能看到连接、服务发现和第一条数据分别出现在什么位置。

```text
温度计发送广播
  ↓
手机扫描并发现温度计
  ↓
手机发起连接
  ↓
BLE 链路建立：Connected
  ↓
双方可能进行配对、加密和 MTU 交换
  ↓
手机发现设备提供的 Service
  ↓
手机发现 Service 里的 Characteristic 和 Descriptor
  ↓
手机读取数据、写入命令，或者订阅通知
  ↓
温度变化时，设备主动向手机发送新值
```

在调试日志里，下面几项通常由不同的回调报告。

```text
建立 BLE 连接 ≠ 已经找到 GATT 服务 ≠ 已经订阅数据 ≠ 业务功能正常
```

## 广播、扫描和连接

设备可以周期性发出一段很短的广播，其中可能包含以下信息。

- 设备名称；
- 设备地址或身份相关信息；
- 某些重要 Service 的 UUID；
- 厂商自定义数据；
- 设备是否允许连接等信息。

手机扫描时会收到附近的广播，所以列表里已经能显示温度计的名字。此时手机还没有向温度计发起连接。

当手机决定连接时，它会向目标设备发起连接请求。连接建立后，双方按照约定的时间间隔交换无线数据。此时调试工具通常会显示 Connected。

### 同一台设备在不同阶段的角色

| 所处阶段 | 角色 | 简单理解 |
|---|---|---|
| 广播阶段 | Advertiser / Scanner | 一个发送广播，一个扫描广播 |
| 连接阶段 | Peripheral / Central | 一个接受连接，一个发起连接 |
| GATT 阶段 | Server / Client | 一个提供数据，一个访问数据 |

在常见的手机连接传感器场景中：

- 手机通常是 Central，也是 GATT Client；
- 传感器通常是 Peripheral，也是 GATT Server。

这几组角色可以独立组合。Central 也能充当 GATT Server，Peripheral 也能发起 GATT 客户端操作。

## GATT 数据库里有什么

GATT 描述设备提供哪些数据、允许哪些操作。以温度计为例，它可以把电量、设备信息和测量功能分别放在三个服务里。

```text
GATT Server
├── Service：电池
│   └── Characteristic：当前电量
├── Service：设备信息
│   ├── Characteristic：厂商名称
│   └── Characteristic：固件版本
└── Service：温度计功能
    ├── Characteristic：当前温度
    └── Characteristic：测量间隔
```

### Service 把相关功能放在一起

下表列出了几种常见的标准服务。

| Service | 用途 |
|---|---|
| Generic Access | 设备名称、外观等基础访问数据 |
| Generic Attribute | GATT 数据库自身发生变化时的相关能力 |
| Device Information | 厂商、型号、序列号、固件版本等设备信息 |
| Battery Service | 电池电量和电池状态 |

设备也可以定义自己的 Service。例如，一台温度计可以使用自定义 Service 表达测量结果和设置项。

### Characteristic 的值和访问权限

每个特征描述一项具体数据，包含以下信息。

- UUID：这是什么类型的数据；
- Value：当前数据值；
- Properties：允许怎样操作，例如 Read、Write、Notify；
- Descriptor：对这个数据项的补充说明或配置。

Properties 回答“支持什么操作”，Permissions 则回答“满足什么安全条件才允许操作”。所以，一个 Characteristic 即使带有 Read 属性，也可能要求链路先加密才能读取。

例如，标准 Battery Service 的 UUID 是 `0x180F`，其中 Battery Level Characteristic 的 UUID 是 `0x2A19`。如果它当前的 Value 是十进制 `83`，就表示剩余电量为 83%。

```text
Battery Service（0x180F）
└── Battery Level Characteristic（0x2A19）
    ├── Value：83
    ├── Properties：Read、Notify
    └── Descriptor：通知开关
```

标准功能通常使用 Bluetooth SIG 分配的 UUID。产品自己的功能则常使用 128-bit 自定义 UUID。

### Descriptor 和通知订阅

Descriptor 属于某个 Characteristic，可以描述数据格式，也可以控制它的行为。

订阅通知或指示时要写入 Client Characteristic Configuration Descriptor，简称 **CCCD**，UUID 为 `0x2902`。

排查收不到通知的问题时，先看特征的 Properties 里有没有 Notify，再查手机写入 CCCD 的值和设备返回的结果。

## UUID 和 Handle 的用途

| 名称 | 用途 | 类比 |
|---|---|---|
| UUID | 说明这个 Attribute 是什么类型 | 资料名称 |
| Handle | 指向当前 GATT 数据库中的具体条目 | 资料柜里的编号 |

同一种标准 Characteristic 在不同设备上可以使用相同 UUID，但它在各自数据库里的 Handle 不一定相同。

应用通常先通过 UUID 发现目标，再使用发现到的 Handle 访问它。不要因为某次连接中 Handle 是 `0x0012`，就假设所有设备和所有固件版本都永远相同。

## Read、Write、Notify 和 Indicate

找到 Characteristic 后，双方常用下面几种方式交换数据：

| 操作 | 谁先发起 | 简单理解 |
|---|---|---|
| Read | Client | “把现在的值告诉我” |
| Write | Client | “请把这个值改成我发送的内容”，并等待 GATT 层响应 |
| Write Without Response | Client | “快速写入这个内容”，不等待对应的 GATT 写响应 |
| Notify | Server | “数据变了，我主动告诉你”，不要求 ATT 层确认 |
| Indicate | Server | “数据变了，我主动告诉你”，要求 Client 在 ATT 层确认 |

假设温度计每次变化都要上报：

1. 手机发现温度 Characteristic；
2. 手机写入它的 CCCD，开启 Notify；
3. 温度从 24.1°C 变为 24.3°C；
4. 设备发送 Notification；
5. 手机收到新值并更新页面。

如果第 2 步没有完成，设备即使一直在测温，手机也可能什么都收不到。

Notify 没有 ATT 层的逐条确认，Indicate 则有。这里说的是 GATT/ATT 这一层，不表示底层无线链路完全没有校验或重传。

## GATT 和 ATT 如何配合

GATT 规定服务、特征和描述符怎样组织，ATT 规定怎样发现、读写和传送这些属性。手机读取电量时，应用选的是 Battery Level 这个特征，链路上传递的则是针对相应 Handle 的 ATT 请求和响应。

开发时经常直接使用平台提供的 GATT API，不需要手工拼每一个 ATT 数据包。但抓包、看日志或定位超时时，ATT Read、Write、Notification、MTU Exchange 等名字就会出现。

## 一条 ATT 消息能装多少数据

BLE 的默认 ATT MTU 是 23 字节，其中包含 ATT 自身的字段。留给应用数据的空间还要扣掉这些开销。

连接后，Client 和 Server 可以交换各自支持的 MTU，取两者中较小的值。调大 MTU 后，长数据可能少拆几次，实际吞吐量还要看传输时序。

如果日志里只有 MTU Exchange，下一步就查服务发现和订阅记录。要收到通知，还得找到目标特征并写入对应的 CCCD。

## 哪些操作需要配对和加密

有些特征允许连接后直接读取，有些要求链路加密，甚至要求身份验证。后者可能触发配对，双方生成密钥并启用加密。

- Pairing：协商安全能力并生成密钥；
- Bonding：把密钥保存下来，方便以后重连；
- Encryption：使用密钥保护当前链路中的数据。

读特征时遇到权限或认证错误，就去查该特征的访问条件，以及当前链路实际达到的安全级别。Connected 这个状态里没有这些信息。

## 根据调试工具的输出定位故障

| 看到的现象 | 能证明什么 | 还不能证明什么 |
|---|---|---|
| 扫描到设备 | 广播可被接收，手机能发现它 | 可以建立连接 |
| Connected | BLE 链路已经建立 | GATT Service 正常、业务正常 |
| MTU Exchange 完成 | 双方协商了 ATT 消息大小 | Service 已发现、吞吐一定更高 |
| 找到目标 Service | GATT Client 发现了这组功能 | 目标 Characteristic 可正常使用 |
| 找到 Characteristic | UUID 和 Handle 已发现 | 权限满足、数据格式正确 |
| CCCD 已写为开启值 | Client 已请求 Notify 或 Indicate | Server 一定会产生业务数据 |
| 收到第一条 Notification | Server 到 Client 的这条数据路径已跑通 | 所有命令、异常和重连都正常 |
| 一次完整且被正确解析的读写成功 | 本次操作的业务格式和方向基本正确 | 长时间稳定性和所有边界情况正常 |

对照表排查时，常有两个细节容易漏掉。首先，广播里的 Service UUID 只是发现线索，特征值仍要按各自的格式解码。其次，想提高吞吐量，除了 MTU，还得看连接间隔、PHY、数据长度、设备处理速度和应用交互方式。

## 用调试工具试读一个特征

选一台支持 BLE 的设备，打开能浏览 GATT 数据库的调试工具。

1. 扫描设备，观察名称、信号强度和广播内容；
2. 建立连接，确认 Connected；
3. 展开 Service 列表，先找 Device Information 和 Battery Service；
4. 查看 Characteristic 的 UUID、Properties 和 Value；
5. 对允许 Read 的 Characteristic 执行一次读取；
6. 对允许 Notify 的 Characteristic 开启订阅，观察 CCCD 和后续数据；
7. 断开再连接一次，观察哪些步骤需要重新执行。

不要随意向含义未知的 Characteristic 写入数据。它可能代表重启、清空数据、进入升级模式或其他控制命令。

没收到数据时，可以按这条路径回查。

```text
能扫描到吗？
  -> 能连接吗？
  -> 能发现目标 Service 吗？
  -> 能找到目标 Characteristic 吗？
  -> 权限和安全条件满足吗？
  -> CCCD 订阅成功吗？
  -> 第一条读、写或通知出现了吗？
```

## 术语速查

| 名词 | 含义 |
|---|---|
| Advertising | 设备发出可供扫描端接收的广播 |
| Scanning | 手机收听附近广播 |
| Connection | 双方建立可持续交换数据的 BLE 链路 |
| GATT Server | 保存并提供 GATT 数据库的一方 |
| GATT Client | 发现、读取、写入和订阅数据的一方 |
| Service | 一组相关功能 |
| Characteristic | 一个具体数据项及其操作方式 |
| Descriptor | Characteristic 的补充说明或配置 |
| UUID | Attribute 的类型标识 |
| Handle | GATT 数据库中具体条目的编号 |
| CCCD | Client 用来开启或关闭 Notify、Indicate 的配置项 |
| ATT | 操作和传送 Attribute 的底层协议 |
| MTU | 单个 ATT PDU 允许的最大尺寸 |

## 对照完整的通信过程

```text
广播可见
  -> 连接建立
  -> 安全条件满足
  -> 如有需要，完成 MTU 等传输参数协商
  -> Service / Characteristic / Descriptor 被发现
  -> Read、Write 或 CCCD 订阅完成
  -> 第一条业务数据成功传输
```

如果手机能读到温度，只有自动更新失效，就从 CCCD 的写入结果和服务端发送通知的时刻查起。前面的扫描、连接和读取已经有了成功记录。

## 参考资料

- [Bluetooth SIG：Bluetooth Low Energy Primer](https://www.bluetooth.com/bluetooth-le-primer/)
- [Bluetooth SIG：Generic Attribute Profile](https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/Core-61/out/en/host/generic-attribute-profile--gatt-.html)
- [Bluetooth SIG：Battery Service 1.1](https://www.bluetooth.com/specifications/specs/battery-service/)
- [Zephyr：Generic Attribute Profile 文档](https://docs.zephyrproject.org/latest/services/connectivity/bluetooth/api/gatt.html)
- [Zephyr：MTU Update 示例](https://docs.zephyrproject.org/latest/samples/bluetooth/mtu_update/README.html)
