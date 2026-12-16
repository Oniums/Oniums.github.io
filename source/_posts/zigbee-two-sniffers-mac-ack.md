---
title: 用两份 Zigbee 抓包记录匹配 MAC ACK
date: 2026-12-16 15:42:00
categories:
  - 问题排查
tags:
  - Zigbee
  - Wireshark
  - 抓包
description: 两台监听器的时钟相差 137 毫秒，另有一台设备复用了序号 41。用两份练习包对齐时间，区分重复发送和同号帧。
---

同一条 Zigbee 属性报告发送了两次。监听器 A 两次都录到了，没有捕获对应的 ACK。监听器 B 只录到第二次发送，随后捕获了匹配的 ACK。

两份记录里的 MAC 序号 41 一共出现了六次，其中两帧属于另一台设备。先比对数据帧的源地址，再用两份记录共有的帧校准时间，就能把确认帧对应到具体的一次发送。

<!-- more -->

## 在 Wireshark 中筛选序号 41

下载[监听器 A 的六帧](/playground/zigbee-capture/observer-a.pcapng)和[监听器 B 的八帧](/playground/zigbee-capture/observer-b.pcapng)，分别用 Wireshark 打开。两个文件都是合成的明文数据，不含 FCS，时差和漏帧都是为了练习安排的。这里用的是带序号的传统 IEEE 802.15.4 MAC ACK。

目标是源地址 `0x2222` 发往 `0x0000` 的 On/Off 属性报告。第一次看 Zigbee 协议树，可以先看[如何辨认开关命令和属性上报](/posts/wireshark-zigbee-report-capture-guide/)。如果手上的实际记录还没解密，只凭 MAC 头不能认定负载是一次开灯上报。

两个窗口都填入下面这条显示过滤器。

```text
wpan.seq_no == 41
```

A 留下第 3、4 帧，都是数据帧。B 留下第 3、4、5、6 帧，包括两条数据和两条 ACK。B 的第 3 帧来自 `0x3333`，紧随其后的第 4 帧不能算作目标设备的确认。

传统 ACK 没有源、目的短地址。它带回的是前面那次发送的序号，序号只有 8 位，设备之间还可能撞号。用 `wpan.src16 == 0x2222` 筛选，连想找的 ACK 也会一起被藏起来。[Wireshark 的 802.15.4 字段表](https://www.wireshark.org/docs/dfref/w/wpan.html)和[自动应答的序号处理](https://onlinedocs.microchip.com/oxy/GUID-4B3D771E-5647-4191-AD45-C897B0D23071-en-US-3/GUID-5A6CBE5B-589F-4819-9C8E-FB38C636D8D8.html)可以对照着看。

## 用两组公共帧校准时间

清掉过滤器，找目标事件前后两边都录到的帧。对照源地址、目的地址、序号和帧内容，前面一组是 A1 和 B1，后面一组是 A5 和 B7。把时间显示格式切到带日期的绝对时间，两组都能看到 B 比 A 快 137 毫秒。

在下载目录运行下面的命令可以直接查看时间戳。将文件名改成 `observer-b.pcapng` 再运行一次，对照两份输出。

```bash
tshark -r observer-a.pcapng -T fields \
  -e frame.number -e frame.time_epoch -e frame.time_relative \
  -e wpan.src16 -e wpan.seq_no -e wpan.frame_type
```

练习包恰好从同一帧开始，直接看 `frame.time_relative` 就能抵消时差。实际抓包的启动时间往往不同。可以在两边选中同一条公共帧，分别[设为时间参考](https://www.wireshark.org/docs/wsug_html_chunked/ChWorkTimeFormatsSection.html)，再检查末尾另一组公共帧能否对齐。如果前后偏移有变化，缩小到事件附近重新找参考。没有重叠时段的记录无法用来判断同一次发送的漏帧情况。

## 匹配第二次发送的确认帧

以第一组公共帧为时间零点，两份记录可以排到同一条时间线上。

| 相对时间 | A | B |
| --- | --- | --- |
| 0.250 秒 | 未见 | 第 3 帧，另一台设备也用了 41 |
| 1.000 秒 | 第 3 帧，目标上报 | 未见 |
| 1.006 秒 | 第 4 帧，同样的上报 | 第 5 帧，目标上报 |
| 1.007472 秒 | 未见 | 第 6 帧，ACK 41 |

比较 A3 和 A4，MAC 序号都是 41，帧内容相同，间隔 6 毫秒。再点开其中一帧，Info 栏里的 `Seq: 82` 是 ZCL 事务序号。找 MAC ACK 时要用协议树里 `IEEE 802.15.4 → Sequence Number` 的 **41**。

B5 和 A4 的时刻、帧内容都对得上。B5 请求了确认，紧随其后的 B6 类型是 ACK，序号也匹配。这两个显示过滤器可以分别用来检查数据帧和确认帧。

```text
wpan.ack_request == 1 && wpan.seq_no == 41
wpan.frame_type == 2 && wpan.seq_no == 41
```

## 抓包结论与补充证据

第一次发送只在 A 可见，两处均未捕获匹配的 ACK。第二次发送在 A、B 两处都可见，B 记录到与它匹配的 ACK。

要确认第一次发送后接收端是否回了 ACK，需要补查接收端记录。要确认发送端收到了第二次的 ACK，需要核对发送确认和重试结果。网关界面的状态更新还要结合应用层收包记录判断。
