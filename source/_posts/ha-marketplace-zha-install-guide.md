---
title: Home Assistant Marketplace 实操：从仓库链接到 ZHA 设备页
date: 2026-12-11 20:00:00
categories:
  - 搭建教程
tags:
  - Home Assistant
  - ZHA
  - Marketplace
description: 用 ZHA Quirks Lab 走一遍社区集成的安装、启用、设备实体核对和回退。
---

朋友发来一个 Zigbee 设备适配仓库。你在 Home Assistant 里点了安装，回到原来的设备页，却没看到新功能。先看“设备与服务”里有没有这个集成的配置条目。Marketplace 已经把文件装好，设备适配还需要由集成加载。

下面用本站维护的 ZHA Quirks Lab 举例。选一台项目 README 明确支持的设备，先记下它现有的实体和一条依赖它的自动化，安装后就有东西可以对照。

<!-- more -->

## 在哪里打开 Marketplace

Home Assistant 2026.11 引入了内置 Marketplace，承接 HACS 的社区内容。进入 **设置 → Marketplace**。先看项目发布说明里的安装类别。ZHA Quirks Lab 属于 Integration。另一个项目 Mihomo Manager 则从 Supervisor 的应用商店添加仓库，两者入口不同。[Marketplace 官方说明](https://www.home-assistant.io/integrations/marketplace/) · [2026.11 发布说明](https://www.home-assistant.io/blog/2026/11/04/release-202611/)

## 安装并启用 ZHA Quirks Lab

1. 在“设置 → 关于”核对 Home Assistant 版本。这个示例项目要求 **2026.12.2 或更高版本**，并且 ZHA 已经配置好。已有设备继续留在原网络里。
2. 打开下面的 Marketplace 仓库链接，确认页面上的所有者是 `Oniums`、仓库是 `zha-quirks-lab`，再选择安装。手工添加时，在 Marketplace 选择通过链接添加仓库，类别选 **Integration**。
3. 按安装页提示完成重启。接着打开下面的“启用集成”入口，阅读提示并确认。回到 **设置 → 设备与服务**，应该能找到 ZHA Quirks Lab 的配置条目。
4. 从 **ZHA → 设备** 打开先前记下的那台设备。核对可用的报警开关、音量和持续时间。首次应用适配时可能重载 ZHA，同一协调器下的设备可能短暂显示不可用。

[在 Marketplace 打开仓库](https://my.home-assistant.io/redirect/marketplace_repository/?owner=Oniums&repository=zha-quirks-lab&category=integration) · [启用集成](https://my.home-assistant.io/redirect/config_flow_start/?domain=zha_quirks_lab) · [适用设备与安装说明](https://github.com/Oniums/zha-quirks-lab)

## 为什么设备页和仪表盘可能不一样

设备页能看到实体后，再编辑仪表盘。这个项目从 v0.2.0 提供控制卡。更新后按提示重启并刷新浏览器，在“添加卡片”中搜索 README 列出的卡片名称，选中对应设备并保存。卡片某项显示“—”时，到设备的实体列表查看该项是否存在、被禁用或暂时不可用。

旧自动化也值得单独看一眼。例如原先调用警报器实体，新的规则可能把启动和停止映射为开关动作。打开原自动化，检查目标实体和动作类型。仅比较设备在界面上显示的名字，容易漏掉这一步。

## 安装后没有变化，按位置排查

| 看到的现象 | 下一步 |
| --- | --- |
| Marketplace 能看到仓库，设备与服务里没有配置条目 | 核对是否完成安装、提示的重启和“启用集成” |
| 配置条目存在，原设备页仍是旧实体 | 核对设备是否在项目支持范围，以及之前是否装过优先匹配的本地 Quirk |
| 设备页已经变化，仪表盘仍旧 | 核对卡片选中的设备、实体可用性，再刷新前端 |
| 需要回退 | 先留存自动化目标，再移除实验集成和对应的 Marketplace 文件，按项目说明重启，重新核对原实体 |

本文按项目公开的安装和回退流程整理。仓库里的自动化测试覆盖匹配与注册逻辑。不同 HA 实例的实体迁移、无线收发和仪表盘表现仍需在各自设备上核对。
