---
title: Zigbee Touchlink 的近距离发现、识别与入网
description: 近距离配网时，可以让选中的灯闪烁来核对目标。要确认它已经入网，还得看网络参数、信道和后续通信。
date: 2026-07-28 20:50:00
categories:
  - 无线协议
tags:
  - Zigbee
  - Touchlink
  - Commissioning
  - ZCL
---

Touchlink 常用于 Zigbee 照明设备的近距离配网。发起方扫描附近的设备，选中目标后，可以让它闪灯，方便用户核对。确认选对了灯，后面才是传输网络参数和检查入网结果的步骤。

<!-- more -->

## 发起方和目标设备

- Initiator：发起 Touchlink 的控制设备；
- Target：被发现、识别、复位或加入网络的设备。

两者通过 Touchlink Commissioning Cluster 交互。是否支持某条命令、某种设备角色和网络类型，应由目标版本的 PICS 决定。

## 配网时序

```text
Initiator 扫描信道
  -> Scan Request
  <- Scan Response
  -> 根据距离、能力和状态选择 Target
  -> 可选 Identify / Device Information
  -> Network Start 或 Network Join
  -> 受保护地传输网络参数
  -> Target 切换信道并启动网络
  -> 后续应用发现与配置
```

Touchlink 还可能提供 Reset to Factory New 等管理操作，所以要把触发条件、距离和现场确认一起考虑进去。

## 怎样筛选附近的设备

Initiator 会在规定信道上发送扫描请求，Target 返回能力、网络状态等信息。实现通常根据接收信号强度或协议定义的 proximity 条件筛选目标。

用 RSSI 估计距离时，下面几种情况都会影响判断。

- 不同硬件的接收链路和校准不同；
- 环境反射会造成波动；
- 强信号不等于身份可信；
- 过宽阈值可能误选附近其他设备。

筛选时再结合用户动作、设备状态、响应中的事务标识和超时时间，才能把响应对应到本次操作。

## Identify 之后还要查什么

灯按要求闪烁，可以确认 Identify 到达了预期目标。至于它是否收到了网络参数、有没有切到目标信道，还要继续看 Network Start 或 Join 的响应和后续通信。

1. Scan Response 匹配当前事务；
2. 选择了唯一目标；
3. Identify 行为可被用户确认；
4. Network Start/Join 响应成功；
5. Target 在目标信道启动；
6. 后续受保护 Zigbee 通信成功。

## 网络参数传输

Touchlink 在配网阶段用专门的安全过程传输 Network Key 等网络参数。这里的 commissioning Key 用来保护参数交换，设备日常收发 NWK 报文时用的是 Network Key。

公开日志中不应输出：

- commissioning Key；
- Network Key；
- 未脱敏的设备唯一地址；
- 可用于复现实网加入的数据。

## 与经典加入的区别

| 项目 | Touchlink | Network Steering |
|---|---|---|
| 发现方式 | 主动近距离扫描目标 | 扫描允许加入的网络 |
| 主要角色 | Initiator / Target | Trust Center、父节点、Joiner |
| 典型触发 | 用户近距离操作 | 设备进入入网模式 |
| 安全路径 | Touchlink commissioning 安全 | BDB 加入与 Link Key 策略 |
| 后续结果 | 建网、加入或管理动作 | 加入现有网络 |

Touchlink 完成后，日常控制仍走 Zigbee 网络和应用层。判断整轮配网是否成功，可以在目标网络上再发一条正常的控制命令。

## 常见失败分类

- 扫描不到：信道集、时序、角色能力或距离门限；
- 响应被丢弃：事务标识、重复帧或状态不匹配；
- Identify 成功但 Join 失败：网络状态、目标角色或安全参数；
- 参数写入后未启动：信道切换、持久化或状态机；
- 入网后不可用：Endpoint 发现、Cluster、binding 或 reporting；
- Reset 行为异常：Factory New 判定和持久化清理不完整。

## 查阅规范和测试计划

查旧版 ZCL 能找到 Touchlink Commissioning Cluster 的定义。准备认证时，还要确认当前计划是否接受所选能力，并与实验室核对 Zigbee Core、BDB、ZCL、PICS、Errata 和测试用例的版本组合。

公开入口包括 [CSA Zigbee 规范下载页](https://csa-iot.org/developer-resource/specifications-download-request/)与 [Zigbee 认证工具页](https://csa-iot.org/certification/tools/)。
