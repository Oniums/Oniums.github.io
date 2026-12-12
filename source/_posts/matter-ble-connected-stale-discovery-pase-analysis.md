---
title: Matter 配网中的旧 DNS-SD 记录与 PASE 重传
date: 2026-09-10 00:00:00
updated: 2026-09-10 00:00:00
categories:
  - 问题排查
tags:
  - Matter
  - Thread
  - Apple Home
  - BLE
  - DNS-SD
  - PASE
  - 日志
description: 配件已连上蓝牙，iPhone 却还在向旧 Thread 地址重发 PASE 请求。对照双端日志，可以追到恢复出厂前的服务撤销过程。
---

配件恢复出厂后立即重新添加到 Apple Home，串口最后一条记录是“BLE connected”。家庭 App 等了一阵，提示无法添加配件。

翻到 iPhone 的日志才发现，手机已经连上蓝牙，也找到了 Matter 服务，但当时正在重试的 PASE 请求走的是 UDP，目的地址是配件恢复出厂前用过的 Thread 地址。

<!-- more -->

下面的时间都以本次发现开始为零点，地址和服务实例用占位符表示。日志能还原这次失败的经过，文末提出的改法还需要实机验证。

## BLE 连接建立后还缺哪一步

Matter over Thread 的首次配网常见于 BLE，但“扫描二维码”“建立 BLE 连接”和“通过 BLE 完成配网”是三个不同的动作。

| 阶段 | 日志里能看到什么 | 接下来查什么 |
|---|---|---|
| BLE GAP 连接 | 手机与设备建立蓝牙链路 | 是否开始发现服务 |
| ATT/GATT | MTU 协商、服务与特征发现 | 手机有没有订阅返回通道、写入数据 |
| CHIPoBLE / BTP | 通过 GATT 协商传输能力，处理分片 | 有没有在这条通道上发起 PASE |
| PASE | 根据配网凭据建立安全会话 | 设备证明、Fabric 配置和网络配置是否继续 |
| 后续配网 | 写入凭据，按需配置网络 | 运行会话与 `CommissioningComplete` 的结果 |

