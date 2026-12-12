---
title: Zigbee 协议栈、端点与 Cluster
description: 一条属性报告从设备发到网关，要经过哪些协议层？沿着报文字段，找出目的端点、Cluster 和具体属性。
date: 2026-07-28 21:30:00
categories:
  - 无线协议
tags:
  - Zigbee
  - IEEE 802.15.4
  - ZCL
  - Mesh
---

设备发出一条属性报告，抓包里随即出现 MAC ACK。这个确认是相邻节点回的。要查报告有没有送到网关、应用有没有读对属性，还要沿着 Zigbee 的网络层、APS 和 ZCL 继续看。

<!-- more -->

## 协议栈分层

```text
应用逻辑
  │
ZCL：Cluster、Attribute、Command
  │
ZDO / ZDP：设备与服务发现、网络管理
  │
APS：应用数据传输、绑定、组寻址、应用层安全
  │
NWK：组网、路由、网络地址、网络层安全
  │
IEEE 802.15.4 MAC / PHY：信道、帧、确认、射频
```

- IEEE 802.15.4 提供低速率无线链路；
- NWK 负责 Zigbee Mesh 网络；
- APS 把上层应用消息送到指定设备和 Endpoint；
- ZDO/ZDP 提供节点、Endpoint 和服务发现；
- ZCL 定义设备功能的通用数据模型。

读抓包时，先看 MAC 确认的是哪一跳，再找 NWK 解密、APS 接收和 ZCL 处理的结果。

## 三种逻辑设备角色

| 角色 | 主要职责 | 常见限制 |
|---|---|---|
| Coordinator | 建立网络，通常也是集中式网络的 Trust Center | 一个 Zigbee 网络只有一个 Coordinator |
| Router | 转发报文并允许子设备接入 | 通常需要保持接收能力 |
| End Device | 通过父节点通信，不为其他节点路由 | 可设计成休眠设备 |

Coordinator 负责建网。网络运行起来后，报文由 Mesh 选路，未必经过 Coordinator。End Device 的父节点既可以是 Router，也可以是 Coordinator。

## 地址、Endpoint 与设备功能

日志里常会同时出现下面几种标识，它们各自定位到不同的对象。

- EUI-64：设备的全局扩展地址；
- 16 位 NWK 地址：加入网络后使用的短地址，可能变化；
- PAN ID / Extended PAN ID：识别网络；
- Endpoint：节点内部的应用端点；
- Profile ID 与 Device ID：声明应用配置和设备类型；
- Cluster：Endpoint 提供或使用的标准功能。

设备重启、离网重入或处理地址冲突后，短地址可能变化。跨时段追踪同一节点时，用 EUI-64 和 Device Announcement 核对当时的地址映射。

## Cluster、Attribute 与 Command

ZCL 把设备能力拆成 Cluster：

- Server 保存状态、提供属性或接收命令；
- Client 发起命令或消费 Server 产生的信息；
- Attribute 表示状态或配置；
- Command 表示一次操作或协议动作；
- Reporting 让属性按配置主动上报。

同一个 Cluster ID 可能出现在输入列表，也可能出现在输出列表。判断设备提供服务还是调用服务，还得查这个端点声明的 Server 和 Client 方向。

## 单播、广播、组播与绑定

- 单播：发送给一个目标节点；
- 广播：发送给一类或全部节点，成本较高；
- 组播：发送给 Group ID 对应的一组 Endpoint；
- Binding：在源 Endpoint 中保存逻辑目标，使应用不必每次指定完整目的地址。

改用广播会增加全网负载。不同广播范围的转发、重试和确认方式也有差异，单播失败时直接换成广播，未必能改善送达率。

## 一条属性报告的传输路径

```text
传感器状态变化
  -> ZCL 生成 Report Attributes
  -> APS 选择目的 Endpoint、绑定或地址
  -> NWK 选择下一跳并进行网络层保护
  -> MAC 在当前信道发送
  -> 目标逐层解密、分发并处理
```

如果网关界面没有更新，可以把各层的记录对到同一次上报。

1. 应用是否生成消息；
2. APS 是否接受发送请求；
3. NWK 是否找到路由；
4. MAC 是否发出并收到确认；
5. 对端是否通过安全校验；
6. 对端 Endpoint 与 Cluster 是否接受；
7. 应用状态是否真正改变。

## 查阅规范时的版本选择

实现和认证时，Zigbee Core、BDB、ZCL、Device Type Library、Errata、PICS 和测试规范要配套使用。遇到不同修订版要求不一致的地方，按项目确认的版本核对。

可从 [Zigbee 官方概览](https://csa-iot.org/all-solutions/zigbee/)、[Zigbee FAQ](https://csa-iot.org/all-solutions/zigbee/zigbee-faq/) 和 [CSA 规范下载入口](https://csa-iot.org/developer-resource/specifications-download-request/)继续阅读。
