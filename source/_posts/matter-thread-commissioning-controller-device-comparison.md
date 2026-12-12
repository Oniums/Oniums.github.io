---
title: 四款控制器的 Matter over Thread 配网日志对比
description: 四组日志在 AddNOC 之后出现分歧。三款控制器直接下发 Thread 网络参数，Echo Dot Max 的失败样本里多了两次扫描请求。
date: 2026-08-06 10:00:00
categories:
  - 无线协议
tags:
  - Matter
  - Thread
  - Commissioning
  - Echo Dot Max
  - HomePod mini
  - Google Nest Hub Max 2
  - SmartThings Hub V3
---

我用四款控制器给同一台 Matter over Thread 设备配网。把设备端日志对齐到 `AddNOC`，接下来的请求出现了差异。

在 HomePod mini、Google Nest Hub Max 2 和 SmartThings Hub V3 的样本里，控制器直接下发 Thread Operational Dataset。Echo Dot Max 的失败记录里则出现了两次 `ScanNetworks`，要求终端扫描附近的 Thread 网络。

<!-- more -->

Echo Dot Max 也有配网成功的情况，只是这次没拿到成功时的完整日志，无法比较两次调用顺序。下面的对照限于这些样本。App、固件、账户状态和边界路由器组合变化后，同一型号也可能走另一条路径。

## 家庭中枢在配网中的角色

从日志看，一台中枢可能同时承担几项工作。判断是谁发起了请求、谁执行了扫描，要按协议角色来分。

| 角色 | 主要职责 | 不一定是谁 |
|---|---|---|
| Matter Commissioner | 为新设备执行配网，发送 PASE、凭据和 Network Commissioning 命令 | 不一定是 Border Router 本体 |
| Matter Controller | 配网后读取、控制和订阅设备 | 不一定是最初的 Commissioner |
| Thread Border Router | 在 Thread Mesh 与家庭其他 IP 网络之间路由数据 | 不负责定义 Matter Fabric 身份 |
| Commissionee | 正在等待配网的新设备 | 执行实际 Thread Attach 的一方 |

手机、音箱、家庭中枢和云端服务可能共同完成 Commissioner 工作；家庭中枢也可能同时是 Controller 和 Thread Border Router。

具体到这次扫描，命令和结果分别这样传递。

```text
Commissioner 通过 Matter 命令请求扫描
    -> 待配设备使用本地 802.15.4 Radio 执行或读取扫描结果
    -> 待配设备通过当前 Matter 会话返回结果
    -> 该会话在常见首次配网中承载于 BLE
```

待配设备负责扫描 Thread 无线信道。BLE 承载 Commissioner 发来的 Matter 配网请求，以及设备返回的扫描结果。

## 首次配网的共同步骤

| 阶段 | 主要动作 | 接下来要核对的记录 |
|---|---|---|
| BLE/BTP | 手机或中枢连接设备，协商传输能力 | PASE 握手 |
| PASE | 使用 Setup Passcode 建立临时安全通道 | 设备证明结果 |
| Device Attestation | 检查 DAC、PAI、CD 等证明材料 | 运行证书的申请与写入 |
| Operational Credentials | CSR、Trusted Root、`AddNOC` | 新 Fabric 暂待提交，留意 Fail-safe 是否超时 |
| Network Commissioning | 扫描或直接下发 Dataset，要求连接 Thread 网络 | 设备实际的 Attach 结果 |
| Thread Attach | 设备成为 Child 或 Router，接入 IPv6 Mesh | 运行发现与 CASE 握手 |
| CASE | 使用 NOC 建立运行安全会话 | 控制器是否发出 `CommissioningComplete` |
| `CommissioningComplete` | 提交 Fabric，解除 Fail-safe | 后续订阅与 App 状态更新 |

四组日志从 Network Commissioning 阶段开始出现明显差异，区别在于控制器怎样选择目标 Thread 网络。

## Network Commissioning 有两条常见路径

### 路径 A：先让设备扫描 Thread 网络

Commissioner 可以向设备发送 `ScanNetworks`。设备扫描附近的 Thread 网络后，返回网络描述信息，例如信道、PAN 相关标识、RSSI 和网络名称等。

简化时序如下：

```text
Commissioner
    -> ScanNetworks

待配设备
    -> 本地 802.15.4 扫描
    -> ScanNetworksResponse

Commissioner
    -> 根据扫描结果选择网络
    -> AddOrUpdateThreadNetwork（下发 Dataset）
    -> ConnectNetwork
```

