---
title: Matter 二次配网中的 DNS-SD 发现与 BCM、ECM 窗口
description: 已联网的配件可以通过 IP 加入另一个 Fabric。新控制器如何找到它、该输入哪个配网码，取决于配网窗口的类型。
date: 2026-08-19 10:00:00
categories:
  - 无线协议
tags:
  - Matter
  - Thread
  - Commissioning
  - Multi-Admin
  - DNS-SD
  - Bluetooth LE
---

已经接入 Thread 的 Matter 设备，可以留在原来的网络里，再加入另一个 Fabric。配网窗口打开后，新控制器通过 DNS-SD 找到设备，在现有 IP 网络上建立 PASE。即使扫的是机身二维码，也可以走这条路径。

这时该用机身上的原配网码，还是原管理员临时生成的新码，取决于设备开的是 Basic 还是 Enhanced 窗口。

<!-- more -->

## 首次配网和二次配网的区别

下表比较三种常见情形。二次配网指已经加入至少一个 Fabric、仍在 IP 网络上的设备添加新管理员。网络恢复、厂商私有 BLE OTA、产测和维护服务另有各自的广播行为。

| 场景 | 发现与连接通道 | 配对凭据 | 结果 |
|---|---|---|---|
| Factory-new 首次配网 | 常见 Thread 设备使用 BLE；也取决于设备支持能力 | 机身原二维码或手动码 | 加入首个 Fabric，必要时获得 Thread Dataset |
| 已配网设备打开 Basic 窗口 | 现有 IP 网络上的 DNS-SD | 机身原二维码或手动码 | 新增一个 Fabric，通常保持原 operational network |
| 现有管理员打开 Enhanced 窗口 | 现有 IP 网络上的 DNS-SD | 新生成的临时码 | 新增一个 Fabric，通常保持原 operational network |

Matter Core 还定义了 Standard、User-Intent、Custom 等产品交互流程。看具体产品时，除了用户怎样触发配网，还得查它采用的发现方式和开窗方法。

## 发现方式与配网码来源

### 控制器怎样找到设备

Matter Commissionable Node Discovery 可以使用多种技术：

- Bluetooth LE；
- 已有 IP 网络上的 DNS-SD；
- 支持时还可能使用 Wi-Fi Public Action Frame、NFC 等机制。

这些机制回答的是：

```text
待配网设备在哪里？
怎样从多个候选设备中找到目标？
建立 PASE 前，Commissioner 应连接哪个地址和端口？
```

### 配网窗口接受哪种配网码

```text
新 Commissioner 应使用原始固定 Passcode，
还是使用现有管理员刚生成的临时 Passcode？
```

| 方法 | 全称 | Passcode 来源 | DNS-SD 中的 Commissioning Mode |
|---|---|---|---:|
| BCM | Basic Commissioning Method | Commissionee 原始 Onboarding Material | `CM=1` |
| ECM | Enhanced Commissioning Method | 当前管理员生成的随机临时 Passcode | `CM=2` |

只看发现方式，很容易误以为它和窗口类型有固定的对应关系，比如下面这两组。

```text
BLE = BCM
DNS-SD = ECM
```

这两组等式都不成立。看抓包时可以分别记下发现路径和凭据来源。

```text
BLE / DNS-SD：发现和建立 commissioning channel 的方式
BCM / ECM：配网窗口和 Passcode 的方法
```

## 新设备通过 BLE 配网

一台刚恢复出厂的 Matter over Thread 设备还没有 Thread Dataset，也没有可用的 operational IP 路径。对于这类产品，BLE 是很自然的临时 commissioning channel：

```text
手机扫描二维码
  ↓
解析 Discriminator 和 Setup Passcode
  ↓
发现并连接 BLE Commissionable Advertising
  ↓
CHIPoBLE / BTP
  ↓
PASE
  ↓
设备证明、CSR、AddNOC
  ↓
写入 Thread Dataset 并连接 Thread
  ↓
通过 operational IP 建立 CASE
  ↓
CommissioningComplete
```

这里 BLE 的职责是提供临时发现和传输通道。投入运行后，设备的长期身份来自 Fabric、Node ID、NOC 和 CASE，不来自 BLE MAC 地址。

