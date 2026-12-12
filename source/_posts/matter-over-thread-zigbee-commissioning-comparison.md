---
title: Matter over Thread 与 Zigbee 的入网流程对照
description: 同样是添加一只门磁，Matter over Thread 和 Zigbee 在发现设备、分配凭据和接收状态更新时，走的是两套流程。
date: 2026-07-30 10:00:00
categories:
  - 无线协议
tags:
  - Matter
  - Thread
  - Zigbee
  - Commissioning
  - 入网
---

看配网日志时，Matter over Thread 设备已经连上蓝牙，后面却还会出现一次服务发现和安全会话建立。原因就在于两次通信走的路径不同。最初，手机借 BLE 把网络参数和运行凭据交给设备。等设备接入 Thread，控制器还要在 IP 网络上找到它，用刚装好的证书建立会话。

<!-- more -->

Zigbee 设备从扫描网络到接收应用命令，一直在同一套协议栈内通信。把两边日志按发生时间逐条对应，很容易把作用不同的步骤配成一对。下面按设备在每个阶段拿到了什么、接下来能做什么来比较。

## 两种首次入网流程

- Matter over Thread：恢复出厂的设备，通过常见的 Bluetooth LE 临时通道，加入已有 Thread 网络和 Matter Fabric；
- Zigbee：Factory New 设备，通过 Network Steering，加入采用集中式安全模型的 Zigbee 网络。

已联网的 Matter 设备还可以直接通过 IP 配网，已有管理员也能把设备加入另一个 Fabric。Zigbee 的 Rejoin、Touchlink、分布式安全网络，以及较新版本的 Zigbee Direct、动态密钥协商和批量配网，都有各自的流程。下面以首次添加电池门磁为例，一直看到 App 能收到开关门状态为止。

## 配网时谁在和谁通信

| 名词 | 先用一句人话理解 | 不要误解成 |
|---|---|---|
| Matter | 规定设备如何建立信任、描述功能和相互控制的标准 | 一种无线信号 |
| Thread | 面向低功耗设备的 IPv6 Mesh 网络 | 一套灯、门锁、传感器应用协议 |
| Matter over Thread | Matter 应用运行在 Thread 网络上的组合 | Matter 和 Thread 是同一个协议 |
| Zigbee | 从 Mesh 网络、安全到设备应用模型的一套协议体系 | Thread 的旧名称 |
| Commissioning | 把新设备安全登记进家庭系统的完整过程 | 只连上无线网络 |
| Commissioner | 给 Matter 新设备办理登记的一方，可能是手机或家庭中枢 | 必然就是 Border Router |
| Commissionee | 正在等待办理入网的 Matter 设备 | 一台特殊类型的硬件 |
| Thread Border Router | 在 Thread Mesh 与家庭 Wi-Fi、Ethernet 等 IP 网络之间转发数据 | Zigbee Coordinator 或协议翻译器 |
| Matter Fabric | 一组共享管理和信任关系的 Matter 节点 | 一张 Thread 网络或一个 Zigbee PAN |
| Zigbee Coordinator | 创建 Zigbee 网络的核心角色 | 所有 Zigbee Router |
| Zigbee Trust Center | 管理 Zigbee 设备准入和安全材料的角色 | 普通父节点 |

在实际产品里，一个家庭中枢可能同时承担 Matter Commissioner、Matter Controller 和 Thread Border Router；一个 Zigbee 网关也可能同时包含 Coordinator、Trust Center 和应用管理功能。

### 两套网络的连接关系

```text
Matter over Thread

手机或家庭中枢
  ├── Commissioner：办理入网
  ├── Controller：日常读取和控制
  └── 可能还包含 Thread Border Router
                         │
                         │ 在 Thread 与家庭 IP 网络间路由
                         ▼
                 Thread Mesh 中的门磁

Matter Fabric：
记录长期身份、管理关系和访问权限
```

