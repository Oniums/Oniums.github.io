---
title: Thread 网络中的设备角色、IPv6 地址与边界路由器
description: Thread 设备可以同时拥有多个 IPv6 地址。读日志时，结合地址作用域和节点角色，判断哪些报文需要经过边界路由器。
date: 2026-07-28 20:10:00
categories:
  - 无线协议
tags:
  - Thread
  - IPv6
  - OpenThread
  - Border Router
---

一台 Thread 设备可以同时有好几个 IPv6 地址，重连后还可能换父节点。要读懂这些变化，需要结合设备在 Mesh 中的角色和地址的作用域。至于灯、传感器或门锁提供哪些功能，要到 Matter 等应用协议里看。

<!-- more -->

## Thread 在协议栈中的位置

```text
Matter 或其他 IP 应用
  -> UDP / IPv6
  -> 6LoWPAN
  -> Thread Mesh Link Establishment 与路由
  -> IEEE 802.15.4 MAC / PHY
```

Thread 在 IEEE 802.15.4 之上承载 IPv6。使用相同无线底层的 Zigbee 则有自己的 NWK、APS 和应用层。

## 常见设备角色

| 角色 | 作用 |
|---|---|
| Leader | 管理当前 Partition 的路由器集合与网络数据 |
| Router | 转发 IPv6 数据并允许子设备连接 |
| Router-Eligible End Device | 当前是 End Device，条件满足时可升级为 Router |
| Full End Device | 不承担路由，但保持完整接收能力 |
| Minimal End Device | 能力更精简，通过父节点通信 |
| Sleepy End Device | 周期性向父节点 Poll，适合低功耗 |
| Border Router | 在 Thread Mesh 与相邻 IP 网络之间路由 |

Leader 维护当前分区的路由器集合。普通报文可以直接经其他 Router 转发，网络会随拓扑变化调整路由器集合。

## 边界路由器负责转发哪些数据

Thread Border Router 在 Thread Mesh 和相邻的 Wi-Fi、以太网等 IPv6 网络之间转发报文，传播网络数据。一张 Thread 网络可以部署多台边界路由器，减少对单台设备的依赖。

如果还要把 Zigbee 的属性转换成 Matter 属性，就涉及应用层的数据模型映射，这部分工作由 Zigbee-to-Matter Bridge 完成。

## Thread 网络凭据

Active Operational Dataset 描述 Thread 网络的关键参数，例如信道、PAN 标识、Mesh-Local Prefix 和网络安全材料。

它是敏感配置：

- 不提交到公开仓库；
- 不直接粘贴到问题单；
- 抓包时只在授权本地环境加载；
- 示例使用占位符，不复用真实网络数据。

## IPv6 地址为什么不止一个

Thread 节点通常具有多类 IPv6 地址：

- Link-Local：邻居链路上的本地通信；
- Mesh-Local EID：拓扑无关的 Mesh 内地址；
- Routing Locator：反映当前拓扑位置；
- Border Router 提供前缀形成的地址；
- 多播地址。

排查地址变化时，先看变的是哪种地址，属于哪个接口和作用域，再对照节点身份。路由位置变了，仍可能是原来那台设备。

## 设备如何找到父节点并完成 Attach

```text
扫描与发现 Partition
  -> 选择父节点
  -> MLE 建立安全邻居关系
  -> 获得网络数据和地址
  -> 成为 Child 或 Router
  -> IPv6 可达
```

设备成功附着到 Thread 网络后，Matter 控制器还要完成运行发现、建立 CASE 会话，才能继续应用交互。

## 低功耗与父节点

Sleepy End Device 关闭接收机来省电，通过父节点缓存和周期性 Poll 接收数据。关键参数包括：

- Poll 周期；
- 消息等待时间；
- 应用订阅的最大间隔；
- 重试和父节点切换；
- 设备醒来后的处理预算。

把 Poll 周期拉长，接收机唤醒的次数就少了。代价是下行命令可能要多等一轮，极端情况下消息会过期，配网也可能超时。

## 在抓包里辨认 Thread 流量

Thread 抓包常见层级包括：

- IEEE 802.15.4；
- 6LoWPAN；
- MLE；
- IPv6 / UDP；
- CoAP；
- 加密后的 Matter 消息。

有了目标网络的 Thread Network Key，可以分析受它保护的网络层报文。Matter 的 CASE 会话另有端到端保护，应用负载仍可能是密文。

## 延伸阅读

- [Thread 官方概览](https://threadgroup.org/what-Is-thread/overview)
- [Thread Network Fundamentals](https://www.threadgroup.org/Portals/0/documents/support/Thread%20Network%20Fundamentals_v3.pdf)
- [OpenThread 文档](https://openthread.io/guides)
