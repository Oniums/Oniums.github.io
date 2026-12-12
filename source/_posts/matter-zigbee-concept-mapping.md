---
title: Matter 与 Zigbee 的数据模型和桥接映射
description: 桥接 Zigbee 设备时，两边都能看到 Endpoint 和 Cluster。映射属性前，还要核对数据类型、取值和读写行为。
date: 2026-07-28 20:00:00
categories:
  - 无线协议
tags:
  - Matter
  - Zigbee
  - Thread
  - 协议分层
---

把 Zigbee 设备接到 Matter 桥上，两边的设备描述里都能看到 Endpoint、Cluster 和 Attribute。名字很熟悉，映射时仍要逐项核对。例如一个可写属性，除了值的含义，还要看读写方向、权限以及状态变化后怎样通知控制器。

<!-- more -->

## 分层对照

| 维度 | Matter | Zigbee |
|---|---|---|
| 应用标准 | Matter Data Model / Interaction Model | ZCL 与应用 Profile / Device Type |
| 网络 | IPv6 | Zigbee NWK |
| 传输 | UDP + Matter 消息层 | APS |
| 低功耗 Mesh | 可运行于 Thread | Zigbee 自身 Mesh |
| 无线底层 | Thread 时使用 IEEE 802.15.4 | 常见为 IEEE 802.15.4 |
| 信任域 | Fabric | Zigbee Network / Trust Center 模型 |
| 日常单播安全 | CASE | NWK Security，可叠加 APS Link Key |
| 初次配置 | PASE + 网络配置 + NOC | BDB commissioning + Key 流程 |

即使两边都用 IEEE 802.15.4，Zigbee 节点也无法直接把 Matter over Thread 的报文当成 ZCL 消息处理。

## 数据模型对照

| Matter | Zigbee | 是否一一对应 |
|---|---|---|
| Node | Zigbee Node | 仅概念相近 |
| Endpoint | Endpoint | 结构相近，规则不同 |
| Device Type | Device ID / Device Type | 语义需逐项映射 |
| Cluster | Cluster | 名称可能相近，ID 和定义不同 |
| Attribute | Attribute | 概念相近，类型与语义可能不同 |
| Command | Command | 需映射方向、状态和载荷 |
| Event | Reporting 或专用 Command | 通常没有统一一一对应 |
| FeatureMap | Optional 能力与 PICS | 表达方式不同 |

两边恰好使用了相同的数字 ID，也要按各自规范核对数据类型和功能含义。

## 设备怎样加入网络和管理域

```text
Matter:
发现 -> PASE -> Attestation -> 网络配置 -> NOC -> CASE -> 完成

Zigbee:
扫描 -> 关联 -> Network Key -> 安全通信 -> TCLK/BDB -> 应用发现
```

对照入网日志时，需要把各自的发现结果、认证消息和凭据写入记录对应到表中的阶段。

## 两边各自使用的凭据

Matter 的 Fabric 用来管理节点身份，同一个节点可以加入多个 Fabric。节点在各个 Fabric 中使用各自的 NOC，通过 CASE 建立安全会话。Zigbee 的 PAN 描述无线网络，网络内的设备共享 Network Key，APS 层还可以使用链路密钥保护通信。

首次配网时，Matter 使用配网码建立 PASE 会话，再通过设备证明检查产品身份。Zigbee 集中式网络由 Trust Center 决定是否接纳设备，采用 Install Code 时还会用它派生初始链路密钥。

## Thread 与 Zigbee 的位置

Matter 可以运行在 Thread、Wi-Fi 或 Ethernet 上。Thread 提供 IPv6 Mesh，不规定应用 Cluster。

Zigbee 从网络到应用数据模型形成另一条完整栈。二者都可能占用 2.4 GHz IEEE 802.15.4 信道，因此还要考虑射频共存，但不能因为底层相同就混用密钥或抓包过滤器。

## Bridge 需要维护哪些状态

Zigbee-to-Matter Bridge 通常需要维护：

1. Zigbee 设备身份与 Matter Bridged Node Endpoint；
2. Device Type 与 Cluster 语义映射；
3. Zigbee Attribute / Command 与 Matter Attribute / Command / Event；
4. 单位、范围、无效值和质量状态；
5. 在线状态、删除、重入网和 Endpoint 生命周期；
6. Zigbee reporting 与 Matter subscription；
7. Zigbee 网络安全边界与 Matter Fabric 访问控制。

桥接器在一侧收完并解析消息，再按另一侧的模型生成相应的状态或命令。

## 逐项核对映射

每个功能都可以照下面的格式留一份记录。

| 字段 | 内容 |
|---|---|
| 用户语义 | 用户看到的状态或动作 |
| Zigbee 来源 | Endpoint、Cluster、Attribute/Command |
| Matter 目标 | Endpoint、Device Type、Cluster、Feature |
| 数据转换 | 类型、单位、范围、特殊值 |
| 方向 | 读、写、命令、上报、事件 |
| 生命周期 | 加入、离线、删除、恢复 |
| 错误映射 | Zigbee 状态如何转换 |
| 证据 | 抓包、日志、互操作与认证测试 |

官方基础资料可参考 [Matter SDK 文档](https://project-chip.github.io/connectedhomeip-doc/)、[Zigbee 官方介绍](https://csa-iot.org/all-solutions/zigbee/)和 [Thread 官方概览](https://threadgroup.org/what-Is-thread/overview)。