```text
Zigbee

Zigbee 网关
  ├── Coordinator：创建网络
  ├── Trust Center：管理准入和安全
  └── 应用管理：识别门磁能力
             │
             ▼
      Router 或直接父节点
             │
             ▼
          Zigbee 门磁
```

协议栈的分层图见[Matter、Thread 和 Zigbee 在协议栈中的位置](/posts/matter-thread-zigbee-layers/)。

## 接入网络和取得控制权限

### Zigbee 的网络与应用

在本文讨论的经典集中式 Zigbee 网络里，设备从扫描网络开始，随后建立父子关系、获得网络地址和 Network Key，最后被网关识别出应用能力。

Zigbee 自己定义了：

- Mesh 网络怎样形成；
- 网络地址怎样使用；
- Trust Center 怎样管理安全准入；
- NWK、APS 层怎样保护通信；
- Endpoint、Cluster、Attribute 怎样表达设备功能。

### Thread 联网，Matter 管理设备身份

门磁需要一份 Thread 网络资料来接入 IPv6 Mesh，还需要一套 Matter 运行凭据来加入 Fabric。用户通常只操作一次，设备上却能分别查到这两组状态。

这种分工给控制器和边界路由器带来几个便利。

- Matter 身份不必绑定在某个父节点或某个临时 IPv6 路由位置上；
- 同一个 Matter Fabric 可以包含 Thread、Wi-Fi 和 Ethernet 设备；
- Thread Border Router 只需要路由 IP 数据，不必理解门磁、灯或门锁；
- Matter 可以在应用层统一身份、权限和数据模型。

调试时也得多关心几处状态。

- 网络凭据和 Matter 身份凭据要分别管理；
- 配网要跨越 Bluetooth LE、Thread、IPv6 和 Matter 安全会话；
- 控制器连上设备、设备接入 Thread 和应用能读到属性，分别需要不同的日志来确认。

## 允许配网的时间窗口

### Matter 设备开放配网窗口

恢复出厂后，设备通常会自动开放配网窗口（Commissioning Window），有些产品需要按键触发。在这里，门磁会发出 BLE 广播，附近的配网控制器（Commissioner）可以开始发现它。窗口有时限，能减少用户没有操作时的无效连接尝试。

### Zigbee 网络开放 Permit Join

Zigbee 网关通常先打开 Permit Join。Factory New 设备启动 Network Steering，在配置的信道集合中寻找允许加入的网络。

在 Permit Join 期间，设备可以提出加入申请。等它完成关联，再通过网络的安全准入，才具备正常通信的条件。

| 目的 | Matter over Thread | Zigbee |
|---|---|---|
| 设备准备配网 | Commissioning Window / Commissionable 广播 | Factory New + Network Steering |
| 网络侧允许新设备申请 | Commissioner 开始添加流程 | Permit Join |
| 最终准入 | 后续 PASE、Attestation、NOC 等 | Association、Trust Center 安全流程等 |

## Matter 扫码和 Zigbee 扫网

### 二维码里有什么

Matter 二维码和手动配对码提供初始配网信息（Onboarding Payload）。其中两项会直接影响后面的发现和会话建立。

- Discriminator：帮助从附近多个待配网设备中缩小目标；
- Setup Passcode：后面建立初始安全会话时使用的秘密。

二维码不含家庭 Thread 网络的 Dataset。手机扫码后，还要从附近的广播中找到目标设备，才能发起连接。

### 手机发现 Matter 设备的过程

```text
用户扫描二维码
  -> App 解析引导信息
  -> 手机扫描附近 Commissionable 广播
  -> 使用 Discriminator 等信息筛选目标
  -> 建立 Bluetooth LE 连接
```

此时 BLE 链路已经建立，后续的配网请求可以借这条链路传输。

### Zigbee 设备主动扫描网络

Network Steering 的扫描由待配网设备发起。

