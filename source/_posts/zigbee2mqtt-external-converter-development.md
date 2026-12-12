---
title: Zigbee2MQTT 外部转换器的开发与验证
description: Zigbee2MQTT 已经识别设备，却少了预期属性。用外部转换器在本地调试设备匹配、上报解析和控制命令。
date: 2026-07-29 10:20:00
categories:
  - 生态适配
tags:
  - Zigbee
  - Zigbee2MQTT
  - JavaScript
  - MQTT
---

Zigbee2MQTT 已经识别出设备，却没有显示某个属性时，可以先看它收到了什么报文，再查对应的转换规则。外部转换器（External Converter）可以直接加载到本地环境，调试新规则时不用改 Zigbee2MQTT 安装包。

<!-- more -->

## 写转换器前要核对的设备信息

1. 检查设备是否已在 Zigbee2MQTT 开发分支获得支持；
2. 把日志级别设为 Debug；
3. 完成设备 interview，并保存 Endpoint、Cluster 与 Basic 信息。

设备入网后，Zigbee2MQTT 还需要通过 zigbee-herdsman-converters 把上报转换成 MQTT 状态，或把控制请求转换成 Zigbee 命令。

## 从设备描述生成外部定义

打开设备的 Dev console，生成 external definition。这份定义依据访谈中发现的标准 Cluster 生成。接下来打开 Exposes 页面，逐项试读或操作，看看哪些功能已经可用。

- 设备可能没有上报全部能力；
- 厂商 Cluster 无法自动理解；
- reporting 可能尚未配置；
- 命令型遥控器可能没有普通状态属性；
- 相同 Model ID 可能对应多个厂商变体。

## Modern Extend 示例

标准温湿度与电池设备可以从最小定义开始：

```javascript
import {
    battery,
    humidity,
    temperature,
} from "zigbee-herdsman-converters/lib/modernExtend";

export default {
    zigbeeModel: ["GENERIC-ENV-01"],
    model: "GENERIC-ENV-01",
    vendor: "Example Vendor",
    description: "Temperature and humidity sensor",
    extend: [
        temperature(),
        humidity(),
        battery(),
    ],
};
```

Modern Extend 把常用的 `fromZigbee`、`toZigbee`、`exposes` 和设备配置组合在一起。温湿度和电量使用标准属性时，通常能省去手写解析和上报配置的工作。

## External Converter 放在哪里

文件通常放在与 Zigbee2MQTT `configuration.yaml` 同级的 `external_converters` 目录，例如：

```text
data/
├── configuration.yaml
└── external_converters/
    └── generic-env.mjs
```

也可以从前端的 Settings → Dev console → External converters 加载和更新。

当前版本对外部 JavaScript 有额外安全控制。它会在 Zigbee2MQTT 进程中执行任意代码，只应在隔离的开发环境中启用，并只加载经过审查的来源。

## fromZigbee 解析设备上报

`fromZigbee` 负责把设备发来的消息转换成平台状态或 action：

```text
Attribute Report / Read Response / Cluster Command
  -> 匹配 cluster 与 message type
  -> 解析原始字段
  -> 校验范围和特殊值
  -> 返回 MQTT property
```

如果日志持续出现 `No converter available`，先确认：

- Cluster 名称；
- Message type；
- Endpoint；
- Attribute 或 Command ID；
- 是否已存在可复用 converter；
- 是否已经被某个 modern extend 覆盖。

如果先用一个通配的 converter 吞掉所有消息，日志里看不到提示，遗漏的属性反而更难找。

## toZigbee 处理读写和控制请求

`toZigbee` 把 MQTT Set/Get 转换成 Attribute Read/Write 或 Cluster Command。必须定义：

- 支持的 property；
- 输入类型和范围；
- 枚举字符串与协议数值；
- 目标 Endpoint；
- Manufacturer Code；
- 写入后的状态确认策略；
- 错误返回。

下发函数返回后，检查设备响应，再看回读结果或后续报告里的值有没有变化。

## Exposes 决定平台能读写哪些属性

`exposes` 决定前端和 MQTT 使用者看到什么。每个 property 应明确：

- 名称与显示 Label；
- 读、写、状态访问；
- 数据类型；
- 单位；
- 最小值、最大值和步进；
- 枚举；
- Endpoint 后缀；
- 描述。

MQTT property 经常被直接写进自动化。只想改界面显示时，保留原来的 property 名，再调整显示文案。

## 在 configure 中配置上报

设备没有主动上报时，可能需要在 `configure` 中：

- bind 到 Coordinator Endpoint；
- Configure Reporting；
- 读取倍率、除数或初始状态；
- 设置厂商初始化属性。

对休眠终端，配置请求要落在唤醒窗口内，还得测试错过窗口后能否重试。设备断电、重新入网和恢复出厂后，再分别检查上报配置。

## 匹配多个设备变体

`zigbeeModel` 简单但可能过宽。多个厂商共用同一 Model ID 时，应使用更精确的 fingerprint 条件，并把真正相同的行为复用到公共 extend。

兼容层次建议：

```text
标准 modern extend
  -> 品类公共 converter
  -> 厂商公共逻辑
  -> 设备或固件差异
```

把共用逻辑留在 extend 里，设备差异放到各自的定义中，转换函数就不用反复判断 Model。

## 验证清单

1. Converter 成功加载；
2. 只匹配预期设备；
3. Exposes 完整且访问方向正确；
4. 所有上行属性和命令均可解析；
5. Set/Get 有真实设备结果；
6. reporting、单位和缩放正确；
7. 多 Endpoint property 不冲突；
8. Zigbee2MQTT 重启后仍可加载；
9. 设备断电和 rejoin 后恢复；
10. Debug 日志没有未解释的消息和异常。

外部转换器验证通过后，可以按 zigbee-herdsman-converters 的目录结构整理成 TypeScript 定义，提交上游。等实际安装的版本已经包含这项支持，再移走本地转换器，避免重复匹配。

## 官方资料

- [支持新设备](https://www.zigbee2mqtt.io/advanced/support-new-devices/01_support_new_devices.html)
- [External Converters](https://www.zigbee2mqtt.io/advanced/more/external_converters.html)
- [Exposes](https://www.zigbee2mqtt.io/guide/usage/exposes.html)
- [外部脚本安全说明](https://www.zigbee2mqtt.io/advanced/zigbee/03_secure_network.html)
