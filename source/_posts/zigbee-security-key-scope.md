---
title: Zigbee 网络密钥和链路密钥的作用范围
description: Wireshark 解开了 Zigbee 网络层，APS 负载仍可能是密文。两层各自用了什么密钥，取决于通信范围和参与设备。
date: 2026-07-28 21:10:00
categories:
  - 无线协议
tags:
  - Zigbee
  - Security
  - Network Key
  - Link Key
---

抓包时，Wireshark 能解开 Zigbee 的网络层，里面的 APS 负载却可能还是密文。原因是这两层可以各自加密。Network Key 在网络内共享，Link Key 则要看通信双方是谁。仅凭密钥都是 128 位，分不出它们的用途。

<!-- more -->

## 各类密钥的使用范围

| Key | 典型持有者 | 保护范围 | 主要用途 |
|---|---|---|---|
| Network Key | 网络内节点 | 整个 Zigbee 网络的 NWK 层 | 日常网络层帧保护 |
| Trust Center Link Key | 单个设备与 Trust Center | 两个节点之间的 APS 层 | 安全管理、密钥传输与认证 |
| Install-code 派生 Key | 新设备与 Trust Center | 初次准入阶段 | 为设备提供唯一的初始信任 |
| Application Link Key | 两个应用节点 | 端到端 APS 层 | 保护特定设备间应用通信 |
| Touchlink commissioning Key | 支持 Touchlink 的设备 | Touchlink 入网阶段 | 保护网络参数传输 |
| Green Power Key | Green Power 角色 | Green Power 子系统 | 保护对应的精简设备通信 |

表格按用途分类。实际项目里哪些能力必选、密钥怎样派生，要查对应版本的 Zigbee Core、BDB、ZCL、Green Power 和安全策略。

## Network Key

Network Key 是网络范围的共享密钥，主要用于 NWK 层的机密性、完整性和重放保护。它让节点能够参与正常 Zigbee 网络通信。

- 同一时刻会有活动 Key Sequence；
- 网络可以执行 Network Key Update 和 Switch；
- 拿到 Network Key 不等于拥有与 Trust Center 的唯一信任关系；
- Network Key 泄露的影响通常覆盖整个网络。

## Trust Center Link Key

Trust Center Link Key 是设备与 Trust Center 之间的 APS Link Key，用于安全管理和特定 APS 加密流程。

它可能经历：

```text
初始 bootstrap key
  -> 安全加入
  -> Trust Center Link Key 更新或交换
  -> 唯一设备级 TCLK
```

具体过程取决于 BDB 版本、设备能力和 Trust Center 策略。初始密钥可用时记一次，再单独记录 TCLK 交换何时完成，避免把两次结果混在一起。

## Install code 用在入网的哪一步

按规范处理 install code 后，可以得到设备独有的初始 Link Key，用于安全加入。加入网络后的日常 NWK 通信仍使用 Network Key。采用这种方式，设备无需共用同一份初始秘密，但需要满足以下条件。

- 生产、标签或扫码数据正确绑定到设备；
- Trust Center 预先获得匹配信息；
- 长度、校验和、字节序与派生过程一致；
- 测试数据不能进入量产。

任何 install code、派生 Key 或二维码内容都不应出现在公开日志中。

## Application Link Key

Application Link Key 保护两个应用节点间的端到端 APS 通信。通信对端可能是另一个应用设备，此时应与设备和 Trust Center 之间的 TCLK 区分开来。外层的 NWK 路由仍依赖 Network Key。

分析加密帧时可按顺序判断：

```text
MAC frame
  -> NWK security：Network Key
  -> APS security：对应 Link Key
  -> ZCL payload
```

## 共享初始密钥的限制

有些兼容流程允许多台设备共用规范定义的初始 Link Key。这时就要看网络是否限制 Permit Join 的时长、如何验证设备，以及何时换成设备独有的 TCLK。排查时记下选用了哪条入网路径即可，公开材料里省去密钥值。

## Touchlink 和 Green Power 使用的密钥

Touchlink commissioning Key 服务于 Touchlink 的网络参数交换；Green Power 还有自己的共享、组或单设备安全材料。它们不应被当成普通 Zigbee 设备的 Network Key 或 TCLK。

## 日志里保留哪些字段

记录密钥的用途、状态和通信阶段，省去密钥内容。

- 安全层：NWK 还是 APS；
- Key 类型和逻辑槽位；
- Key Sequence；
- 对端角色；
- frame counter 是否前进；
- 解密、MIC 验证和重放检查结果；
- Key 安装、更新、切换或删除事件。

“发送成功”有时只表示请求入队，有时表示底层完成了传输。要核对两端使用的密钥能否匹配，还需要接收端安全校验的结果。

可从 [Zigbee 官方规范入口](https://csa-iot.org/developer-resource/specifications-download-request/)获取当前公开规范。认证或量产策略必须再与芯片平台安全指南及实验室冻结版本核对。