```text
设备扫描候选信道
  -> 发送 Beacon Request
  -> 接收周围网络的 Beacon
  -> 判断网络是否允许加入
  -> 比较候选网络和父节点
  -> 选择目标网络
```

收到 Beacon 后，Zigbee 设备知道附近有哪些网络可选，还要完成关联并取得可用的 Network Key。Matter 这边则是手机先从二维码得到筛选条件和配网码，再从广播里找到配件。

## BLE 连接之后的 PASE

BLE 提供了近距离传输通道。要通过这条通道传递家庭网络凭据，双方还得验证配网码并建立安全会话。

手机和设备会利用 Setup Passcode 建立一条本次 commissioning 使用的临时安全会话。Matter 把这一步称为 **PASE**，全称 Passcode Authenticated Session Establishment。

在 PASE 保护下，Commissioner 可以继续执行下面这些配网操作。

- 读取设备的 commissioning 能力；
- 启动 Fail-safe；
- 配置法规或时间相关信息；
- 请求设备认证材料；
- 写入 Matter 运行凭据；
- 配置 Thread 网络。

Fail-safe 给这轮配置设了期限。如果配网中途失败或超时，设备可以回滚尚未确认的变更。

### Zigbee 的初始信任

在 Zigbee 一侧，Association 用于建立网络成员关系和父子关系。初始 Link Key 或由 Install Code 派生的密钥负责安全引导。分析抓包时，要分别找关联和安全处理的记录。

| 问题 | Matter PASE | Zigbee 经典加入 |
|---|---|---|
| 是否建立临时安全会话 | 是 | 不按 PASE 方式建立 |
| 是否建立父子网络关系 | 否 | Association 负责 |
| 初始秘密来源 | Setup Passcode | 预配置 Link Key、Install Code 派生 Key等 |
| 是否用于长期日常单播 | 否 | 初始 Key 是否继续使用取决于安全策略 |

## Matter 怎样验证设备的产品身份

PASE 成功时，双方确认了对方也掌握配网码。至于设备本身，还要查下面几个问题。

- 设备是否由它声称的厂商制造；
- 设备是否持有对应的设备私钥；
- 产品身份和合规声明是否能形成可信链条；
- 当前响应是否来自一次旧通信的重放。

### Device Attestation 的验证过程

1. 每台设备有自己的设备证书和私钥；
2. 设备证书由上级产品认证机构签发；
3. Commissioner 信任更上层的根；
4. Commissioner 发送一次性随机挑战；
5. 设备使用私钥对本次挑战相关数据签名；
6. Commissioner 验证证书链、签名和产品声明。

这里用到的证书和声明可以按用途区分。

| 用途 | Matter 名称 |
|---|---|
| 设备证明证书 | Device Attestation Certificate，DAC |
| 签发设备证书的上级 | Product Attestation Intermediate，PAI |
| 信任链根 | Product Attestation Authority，PAA |
| 产品合规声明 | Certification Declaration，CD |

Commissioner 通常从自己的信任库中取得 PAA 根证书，用它来检查设备提交的证书链。

### 验证结果的适用范围

这次检查覆盖了设备证明材料和产品声明。下面这些问题还要另行验证。

- 固件永远没有漏洞；
- 设备运行环境没有被破坏；
- 用户一定应该授权这台设备进入家庭；
- 入网后的每一次业务操作都天然允许。

设备认证是准入证据之一，最终策略仍由 Commissioner 和生态决定。

### Zigbee 的准入策略

在这里比较的 Zigbee 3.x 集中式网络中，Trust Center 按设备信息和安全策略决定是否接纳设备。Install Code 可以提供设备独有的初始秘密，这个流程并不包含上面那套 Matter 证书链检查。具体项目要以目标 Zigbee Core、BDB 版本及安全策略为准。

## Thread Dataset 和 Matter NOC

