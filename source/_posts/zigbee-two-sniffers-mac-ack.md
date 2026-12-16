---
title: 两个 Zigbee 抓包器，为什么只有一个看到了 ACK？
date: 2026-12-16 15:42:00
categories:
  - 问题排查
tags:
  - Zigbee
  - Wireshark
  - 抓包
description: 两份抓包里，序号 41 出现了六次。用两组公共帧对齐时间，排除同号的另一台设备，再找第二次发送对应的 MAC ACK。附双份练习包。
---

抓包器 A 录到两条一模一样的上报，后面都没跟 ACK。抓包器 B 只录到一条，偏偏还跟着 ACK。把两份记录摊开，哪个抓包器更可信？

最近对照不同监听器的记录时，我发现这个问法很容易把人带偏。真正要对的是**哪一次发送被哪台监听器录下来了**。我做了两份很小的练习包，里面还安排了另一台恰好用了相同序号的设备。

<!-- more -->

## 先各看一眼

下载[监听器 A 的六帧](/playground/zigbee-capture/observer-a.pcapng)和[监听器 B 的八帧](/playground/zigbee-capture/observer-b.pcapng)，分别用 Wireshark 打开。两个文件都是合成的明文数据，不含 FCS，时差和漏帧都是为了练习安排的。这里用的是带序号的传统 IEEE 802.15.4 MAC ACK。

目标是源地址 `0x2222` 发往 `0x0000` 的 On/Off 属性报告。第一次看 Zigbee 协议树，可以先看[如何辨认开关命令和属性上报](/posts/wireshark-zigbee-report-capture-guide/)。如果手上的实际记录还没解密，只凭 MAC 头不能认定负载是一次开灯上报。

两个窗口都填入下面这条显示过滤器。

```text
wpan.seq_no == 41
```

A 剩第 3、4 帧，都是数据。B 剩第 3、4、5、6 帧，两条数据，两条 ACK。先展开 B 的第 3 帧看看源地址。它来自 `0x3333`，跟在后面的第 4 帧也就不能拿来给目标设备算成功。

传统 ACK 没有源、目的短地址。它带回的是前面那次发送的序号，序号只有 8 位，设备之间还可能撞号。用 `wpan.src16 == 0x2222` 筛选，连想找的 ACK 也会一起被藏起来。[Wireshark 的 802.15.4 字段表](https://www.wireshark.org/docs/dfref/w/wpan.html)和[自动应答的序号处理](https://onlinedocs.microchip.com/oxy/GUID-4B3D771E-5647-4191-AD45-C897B0D23071-en-US-3/GUID-5A6CBE5B-589F-4819-9C8E-FB38C636D8D8.html)可以对照着看。

## 把两台电脑的钟对上

清掉过滤器，找目标事件前后两边都录到的帧。对照源地址、目的地址、序号和帧内容，前面一组是 A1 和 B1，后面一组是 A5 和 B7。把时间显示格式切到带日期的绝对时间，两组都能看到 B 比 A 快 137 毫秒。

想直接看看原始时间戳，也可以在下载目录运行下面的命令，把文件名换成 `observer-b.pcapng` 再跑一遍。

```bash
tshark -r observer-a.pcapng -T fields \
  -e frame.number -e frame.time_epoch -e frame.time_relative \
  -e wpan.src16 -e wpan.seq_no -e wpan.frame_type
```

这两份练习包恰好从同一帧开始，直接看 `frame.time_relative` 就能抵消时差。实际抓包往往一台先启动，我会在两边选中同一条公共帧，分别[设为时间参考](https://www.wireshark.org/docs/wsug_html_chunked/ChWorkTimeFormatsSection.html)，再检查末尾另一组公共帧还能不能对齐。如果前后偏移变了，缩小到事件附近重新找参考。两份记录根本没有重叠时段，就没法拿来判断谁漏了同一次发送。

## B 录到的是哪一次

下表从第一组公共帧算起。时间已经对齐，空格用“未见”标出。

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

写进排查记录时，我会把两次发送分开。

> 第一次发送在 A 可见，两处均未捕获匹配 ACK。第二次发送在 A、B 两处都可见，B 记录到与它匹配的 ACK。

这几行里还缺两件事。第一次发送后，对端究竟有没有回 ACK？第二次的 ACK，发送端自己有没有收到？前一个问题要补接收端记录，后一个要看发送端的发送确认和重试结果。至于网关界面为什么没变，还得继续查网关应用收到的内容。
