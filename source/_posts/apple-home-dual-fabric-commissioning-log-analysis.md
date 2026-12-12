---
title: Apple Home 配网日志中的两个 Matter Fabric
description: 这次配网中，配件先后写入了 Apple Inc. 和 Apple Keychain 的凭据。两次 AddNOC 的日志和重启后的记录能相互印证。
date: 2026-08-04 15:10:00
categories:
  - 无线协议
tags:
  - Matter
  - Thread
  - Apple Home
  - Fabric
  - Commissioning
---

我只在 Apple Home 里添加了一次设备，配件却连续亮了两次“配网成功”指示灯。重启后，串口里还出现了两个 Fabric 条目。

两次提示分别对应一次 `CommissioningComplete`。从首次连接一直查到重启恢复，日志里能找到两套独立提交的身份，厂商标识分别对应 `Apple Inc.` 和 `Apple Keychain`。

<!-- more -->

这份日志能还原两套凭据的写入顺序。至于每个控制器节点对应哪台 HomePod，单凭配件端的记录还认不出来。文中只保留判断所需的事件和厂商标识。

## Fabric、Thread 网络和家庭中枢

### Fabric 是 Matter 管理域

Matter Fabric 是一组共享信任根和运行身份体系的 Matter 节点。设备加入新的 Fabric 时，会获得属于该 Fabric 的 NOC、Node ID、访问控制项等数据。

一个设备可以同时属于多个 Fabric。例如，它可以分别接受 Apple Home、Google Home 或 Home Assistant 的直接 Matter 控制。这正是 Matter Multi-Admin 的基础。

### Thread 网络是 IPv6 Mesh

Thread Operational Dataset 决定设备加入哪张 Thread Mesh，包括网络名称、信道、PAN 信息和安全材料。它解决的是低功耗 IPv6 网络接入，不定义设备属于哪个 Matter 管理域。

```text
一张 Thread 网络
    可以承载
多个 Matter Fabric 的加密会话
```

两个 Fabric 可以共用同一张 Thread 网络。

### HomePod 可以同时承担多个角色

HomePod 或 Apple TV 可以兼任家庭中枢、Matter 控制器和 Thread 边界路由器。边界路由器负责在 Thread 和家庭其他 IP 网络之间转发数据。设备加了几个 Fabric，得查它保存的 Matter 身份，数家里的 HomePod 并不能得出答案。

## 两次配网提交的时间线

删去设备唯一标识后，日志中还剩下六个关键阶段。

| 阶段 | 设备侧关键证据 | 能证明什么 |
|---|---|---|
| 1 | BLE 建连，完成 PBKDF 与 PASE | 手机与新设备建立临时安全配网会话 |
| 2 | 第一次 `AddTrustedRootCertificate`、`AddNOC` | 创建 Fabric 1 |
| 3 | Fabric 1 建立 CASE，收到第一次 `CommissioningComplete` 并提交存储 | 第一个 Fabric 完整配网成功 |
| 4 | Fabric 1 的管理员通过 CASE 再次发送 CSR、Trusted Root 和 `AddNOC` | 由已有管理员创建 Fabric 2 |
| 5 | Fabric 2 建立自己的 CASE，收到第二次 `CommissioningComplete` 并提交存储 | 第二个 Fabric 完整配网成功 |
| 6 | 设备重启后分别恢复 Fabric 1 和 Fabric 2 | 两者都是真实持久化数据，不是 pending 状态或重复打印 |

## 首个 Fabric 通过 BLE 和 PASE 配置

恢复出厂的设备先通过 Bluetooth LE 与 Commissioner 建立连接，然后完成 PASE。随后日志出现第一组运行凭据写入：

```text
Received an AddTrustedRootCertificate command
Received an AddNOC command
Added new fabric at index: 0x1
successfully created fabric index 0x1 via AddNOC
```

写入凭据后，设备加入 Thread，发布运行服务，用新 NOC 建立 CASE。直到出现下面这组日志，Fabric 1 的变更才完成提交。

```text
CASE Session established ... fabricIndex 1
Received CommissioningComplete
Fabric index 0x1 was committed to storage
Fail-safe cleanly disarmed
```

提交日志记录的 Vendor ID 是 `0x1349`。Matter 开源 SDK 的厂商映射表将它标记为 `Apple Inc.`。

## 第二个 Fabric 由已有管理员添加

第一次 `CommissioningComplete` 之后，日志没有再次出现 BLE 建连、PBKDF、PASE，也没有再次下发 Thread Dataset。

接下来这组操作来自 Fabric 1 中已经通过 CASE 认证的管理员。

```text
Msg RX from 1:<redacted-controller-node> ... InvokeCommandRequest
GeneralCommissioning: Received ArmFailSafe
OpCreds: Received a CSRRequest command
OpCreds: Received an AddTrustedRootCertificate command
OpCreds: Received an AddNOC command
Added new fabric at index: 0x2
```

