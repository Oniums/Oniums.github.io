---
title: 用 Wireshark 抓一次 Zigbee 开关动作：从选信道到读懂属性上报
date: 2026-12-11 20:20:00
categories:
  - 搭建教程
tags:
  - Wireshark
  - Zigbee
  - 抓包
description: 在自己的测试网络抓一次开灯和关灯，区分控制命令、属性报告与网关显示。
---

按下开关，灯亮了，网关界面却迟迟没变。要排查这个问题，最好同时记下三个时刻：人什么时候按、灯什么时候亮、界面什么时候更新。然后在 Wireshark 里找中间两段消息 **开关发给灯的命令**，以及 **灯向网关报告的状态**。

本篇以 2.4 GHz Zigbee 测试网络为例。Thread 的 MLE、6LoWPAN 和 IPv6 解析见[已有的 Thread 抓包教程](/posts/wireshark-thread-packet-capture/)。

<!-- more -->

## 先让 Wireshark 看见自己的测试网络

准备一台电脑、一只独立的 IEEE 802.15.4 监听器和一组已经工作的测试开关与灯。常规 Wi-Fi 抓包接口收不到这里需要的帧。可用 Nordic 的 nRF Sniffer for 802.15.4，按该硬件的官方说明准备监听器固件及 Wireshark 接口。[Nordic 监听器说明](https://www.nordicsemi.com/Products/Development-tools/nRF-Sniffer-for-802154)

1. 从协调器或网关的网络信息页记下当前 Zigbee 信道。在 Wireshark 的捕获接口中选监听器，在它的工具栏或接口选项里选同一信道。把监听器放到开关和灯附近。
2. 开始捕获，先保留全部帧。按一次开关，等几秒再拨回，同时记录操作时刻。停止并保存为 `.pcapng`。重新打开文件，可用 `wpan` 显示过滤器确认有 802.15.4 流量。
3. 点开一帧，依次展开 MAC、Zigbee NWK、APS、ZCL。**如果只能看到加密负载，此时还不能认定抓到了 On、Off 或某个属性值。** 在自有测试网络中，可在 Wireshark 首选项的 Protocols → ZigBee 网络协议设置里配置该网络的授权密钥并重新解析；额外的 APS 安全保护可能仍限制可见内容。文章和截图都无需带出密钥。

## 用显示过滤器缩小范围

下面每行是一个独立的**显示过滤器**。先保存完整捕获，再逐条试。清空过滤器就能回到原始视图。[Wireshark APS 字段表](https://www.wireshark.org/docs/dfref/z/zbee_aps.html) · [ZCL 字段表](https://www.wireshark.org/docs/dfref/z/zbee_zcl.html)

```text
wpan
zbee_aps.cluster == 0x0006
zbee_aps.cluster == 0x0007 || zbee_aps.cluster == 0x0006
zbee_aps.cluster == 0x0006 && zbee_zcl.cmd.id == 0x0a
```

第二行保留 On/Off Cluster，适合看开灯命令和属性消息。第三行用于观察外接开关的配置和实际命令。最后一行用来找 Report Attributes 候选帧，在协议树里确认 ZCL 帧类型是 **Profile-wide / Global**、命令名是 **Report Attributes**。命令编号要和帧类型一起读。

## 从按键找到对应的两帧

可以先[下载六帧练习包](/playground/zigbee-capture/switch-actions-example.pcapng)，用 Wireshark 直接打开。这个文件用虚构地址合成，负载为明文，时间间隔用于教学。现场密文的解析条件见上文。

第 1、2 帧是 0x0007 配置写入及成功响应。第 3、4 帧是 Off 和灯报告的 false，第 5、6 帧是 On 和 true。试试上面的最后一个过滤器，屏幕上应只剩第 4、6 帧。点开最后一帧，看属性 ID、类型和布尔值分别在哪里。

| 操作附近的消息 | 在协议树中核对 | 能说明什么 |
| --- | --- | --- |
| 开关 → 灯或组，0x0006，On | 目的地址、端点、Cluster-specific 命令 | 抓包点看到了控制消息 |
| 灯 → 网关，0x0006，Report Attributes | 源地址与端点、属性 `0x0000 OnOff`、布尔值 true | 灯在该报告中给出了开状态 |
| 网关界面变亮 | 网关日志的时间戳与实体 | 平台在该时刻更新了显示 |

如果开关发的是 Toggle，预期灯态还取决于操作前灯是什么状态。灯也可能在网关主动读取后返回 Read Attributes Response。点开 ZCL 命令名区分“主动上报”和“被读取后响应”。MAC ACK 只对应一个无线跳点，单凭 ACK 无法判断整条路径的业务结果。

## 过滤后空白怎么办

先清空过滤器，看复现时段是否有任何帧。完全没有流量，先查捕获接口、信道和位置；能看到 MAC/NWK 但没有 APS/ZCL，检查解密条件；能读到开关命令却没有灯的报告，再查目标灯的报告配置与绑定，或调整监听位置重抓。保留“监听点未观察到”和“设备确认未发送”的区别，尤其是多跳网络。

交给同事复核时，给出解密状态、操作时间、对应包号和需要查看的字段即可。带网络标识的原始捕获留在授权环境。