扫描结果反映设备所在位置能看到哪些 Thread 网络。要加入其中一张，Commissioner 仍需提供对应的 Active Operational Dataset。

这条路径适合 Commissioner 需要确认现场可见网络、处理多张 Thread Mesh，或者其配网策略本来就要求先查询设备视角的情况。

### 路径 B：直接下发已知 Dataset

如果中枢已经通过自己的 Border Router、凭据存储或家庭状态知道目标 Thread 网络，就不一定需要先让设备扫描。

```text
中枢已经持有目标 Thread Operational Dataset
    -> AddOrUpdateThreadNetwork
    -> ConnectNetwork

待配设备
    -> 保存 Dataset
    -> 从 BLE 切换到 Thread
    -> Attach 到目标 Mesh
```

在这条路径里，控制器已经有选择网络所需的信息。要确认设备本身能否扫描，得另看它收到扫描请求时的表现。

## 四组日志里的 Network Commissioning 请求

| 观察项 | Echo Dot Max 当前失败样本 | HomePod mini 实测 | Google Nest Hub Max 2 实测 | SmartThings Hub V3 实测 |
|---|---|---|---|---|
| PASE 与设备证明 | 完成 | 完成 | 完成 | 完成 |
| `AddNOC` | 成功 | 成功 | 成功尝试中完成 | 成功 |
| `AddNOC` 后的网络动作 | 连续请求扫描 Thread 网络 | 直接下发 Thread Dataset | 直接下发 Thread Dataset | 多次 Read、延长 Fail-safe 后直接下发 Thread Dataset |
| `ConnectNetwork` | 因设备实现故障未到达 | 观察到 | 观察到 | 观察到 |
| Thread Attach | 未到达 | 成为 Child | 成为 Child | 成为 Child |
| CASE | 未到达 | 完成 | 完成 | 完成 |
| 订阅建立情况 | 未到达 | 本文未单独核定 | 短观察窗内未看到新订阅 | `SubscribeRequest -> ReportData -> SubscribeResponse` 完成 |
| `CommissioningComplete` | 当前失败样本未到达；另有成功现象待日志确认 | 完成 | 完成 | 完成 |

HomePod mini、Google Nest Hub Max 2 和 SmartThings Hub V3 的 Dataset/Connect 命令名称，是根据消息长度及其后紧邻的 Thread 网络状态生效、BLE 断开和 Thread Attach 得出的高可信映射。UART 没有直接打印 Cluster/Command Path；如需逐命令字节级确认，仍需 BLE Matter TLV 或 pcap 解码。

### Echo Dot Max 当前失败样本：先查询终端能看到什么

样本中，Echo Dot Max 对应的 Commissioner 在 `AddNOC` 后连续发出两次大小和时序都一致的 Network Commissioning 请求。结合终端响应路径，可以确认它正在查询 Thread 扫描结果。

第一次查询返回了空结果，随后 Commissioner 立即再次查询。第二次请求暴露了设备平台的扫描缓存生命周期问题，设备在编码空扫描结果时发生重启，因此后续 Dataset、`ConnectNetwork`、Thread Attach、CASE 和 `CommissioningComplete` 都没有发生。

第一次返回空结果后，控制器很快又请求了一次。缺少 Commissioner 侧日志，暂时无法解释重试原因。对终端而言，零结果和重复请求都属于需要正常处理的输入。

#### 为什么 Echo Dot Max 也可能成功？

另一次现场添加成功了。缺少那次的命令记录，目前有几种可能。

1. 中枢已经取得目标 Thread Dataset，成功时直接下发 Dataset，没有请求扫描；
2. 中枢仍先扫描，但只请求一次，或者第一次为空后改用已知 Dataset，没有触发第二次空缓存；
3. 请求发生时终端扫描缓存和射频状态不同，得到的是新的、未被消费的结果；
4. 成功场景是已有 Thread 网络上的 Multi-Admin，而不是恢复出厂后的首次 BLE-to-Thread 配网。

这些都是待验证分支。要确认 Echo Dot Max 是否会根据现场状态选择不同加网方式，至少需要一份成功日志，并检查：

```text
AddNOC
  -> 是否出现 ScanNetworks
  -> 是否直接添加 Thread Dataset
  -> ConnectNetwork
  -> Thread CHILD / SRP
  -> CASE
  -> CommissioningComplete
```

