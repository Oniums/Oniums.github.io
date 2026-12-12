---
title: 用 ZHA V2 Quirk 匹配设备和映射实体
description: IAS Zone 的一个属性可以包含多种状态。用 QuirkBuilder 匹配设备，把其中的防拆标志单独显示为 Home Assistant 实体。
date: 2026-07-29 10:30:00
categories:
  - 生态适配
tags:
  - Zigbee
  - ZHA
  - Home Assistant
  - Python
---

ZHA 收到设备报告后，还要把其中的属性解释成 Home Assistant 实体。比如 IAS Zone 的 `zone_status` 把好几种状态放在同一个位图里，要单独显示防拆状态，就可以用 V2 Quirk 把 Tamper 位映射成一个二进制传感器。

<!-- more -->

## 哪些问题适合用 Quirk 处理

Quirk 位于 zigpy 和 Home Assistant 之间，可以修正设备描述、补充厂商 Cluster，也能像上面的防拆状态那样，为已有属性增加实体。常用的组成部分有以下几项。

- Matcher：识别 Manufacturer、Model 和可选的设备条件；
- Cluster modification：增加、移除或替换 Cluster；
- Entity metadata：把属性或命令映射成 Entity；
- Automation trigger：把遥控器命令映射成设备动作；
- Reporting configuration：声明需要配置的属性上报。

动手写之前，先在 zigpy 日志里确认目标报文已经到达。如果设备没有发出报告，或者无线传输、入网安全处理出了问题，修改实体映射也接不到数据。

## 用 V2 QuirkBuilder 声明防拆实体

下面用 `QuirkBuilder` 给已有的 IAS Zone Cluster 补一个实体。

```python
from zigpy.zcl.clusters.security import IasZone

from zhaquirks.builder import BinarySensorDeviceClass, QuirkBuilder

(
    QuirkBuilder("Example Manufacturer", "GENERIC-CONTACT-01")
    .binary_sensor(
        attribute_name=IasZone.AttributeDefs.zone_status.name,
        cluster_id=IasZone.cluster_id,
        device_class=BinarySensorDeviceClass.TAMPER,
        attribute_converter=lambda value: bool(
            value & IasZone.ZoneStatus.Tamper
        ),
        unique_id_suffix="tamper",
        fallback_name="Tamper",
    )
    .add_to_registry()
)
```

这里直接从 `zone_status` 里取 Tamper 位，设备发来的报文格式照旧。

## Quirk 没有匹配上时查什么

先从 ZHA Device Signature 或调试日志确认：

- Basic Cluster 的 Manufacturer；
- Model；
- Endpoint 列表；
- 每个 Endpoint 的 Profile、Device Type；
- Server / Client Cluster。

匹配时，Manufacturer 和 Model 要与设备实际返回的字符串完全一致。包装上的商品名和 Basic Cluster 中的 Model 可能相差好几个字符。

如果多个固件共用 Manufacturer 和 Model，只有部分版本需要特殊处理，就再加版本过滤或更具体的匹配条件。

关于版本范围、未知版本回退与实体一致性的完整示例，见 [ZHA Quirk 如何兼容同一型号的不同固件版本](/posts/zha-firmware-version-compatibility-guide/)。

## 什么时候替换 Cluster

只有出现以下情况才需要自定义 Cluster：

- 厂商 Cluster 未在 Zigpy 中定义；
- 属性类型、Manufacturer Code 或访问方式需要补充；
- 报告值需要稳定、可证明的转换；
- 标准 Cluster 的设备实现存在已确认偏差。

自定义属性应明确：

- Attribute ID；
- Zigbee 数据类型；
- 读写权限；
- Manufacturer Code；
- 单位与缩放；
- 无效值；
- reporting 行为。

不要根据一条抓包就猜测类型。至少验证边界值、重启和多个样机。

## Server 与 Client 方向

ZHA 中：

- `in_clusters` 对应设备提供的 Server Cluster；
- `out_clusters` 对应设备使用的 Client Cluster。

命令定义的方向也要与 Zigpy 当前 API 一致。升级 Zigpy 时，如果命令定义模型发生变化，应保持 Command ID、载荷类型和空口序列化不变。

## Entity 的名称和标识

建立 Entity 时核对：

- `endpoint_id`；
- `cluster_id`；
- `attribute_name` 或 `command_name`；
- Device Class；
- Entity Type：Standard、Config 或 Diagnostic；
- 单位、倍率和显示精度；
- `unique_id_suffix` 是否稳定且无冲突；
- 是否默认禁用。

同一个位图拆成多个实体时，每个实体都要使用稳定且不同的 suffix。已有用户依赖 Entity ID 后，不应随意更换。

## 本地加载

Home Assistant 可通过 ZHA 配置加载自定义 quirks：

```yaml
zha:
  custom_quirks_path: /config/custom_zha_quirks
```

把 Python 文件放入该目录后重启 Home Assistant。随后在设备信息与日志中确认实际加载的 Quirk 类。

已经匹配但实体没出现时，可以先重新配置设备，观察平台有没有重建实体。只有确认需要重建、现有办法又不奏效时，才考虑删除后重新配对。

## 代码检查和真机验证

开发仓库中的常见检查：

```bash
python -m py_compile path/to/quirk.py
ruff check path/to/quirk.py
pytest path/to/relevant_tests.py
```

还需要设备侧验证：

1. Quirk 被目标设备匹配；
2. 相似设备不被误匹配；
3. 属性报告更新正确实体；
4. 写入或命令使用正确 Endpoint 和方向；
5. 重启 Home Assistant 后仍可加载；
6. 设备 rejoin 后 reporting 正常；
7. 未知值不会导致异常或错误状态。

## 常见问题

| 症状 | 先检查 |
|---|---|
| Quirk 没加载 | Manufacturer、Model、签名与加载路径 |
| Quirk 加载但无实体 | Entity metadata、Cluster 方向、Entity registry |
| 实体不更新 | Attribute ID、报告方向、converter |
| 写入失败 | 权限、Manufacturer Code、Endpoint、设备唤醒 |
| 多个 Quirk 冲突 | Matcher 是否过宽、版本是否重复注册 |
| 升级后警告 | Zigpy/ZHA API 与命令定义版本 |

准备向上游提交时，按仓库当前的贡献说明运行格式、类型检查和测试。

- [zha-device-handlers](https://github.com/zigpy/zha-device-handlers)
- [Home Assistant ZHA 集成](https://www.home-assistant.io/integrations/zha/)
