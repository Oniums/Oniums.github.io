---
title: Zigbee 3.0 认证自测与送测资料准备
description: 自测前先核对 PICS、测试脚本和样机版本。保留每条用例的配置与执行记录，方便实验室复测和追查差异。
date: 2026-07-28 20:40:00
categories:
  - 认证实践
tags:
  - Zigbee
  - Zigbee 3.0
  - ZUTH
  - PICS
---

Zigbee 3.0 自测最怕两边用的输入不同。本地用例跑完了，送测时实验室换了一版 PICS 或测试脚本，连选出来的用例都可能变。开始自测前，先把测试依据和样机版本对应起来。

<!-- more -->

## 和实验室确认测试版本

下面这些版本和输入需要与 CSA 或授权实验室确认后固定下来。

- 认证计划和 Zigbee 版本；
- Zigbee Core / PRO、BDB、ZCL、Device Type Library；
- Approved Errata；
- PICS / PIXIT 模板；
- Test Specification 与测试用例版本；
- ZUTH、脚本、dongle 和固件版本。

工具里可能同时保留多个 BDB、ZCL 和 PRO 版本。文档和脚本应当来自已确认的同一套组合。

## 按端点核对声明

从每个 Endpoint 出发，把 PICS 条目和固件实现放在同一张表里。

```text
Profile ID / Device ID
  -> Server / Client Cluster
  -> Mandatory / Optional / Conditional
  -> Attribute 类型、范围、默认值和权限
  -> Reporting
  -> Commands Received / Generated
  -> PICS / PIXIT
  -> 对应测试用例
```

对规范中列为 Optional、产品已经实现并对外开放的能力，也要核对相应的声明和测试项。漏填后，工具可能根本不会选中对应的用例。

## 自测项目

### 静态核对

- Simple Descriptor 与实际 Cluster 注册一致；
- ClusterRevision 和 ZCLVersion 对应冻结版本；
- 属性类型、默认值、访问权限和范围正确；
- 接收与发送命令方向正确；
- PICS 与固件能力一致；
- 认证配置确实进入最终镜像。

### 功能与状态机

- 标准读写、命令和 reporting；
- 默认响应与异常状态；
- 初始化、重启、掉电与恢复出厂；
- 入网、退网、rejoin、换父与丢网恢复；
- binding、group、scene 等已声明能力；
- OTA、低电量和持久化边界。

### 安全与 BDB

- Network Steering 和 Permit Join；
- install-code 策略；
- Network Key 安装、更新和切换；
- Trust Center Link Key 流程；
- frame counter 与重放拒绝；
- 集中式或分布式网络声明；
- Touchlink 等可选 commissioning 能力。

### 正式工具预跑

CSA 的 ZUTH 是 Zigbee 正式认证测试工具，也向成员提供预认证测试能力。导入已审查的 PICS，运行所有被选择用例，并保留原始结果。

## Sleepy End Device 专项

休眠设备对命令到达时刻和轮询周期比较敏感，建议单独检查下面几项。

- Poll Control 行为；
- Fast Poll 窗口；
- 父节点缓存与间接传输；
- reporting 延迟；
- enrollment 或 commissioning 期间的接收窗口；
- 测试刺激与设备睡眠状态的同步。

永久关闭休眠可能掩盖真正的时序故障。认证固件如果需要偏离量产行为，要先确认这项差异得到允许，并在记录中注明。

## 失败归类

| 类别 | 例子 | 下一步证据 |
|---|---|---|
| 声明错误 | PICS 与 Endpoint 不一致 | 描述符、PICS、构建配置 |
| 协议错误 | 命令方向或状态码错误 | 空口与 DUT 日志 |
| 时序错误 | 超时、休眠错过命令 | 统一时间线、poll 日志 |
| 环境错误 | dongle、脚本或版本不匹配 | 环境清单与工具日志 |
| 用例解释 | 前置条件理解不同 | 测试规范、实验室确认 |

修完后，把共用同一段逻辑的用例也跑一遍。比如改了轮询时序，就要留意其他依赖唤醒窗口的操作。

## 送测前保留哪些资料

每轮自测把结果和对应的软硬件版本一起归档。

- 固件版本、源码提交和构建哈希；
- PICS / PIXIT；
- 环境和工具版本；
- 测试用例列表；
- 原始 ZUTH 报告；
- DUT、测试端与抓包日志；
- 失败分析、修复提交和回归结果；
- 尚未验证的限制。

写测试结论时，要注明这次实际完成了哪一步。

```text
规范要求
  != PICS 声明
  != 静态实现
  != 设备运行通过
  != ZUTH 自测通过
  != 授权实验室通过
  != CSA 正式认证
```

可从 [CSA 认证工具页](https://csa-iot.org/certification/tools/)获取 PICS Tool 和 ZUTH 说明。当前版本和送测范围仍应由 [授权测试机构](https://csa-iot.org/certification/testing-providers/)确认。
