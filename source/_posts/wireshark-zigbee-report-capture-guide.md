---
title: 用 Wireshark 分析 Zigbee 开关命令与属性上报
date: 2026-12-11 20:20:00
categories:
  - 搭建教程
tags:
  - Wireshark
  - Zigbee
  - 抓包
description: 灯已经亮了，网关界面还显示关闭。用 Wireshark 分别查开关命令和灯的属性上报，附六帧练习包。
---

Zigbee 开关可以直接控制灯，网关则可能靠灯上报的状态更新界面。灯亮了，界面还显示关，抓包时就要分别找出开关发往灯的命令和灯发往网关的属性报告。

下面用 2.4 GHz Zigbee 网络演示。手头没有监听器也可以直接打开文中的六帧练习包。Thread 网络的 MLE、6LoWPAN 和 IPv6 解析另见 [Thread 抓包教程](/posts/wireshark-thread-packet-capture/)。

<!-- more -->

## 监听器和信道设置

普通 Wi-Fi 网卡无法直接捕获这里的 IEEE 802.15.4 帧。除了电脑、已配对的开关和灯，还需要一只独立的监听器。使用 nRF Sniffer for 802.15.4 时，按 Nordic 的说明准备固件和 Wireshark 捕获接口。[Nordic 监听器说明](https://www.nordicsemi.com/Products/Development-tools/nRF-Sniffer-for-802154)

1. 从协调器或网关的网络信息页记下当前 Zigbee 信道。在 Wireshark 的捕获接口中选监听器，在它的工具栏或接口选项里选同一信道。把监听器放到开关和灯附近。
2. 开始捕获，保留全部帧。拨动开关，等几秒再拨回。分别记下拨动、灯亮灭和界面更新的时刻。停止捕获，保存为 `.pcapng`。重新打开文件，用 `wpan` 确认能看到 802.15.4 流量。
3. 展开一帧的协议树，检查 MAC、Zigbee NWK、APS 和 ZCL。**负载仍为密文时，不能据此判断开关发的是 On 还是 Off。** 在自己的测试网络中，可以打开 Wireshark 首选项，在 Protocols 下的 ZigBee 网络协议设置里填入获准使用的网络密钥并重新解析。若 APS 层另有加密，部分内容仍可能不可见。分享截图时请隐藏密钥。

## 用显示过滤器缩小范围

下面每行是一个独立的**显示过滤器**。先保存完整捕获，再逐条试。清空过滤器就能回到原始视图。[Wireshark APS 字段表](https://www.wireshark.org/docs/dfref/z/zbee_aps.html) · [ZCL 字段表](https://www.wireshark.org/docs/dfref/z/zbee_zcl.html)

```text
wpan
zbee_aps.cluster == 0x0006
zbee_aps.cluster == 0x0007 || zbee_aps.cluster == 0x0006
zbee_aps.cluster == 0x0006 && zbee_zcl.cmd.id == 0x0a
```

第二行保留 On/Off Cluster，适合看开灯命令和属性消息。第三行用于观察外接开关的配置和实际命令。最后一行用来找 Report Attributes 候选帧，在协议树里确认 ZCL 帧类型是 **Profile-wide / Global**、命令名是 **Report Attributes**。命令编号要和帧类型一起读。

## 练习包里的六帧数据

用 Wireshark 打开[六帧练习包](/playground/zigbee-capture/switch-actions-example.pcapng)。这些帧用虚构地址合成，负载是明文，帧间隔也只用于演示。

开关配置写入和成功响应占了前两帧。第 3 帧是 Off，第 4 帧是灯报告的 false。第 5、6 帧依次是 On 和 true。

应用最后一条过滤器，列表里应该只剩第 4、6 帧。展开第 6 帧的 Attribute Field，可以读到属性 `0x0000`、类型 Boolean 和状态 On。

| 操作附近的消息 | 在协议树中核对 | 能说明什么 |
| --- | --- | --- |
| 开关 → 灯或组，0x0006，On | 目的地址、端点、Cluster-specific 命令 | 抓包点看到了控制消息 |
| 灯 → 网关，0x0006，Report Attributes | 源地址与端点、属性 `0x0000 OnOff`、布尔值 true | 灯在该报告中给出了开状态 |
| 网关界面变亮 | 网关日志的时间戳与实体 | 平台在该时刻更新了显示 |

如果开关发的是 Toggle，还要知道动作前灯的状态。网关也可能主动读灯的属性，这时返回的命令叫 Read Attributes Response。两种消息都能带回相同的值，区别在 ZCL 命令名。至于 MAC ACK，它只确认相邻两节点间的一次传输。

## 过滤后空白怎么办

清空过滤器后，先看操作前后几秒内有没有流量。完全看不到帧，检查捕获接口、信道和监听器位置。只能解析到 MAC 或 NWK，检查解密条件。

如果能看到开关命令，却找不到灯的报告，检查灯的绑定和上报配置，再把监听器移到灯附近重抓。多跳网络中，放在开关旁的监听器可能根本收不到灯发往下一跳的那一帧。

交给同事复核时，给出解密状态、操作时间、对应包号和需要查看的字段即可。带网络标识的原始捕获留在授权环境。