对照时还要记下设备是否恢复出厂、是否使用 Multi-Admin 临时码、中枢是否已有网络凭据，以及 App 有没有显示网络选择或 Network Key 页面。

### HomePod mini：直接提供目标 Thread 网络

HomePod mini 样本在 `AddNOC` 后直接进入 Dataset 添加/更新与 `ConnectNetwork`。终端随后断开 BLE、切换到 Thread、成为 Child、完成 SRP 和 CASE，最后收到 `CommissioningComplete`。

这说明在该次配网中，HomePod mini 对应的 Commissioner 已经知道要让终端加入哪张 Thread 网络，不需要先从终端取得扫描列表。

同一份日志后面还出现了第二个 Matter Fabric，但没有再次下发 Thread Dataset。这也说明：

```text
增加 Matter Fabric
    !=
重新加入一张 Thread 网络
```

一个已经在线的设备可以在同一张 Thread Mesh 上承载多个 Matter Fabric 的 CASE 会话。

### Google Nest Hub Max 2：失败重试与扫描问题是两回事

Google Nest Hub Max 2 样本包含两次尝试。

第一次已经建立 PASE，并完成了部分凭据流程；随后 Commissioner 主动把 Fail-safe 调整为 1 秒，设备在一秒后按协议清理本次未完成状态。原来的长 Fail-safe 尚未自然耗尽，因此这不能归因于设备本地超时，也与 Thread 扫描崩溃不同。

第二次尝试继续完成 `AddNOC`，随后直接下发 Thread Dataset 并连接。设备成为 Child、完成 SRP、CASE、Read/ReportData 和 `CommissioningComplete`。

日志在成功后只覆盖了较短时间，没有看到新的 `SubscribeRequest`。这只能说明“观察窗口内没有看到订阅”，不能写成“Google Nest Hub Max 2 永远不会订阅”或“终端一定离线”。

### SmartThings Hub V3：直接下发 Dataset，并在收尾前建立订阅

SmartThings Hub V3 样本也没有请求终端扫描 Thread 网络。它在 `AddNOC` 成功后先执行多次属性读取，并把 Fail-safe 从最初的 240 秒延长到 270 秒，随后直接下发 Thread Dataset，再执行 `ConnectNetwork`。

终端之后按下面的顺序完成切换：

```text
BLE 断开
  -> 切换到 Thread Radio
  -> Thread Role: CHILD
  -> SRP update succeeded
  -> CASE Session established
  -> SubscribeRequest
  -> 初始 ReportData
  -> SubscribeResponse
  -> CommissioningComplete
  -> Fabric commit / Fail-safe disarm
```

这份日志的一个特点是，SmartThings Hub V3 在发送 `CommissioningComplete` 前已经建立首个订阅。配网提交后，中枢还继续执行多次 Read、Write 和新的 Subscribe，说明终端不仅加入 Thread Mesh，也已经进入 Matter 业务交互阶段。

它进一步缩小了 Echo Dot Max 故障的范围：同一终端能够正常完成 PASE、证书、Dataset 保存、Thread Attach、CASE、订阅与 Fabric commit；崩溃集中在 Echo Dot Max 实测触发的扫描响应路径。

这些顺序只代表本次 SmartThings Hub V3 与当时软件组合，不能外推为该型号所有版本都必然在 `CommissioningComplete` 前订阅。

## 为什么同一标准允许这些差异？

Matter 规定互操作命令、数据模型和安全结果，但 Commissioner 仍然需要做策略选择。

### 1. 中枢是否已经持有 Thread 凭据

如果中枢及其配套服务管理着自己的 Border Router 和 Thread credential store，就可能已经知道目标 Dataset，可以直接下发。

如果中枢面对多张 Thread 网络、跨厂商 Border Router，或者凭据选择尚未完成，就可能先查询终端能看到哪些网络。

### 2. Commissioner 与 Border Router 是否在同一体系

Commissioner 和 Border Router 即使装在同一台中枢里，也属于不同角色。它们之间怎样同步网络状态和凭据，是具体中枢及配套软件实现的一部分。

跨平台或多 Border Router 家庭里，网络名称相同也不代表 Dataset 相同。Commissioner 需要避免把旧凭据或另一张同名网络的凭据发给设备。

### 3. 中枢怎样处理空结果和重试

