---
title: Zigbee 设备入网与端点发现
description: 拿到短地址后，设备还要取得网络密钥。网关通过端点和 Cluster 识别设备能力，随后才能配置上报。
date: 2026-07-28 21:20:00
categories:
  - 无线协议
tags:
  - Zigbee
  - BDB
  - Commissioning
  - 问题排查
---

Zigbee 设备刚拿到短地址时，网关的设备列表里可能还找不到它。关联成功之后，设备还得取得网络密钥，按安全策略完成后续处理。网关也要读取端点和 Cluster，才能知道该显示哪些功能。

<!-- more -->

## Network Steering、Rejoin 和 Touchlink

- 首次加入：Factory New 设备通过 Network Steering 寻找允许加入的网络；
- Rejoin：设备保留网络信息后重新连接，流程和安全条件不同；
- Touchlink：近距离发现和引导入网的另一套 commissioning 方法。

本文讨论经典的首次 Network Steering。实际实现应以目标 BDB、Zigbee Core 和安全策略版本为准。

## Permit Join 和扫描

网络侧进入 Permit Join 状态。待入网设备在配置的主信道集扫描 Beacon，必要时再扫描次信道集，并根据网络容量、信号和安全信息选择候选网络。

在扫描结果里核对下面几项。

- 找到目标 PAN；
- 目标网络允许加入；
- 设备选择了预期信道与 Extended PAN ID。

收到 Beacon 时，设备可能还在挑选网络。是否发起了关联，要看下一条请求。

## 关联与短地址分配

设备向候选父节点发送关联请求。关联成功时，父节点会返回成功状态和分配给它的 16 位网络地址。

```text
Scan
  -> Select network
  -> Association Request
  -> Association Response
  -> Short address assigned
```

此时可以确定初步的父子关系，密钥是否安装成功还得看后续处理。

## Trust Center 如何接纳新设备

集中式安全网络中，Trust Center 决定设备是否被接纳，并通过受保护的密钥传输把 Network Key 交给新设备。设备必须：

1. 接收到正确的 Transport Key；
2. 使用匹配的预配置或 install-code 派生 Link Key 验证并解密；
3. 安装正确的 Network Key 及其序列号；
4. 启动受保护的 NWK 通信。

如果协调器日志停在“已发送 Transport Key”，就去查接收端的 APS 安全处理和密钥安装结果。发送和安装落在两台设备上。

## 设备公告与 Trust Center Link Key

设备通常会发送 Device Announcement，让网络获知其地址映射。根据 BDB 版本和 Trust Center 策略，后续还可能执行 Trust Center Link Key 的更新或交换。

```text
Network Key installed
  -> secure network communication
  -> Device Announcement
  -> Trust Center Link Key procedure
  -> commissioning complete
```

若设备已经能正常收发受网络密钥保护的报文，BDB 却报告 TCLK 交换失败，优先查这次链路密钥交换的请求、响应和超时。

## 网关怎样识别设备功能

完成网络接入后，网关通常还要做一次设备访谈。

- 查询 Node Descriptor；
- 查询 Active Endpoints；
- 读取 Simple Descriptor；
- 读取 Basic 属性；
- 配置 Reporting；
- 建立 Binding 或执行专用 Cluster 初始化。

网关已经能访问节点，却没识别出相应的设备类型时，优先查描述符和平台匹配记录。把失败记在访谈阶段，下次复现就知道该从哪条请求开始抓。

## 排障时间线

| 阶段 | 最小成功证据 | 常见误判 |
|---|---|---|
| 扫描 | 选择目标网络 | 把看到 Beacon 当作入网 |
| 关联 | 成功状态与短地址 | 把 MAC ACK 当作安全成功 |
| 密钥传输 | 接收端安装 Network Key | 只看发送端“delivered” |
| 安全通信 | 能发送并接收受保护 NWK 帧 | 不检查 frame counter 与 key sequence |
| TCLK | BDB 明确完成 | 把 Network Key 成功等同 TCLK 成功 |
| 应用发现 | Endpoint、Cluster、属性交互完成 | 把可 ping 或可寻址当作设备可用 |

## 抓包与日志怎么对齐

把抓包机与设备日志的时钟对齐，保留下列记录。

- 设备串口日志；
- Coordinator / Trust Center 日志；
- 802.15.4 抓包；
- 测试工具或网关事件；
- 固件版本和本次安全策略。

密钥、install code、地址和抓包解密材料只应在授权的本地环境使用，不应复制到公开问题单或文章。

规范入口可参考 [CSA Zigbee 规范下载页](https://csa-iot.org/developer-resource/specifications-download-request/)；认证自测还应使用目标版本的 BDB PICS 和正式测试规范。