如果设备已通过其他方式接入 IP 网络，首次 Matter 配网也可以直接从 DNS-SD 发现开始。

## 已配网设备打开 Basic 窗口

设备已经拥有 Fabric，并且已经位于 operational Thread/IP 网络上。此时如果产品通过按键、菜单或其他本地动作打开 Basic Commissioning Window，典型流程变成：

```text
用户在设备上触发 Basic 开窗动作
  ↓
设备在现有 IP 网络注册 _matterc._udp
  ↓
DNS-SD TXT 记录表明 CM=1
  ↓
新生态扫描机身原二维码
  ↓
按 Discriminator 匹配 DNS-SD 结果
  ↓
通过 IPv6/UDP 建立 PASE
  ↓
Attestation、CSR、AddNOC
  ↓
新增第二个 Fabric
  ↓
CASE、CommissioningComplete
```

按哪个键、按多久、灯怎么闪，由产品决定。按 Matter 对已配网设备的要求，再次发布配网请求时，应在运行网络上使用 DNS-SD，普通 BLE 配网广播不应重新开启。

从凭据角度看，`CM=1` 表示新 Commissioner 使用 Commissionee 提供的 Passcode，例如设备标签、包装或屏幕上的原始 Onboarding Material。扫描原二维码并不意味着后续必须走 BLE。

### 规范中的 BCM 与物理按键要区分

Matter Core Specification 的 Administrator Assisted BCM 给出的规范流程，是当前管理员通过 CASE 发送 `OpenBasicCommissioningWindow`。一些产品和生态还提供物理动作直接打开 Basic 窗口，让用户复用原始二维码。

BCM 对 Node 和 Administrator/Commissioner 是可选方法，因此不能假设每款设备和每个生态都支持原二维码二次配网。

因此，描述具体产品时应分别给出证据：

- “长按 N 秒”来自产品设计、说明书或 DCL pairing instruction；
- “打开 Basic Commissioning Window”来自设备实现；
- “已配网后使用 DNS-SD/IP”来自 Matter 规范；
- “使用原始二维码”来自 BCM/`CM=1` 的凭据语义。

不能把四项合并后，误写成 Matter 规范强制所有设备“长按固定秒数”。

## 现有管理员打开 Enhanced 窗口

通过 Multi-Admin 分享设备时，现有管理员可以按 ECM 流程生成新的临时配网码。

```text
用户在生态 A 中选择“共享 Matter 设备”
  ↓
生态 A 的 Administrator 通过 CASE 访问设备
  ↓
发送 OpenCommissioningWindow
  ↓
生成随机临时 Passcode 和对应 PAKE Verifier
  ↓
设备发布 _matterc._udp，CM=2
  ↓
生态 A 向用户展示临时二维码或 11 位配对码
  ↓
生态 B 使用临时码通过 IP 建立 PASE
  ↓
AddNOC，加入生态 B 的 Fabric
```

ECM 的几个关键点是：

- Node 和 Commissioner/Administrator 必须实现 ECM；
- 使用新的随机 Passcode，不复用设备机身固定 Passcode；
- 临时 Passcode 有明确的窗口生命周期；
- 当前管理员先通过已有 CASE 会话授权开窗；
- 新管理员仍然使用 DNS-SD/IP 发现设备并完成后续 commissioning。

## DNS-SD 具体发布什么

已配网设备打开 commissioning window 后，发布的是 Matter Commissionable Node Discovery 服务：

```text
_matterc._udp
```

DNS-SD 常见记录包括：

| DNS 记录 | 提供的信息 | 用途 |
|---|---|---|
| PTR | `_matterc._udp` 下有哪些服务实例 | 枚举可配网设备 |
| SRV | 目标主机名和 Matter 端口 | 告诉 Commissioner 连接哪里 |
| AAAA | 设备 IPv6 地址 | 建立实际 IP 通信 |
| TXT | Discriminator、Commissioning Mode、VID/PID 等 | 匹配二维码并判断开窗类型 |
| Subtype PTR | 按 Discriminator、Vendor ID、Device Type 等筛选 | 减少无关候选设备 |

