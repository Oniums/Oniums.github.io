---
title: Matter 的节点、端点与 Fabric
description: 控制器读取属性时，Fabric 和节点决定访问谁，端点、Cluster 和属性 ID 决定读什么。配网和安全会话把这些信息联系起来。
date: 2026-07-28 20:20:00
categories:
  - 无线协议
tags:
  - Matter
  - Fabric
  - Data Model
  - Commissioning
---

在 Matter 里，控制器要读取一个属性，得知道访问哪个 Fabric 中的哪个节点，以及属性位于哪个端点、哪个 Cluster。前两项决定通信双方以什么身份交互，后两项和属性 ID 一起确定要读的数据。

<!-- more -->

## Matter 在协议栈中的位置

```text
设备应用
  -> Data Model：Node / Endpoint / Device Type / Cluster
  -> Interaction Model：Read / Write / Invoke / Subscribe
  -> 安全会话：PASE / CASE / Group
  -> IPv6 + UDP
  -> Thread、Wi-Fi 或 Ethernet
```

首次配网时，控制器常借助 Bluetooth LE 在附近发现并连接设备。进入日常运行后，Matter 应用消息通过 IPv6 传输。

## Node 与 Endpoint

- Node：一个可寻址的 Matter 逻辑节点；
- Endpoint 0：根端点，承载基础设施和管理 Cluster；
- 其他 Endpoint：承载产品功能；
- Device Type：声明 Endpoint 符合哪类标准设备语义；
- Cluster：一组相关属性、命令和事件。

一个物理设备可以在同一 Fabric 中作为一个节点，节点下面再挂多个端点。

## Cluster、Attribute、Command 与 Event

| 元素 | 含义 |
|---|---|
| Attribute | 可读取、可订阅，部分可写的状态 |
| Command | 客户端发起的一次操作 |
| Event | 带优先级和事件编号的历史事件 |
| Feature | Cluster 的可选能力组合 |

Interaction Model 统一了：

- Read：读取属性或事件；
- Write：修改允许写入的属性；
- Invoke：调用命令；
- Subscribe：建立持续订阅并接收报告。

查看 Cluster 的可选功能时，需要把 Device Type、Cluster 规范、FeatureMap 和全局属性与实际处理逻辑逐一核对。

## Fabric 是什么

Fabric 是一组共享信任域和管理关系的 Matter 节点。一个设备可以加入多个 Fabric，每个 Fabric 拥有独立的：

- Fabric Index；
- Node ID；
- Operational Certificate；
- Group Key 与访问控制状态；
- 订阅和管理关系。

订阅失效后，节点仍可能属于原来的 Fabric。同一台设备上，其他 Fabric 也可以继续维持各自的会话和订阅。

## 配网过程中建立了哪些关系

常见的配网过程可以简化成下面这条时间线。

```text
发现 commissionable device
  -> PASE 建立初始安全通道
  -> Device Attestation
  -> 配置法规与网络参数
  -> 设备进入目标 IP 网络
  -> CSR / AddNOC 建立 Fabric 身份
  -> CASE 可用
  -> Commissioning Complete
```

看日志时，先找建立 PASE 会话的记录，再分别核对 `AddNOC` 和 Thread Attach 的结果。前者关系到 Fabric 身份，后者关系到网络接入。确认配网完成要看 `CommissioningComplete` 的结果。如果 App 后来收不到更新，再单独查订阅有没有建立、是否还在续期。

## PASE 与 CASE

- PASE：基于 setup passcode 建立，主要用于初次 commissioning；
- CASE：基于 Fabric 的 operational credentials，服务于日常单播安全会话；
- Group：服务于一对多组通信。

setup passcode、证书私钥和 Thread Dataset 都是敏感材料，不应出现在公开日志或仓库。

## 发现与地址

Matter 使用 DNS-SD / mDNS 发现节点和服务，并依赖 IPv6 地址。排障时要区分：

- commissionable discovery；
- operational discovery；
- Thread 或 Wi-Fi 网络接入；
- IPv6 路由；
- CASE 会话；
- Interaction Model 操作。

如果 mDNS 查不到服务，先检查网络接口、组播、防火墙和地址作用域。服务发现失败时，请求可能还没到 Cluster 处理逻辑。

## 延伸阅读

- [Matter 官方开源 SDK](https://github.com/project-chip/connectedhomeip)
- [Matter SDK 文档](https://project-chip.github.io/connectedhomeip-doc/)
- [CSA Matter 规范下载入口](https://csa-iot.org/developer-resource/specifications-download-request/)

SDK 示例适合用来熟悉接口。做产品时，还要按具体 Device Type 核对必选功能和认证要求。