一次扫描可能因为射频时序、环境、缓存状态或信道覆盖返回空结果。Commissioner 可以重试、延迟、换用已知 Dataset，或者让用户重新选择。

无论控制器怎样重试，设备都应该返回新结果、可重复读取的缓存或明确的错误状态。

### 4. 设备平台是否能同时运行 BLE 与 Thread Radio

部分芯片使用同一套射频资源承载 BLE 和 IEEE 802.15.4，无法在 BLE 配网会话期间直接执行完整 Thread 扫描。

一种常见实现是：

```text
启动 BLE 前先扫描 Thread
    -> 缓存扫描结果
    -> 开启 BLE 配网
    -> 收到 ScanNetworks 时返回缓存
```

这可以满足单射频约束，但缓存必须支持正确的所有权、重复读取、失效和空结果语义。

## 重复扫描怎样触发缓存问题

在某个单射频嵌入式平台上，启动扫描结果被保存在一个全局、带游标的 iterator 中。产品自己的工厂检查先通过 `Next()` 读完这个 iterator，Matter Network Commissioning 随后又复用同一个对象。

状态变化可以抽象为：

```text
启动扫描完成：总数=N，游标=0
    -> 产品逻辑读完：总数=N，游标=N
    -> 第一次 ScanNetworks：按总数分配，但 Next 已无数据
    -> 响应结束释放缓存：总数=0
    -> 第二次 ScanNetworks：进入零结果路径
```

如果空结果编码又把“0 个元素”直接传给 heap allocation，而底层把零长度返回的空指针当成致命 OOM，就可能形成：

```text
重复 ScanNetworks
  -> 空扫描结果
  -> 零长度内存申请
  -> 被错误识别为内存耗尽
  -> 主动 abort / 系统重启
```

在这种情况下，分配失败来自零长度请求。即使加大堆空间，同样的输入仍可能触发原来的处理分支。需要检查下面三个位置。

1. 扫描缓存应是不可变快照，或为每个消费者创建独立 iterator；
2. 一个消费者的 `Next()` 和 `Release()` 不能影响另一个请求；
3. 零结果必须编码成合法空数组，零长度 allocation 不能被当成真实 OOM。

这个案例也解释了为什么 HomePod mini、Google Nest Hub Max 2、SmartThings Hub V3 当前样本成功，而 Echo Dot Max 当前失败样本崩溃：前三台中枢没有让终端进入扫描缓存响应路径，Echo Dot Max 失败样本中的连续扫描恰好把潜伏问题暴露出来。Echo Dot Max 的成功现象仍需单独日志确认其实际路径。

不能因此得出“只需要兼容 Echo Dot Max”。任何未来使用重复扫描的 Commissioner 都可能触发相同问题。

## 从终端日志查配网进度

```text
BLE connected
  -> PBKDFParam / PASE_Pake
  -> ArmFailSafe
  -> Attestation / CSR
  -> AddTrustedRootCertificate / AddNOC
  -> ScanNetworks 或 Dataset 添加
  -> ConnectNetwork
  -> BLE-to-Thread handoff
  -> Thread role CHILD / ROUTER
  -> SRP
  -> CASE
  -> CommissioningComplete
  -> Subscribe / ReportData
```

可以用下面的判断表快速定位。

| 最后证据 | 当前能证明什么 | 下一步重点 |
|---|---|---|
| BLE 已连接，没有 PBKDF/PASE | 只到 BLE/BTP 边界 | 手机/中枢 MatterSupport、BTP 和 PASE 日志 |
| PASE 完成，没有 `AddNOC` | 临时安全会话正常 | Attestation、CSR、证书和 Commissioner 策略 |
| `AddNOC` 成功，没有网络动作 | pending Fabric 已创建 | Network Commissioning 命令和 Commissioner 日志 |
| 收到 Dataset，没有 Child | 设备拿到网络参数但 Attach 失败 | 信道、网络身份、Parent 可达性、射频 |
| Child/SRP 成功，没有 CASE | Thread 已在线，Matter 长期会话未建立 | Controller、Border Router、DNS-SD 和 CASE |
| CASE 成功，没有 `CommissioningComplete` | Fabric 仍可能被 Fail-safe 回滚 | Commissioner 收尾和超时原因 |
| `CommissioningComplete` 成功，没有订阅 | 配网已完成，尚未确认 App 状态能否更新 | Controller Subscribe、ReportData 和中枢 App |

## 兼容性测试

