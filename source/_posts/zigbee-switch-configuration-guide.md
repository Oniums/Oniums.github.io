---
title: Zigbee 的 On/Off Switch Configuration 怎么用？用一只翘板开关验证 0x0007
date: 2026-12-11 20:10:00
categories:
  - 无线协议
tags:
  - Zigbee
  - ZCL
description: 用两次拨动讲清 SwitchType、SwitchActions，以及 0x0007 配置与 0x0006 控制的关系。
---

一只翘板开关已经能控制灯。现在希望把方向反过来，上拨关灯、下拨开灯。设备如果实现了标准的 **On/Off Switch Configuration（0x0007）**，可以先读开关类型，再改一项属性，然后用两次拨动验证。

这里有两个目的地址值得先圈出来。配置请求发给**开关**的 0x0007 服务端。拨动开关以后，开关通过 **On/Off（0x0006）** 发出业务命令，目的地才是绑定的灯或组。

<!-- more -->

## 找到开关上的配置端点

从网关的设备签名或 Simple Descriptor 查起。在目标端点的输入（Server）Cluster 列表找 `0x0007`，再核对发送开关命令的输出（Client）Cluster 有没有 `0x0006`。多路开关要记下具体端点。灯具只声明 0x0006 Server 也很常见，不能据此推断它支持配置外部开关。

| 0x0007 的属性 | 类型与访问 | 用法 |
| --- | --- | --- |
| `0x0000 SwitchType` | enum8，只读 | 读取设备所声明的机械或交互类型 |
| `0x0010 SwitchActions` | enum8，读写 | 设置物理位置改变时发出的 0x0006 命令 |

`SwitchType = 0x00`（Toggle）表示拨过去可以保持位置的开关。`0x01`（Momentary）表示松手会复位，例如回弹按钮。`0x02`（Multifunction）表示可能按输入情形执行不同动作，具体行为看产品说明。这里的类型名 Toggle 描述机械行为，下面表中的 Toggle 则是一条发给负载的命令。[NXP 的 Cluster 说明和枚举](https://mcuxpresso.nxp.com/mcuxsdk/25.09.00/html/middleware/wireless/zigbee/Docs/JNUG3132/OnOff_Switch_Config_cluster/topics/onoff_switch_configuration_cluster.html)

## 两个方向分别发什么

先把开关的两个稳定位置标成 S1 和 S2。哪个位置在面板上朝上要用实物确认。以下是 ZCL Revision 8 第 3.9 节表 3-53、3-54 定义的行为，`SwitchActions` 的默认值是 `0x00`。

| SwitchActions | S1 → S2 | S2 → S1 |
| --- | --- | --- |
| `0x00` | On | Off |
| `0x01` | Off | On |
| `0x02` | Toggle | Toggle |

举例说，灯原先已经打开。把开关从 S1 拨到 S2，第一行会再发 On，灯仍亮；第三行会发 Toggle，灯就灭了。回弹按钮还要观察松开的那一刻，它也发生了一次位置变化。多功能开关的单击、长按等手势需要另查设备定义。

## 实际走一遍读、写、回读

1. 选一只已加入自己测试网络的开关，确认它能控制测试灯。使用绑定控制时先检查绑定目标。先读出当前 `SwitchActions` 并记下原值，方便恢复。
2. 打开网关的 Cluster 管理界面。在 ZHA 可从设备页的菜单进入“管理 Zigbee 设备”，选刚才确认的端点、输入 Cluster `0x0007`。读取 `SwitchType` 和 `SwitchActions`。电池设备按说明唤醒后再试。
3. 选中 `0x0010`，以 enum8（ZCL 类型 `0x30`）写入 `0x01`，检查 Write Attributes Response 的状态，再主动读取同一端点、同一属性。读回 1 后，记录它与原值的差异。
4. 从 S1 拨到 S2，再拨回。按上表，业务命令应先是 Off（命令 ID `0x00`），然后是 On（`0x01`）。同步记录实际灯态。完成后写回原值，再读一次确认恢复。

0x0007 使用 ZCL 通用的读写属性命令，没有专用的“切换模式”命令。抓包时应同时保留 0x0007 与 0x0006。前者回答“开关接受了哪种配置”，后者回答“拨动后它实际发出了什么”。[配套 Wireshark 抓包教程](/posts/wireshark-zigbee-report-capture-guide/)

可以[下载配套练习包](/playground/zigbee-capture/switch-actions-example.pcapng)，核对第 1 帧写入 0x0010 的值，以及第 3、5 帧方向相反的命令。六帧均为明文合成示例。

如果写入返回 `UNSUPPORTED_ATTRIBUTE`，先核对端点、Cluster 和属性 ID。如果成功回读却控制不到灯，继续看实际命令、绑定目标与方向。还有些设备的“外接开关模式”使用厂商属性，名称相似时尤其值得先读描述符。
