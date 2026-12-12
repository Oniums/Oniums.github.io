---
title: 搭建 Matter 认证测试环境
description: 搭建 Matter 预认证环境时，除了接好被测设备和参考节点，还要核对 Test Harness、PICS 和网络配置，方便复测。
date: 2026-07-28 19:50:00
categories:
  - 认证实践
tags:
  - Matter
  - Test Harness
  - PICS
  - 环境搭建
---

同一台设备跑同一条 Matter 用例，换了一版测试脚本，结果就可能不同。搭预认证环境时，我会把 Test Harness、参考节点、被测设备（DUT）、网络配置和 PICS 的版本一起记下来，方便复测时还原现场。

<!-- more -->

## 确定测试版本

安装前，先把下面几项与测试计划核对一遍。

- 目标 Matter Specification 版本；
- 对应 Test Plan、PICS/PIXIT 和 CCB；
- Test Harness 发布版本或镜像；
- Test Harness 使用的 Matter SDK commit；
- DUT 的网络传输：Thread、Wi-Fi 或 Ethernet；
- 认证路径：完整产品、平台或派生产品；
- 实验室接受的设备与辅助硬件。

Test Harness 根据 PICS 选择用例，脚本又依赖配套的 SDK。只升级其中一项，原先能跑的用例就可能在准备阶段失败。

## 测试网络拓扑

```text
浏览器工作站
      │
Matter Test Harness 主机
  ├── Web / Backend / Database
  ├── 参考 Commissioner 或 Accessory
  ├── 测试脚本与日志
  └── OTBR（Thread DUT 时）
          │
        RCP
          │ IEEE 802.15.4
         DUT
```

Wi-Fi / Ethernet DUT 还需要稳定、可控且支持 IPv6 与组播的局域网。

## 硬件准备

本文参考的 Test Harness 用户指南以 Raspberry Pi 4 或 5、至少 8 GB 内存和 64 GB 存储为例。测试 Thread 设备还需要装有受支持固件的 RCP。准备送测环境时，按所用 Test Harness 版本核对相应的指南。

建议额外准备：

- 两台或以上独立 DUT；
- 串口日志采集器；
- 可控电源与重启方式；
- 独立抓包器；
- 有线管理网络；
- 时间同步；
- 足够保存镜像、数据库和原始日志的空间。

## 网络准备

Matter 对本地网络提出的典型基础要求：

- IPv6 可用；
- mDNS / DNS-SD 组播不被错误阻断；
- 主机路由和接口选择明确；
- 防火墙不拦截测试流量；
- Wi-Fi SSID 与 Thread Dataset 独立保存；
- 测试网与办公网、生产网隔离。

不要在公开配置文件中提交 Wi-Fi 密码、Thread Dataset、setup passcode 或证书私钥。

## 安装原则

1. 从 [官方 certification-tool 仓库](https://github.com/project-chip/certification-tool)选择目标 release 或 commit；
2. 完整阅读该版本的 `Matter_TH_User_Guide`；
3. 使用文档指定的系统镜像、容器和 SDK 配套；
4. 记录每个镜像、仓库和 RCP 固件的版本；
5. 先用官方参考节点完成环境冒烟测试；
6. 再接入自己的 DUT。

环境搭好后，记下实际使用的提交。若要升级某个组件，先留一份原配置，方便回到同一基线复测。

## DUT 准备

DUT 至少应支持：

- 稳定进入和退出 commissioning 模式；
- 可靠恢复出厂；
- 可识别的固件、硬件版本；
- 测试要求的自动化触发或人工操作；
- 持续串口日志；
- 正确的 Device Attestation Credentials；
- 与 PICS 一致的 Endpoint、Device Type 和 Cluster。

开发测试凭据与认证/量产凭据必须隔离。正式认证是否要求独立 provisioned DUT 及具体样机数量，应按当前计划和实验室要求执行。

## 用 PICS 选择测试项

Test Harness 根据 PICS 选择适用用例。可以按下面的顺序核对。

```text
审查 Data Model
  -> 填写 PICS / PIXIT
  -> PICS Tool 校验
  -> 导入 Test Harness
  -> 检查自动选择的用例
  -> 运行并审查原始日志
```

如果预期的用例没出现，先回查对应的 PICS 选项是否填对。

## 用参考节点验收环境

开始测产品功能前，逐项确认测试工具与网络能正常工作。

- Web UI、Backend 与数据库健康；
- 参考 Commissioner / Accessory 可运行；
- BLE adapter 可发现参考 DUT；
- Thread 时 OTBR 与 RCP 正常；
- Wi-Fi / Ethernet 时 IPv6 和 mDNS 正常；
- 测试主机时间一致；
- 日志、报告和备份可导出；
- 恢复出厂后可重复 commissioning。

## 证据与故障隔离

每次运行保存：

- Test Harness、SDK、镜像和脚本版本；
- PICS / PIXIT；
- DUT 固件和构建标识；
- 测试项目配置的脱敏副本；
- Test Harness、DUT、OTBR 和抓包日志；
- 用例结果与人工操作记录。

同一条用例在参考节点上也失败时，优先查脚本版本和网络环境。参考节点能通过，再比较 DUT 在哪一步出现差异。

## 官方资料

- [Matter Test Harness User Guide](https://github.com/project-chip/certification-tool/blob/main/docs/Matter_TH_User_Guide/Matter_TH_User_Guide.adoc)
- [CSA 认证工具](https://csa-iot.org/certification/tools/)
- [Matter SDK 测试文档](https://project-chip.github.io/connectedhomeip-doc/testing/index.html)