在 Matter BLE 通道里，手机通过 C1 向设备写入，设备通过 C2 indication 返回；BTP 能力协商与相应订阅完成后，才具备继续承载 Matter 消息的传输条件。可结合公开的 [BLEEndPoint 实现](https://github.com/project-chip/connectedhomeip/blob/master/src/ble/BLEEndPoint.cpp) 阅读这些边界。

手机日志中，发起连接的是 `com.apple.homed`，远端 MTU 为 247。服务 `0xFFF6` 和对应特征都发现成功，往后却找不到本轮在 BLE 上建立 BTP 和 PASE 的记录。

单看这一段，可能只是日志没记全。同一时段的 UDP 重传记录给了另一条线索。

## 手机为什么还在访问旧地址

PASE 不只支持 BLE，也可以运行在 IP 网络上。已联网设备开放配网窗口、加入另一个 Fabric 时，就可以通过已有 IP 网络完成配网。

本次控制器同时启动了两种发现：

```text
开始添加配件
    ├─ BLE 扫描、连接、服务发现
    └─ DNS-SD 查找局域网中的可配网设备
```

网络发现先返回了一条与 discriminator 匹配的记录，手机随即向记录中的地址启动 UDP PASE。几秒后 BLE 才完成准备。

从交换编号和重传内容看，手机发出的是实际的 PASE 请求。边界路由器负责在 IP 网络之间转发，发起会话的是手机上的控制器。

公开的 [SetUpCodePairer 实现](https://github.com/project-chip/connectedhomeip/blob/master/src/controller/SetUpCodePairer.cpp) 提供了与日志一致的机制解释：存在进行中的 PASE 时，`ConnectToDiscoveredDevice()` 会等待当前尝试结束；后发现的 BLE 可以进入候选队首，但不会立即抢占当前 UDP 尝试。

这段公开代码能解释观察到的时序。Apple 私有实现的具体版本，以及其他控制器如何选择候选路径，仍需分别核实。

## 配网窗口开放时发布了哪些记录

设备还在 Thread 网络中时，假定主机名为 `device-host.local`，地址记为 `OLD_THREAD_IP`。开窗后，控制器可以从下面这组 DNS-SD 记录中找到设备、端口和配网参数。

| 记录 | 作用 | 脱敏示意 |
|---|---|---|
| PTR 与子类型索引 | 查找可配网服务实例 | `_matterc._udp`，按 discriminator 筛选 |
| SRV | 服务对应的主机和端口 | `device-host.local:5540` |
| AAAA | 主机对应的 IPv6 | `OLD_THREAD_IP` |
| TXT | 设备提示、配网状态、通信参数 | `VP`、`D`、`CM`、`SII`、`SAI`、`SAT` 等 |

其中，`VP` 是厂商和产品 ID，`D` 是 discriminator，`CM` 表示配网模式，`SII/SAI/SAT` 是可靠消息重传所需的相关参数；还可能包含轮换标识 `RI` 和配对提示 `PH`。

开窗时，原有主机名和 IPv6 地址可以继续使用，新增或更新的是配网服务及其描述。记录中不含 Thread Network Key、Operational Dataset 或明文配网码。

Thread 终端通常通过 SRP 注册服务，再由边界路由器的广告代理向 Wi-Fi 或以太网侧发布。这里是本地服务发现，不是把设备信息发给互联网公共 DNS。[OpenThread 服务发现说明](https://openthread.io/codelabs/openthread-border-router)

## 按时间分开同一份诊断包中的多轮操作

同一份 sysdiagnose 里包含多轮操作。前两轮已有 `CommissioningComplete errorCode=0` 和家庭侧完成事件；真正的失败发生在后来的恢复出厂与立即重新添加。

以下以新一轮手机发现启动为 `T=0`，时间做了取整：

| 相对时间 | 观察到的事件 |
|---|---|
| T−14 秒左右 | 同一次长按达到 5 秒，设备在已配网状态下开放 DNS-SD-only 配网窗口，SRP 更新成功 |
| T−13 秒左右 | 设备收到远端删除一个 Fabric 的请求 |
| T−9 秒左右 | 持续长按达到 10 秒，安排恢复出厂 |
| T−7 秒左右 | 删除最后一个 Fabric 时，同一个配网服务又被发布，随后 SRP 更新成功 |
| T−4 秒左右 | 擦除 Thread 信息并重启；启动状态显示无 Fabric、无 Thread 配置、未附着 |
| T+0 秒 | 手机 DNS-SD 返回同一个配网服务和旧地址，立即发送 UDP `PBKDFParamRequest` |
| T+2～4 秒 | BLE 建链、MTU 协商、Matter 服务发现成功 |
| T+5、26、64 秒左右 | 同一 Exchange ID、同一 Message Counter 的 UDP PASE 请求重传 |
| T+102 秒左右 | 家庭显示无法添加，配网任务以超时／取消结束 |

下面这些字段能把两端的消息对应到同一轮尝试。

1. 手机解析到的服务实例与设备重置前发布的实例一致；
2. 解析出的 IPv6 是设备重置前使用的地址；
3. 后续重传属于同一个 PASE 交换，而不是另一条旧订阅或 OTA 会话；
4. BLE 就绪以后，旧 UDP 交换仍在继续。

错误收尾阶段的 `Cancelled` 或“用户取消”标签，不足以证明用户主动取消；也不能单凭最终的 Timeout 判定最先到期的是哪个上层计时器。

## 旧记录可能留在哪一端

```text
设备服务状态
    │ SRP 注册、更新、撤销
    ▼
SRP 服务器与广告代理
    │ 在局域网发布或撤销发现记录
    ▼
手机 mDNSResponder 的解析与缓存
    │ 向调用方返回服务与地址
    ▼
手机配网任务保存的目标、重传参数与 PASE 状态
```

设备清空 Flash 时，SRP 服务器可能还没收到撤销请求。即使服务器已经删除记录，手机上的缓存仍可能有效。配网任务如果已经选定了目标地址，发现列表更新后，原来的 PASE 重试也可能继续。

这次手机解析器返回的 SRV、TXT、AAAA 都标记为 `expired: no`，说明解析器当时仍把记录视为有效。仅凭这个标记，无法判断设备是否在线，也分不清记录来自本地缓存还是刚收到的网络应答。

SRP 注册租约、mDNS 记录 TTL、设备本地配网窗口和 PASE 重试计时是不同概念。不能把“配网窗口十分钟”直接当作所有旧记录的保留时间。[SRP 租约与 TTL 接口说明](https://openthread.io/reference/group/api-srp)

因此，当前证据能确认“旧发现结果进入了本轮配网”，但不足以指定某一台 HomePod 或某一个缓存为唯一责任点。

## 恢复出厂前可以改什么

按键逻辑能减少意外开窗，服务撤销则负责清理已经发布的记录。两处时序都得看。

### 松手时再判断长按档位

例如一个产品把 5 秒定义为开窗、10 秒定义为恢复出厂，可以设计为：

- 按住期间到 5 秒，不立即开放配网窗口；
- 按住满 5 秒但不到 10 秒后释放，才执行开窗；
- 达到恢复出厂档位，则只执行恢复出厂，不在经过短档位时先开窗。

这减少了“为了恢复出厂，却先发布了一次配网公告”的机会。但它只约束这个按键入口，不能清理此前已有的记录，也不能防止其他回调重新发布服务。

这次日志里，删除最后一个 Fabric 时还触发了服务更新。只改按键逻辑，仍可能留下这条发布路径。

### 等待服务撤销结果

先查 SDK 的重置路径里是否已有撤销操作，以及它等到哪一步才重启。OpenThread 的两个接口尤其容易混淆。

- `otSrpClientClearHostAndServices()`：只清本地状态，不与服务器交互。
- `otSrpClientRemoveHostAndServices()`：发起撤销过程，结果由异步回调报告。

调用返回成功，只说明请求开始，不是远端已经清除记录的证明；也不能立即释放撤销过程中仍需使用的服务对象。[OpenThread SRP API 契约](https://openthread.io/reference/group/api-srp)

可审查的目标顺序是：

```text
锁定“准备恢复出厂”，阻止普通开窗和重新发布
    → 保留旧 Thread 网络与注册身份，发起服务撤销
    → 等待明确完成，或到达有界截止时间
    → 清理本地 Fabric／网络存储、停止协议栈、重启
```

落到代码里，还要逐一核对 Fabric 删除回调、服务刷新回调、Thread 停栈和各个重置入口的先后顺序。否则，刚撤销的服务可能被回调重新发布，等待应答的代码也可能阻塞处理应答的线程。

边界路由器的广告代理还需把撤销传播到局域网。mDNS 为失效记录定义了 TTL 为零的 goodbye，但接收方仍有缓存处理过程；设备无法凭一个 SRP 应答保证所有第三方控制器已忘记旧地址。[RFC 6762 §10.1](https://datatracker.ietf.org/doc/html/rfc6762#section-10.1)

断网或网关掉电时也必须允许恢复出厂完成，因此不能无限等待。超时应明确记录为“撤销未确认”，而不是当成清理成功。

## 这次排查留下的线索

我会优先查服务撤销的完成条件和超时处理，再用按键互斥减少多余的公告。设备停在 BLE connected 时，手机仍在向旧地址重传，现有记录还不足以把问题归到 BLE MTU、C3 或 PASE 超时参数上。

遇到相似现象，可以拿两端的日志核对这几项。

```text
发现了谁 → 选了哪条通道 → 发了哪个交换 → 收到了什么 → 何时回退或终止
```

离线解析这份统一日志时出现过解码警告。判断手机走了旧 IP 路径，靠的是配对实例、地址、交换编号和重传记录能与 UART 上的重置状态相互印证。

关于没有 Mac 时怎样取得可分析的材料，可接着阅读[日志获取指南](/posts/matter-apple-ios-homepod-log-capture-guide/)；关于已配网设备为何能走网络配网，可阅读[DNS-SD、BCM 与 ECM 的区别](/posts/matter-secondary-commissioning-bcm-ecm-dns-sd/)；BLE 层次见[连接与 GATT 基础](/posts/ble-gatt-connection-basics/)。
