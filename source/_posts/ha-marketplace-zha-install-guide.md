---
title: 在 Home Assistant Marketplace 安装和启用 ZHA Quirks Lab
date: 2026-12-11 20:00:00
categories:
  - 搭建教程
tags:
  - Home Assistant
  - ZHA
  - Marketplace
description: Marketplace 显示已安装后，还要在设备与服务里启用 ZHA Quirks Lab，再检查原设备的实体、仪表盘和自动化。
---

Home Assistant 的 Marketplace 显示“已安装”，只说明集成文件已经下载到本机。要让 ZHA 用上新的设备适配规则，还得在“设备与服务”里启用 ZHA Quirks Lab。

安装前，先在项目 README 里确认设备受支持，再记下设备页现有的实体，以及自动化用到的实体 ID。更新后有些动作可能换了调用方式。

<!-- more -->

## 仓库该加到哪里

从 Home Assistant 2026.11 起，系统内置了 Marketplace，可以直接安装原先通过 HACS 获取的社区内容。ZHA Quirks Lab 属于 Integration，从 **设置 → Marketplace** 添加。若项目说明写的是 Supervisor 应用，比如 Mihomo Manager，就要去应用商店添加仓库。[Marketplace 官方说明](https://www.home-assistant.io/integrations/marketplace/) · [2026.11 发布说明](https://www.home-assistant.io/blog/2026/11/04/release-202611/)

## 安装并启用 ZHA Quirks Lab

1. 在“设置 → 关于”确认 Home Assistant 版本至少为 **2026.12.2**。先配置好 ZHA，已配对的设备可以继续使用原来的网络。
2. 打开下面的 Marketplace 仓库链接，确认页面上的所有者是 `Oniums`、仓库是 `zha-quirks-lab`，再选择安装。手工添加时，在 Marketplace 选择通过链接添加仓库，类别选 **Integration**。
3. 按安装页提示完成重启。接着打开下面的“启用集成”入口，阅读提示并确认。回到 **设置 → 设备与服务**，应该能找到 ZHA Quirks Lab 的配置条目。
4. 打开 **ZHA → 设备**，在原设备页查看报警开关、音量和持续时间。首次加载规则时，集成可能会重载 ZHA。此时同一协调器下的设备会短暂显示不可用。

[在 Marketplace 打开仓库](https://my.home-assistant.io/redirect/marketplace_repository/?owner=Oniums&repository=zha-quirks-lab&category=integration) · [启用集成](https://my.home-assistant.io/redirect/config_flow_start/?domain=zha_quirks_lab) · [适用设备与安装说明](https://github.com/Oniums/zha-quirks-lab)

## 核对仪表盘和已有的自动化

ZHA Quirks Lab 从 v0.2.0 开始提供仪表盘控制卡。按提示重启后，刷新浏览器，进入仪表盘编辑模式，在“添加卡片”里搜索 README 列出的卡片名，选好设备并保存。

卡片上某一项显示“—”时，打开设备的实体列表，看看对应的实体是否存在、是否启用、当前能否访问。

设备名没变，自动化用的动作却可能变了。比如旧规则通过警报器实体启动报警，新规则可能改用开关实体。打开原有自动化，对照安装前记下的实体 ID，连同启动和停止动作一起核对。

## 常见问题与回退方法

| 看到的现象 | 下一步 |
| --- | --- |
| Marketplace 能看到仓库，设备与服务里没有配置条目 | 核对是否完成安装、提示的重启和“启用集成” |
| 配置条目存在，原设备页仍是旧实体 | 核对设备是否在项目支持范围，以及之前是否装过优先匹配的本地 Quirk |
| 设备页已经变化，仪表盘仍旧 | 核对卡片选中的设备、实体可用性，再刷新前端 |
| 需要回退 | 先留存自动化目标，再移除实验集成和对应的 Marketplace 文件，按项目说明重启，重新核对原实体 |

仓库里的自动化测试覆盖了规则匹配和注册逻辑。实体能否顺利迁移、设备能否响应控制，还要在实际使用的 HA 实例上验证。
