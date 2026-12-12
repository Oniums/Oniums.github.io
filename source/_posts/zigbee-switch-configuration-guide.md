---
title: Zigbee On/Off Switch Configuration（0x0007）属性与用法
date: 2026-12-11 20:10:00
categories:
  - 无线协议
tags:
  - Zigbee
  - ZCL
description: 在开关端读取 SwitchType，修改并回读 SwitchActions，再对照两个拨动方向实际发出的 On、Off 或 Toggle 命令。
---

Zigbee 的 **On/Off Switch Configuration（0x0007）** 决定开关从一个位置拨到另一个位置时发什么命令。开关的类型由 `SwitchType` 描述，要调换开灯和关灯的方向，改的是 `SwitchActions`。

配置请求发往**开关**的 0x0007 服务端。实际拨动开关时，发往灯或灯组的 On、Off、Toggle 命令都属于 **On/Off（0x0006）**。

<!-- more -->

## 找到开关上的配置端点

在网关的设备签名或 Simple Descriptor 中，找到开关端点的输入 Cluster（Server）列表，检查其中是否有 `0x0007`。再查输出 Cluster（Client）里的 `0x0006`。多路开关要记下每一路对应的端点。灯上的 0x0006 Server 负责接收开关命令，配置时应选开关所在的端点。

| 0x0007 的属性 | 类型与访问 | 用法 |
| --- | --- | --- |
| `0x0000 SwitchType` | enum8，只读 | 读取设备所声明的机械或交互类型 |
| `0x0010 SwitchActions` | enum8，读写 | 设置物理位置改变时发出的 0x0006 命令 |

`SwitchType = 0x00`（Toggle）表示拨过去可以保持位置的开关。`0x01`（Momentary）表示松手会复位，例如回弹按钮。`0x02`（Multifunction）表示可能按输入情形执行不同动作，具体行为看产品说明。这里的类型名 Toggle 描述机械行为，下面表中的 Toggle 则是一条发给负载的命令。[NXP 的 Cluster 说明和枚举](https://mcuxpresso.nxp.com/mcuxsdk/25.09.00/html/middleware/wireless/zigbee/Docs/JNUG3132/OnOff_Switch_Config_cluster/topics/onoff_switch_configuration_cluster.html)

## SwitchActions 的三个取值

用 S1、S2 表示开关的两个位置。S1 在上还是在下，需要对照实物确定。ZCL Revision 8 第 3.9 节的表 3-53、3-54 给出了以下对应关系，默认值为 `0x00`。

| SwitchActions | S1 → S2 | S2 → S1 |
| --- | --- | --- |
| `0x00` | On | Off |
| `0x01` | Off | On |
| `0x02` | Toggle | Toggle |

灯已经亮着时，`0x00` 和 `0x02` 的差别最容易看出来。同样从 S1 拨到 S2，前者再发一次 On，灯仍然亮。后者发 Toggle，灯会熄灭。

回弹按钮在松手时还会从 S2 回到 S1，测试时别漏掉这个动作。多功能开关的单击、长按等手势要查设备说明。

## 在 ZHA 里把开关方向反过来

1. 确认开关已经能控制测试灯。如果使用了绑定，记下绑定目标。
2. 从 ZHA 的设备页菜单进入“管理 Zigbee 设备”，选择对应端点的输入 Cluster `0x0007`。读取 `SwitchType` 和 `SwitchActions`，记下原值。电池设备可能需要先按说明唤醒。
3. 假定原值为 `0x00`，选中 `0x0010`，按 enum8（ZCL 类型 `0x30`）写入 `0x01`。检查 Write Attributes Response 的状态，再读一次同一属性，确认读回的是 `0x01`。
4. 从 S1 拨到 S2，再拨回。按上表，业务命令应先是 Off（命令 ID `0x00`），然后是 On（`0x01`）。同步记录实际灯态。完成后写回原值，再读一次确认恢复。

0x0007 用的是 ZCL 通用读写属性命令。抓包时把 0x0007 和 0x0006 都留下，前者能查到配置请求和响应，后者能看到拨动开关后发出的命令。[配套 Wireshark 抓包教程](/posts/wireshark-zigbee-report-capture-guide/)

可以[下载配套练习包](/playground/zigbee-capture/switch-actions-example.pcapng)，核对第 1 帧写入 0x0010 的值，以及第 3、5 帧方向相反的命令。六帧均为明文合成示例。

如果写入返回 `UNSUPPORTED_ATTRIBUTE`，先核对端点、Cluster 和属性 ID。如果成功回读却控制不到灯，继续看实际命令、绑定目标与方向。还有些设备的“外接开关模式”使用厂商属性，名称相似时尤其值得先读描述符。
