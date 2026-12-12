---
title: Zigbee 集中式与分布式网络的入网授权
description: 集中式网络也能多跳转发。要分辨两种安全模式，得看设备加入时由谁决定是否接纳它、由谁交付网络密钥。
date: 2026-07-28 21:00:00
categories:
  - 无线协议
tags:
  - Zigbee
  - Trust Center
  - 集中式网络
  - 分布式网络
---

判断 Zigbee 网络是集中式还是分布式，要看新设备加入时由谁决定是否接纳它。只看一帧业务数据经过哪些路由器，很难得出答案。即使在集中式网络里，报文也可以在 Router 之间直接多跳转发。

<!-- more -->

## 两种网络的安全管理方式

| 维度 | 集中式安全网络 | 分布式安全网络 |
|---|---|---|
| 信任中心 | 有 Trust Center | 没有中央 Trust Center |
| 准入决策 | 由 Trust Center 控制 | 由分布式网络规则协同 |
| Link Key | 可建立设备唯一 TCLK | 不依赖中央 TCLK 模型 |
| 网络管理 | 关键安全策略集中 | 形成和管理更分散 |
| 常见场景 | 网关型生态、统一管理 | 特定照明或去中心化场景 |

表里列的是通常的分工。哪些设备能建网、怎样加入和交换密钥，还要看项目采用的 Zigbee 和 BDB 版本。

## 集中式网络

集中式网络通常由 Coordinator 建网并承担 Trust Center 角色。Trust Center 负责：

- 决定是否允许新设备加入；
- 管理初始信任与设备鉴权；
- 传输或更新 Network Key；
- 管理设备级 Trust Center Link Key；
- 移除不再可信的设备。

网络建立后，普通业务报文按 Mesh 路由传输。两个设备间的消息可以绕过 Trust Center。

## 分布式网络

分布式网络按协议约定的规则处理建网、网络扩展和安全管理，无需一个长期在线的中央 Trust Center 逐一审批。设备加入仍有条件，网络仍然使用 Network Key，并保留加密和重放保护。

一台设备能加入集中式网络，能否再用于分布式网络，还要看它支持的安全模型和入网方式。

## Coordinator、Trust Center 与 Router 的关系

- Coordinator：形成 PAN 的逻辑设备；
- Trust Center：集中式安全网络中的信任管理角色；
- Router：参与 Mesh 路由并可能允许子节点关联。

集中式网络中，Coordinator 经常兼任 Trust Center。分析日志时，建网和授权这两种操作可能来自同一个节点。

## 选型时要核对的条件

1. 目标生态是否要求中央 Trust Center；
2. 是否需要 install code 和设备唯一 TCLK；
3. 目标设备及历史 Profile 是否支持该网络类型；
4. 是否需要 Touchlink；
5. 网络形成、备份、迁移与恢复策略；
6. 对失窃节点、共享 bootstrap 材料和密钥轮换的风险接受度；
7. 对应认证计划和 PICS 允许什么。

如果担心某台路由器掉线会中断通信，先检查 Mesh 中有没有其他可用路径。若担心新设备在信任中心离线时无法加入，才需要具体评估安全管理方式。

## 抓包时看入网过程

普通 NWK 数据帧很少能直接说明安全模型。最好从设备申请加入前开始抓，结合下面几项判断。

- 网络形成日志；
- Trust Center 地址与策略；
- Beacon 或网络安全相关信息；
- 加入时的密钥传输路径；
- TCLK 交换行为；
- BDB 配置与 PICS。

## 不同版本的兼容性

旧的 Zigbee Light Link、Home Automation 与 Zigbee 3.x/4.x 之间存在特定兼容规则，不能用“都是 Zigbee”代替逐项核对。CSA 的 [互操作白皮书](https://csa-iot.org/wp-content/uploads/2021/12/04-2017-Interoperability-ORIGINAL-White-Paper-Final-Musa-and-Shashank-1.pdf)可帮助理解历史关系；当前实现仍应以 [CSA 规范下载入口](https://csa-iot.org/developer-resource/specifications-download-request/)和认证实验室确认的版本为准。