Thread Active Operational Dataset 里有信道、网络标识、Mesh-Local Prefix 和网络安全材料。门磁靠这些参数找到目标 Thread 网络。分享日志时，要把里面的敏感信息去掉。

节点运行证书（Node Operational Certificate，NOC）记录的是设备在某个 Fabric 中的身份。一个设备可以留在同一张 Thread 网络上，同时持有多个 Fabric 的 NOC。

### Matter 长期身份怎样产生？

典型流程可以简化为：

```text
设备生成运行密钥对
  -> 设备提交 CSR
  -> Fabric 管理侧签发 NOC
  -> Commissioner 写入受信任根
  -> Commissioner 写入 NOC
  -> 建立 Node ID、Fabric 和初始管理关系
```

设备交给 Commissioner 的是证书签名请求（CSR），运行私钥留在设备内部。

在典型流程中，AddNOC 还会帮助建立初始管理员主体和访问控制关系。日后 Matter 的读取、写入、命令和订阅仍要经过访问控制判断，而不是“知道设备 IP 地址就可以任意操作”。

### Zigbee 用哪些材料？

Zigbee 里的网络寻址、加密和身份识别分别用到了下面几项。

| Zigbee 概念 | 主要作用 |
|---|---|
| EUI-64 | 设备长期标识 |
| 16 位短地址 | 当前网络中的运行地址 |
| Network Key | 保护 Zigbee NWK 层通信的网络共享密钥 |
| Trust Center Link Key | 设备与 Trust Center 之间的安全管理材料 |
| Install Code 派生 Key | 设备唯一的初始安全引导材料 |

同一网络里的设备共享 Network Key。短地址用来在当前网络中寻址，重新入网后可能会变化。两者都不适合用来长期识别某一台设备。

### 日志中容易混淆的凭据和标识

```text
Thread Dataset ≠ Matter NOC
Matter Fabric ≠ Thread Network
Matter Fabric ≠ Zigbee PAN
Matter NOC ≠ Zigbee Network Key
Matter Node ID ≠ Zigbee Short Address
Setup Passcode ≠ Zigbee Install Code
```

这两份材料也能解释一种常见的中间状态。设备已经处理了 AddNOC，却仍在寻找 Thread 父节点。NOC 记录了它在 Fabric 里的身份，接下来还得靠 Dataset 加入目标网络。反过来，只拿到 Dataset，设备也还缺少建立 Matter 运行会话所需的身份。

## 设备如何接入无线网络

### 通过 PASE 配置 Thread 网络

Commissioner 从家庭系统获得目标 Dataset，经 PASE 会话把它交给设备。随后，设备开始在 Thread 网络里寻找父节点。

```text
Commissioner 配置 Thread Dataset
  -> 要求设备连接目标网络
  -> 设备扫描并找到目标 Thread Partition
  -> 设备寻找可用 Router 或 REED
  -> 建立 Parent-Child 关系
  -> 获得 Thread 网络数据和 IPv6 地址能力
  -> 成为 Child
```

Thread 使用 Mesh Link Establishment，简称 MLE，发现和维护邻居关系。本文的电池门磁通常作为 End Device，通过一个 Parent Router 通信。即使是 Router-Eligible 设备，首次 Attach 也先以 Child 身份进入网络。

Thread Border Router 的任务是把 Thread 与相邻 IP 网络连接起来。它不是负责给门磁解释 Matter Cluster 的应用网关，也不一定是门磁当前的无线父节点。

### Zigbee：先建立网络位置，再完成安全准入

经典首次 Network Steering 可以简化为：

```text
扫描信道和 Beacon
  -> 选择目标 PAN 与父节点
  -> Association Request
  -> Association Response
  -> 获得 16 位短地址
  -> Trust Center 安全准入
  -> 接收并安装 Network Key
  -> 开始受保护的 NWK 通信
```