只用一台中枢跑通一次配网，通常测不到命令重试和执行顺序变化。下面几组输入需要单独覆盖。

### 扫描响应

- 零个、一个、多个可见 Thread 网络；
- 单次扫描、连续两次、连续三次扫描；
- 扫描完成前请求、扫描刚完成、缓存过期后请求；
- 两个消费者读取同一份扫描快照；
- 第一个响应释放后，第二个请求仍能正常读取；
- 空结果返回合法响应，不触发零长度 allocation fatal。

### Dataset 与连接

- Commissioner 不扫描，直接下发 Dataset；
- 先扫描，再下发 Dataset；
- 下发同一 Dataset、更新 Dataset、错误 Dataset；
- BLE 与 Thread 共享射频时的安全切换；
- `ConnectNetwork` 失败后重试和 Fail-safe 回滚。

### 配网完成后的重启与订阅测试

- `AddNOC` 后继续完成 Thread Attach；
- Thread Child 后完成 SRP 和 CASE；
- `CommissioningComplete` 后 Fabric 真正持久化；
- 重启后能够恢复 Fabric 和 Thread 网络；
- Controller 建立 Subscribe，设备按业务变化发送 ReportData；
- Echo Dot Max、HomePod mini、Google Nest Hub Max 2、SmartThings Hub V3 各自至少完成一次首次配网和一次失败恢复。

## 哪些结论不能只靠设备 UART？

设备日志能证明自己收到了什么、执行到哪一步、是否 Attach、是否建立 CASE。它通常不能单独证明：

- Commissioner 为什么选择扫描或立即重试；
- App 为什么显示某个页面；
- Border Router 是否拥有正确或最新的 Thread 凭据；
- 消息只打印长度时，具体 Cluster/Command Path 一定是什么；
- 没有看到 `SubscribeRequest` 是对端从未发送，还是抓取窗口太短；
- Thread Child 是否已经等价于中枢 App 在线。

要确认这些问题，还需要 Controller/App 日志、Border Router 日志或 BLE/Thread/IP 抓包。设备侧“没有观察到”不能直接改写成“对端没有发送”。

## 日志脱敏不要只删设备地址

Matter 和 Thread debug 日志可能包含比地址更敏感的内容。公开文章、工单和聊天记录至少应检查：

- Setup Passcode、二维码和手动配对码；
- DAC 私钥、证书原文和认证数据；
- Thread Network Key、PSKc 和完整 Operational Dataset；
- Fabric ID、Node ID、Compressed Fabric ID；
- 网络名称、Extended PAN ID、MAC/IP 地址；
- 内部产品型号、版本、提交号、构建地址和源码路径。

## 比较两种调用顺序

把四份日志对齐到同一条命令之后，可以看到以下分支。Echo Dot Max 的失败样本在终端崩溃处中断，后半段没有执行完。

```text
Echo Dot Max 当前失败样本
    -> 先请求终端扫描 Thread 网络
    -> 终端通过 BLE/PASE 返回扫描结果

HomePod mini / Google Nest Hub Max 2 / SmartThings Hub V3 当前样本
    -> 中枢侧已经知道目标 Thread Dataset
    -> 直接下发 Dataset 并 ConnectNetwork
```

回归测试要让同一版固件走完两条路径，尤其要覆盖扫描结果为空、重复请求、射频切换和 Fail-safe 回滚。记录时可以按下面的次序对齐事件。

```text
是谁发起命令
  -> 设备在哪个承载上收到
  -> Thread 网络信息从哪里来
  -> 设备是否真正 Attach
  -> CASE 与 CommissioningComplete 是否闭环
  -> 配网后 Controller 是否建立订阅
```

Echo Dot Max 也成功配过网，但那次没有留下从 `AddNOC` 开始的完整命令序列。成功时是否也发生过扫描和重试，目前还不能确定。

## 延伸阅读

- [Matter over Thread 与 Zigbee 的入网流程对照](/posts/matter-over-thread-zigbee-commissioning-comparison/)
- [Alexa 配网时提示输入 Thread Network Key 的排查方法](/posts/alexa-thread-network-key-prompt-analysis/)
- [Apple Home 配网日志中的两个 Matter Fabric](/posts/apple-home-dual-fabric-commissioning-log-analysis/)
- [Matter、Thread 和 Zigbee 在协议栈中的位置](/posts/matter-thread-zigbee-layers/)
