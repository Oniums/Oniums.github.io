---
title: 给 WATCH FIT 4 写一个计数器 App
date: 2026-12-16 15:45:00
categories:
  - 搭建教程
tags:
  - HarmonyOS
  - Lite Wearable
  - JavaScript
description: 从 DevEco Studio 的 Lite Wearable 模板写起，做一个可以加一和清零的计数器。附页面代码、HAP 检查方法，以及只有 iPhone 时能做到哪一步。
---

给 WATCH FIT 4 写个自己用的小应用，我最先卡住的地方是手机。手表平时配着 iPhone 用，能在运动健康里看到应用市场，可自己编出来的 HAP 要从哪里装进去？

查完[轻量级智能穿戴开发指南](https://developer.huawei.com/consumer/cn/doc/lite-wearable-guides/lite-wearable-bpta-guide/)，我把手头的工作分成了两段。写页面、构建、检查打进包里的脚本，电脑上就能做。按这份指南安装调试包，还要准备一台**运行 HarmonyOS 5 以前版本的华为手机**。这里说的是手机的系统版本。

我先做了个计数器。点两下加一，再点清零，刚好能把布局、事件和数据绑定都试一遍。**这次实际跑到了电脑端的脚本测试，手表安装和触摸效果还没验证。**

<!-- more -->

## 新建工程时找带 Lite 的模板

在[开发套件支持设备清单](https://developer.huawei.com/consumer/cn/doc/harmonyos-releases/support-device/)中搜索 WATCH FIT 4，可以在 Lite Wearable 一栏找到它。打开 DevEco Studio，新建工程时选 `[Lite]Empty Ability`，设备类型选 `Lite Wearable`。如果创建出来的首页是一个 `.ets` 文件，先回头核对模板，下面这个例子用的是 HML、CSS 和 JavaScript。

保留模板生成的应用入口和配置。在 `config.json` 的 `module.js` 里找 `pages`，看看排在第一位的页面。下面假设它叫 `pages/index/index`。在工程里找到这组同名文件，直接改首页就够了。

## 让两个按钮共用一个数字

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

## HAP 里怎么找不到 index.js

用 DevEco Studio 的 Build 菜单构建 HAP，在模块的 `build/outputs` 下找这次生成的包。先留一份未签名产物做检查。下面这条命令用 Python 列出压缩包内的文件，把文件名换成实际路径即可。

```bash
python -m zipfile -l counter-unsigned.hap
```

我在 Windows 上还试了一条离线构建路径，用的是 [OpenHarmony 4.1 Release SDK](https://repo.huaweicloud.com/openharmony/os/4.1-Release/) 的 JS、ETS、toolchains 组件和 Hvigor 4.1.2。构建提示找不到 `sdk.dir` 时，我把当前进程的 `OHOS_BASE_SDK_HOME` 指向**包含 `11` 子目录的上一级目录**，这套组合才找到 SDK。这个目录名只对应这次实验，照着 IDE 模板做可以跳过这一步。

那次生成的未签名 HAP 打开后只有一个 BIN。我把它和构建目录里的 BIN 逐字节比较，两份相同。再往里查，页面脚本和配置都封在 BIN 里。把编译后的脚本交给 SDK 附带的 JerryScript，模拟页面数据绑定并调用点击回调，读到了 `0、1、2、0`。

这一步能查出改错页面、打进旧脚本之类的问题。字有多大、按钮能不能点到、手表是否接受签名，仍然要拿到表上试。上面的页面代码为讲解重新整理过，离线构建用的是当时的计数器样例。

## 有了调测手机，怎么把包送上手表

下面按官方[注册调试设备](https://developer.huawei.com/consumer/cn/doc/App/agc-help-add-device-0000001946142249/)里“运动手表”的步骤和[安装说明](https://developer.huawei.com/consumer/cn/doc/harmonyos-faqs/app-debugging-faq-0005/)整理。

1. 在符合前面版本条件的手机上更新运动健康，安装应用调测助手。通过运动健康配对手表，确认调测助手能显示手表型号和 UDID。
2. 在开发者中心添加调试设备，填入**手表**的 UDID。为应用准备调试证书和调试 Profile，生成 Profile 时要选中这块表，核对应用包名与工程一致。
3. 在 DevEco Studio 的签名配置中选择手动签名，配置匹配的密钥库、别名、证书和 Profile，重新构建。Lite Wearable 无法直接连接 IDE 做自动签名。签名文件和密码留在本机。
4. 把这次生成的**已签名 HAP** 复制到手机的 `/sdcard/haps/` 目录。打开应用调测助手，确认当前连接的表，进入“应用管理”选择安装包。
5. 从手表应用列表启动计数器。再点两次加一、一次清零。接着连点到两位数，看看数字有没有被裁掉，也留意一次点击会不会加两次。

如果手边只有 iPhone，可以先把前三个页面文件和电脑上的构建结果留好。[应用市场说明](https://consumer.huawei.com/cn/support/content/zh-cn15903440/)讲的是已经上架的应用。要判断自己的调试包能不能装，我会先在调测助手里找这块表的 UDID。这个入口还没找到，反复改页面代码也解决不了安装问题。