IEEE 802.15.4 的 MAC 关联（Association）成功后，设备拿到了短地址。接着要查的是它能否接收、验证并安装网络密钥。

抓包里出现 Transport Key，能确认发送端发出了报文。即使紧跟着 MAC ACK，也只能确认这一跳的接收情况。要知道新设备有没有解密并安装 Network Key，还得看接收端日志，以及 BDB 配网后续的执行结果。

### 两边的网络接入步骤

| 目标 | Matter over Thread | Zigbee |
|---|---|---|
| 找到无线网络 | Thread 扫描与发现 | 信道扫描与 Beacon |
| 建立父子关系 | Thread MLE Attach | Association |
| 获得网络安全资料 | 预先通过 PASE 配置 Dataset | Trust Center 传输 Network Key |
| 获得网络地址能力 | Thread IPv6 地址与网络数据 | 16 位短地址与 Zigbee NWK 状态 |
| 网络层可通信 | Thread/IPv6 可用 | 受保护 Zigbee NWK 通信可用 |

Thread 设备进入 Child 状态后，要继续查 CASE、配网完成确认和应用订阅。Zigbee 设备拿到短地址后，则要查 Network Key 安装、TCLK 处理和应用发现。

## 接入 Thread 后的运行发现

前面手机通过 BLE 联系门磁。现在门磁加入了 Thread，控制器需要知道它在 IPv6 网络上的地址和端口。Matter 把这个过程称为运行发现（Operational Discovery），常用 DNS-SD 解析。

同一节点可以有多个 IPv6 地址，部分地址会随拓扑变化。控制器靠 Fabric 和 Node ID 识别节点，需要通信时再解析当前地址。

### 为什么还要建立 CASE？

找到设备地址以后，双方使用 Fabric 的运行证书建立长期单播安全会话。这称为 **CASE**，全称 Certificate Authenticated Session Establishment。

| 会话 | 使用阶段 | 主要信任基础 | 用完以后 |
|---|---|---|---|
| PASE | 初次 commissioning | Setup Passcode | 不作为日常长期身份 |
| CASE | 日常运行和正式管理 | Fabric 运行证书 | 可按需重建和恢复 |

### Zigbee 为什么没有同样的通道切换？

经典 Zigbee 入网从扫描、Association 到后续 Cluster 通信，都留在 Zigbee 协议栈中。设备安装 Network Key 后，会继续通过 Zigbee NWK、APS 和 ZCL 交互。

这条路径上，网关仍需处理地址映射、Device Announcement、Link Key 和应用发现。相应的记录要在 Zigbee 协议栈里找。

## 配网完成的确认

### Matter 的 CommissioningComplete

Commissioner 通过新建立的 CASE 会话发送 **CommissioningComplete**。这条命令走通，说明双方已经能用新身份在运行网络上通信。设备成功处理后，解除 Fail-safe，结束本轮配置。

### Zigbee 的安全准入与设备公告

Zigbee 设备安装 Network Key 并开始受保护通信后，通常还会：

- 发送 Device Announcement；
- 完成由目标 BDB 版本和 Trust Center 策略要求的 Link Key 相关流程；
- 由 BDB 状态机报告 commissioning 结果。

具体的 TCLK 更新或交换路径取决于目标版本和安全策略。不能看到 Network Key 就一概宣称所有安全步骤完成。

### 对照两条时间线

```text
Matter over Thread

发现设备
  -> BLE 连接
  -> PASE
  -> Device Attestation
  -> NOC / Fabric 身份
  -> Thread Attach
  -> Operational Discovery
  -> CASE
  -> CommissioningComplete
```

```text
Zigbee

发现网络
  -> 选择父节点
  -> Association
  -> 获得短地址
  -> 接收并安装 Network Key
  -> 受保护的 NWK 通信
  -> Device Announcement
  -> TCLK / BDB 相应流程完成
```

## App 怎样收到开关门状态

