---
title: WATCH FIT 4 自定义 App 开发与调测流程
date: 2026-12-16 15:45:00
categories:
  - 搭建教程
tags:
  - HarmonyOS
  - Lite Wearable
  - JavaScript
description: 用 DevEco Studio 的 Lite Wearable 模板做一个计数器，附首页源码、HAP 检查步骤和真机调测所需的手机与签名配置。
---

WATCH FIT 4 使用 Lite Wearable 开发模板。这个例子用一个数字和两个按钮实现计数与清零，页面只涉及 HML、CSS 和 JavaScript。

开发和构建可以在电脑上完成。按[轻量级智能穿戴开发指南](https://developer.huawei.com/consumer/cn/doc/lite-wearable-guides/lite-wearable-bpta-guide/)安装调试包，还需要一台**运行 HarmonyOS 5 以前版本的华为手机**。这个版本要求针对手机。日常用 iPhone 配对手表的用户，可以先在电脑上完成页面开发和脚本测试。

本次离线测试验证了计数器的点击逻辑。手动签名和安装步骤依据官方文档整理，尚未在手表上验证。

<!-- more -->

## 创建 Lite Wearable 工程

在[开发套件支持设备清单](https://developer.huawei.com/consumer/cn/doc/harmonyos-releases/support-device/)中搜索 WATCH FIT 4，可以在 Lite Wearable 一栏找到它。打开 DevEco Studio，新建工程时选 `[Lite]Empty Ability`，设备类型选 `Lite Wearable`。如果创建出来的首页是一个 `.ets` 文件，先回头核对模板，下面这个例子用的是 HML、CSS 和 JavaScript。

保留模板生成的应用入口和配置。在 `config.json` 的 `module.js` 里找 `pages`，看看排在第一位的页面。下面假设它叫 `pages/index/index`。在工程里找到这组同名文件，直接改首页就够了。

## 计数器首页

可以[下载计数器首页的三个文件](/playground/lite-wearable/counter-page.zip)，放进新建工程的首页目录。压缩包里只有页面源码，项目配置和签名沿用自己的工程。

`index.hml` 里给计数值留一整行。两个按钮分开放，戴着手表点的时候不容易误碰清零。

```html
<div class="page">
  <text class="value">{{count}}</text>
  <input class="key" type="button" value="+1" onclick="addOne"></input>
  <input class="key" type="button" value="清零" onclick="reset"></input>
</div>
```

`index.css` 用纵向排列。预览时选方形表屏，检查最下面的按钮有没有被圆角裁掉。

```css
.page {
  width: 100%;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: #101820;
}
.value {
  color: #ffffff;
  font-size: 48px;
  text-align: center;
  width: 100%;
  height: 80px;
}
.key {
  width: 200px;
  height: 64px;
  margin-top: 16px;
  font-size: 28px;
  color: #ffffff;
  background-color: #126453;
}
```

`index.js` 只保留当前页面的计数，重新创建页面时从 0 开始。

```js
export default {
  data: { count: 0 },

  // “+1”按钮的点击回调，更新页面绑定的计数。
  addOne() {
    this.count += 1;
  },

  // 清零按钮只修改内存里的值，不写入存储。
  reset() {
    this.count = 0;
  }
};
```

用预览器打开首页，按 `+1 → +1 → 清零`，预期依次看到 `0 → 1 → 2 → 0`。如果首页还是模板原来的文字，先查 `pages` 指向的文件。按钮能显示但数字没变，就把 `onclick` 里的名字与 JS 方法逐个核对，再看改的是不是 `{{count}}` 绑定的字段。

## 构建 HAP 并检查页面脚本

用 DevEco Studio 的 Build 菜单构建 HAP，在模块的 `build/outputs` 下找这次生成的包。先留一份未签名产物做检查。下面这条命令用 Python 列出压缩包内的文件，把文件名换成实际路径即可。

```bash
python -m zipfile -l counter-unsigned.hap
```

Windows 离线构建使用了 [OpenHarmony 4.1 Release SDK](https://repo.huaweicloud.com/openharmony/os/4.1-Release/) 的 JS、ETS、toolchains 组件和 Hvigor 4.1.2。第一次构建提示找不到 `sdk.dir`。将当前进程的 `OHOS_BASE_SDK_HOME` 指向**包含 `11` 子目录的 SDK 根目录**后，构建成功。这个目录结构只在上述版本组合中验证过。

这次生成的未签名 HAP 里只有一个 BIN，和构建目录里的 BIN 逐字节一致。页面脚本和配置都在 BIN 内。用 SDK 附带的 JerryScript 模拟页面数据绑定，依次调用两次加一和一次清零，计数从 `0` 变为 `1、2、0`。

离线构建用的是当时的计数器样例。文中整理后的代码也单独跑过点击回调。控件布局、触摸响应和签名校验仍需在手表上检查。

## 注册调试设备、签名和安装

下面按官方[注册调试设备](https://developer.huawei.com/consumer/cn/doc/App/agc-help-add-device-0000001946142249/)里“运动手表”的步骤和[安装说明](https://developer.huawei.com/consumer/cn/doc/harmonyos-faqs/app-debugging-faq-0005/)整理。

1. 在符合前面版本条件的手机上更新运动健康，安装应用调测助手。通过运动健康配对手表，确认调测助手能显示手表型号和 UDID。
2. 在开发者中心添加调试设备，填入**手表**的 UDID。为应用准备调试证书和调试 Profile，生成 Profile 时要选中这块表，核对应用包名与工程一致。
3. 在 DevEco Studio 的签名配置中选择手动签名，配置匹配的密钥库、别名、证书和 Profile，重新构建。Lite Wearable 无法直接连接 IDE 做自动签名。签名文件和密码留在本机。
4. 把这次生成的**已签名 HAP** 复制到手机的 `/sdcard/haps/` 目录。打开应用调测助手，确认当前连接的表，进入“应用管理”选择安装包。
5. 从手表应用列表启动计数器。再点两次加一、一次清零。接着连点到两位数，看看数字有没有被裁掉，也留意一次点击会不会加两次。

[运动健康的应用市场](https://consumer.huawei.com/cn/support/content/zh-cn15903440/)提供已上架的应用。自行构建的调试包需要在应用调测助手里安装。如果助手里没有显示手表型号和 UDID，先核对手机系统版本、配对状态和当前连接的设备。
