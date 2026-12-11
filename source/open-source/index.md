---
title: 开源项目
date: 2026-12-11 20:30:00
layout: page
aside: false
top_img: false
---

## Home Assistant 与 Zigbee

**ZHA Quirks Lab** · Apache-2.0  
通过 Home Assistant Marketplace 分发设备适配规则和配套仪表盘卡片。已有设备继续由 ZHA 管理。想看一个集成从安装到实体出现的完整过程，可以从这里入手。[仓库与支持范围](https://github.com/Oniums/zha-quirks-lab) · [本站安装实例](/posts/ha-marketplace-zha-install-guide/)

**B91 EZSP Dongle** · Apache-2.0  
为 B91 USB 设备实现 Zigbee 协调器固件，通过 ASH 与 EZSP v13 和主机通信。适合关心协调器如何接到 Zigbee2MQTT 或 ZHA 的读者，具体硬件与兼容范围见项目说明。[源码与使用说明](https://github.com/Oniums/b91-ezsp-dongle)

**Mihomo Manager for Home Assistant** · GPL-3.0  
在 Home Assistant 侧边栏查看节点、切换策略组，并从 HA 所在环境测量连通性。需要支持 Supervisor 应用商店的安装方式，入口和上面的 Marketplace 集成不同。[源码与安装说明](https://github.com/Oniums/ha-mihomo-manager)

## 串口工具与嵌入式开发

**Baudloom** · MIT  
桌面串口调试工具。适合一边保留原始字节，一边切换文本和十六进制查看，或用一组固定命令反复对照设备响应。Windows 便携包从项目 Releases 获取。[源码](https://github.com/Oniums/baudloom) · [下载发行版](https://github.com/Oniums/baudloom/releases)

**Qimu（栖木）** · MIT  
可嵌入已有 MCU 工程的 C99 固件框架，提供通用外设接口以及对原生 SDK 的适配。阅读时可以选一个外设，从上层接口向下跟到平台实现。[源码与示例](https://github.com/Oniums/qimu-fw)

**本站工程工具箱** · 自有代码按清单采用 MIT  
可直接在浏览器里使用串口调试、固件对比、日志时间线等工具。仓库采用混合许可，复用代码前可以查到具体文件和第三方声明。[在线使用](/tools/) · [授权范围](/tools/licensing/) · [源码](https://github.com/Oniums/Oniums.github.io)

[查看 GitHub 上的公开仓库](https://github.com/Oniums?tab=repositories)