配网完成后，控制器还要知道门磁有哪些端点，哪个属性表示门的开合，以及怎样持续获取变化。可以从设备描述中逐项核对。

- 它有哪些 Endpoint；
- 它是什么 Device Type；
- 它实现了哪些 Cluster；
- 门开、门关状态从哪里读取；
- 状态变化怎样持续上报；
- 当前 Controller 是否有读取或订阅权限。

Matter Controller 通常会读取设备结构和属性，并建立 Subscribe。订阅建立后，设备才能在约定条件下持续报告状态变化。

如果日志只有 CommissioningComplete，没有后续的 Subscribe，控制器即使能主动读取当前门状态，也可能收不到下一次开门的变化。

### Zigbee 网关也要做设备 Interview

Zigbee 网络接入完成后，网关通常还会：

- 查询 Node Descriptor；
- 查询 Active Endpoints；
- 读取 Simple Descriptor；
- 读取 Basic 属性；
- 识别支持的 Cluster；
- 配置 Reporting；
- 按需要建立 Binding。

### 如何判断设备已经可用

| 成功级别 | Matter over Thread 示例 | Zigbee 示例 | 还不能证明 |
|---|---|---|---|
| 发现成功 | 找到 BLE 广播 | 看到 Beacon | 已建立安全或网络成员关系 |
| 网络接入成功 | Thread Attach / IPv6 可用 | Association + 安全 NWK 通信 | 长期应用关系和平台识别完成 |
| 长期信任成功 | NOC、CASE、CommissioningComplete | BDB 和目标安全流程完成 | 状态订阅、Reporting 一定正常 |
| 业务可用 | Read/Subscribe/Report 正常 | Interview/Binding/Reporting 正常 | 所有异常和长期稳定性都已验证 |

对门磁来说，最后还要实际开门、关门，观察 App 是否连续收到相应的状态变化。

## 断线后如何恢复

### Matter over Thread

如果设备仍保存 Thread Dataset 和 Fabric 凭据：

- Thread 可以重新选择父节点并 Reattach；
- IPv6 地址或路由位置可能变化；
- Controller 可以重新执行 Operational Discovery；
- CASE 会话可以按需重新建立；
- 原有 Fabric 身份不需要因为一次无线掉线重新签发。

```text
Thread Reattach ≠ Matter Recommissioning
CASE 重建 ≠ 重新扫码入网
IPv6 地址变化 ≠ Matter Node 身份变化
```

只有凭据被清除、Fabric 被移除、网络资料失效或设备恢复出厂等情况，才可能需要重新走完整 commissioning。

### Zigbee

设备如果保留网络参数和安全材料，可以通过 Rejoin 或恢复父子关系重新接入。Rejoin 与 Factory New 设备的首次 Network Steering 不是同一条路径。

```text
Zigbee Rejoin ≠ 首次 Network Steering
父节点变化 ≠ EUI-64 身份变化
短地址变化 ≠ 换了一台物理设备
```

具体 Rejoin 安全条件仍取决于网络和 BDB 策略。

## 两种架构各自增加了哪些工作

Matter 可以让 Thread、Wi-Fi 和 Ethernet 上的设备共用一套身份、权限和数据模型。边界路由器只转发 IP 数据，无需理解门磁或灯的应用逻辑。相应地，配网控制器要管理两种凭据，处理 BLE 到 IP 的切换，还要完成设备证明和证书配置。DNS-SD 或 IPv6 路径出现故障，都可能使这轮配网中断。

### Zigbee 网关承担的工作

- 网络、安全和应用模型在同一套协议体系中；
- 典型网关架构下，首次加入链路比较集中；
- Coordinator、Trust Center 和应用管理经常由同一网关统一提供；
- 低功耗 Mesh、Cluster、Binding 和 Reporting 形成成熟体系；
- 跨 IP 网络或跨 Matter 生态时，通常由网关或 Bridge 终止两边协议并做应用语义转换。