一组抽象后的记录可能类似：

```text
PTR  _matterc._udp.local
     → <temporary-instance>._matterc._udp.local

SRV  <temporary-instance>._matterc._udp.local
     → <device-host>:<matter-port>

AAAA <device-host>
     → <device-ipv6-address>

TXT  D=<discriminator>
     CM=1
     VP=<vendor-id>+<product-id>
     DT=<device-type>
```

这些都是发现信息。DNS-SD 不应携带：

- Matter Setup Passcode；
- Thread Network Key 或完整 Operational Dataset；
- Fabric Root Key、NOC 私钥或 CASE 会话密钥；
- 传感器实时状态或其他业务数据。

二维码提供 Passcode 和用于匹配的 Discriminator，DNS-SD 提供地址、端口和公开发现元数据。两者组合后，Commissioner 才能找到正确设备并建立 PASE。

## Thread 设备为什么需要 Border Router 代理

Wi-Fi 和以太网设备可以在局域网直接使用 mDNS。若把局域网上的大量组播原样转入低功耗 Thread Mesh，会占用无线带宽，也会增加电池设备的负担。Thread 通常通过下面的路径发布服务。

```text
Thread 设备
  │ 使用 SRP 注册服务
  ▼
Thread Service Registry
  │ 通常由 Thread Border Router 提供
  ▼
Advertising Proxy
  │ 在相邻 Wi-Fi / Ethernet LAN 发布 DNS-SD
  ▼
手机或新生态的 Commissioner
```

这里要分清三个角色：

| 角色 | 职责 |
|---|---|
| Matter 设备 | 拥有并注册 `_matterc._udp` 服务 |
| Thread Border Router | 路由 IPv6，并代理 Thread 侧 DNS-SD 服务 |
| 新 Commissioner | 查询服务、匹配二维码并发起 PASE |

边界路由器的代理通常一直在运行。设备一开窗，局域网里多出来的是 `_matterc._udp` 这条可配网服务记录。

Border Router 也不会因此把原 Fabric 的 NOC、密钥或权限交给新生态。它只解决 IP 路由和服务发现，新 Fabric 的信任关系仍由 PASE、设备证明、Operational Credentials 和 `AddNOC` 建立。

## 扫码后的手机会不会先等 BLE 超时

二维码只是一份 Onboarding Payload。扫码后，Commissioner 获得 Passcode、Discriminator、VID/PID 等信息，用于寻找正确设备和建立 PASE。

Matter 规范要求 Commissioner 支持 DNS-SD commissioning discovery，不应因为二维码中的初始 discovery capability 就忽略 DNS-SD。具体生态可能：

- 同时观察 BLE 和 DNS-SD；
- 根据上下文选择发现方式；
- 把流程交给手机系统服务或家庭 Hub；
- 使用不同的扫描超时、缓存和重试策略。

这些调度细节属于生态实现。对于一个已经关闭 BLE、最终又成功加入第二个 Fabric 的设备，能够确定的是实际 device-facing commissioning channel 使用了 IP；不能仅凭成功结果反推出手机一定经历过“BLE 超时后再回退 DNS-SD”。

## 为什么新增 Fabric 通常不需要更换 Thread 网络

Thread operational network 与 Matter Fabric 是不同层次：

```text
Thread Dataset
→ 解决设备如何接入低功耗 IPv6 Mesh

Matter Fabric / NOC
→ 解决设备属于哪个管理和信任域
```

设备已经连接到可达的 Thread 网络时，第二个 Commissioner 可以经由现有 Border Router 访问设备，并给它安装新的 Fabric credentials。结果可能是：

```text
一张 Thread 网络
  ├── Fabric A
  ├── Fabric B
  └── Fabric C
```

几个生态可以共用一条 IPv6 路径，各个 Fabric 仍有独立的 NOC、Node ID、ACL 和 CASE 会话。边界路由器负责转发报文，单凭路由权限无法解密这些应用消息。

## 从日志和抓包核对配网路径

### 设备侧

设备日志可以重点观察：

