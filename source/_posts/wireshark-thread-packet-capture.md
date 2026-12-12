---
title: 用 Wireshark 抓取和分析 Thread 报文
description: 先确认信道，把抓包时间与串口日志对齐，再用 Wireshark 过滤 MLE 和 IPv6 流量，辨认设备入网的各个阶段。
date: 2026-07-28 13:40:00
categories:
  - 搭建教程
tags:
  - Wireshark
  - Thread
  - OpenThread
  - 抓包
---

抓 Thread 报文之前，先确认网络当前的信道，再记下设备串口和抓包机之间的时差。信道选错了，监听器收不到目标流量。时钟没对齐，抓到了 MLE 报文也很难分清它对应哪一次入网。

<!-- more -->

## 抓包环境

下面用一只独立的 802.15.4 监听器抓空口流量，设备端同时记录串口日志。

```text
Thread device under test
Thread network / Border Router
802.15.4 sniffer hardware
Pyspinel or vendor extcap
Wireshark
serial log
```

OpenThread 官方 Pyspinel 指南使用 RCP 或 NCP 设备向 Wireshark 输出 pcap 流。实际 sniffer 可以来自不同厂商，但必须支持目标信道与正确的 802.15.4 帧格式。

## 确认信道，启动监听器

从有权访问的网关管理页、Thread Border Router 或本地测试配置里查出当前的 2.4 GHz IEEE 802.15.4 信道。把监听器固定到同一信道，再启动 Wireshark。

```bash
python sniffer.py \
  --channel <channel> \
  --uart /dev/ttyACM0 \
  --crc \
  --rssi \
  | wireshark -k -i -
```

示例中的串口和波特率要按实际硬件调整。是否需要 `--crc`、`--tap` 和 `--no-reset`，取决于监听器固件提供的帧格式和启动方式。

## 用已知动作检查捕获结果

正式复现前先触发一次已知的无线通信，同时检查下面几项。

- Wireshark 能看到 IEEE 802.15.4 帧；
- RSSI 和 Channel 元数据合理；
- 抓包机附近有已知设备活动；
- pcapng 能正常保存和重新打开；
- 主机时间与串口日志时间可对应。

同一信道上可能还有其他网络。找到对应的设备和操作时段，才能把这些帧归到本次测试中。

## 在 Wireshark 中按层过滤

```text
wpan
  -> 802.15.4 MAC 与确认
mle
  -> Thread attach、parent、link 建立
ipv6
  -> 地址与 IP 可达性
udp / coap
  -> 上层传输与管理交互
```

可以先使用宽过滤器确定时间范围，再逐层缩小：

```text
wpan
mle
ipv6
udp
coap
```

把日志里的入网时刻和包号对应起来，看看最后一次正常交互到哪一层，下一条预期消息有没有出现。

## 密文状态下还能看哪些字段

未配置网络密钥时，仍可分析信道、MAC 地址类型、帧控制、ACK、重传和部分未加密信息。要进一步解析受 Thread 网络安全保护的内容，需要在本地 Wireshark 中配置目标测试网络的授权密钥。

安全原则：

- 密钥只在受控本机输入；
- 不写入公开文章、脚本、终端录屏或共享日志；
- 分享 pcap 前评估其中是否含可复用的网络信息；
- 测试完成后清理临时配置和导出文件。

解析出 MLE、6LoWPAN 和 IPv6 后，Matter 的应用负载可能仍是密文。CASE 使用独立的会话密钥。

## 把串口日志和抓包对齐

推荐为一次实验记录：

```text
T0  开始抓包
T1  设备复位或触发动作
T2  串口出现启动锚点
T3  Thread attach 开始
T4  网络层成功或失败
T5  应用操作
T6  停止抓包
```

串口如果只有开机后的相对时间，可以在采集开始和结束时各做一次能触发通信的操作，同时记下按键、指示灯或本地日志的时间，在抓包里找对应的流量。两头都能对上，中间的时序才好判断。

## 抓不到预期报文时怎么查

即使已经看到 MAC ACK，也只能确认相邻节点收到了那一帧。要判断 MLE Attach、IPv6 配置或 Matter 配网是否完成，还得往后查。

如果连对应的帧都找不到，先看捕获是否开始得太晚，目标设备有没有切换网络。信道没错时，试着调整监听距离和天线方向，并检查监听器有没有丢帧。

## 实验记录

```text
capture tool:
sniffer firmware:
channel:
capture start/end:
device action:
expected stage:
last proven success:
first missing/failing stage:
serial log reference:
security material handling:
```

复盘时尽量写到具体事件。例如已经看到父节点确认，但接下来没有找到预期的运行发现记录。再附上抓包是否解密、对应的包号和串口时间，别人就能从同一处继续查。

## 参考资料

- [OpenThread Packet Sniffing Requirements](https://openthread.io/guides/pyspinel/requirements)
- [OpenThread Packet Sniffing with Pyspinel](https://openthread.io/guides/pyspinel/sniffer)
- [Install Pyspinel](https://openthread.io/guides/pyspinel/install-pyspinel)