App 只显示“正在搜索设备”时，网关和终端可能已经在处理下面这些操作。

- 多信道扫描；
- 父节点选择；
- Association；
- Trust Center 准入；
- Transport Key；
- Network Key 安装；
- Frame Counter 与 Key Sequence 管理；
- TCLK 相关流程；
- Descriptor 查询；
- Binding 与 Reporting。

## 各个 Matter 配网步骤的作用

| 被删掉的步骤 | 直接失去的能力 |
|---|---|
| Commissioning Window | 难以把用户意图与本次入网尝试绑定 |
| QR / Manual Code | 缺少目标筛选和设备初始秘密 |
| Bluetooth LE 临时通道 | 未加入 Thread 的普通设备难以直接从手机获得网络资料 |
| PASE | 缺少基于 Setup Passcode 的临时安全会话 |
| Device Attestation | 难以标准化验证设备认证身份和产品声明 |
| CSR / NOC | 缺少设备独有的 Matter Fabric 运行身份 |
| Thread Dataset | 设备不知道怎样加入目标 Thread 网络 |
| Operational Discovery | Controller 难以找到设备当前正式 IP 地址和端口 |
| CASE | 缺少基于 Fabric 证书的长期单播安全会话 |
| CommissioningComplete | 无法按正常流程确认配置并解除 Fail-safe |
| Subscribe | 平台可能无法持续获得门状态变化 |

## 按最后一条成功日志排查

### Thread 已进入 Child 状态，App 仍然超时

已经证明：

- 设备找到了 Thread 网络；
- Parent-Child 关系已经建立；
- Thread Attach 至少进展到网络层成功附近。

还要继续检查：

1. 设备是否发布或代理了运行态发现信息；
2. Commissioner 是否完成 Operational Discovery；
3. CASE 是否建立；
4. CommissioningComplete 是否成功；
5. 后续 Read、Subscribe 和 Report 是否出现。

看完这些记录，再决定该查射频、IP 路径，还是应用侧的处理。

### Zigbee 门磁拿到了短地址，网关却没有显示设备

已经证明：

- Association 至少进展到地址分配；
- 设备与父节点之间有基本链路。

还要继续检查：

1. Transport Key 是否到达接收端；
2. 设备是否成功验证并安装 Network Key；
3. 是否开始受保护的 NWK 通信；
4. BDB 和目标 TCLK 流程是否完成；
5. Device Announcement 和 Descriptor 查询是否成功；
6. Reporting 是否正确配置。

MAC ACK 和 Association Response 都出现在设备访谈之前。要解释网关为什么没有显示设备，还要查后面的描述符和平台匹配记录。

## 首次入网时序对照

```text
Matter over Thread

用户打开配网
  -> 扫码获得引导信息
  -> 发现并连接 BLE 设备
  -> PASE 临时安全会话
  -> Fail-safe 与基础配置
  -> Device Attestation
  -> CSR / NOC / Fabric 身份
  -> 配置 Thread Dataset
  -> Thread Attach
  -> Operational Discovery
  -> CASE 正式安全会话
  -> CommissioningComplete
  -> 读取设备能力并建立 Subscribe
  -> 门磁业务可用
```

```text
经典 Zigbee 集中式首次加入

网关打开 Permit Join
  -> 设备启动 Network Steering
  -> 扫描信道与 Beacon
  -> 选择网络和父节点
  -> Association
  -> 获得短地址
  -> Trust Center 安全准入
  -> 接收并安装 Network Key
  -> 受保护的 Zigbee 通信
  -> Device Announcement
  -> TCLK / BDB 相应流程
  -> Descriptor / Cluster 识别
  -> Binding / Reporting
  -> 门磁业务可用
```

配网时看到第二次服务发现，可以先看它查的是什么。最初手机找的是附近允许配网的设备，后来控制器要找的是刚加入 Fabric 的节点当前使用的 IP 地址和端口。门磁有没有把下一次状态变化送到 App，还得接着看订阅和报告。