消息来源中的 `1:` 指向 Fabric Index 1。结合前面建立的 CASE 会话，可以判断第二组操作是由首个 Apple Fabric 的管理员发起的。

随后，新 Fabric 的 Controller 使用自己的 NOC 建立 CASE，并完成第二轮提交：

```text
CASE matched destination ID: fabricIndex 2
CASE Session established ... fabricIndex 2
Received CommissioningComplete
Fabric index 0x2 was committed to storage
Fail-safe cleanly disarmed
```

第二次提交时的 Vendor ID 是 `0x1384`，在 Matter SDK 的厂商表里对应 `Apple Keychain`。

## 重启后还剩几个条目

如果只在配网过程中看到两个 `Added new fabric`，还要考虑 Fail-safe 回滚、pending Fabric 或失败重试。

这份日志继续记录了设备重启。Matter Server 初始化时，FabricTable 从持久化存储中分别恢复：

```text
Fabric index 0x1 was retrieved from storage ... VendorId 0x1349
Fabric index 0x2 was retrieved from storage ... VendorId 0x1384
```

两条恢复记录的 Fabric Index 和 Vendor ID 分别对应前面的两次提交。这样就能排除同一条日志打了两遍，也能排除第二条只留在 pending 状态、随后被回滚的情况。

## 为什么会出现两次“配网成功”灯效？

如果产品固件把每个 `CommissioningComplete` 都转换成一次三秒成功提示，那么上述流程自然会产生两次灯效：

```text
Apple Inc. Fabric 完成
    -> CommissioningComplete
    -> 成功灯效

Apple Keychain Fabric 完成
    -> CommissioningComplete
    -> 再次成功灯效
```

两个 Fabric 各完成了一次配网，固件也就触发了两次灯效。从用户的角度看，刚才只点过一次“添加”。设计提示灯时，需要决定提示的是每个 Fabric 的提交，还是用户发起的这一轮操作。

## 哪些结论只适用于这次实测

Apple 的支持文档提到，Matter 配对信息会通过 iCloud Keychain 同步，Keychain 和 Connected Services 也分开管理。文档没有规定每次添加都要占用两个 Fabric。

这次能确认两个条目，是因为两组 Vendor ID 分别对应完整的 NOC 写入、CASE、提交和重启恢复记录。换一个系统版本或再加一台 HomePod，条目数会怎样变化，还需要对应的日志。

## 固件如何处理多个 Fabric

### 成功提示

如果每收到一次 `CommissioningComplete` 就驱动一次灯效，同一次添加可能重复提示。统计配网次数时也有同样的问题。

### Fabric 容量

不要按手机、HomePod 或 Border Router 数量估算。应读取 Operational Credentials Cluster 的 Fabric/NOC 列表、`CommissionedFabrics` 和设备支持上限，并验证重启后的 FabricTable。

### 判断生态归属

即使 Thread 网络名称带有某个平台特征，也只说明设备使用了那份 Thread Dataset。判断 Matter Fabric 归属，应看 NOC、Fabric Vendor ID、CASE peer 和访问控制信息。

### 删除、订阅和 OTA

两个 Apple 相关 Fabric 是两套身份域。某个 Fabric 的 CASE 或 Subscription 失效，不等于另一个 Fabric 被删除；OTA Provider、订阅和控制会话也必须结合 FabricIndex 分析。

## 复查 Fabric 记录

排查时可以按下面的顺序把每条记录对应到具体的 Fabric。

1. 配网开始前 `CommissionedFabrics` 是否为零；
2. 出现了几次 `AddNOC`；
3. 每次 `AddNOC` 创建了哪个 FabricIndex；
4. 请求来自 BLE/PASE、IP/PASE，还是已有 Fabric 的 CASE；
5. 每个 Fabric 是否分别建立 CASE；
6. 是否分别收到 `CommissioningComplete`；
7. 是否分别出现 `committed to storage` 和 Fail-safe disarm；
8. 重启后是否分别 `retrieved from storage`；
9. Vendor ID 在 Matter 厂商表中对应谁；
10. 整个过程中是否真的更换或重复下发 Thread Dataset。

这次日志里，第二条记录能一路追溯到第一个 Fabric 的 CASE 会话。设备没有再走一遍 BLE/PASE，也没有重新加入另一张 Thread 网络。

## 参考资料

- [Apple：Pair and manage your Matter accessories](https://support.apple.com/en-ie/102135)
- [Apple Developer：Matter support in iOS](https://developer.apple.com/apple-home/matter/)
- [CSA：Matter Specifications 下载页](https://csa-iot.org/developer-resource/specifications-download-request/)
- [Matter connectedhomeip：Manufacturer Code 映射](https://github.com/project-chip/connectedhomeip/blob/master/src/app/zap-templates/zcl/data-model/manufacturers.xml)
- [Matter over Thread 与 Zigbee 的入网流程对照](/posts/matter-over-thread-zigbee-commissioning-comparison/)