```text
Commissioning window opened
DNS-SD / _matterc._udp registration
PASE PBKDFParam / Pake1 / Pake2 / Pake3
ArmFailSafe
AttestationRequest
CSRRequest
AddTrustedRootCertificate
AddNOC
CASE Sigma
CommissioningComplete
Fabric committed
```

设备上如果记录了 IP 端点的 PASE 交互，就能确认设备侧实际走了 IP。要知道手机有没有同时启动 BLE 扫描，还得查手机侧日志。只看设备 UART 里缺少 BLE 连接事件，无法还原手机做过的全部尝试。

### 局域网侧

在支持相应工具的电脑上，可以观察 commissionable service：

```bash
dns-sd -B _matterc._udp local
```

Linux 常见工具：

```bash
avahi-browse -rt _matterc._udp
```

Wireshark 可以从这些方向筛选：

```text
mdns
dns
udp.port == 5353
```

Thread 侧通常使用 SRP 和单播 DNS，边界路由器的 Advertising Proxy 在相邻局域网上处理 mDNS。因此，同一次服务发现，在 Thread 空口和 Wi-Fi 侧看到的报文可能不同。

### 成功判据

看到 `_matterc._udp`，说明发现服务有了结果。即使 `AddNOC` 已经成功，新 Fabric 的凭据也还在等待提交。对照下面的顺序继续查，尤其要看重启后能否用新身份读写设备。

```text
PASE完成
→ Attestation/CSR完成
→ AddNOC成功
→ operational CASE建立
→ CommissioningComplete成功
→ Fabric提交并在重启后仍存在
→ 新生态建立订阅或正常读写
```

## 规范和实现参考

可以从 [Connectivity Standards Alliance 规范下载页面](https://csa-iot.org/developer-resource/specifications-download-request/)获取 Matter Core Specification。以 Matter 1.5 为例，相关章节主要是：

| 章节 | 内容 |
|---|---|
| §4.3.1 | Commissionable Node Discovery，定义 `_matterc._udp`、TXT 字段和 `CM` |
| §5.4.2.1 | 多种 discovery technology 的 announcement |
| §5.4.2.2 | 已配网节点只通过 operational network 上的 DNS-SD 发布 commissioning request |
| §5.4.2.7 | Existing IP-bearing Network，以及 Thread SRP/Advertising Proxy |
| §5.4.3 | Commissioner 怎样执行 discovery |
| §5.5 | PASE、Attestation、AddNOC、CASE、CommissioningComplete 主流程 |
| §5.6.2 | Basic Commissioning Method，原 Onboarding Payload 与 IP discovery |
| §5.6.3 | Enhanced Commissioning Method，临时 Passcode 与 DNS-SD |

生态实现参考还可以阅读：

- [Google：Commissionable and Operational Discovery](https://developers.home.google.com/matter/primer/commissionable-and-operational-discovery)
- [Amazon：Best Practices to Commission Matter Devices with Alexa](https://developer.amazon.com/docs/alexaplus/smarthome/best-practices-commission-matter.html)

Google 的说明特别解释了 Thread 设备如何通过 SRP 和 Border Router Advertising Proxy 对外提供 DNS-SD；Amazon 的说明则把 BCM 原始二维码、ECM 临时码和 `CM=1`/`CM=2` 的用户路径进行了对照。

## 复查一次二次配网

在设备日志里查到 AddNOC 后，继续找 CASE、`CommissioningComplete` 和 Fabric 提交记录。若还要验证控制器能否持续获取状态，就再查订阅和实际的属性报告。下面三个问题可以用来整理同一次操作的记录。

```text
怎样找到设备？
→ BLE、DNS-SD、其他 discovery technology

使用什么临时信任凭据？
→ BCM 原始 Passcode，或 ECM 临时 Passcode

最终建立什么长期关系？
→ AddNOC，把设备加入一个新的 Matter Fabric
```

回到已联网的 Thread 配件，按键开窗后可以直接查局域网里有没有新增 `_matterc._udp` 记录。记下其中的 `CM` 值、主机和端口，再对照新控制器使用的配网码和发起 PASE 的目的地址，就能看出这次配网走了哪条路径。