## 术语速查

| 术语 | 所属体系 | 一句话解释 |
|---|---|---|
| Commissioning | Matter | 把设备安全登记进 Fabric 并配置运行网络的完整过程 |
| Commissioner | Matter | 负责办理 commissioning 的一方 |
| Commissionee | Matter | 正在被 commissioning 的设备 |
| Fabric | Matter | 共享运行信任根和管理关系的 Matter 信任域 |
| PASE | Matter | 基于 Setup Passcode 的初始安全会话 |
| Device Attestation | Matter | 验证设备认证身份、签名和产品声明的流程 |
| DAC / PAI / PAA | Matter | 从设备证书到信任根的认证链角色 |
| CSR | Matter | 设备为运行证书提交的签名请求 |
| NOC | Matter | Matter Node 在某个 Fabric 中的运行证书 |
| CASE | Matter | 基于 Fabric 运行凭据的正式单播安全会话 |
| Operational Discovery | Matter | 在正式 IP 网络中解析已入网 Node 的地址和端口 |
| Active Operational Dataset | Thread | 描述 Thread 网络参数和安全材料的配置集合 |
| MLE Attach | Thread | 发现 Parent 并建立 Thread 邻居关系的过程 |
| Border Router | Thread | 在 Thread 与相邻 IP 网络之间转发数据 |
| Permit Join | Zigbee | 网络暂时允许新设备申请加入 |
| Network Steering | Zigbee | 设备寻找并尝试加入合适网络的 BDB 方法 |
| Association | IEEE 802.15.4 / Zigbee 路径 | 建立网络成员和父子关系的 MAC 服务 |
| Network Key | Zigbee | 保护 Zigbee NWK 层通信的网络共享密钥 |
| TCLK | Zigbee | 设备与 Trust Center 之间的 Link Key |
| Device Announcement | Zigbee | 设备向网络公告地址映射等信息 |
| Reporting | Zigbee | 按条件或周期报告属性变化 |

## 继续阅读与资料来源

站内延伸：

- [Matter 的节点、端点与 Fabric](/posts/matter-foundations/)
- [Thread 网络中的设备角色、IPv6 地址与边界路由器](/posts/thread-foundations/)
- [Matter 与 Zigbee 的数据模型和桥接映射](/posts/matter-zigbee-concept-mapping/)
- [Zigbee 设备入网与端点发现](/posts/zigbee-network-joining-flow/)
- [Zigbee 网络密钥和链路密钥的作用范围](/posts/zigbee-security-key-scope/)

公开技术资料：

- [CSA 规范下载入口](https://csa-iot.org/developer-resource/specifications-download-request/)
- [Matter 官方开源 SDK：CHIP Tool Commissioning Guide](https://project-chip.github.io/connectedhomeip-doc/development_controllers/chip-tool/chip_tool_guide.html)
- [Matter SDK Access Control Guide](https://project-chip.github.io/connectedhomeip-doc/guides/access-control-guide.html)
- [OpenThread：Network Discovery and Formation](https://openthread.io/guides/thread-primer/network-discovery)
- [OpenThread：Node Roles and Types](https://openthread.io/guides/thread-primer/node-roles-and-types)
- [Thread Group：Border Router 的职责](https://threadgroup.org/Newsroom/Blog/what-is-a-thread-border-router-and-how-is-it-different-from-a-hub-or-a-bridge)
- [CSA Zigbee Specification](https://csa-iot.org/wp-content/uploads/2023/04/05-3474-23-csg-zigbee-specification-compressed.pdf)

这里对照的是两种常见的首次入网流程。认证和量产项目要按目标版本的 Matter Core、Thread、Zigbee Core、BDB 和生态要求核对具体行为。分析现场故障还需要设备与控制器日志，以及对应时段的抓包。
