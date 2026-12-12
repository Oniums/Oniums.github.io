---
title: Zephyr 构建误用旧 SDK 的原因与处理
description: 切换 SDK 后，构建仍可能引用旧路径。检查 CMakeCache.txt 和 build.ninja，定位路径来源，再重建受影响的目录。
date: 2026-07-28 14:30:00
categories:
  - 问题排查
tags:
  - Zephyr
  - CMake
  - west
  - 构建系统
---

切换 Zephyr SDK 或 Git worktree 后，构建日志里有时还会冒出已经删掉的目录。先打开这次实际使用的构建目录，搜一下 `CMakeCache.txt` 和 `build.ninja`。如果旧路径也在那里，通常是上一次配置留下来的。

<!-- more -->

## 什么情况下会复用旧路径

- 为验证一个补丁，临时复制了一份 SDK；
- 在多个 Zephyr 版本或厂商 SDK 之间切换；
- 使用 worktree 隔离实验，但沿用了原来的输出目录；
- 临时目录已经删除，普通构建仍报其中的路径不存在；
- `west build -p always` 在真正编译前就失败。

从第一条报错往回看。如果出错的是 CMake 配置或 pristine 脚本，编译器可能还没碰到应用源码。

## 为什么缓存会记住旧路径

Zephyr 构建系统基于 CMake。首次配置时，CMake 会在构建目录生成 `CMakeCache.txt`，保存配置项和依赖路径；`build.ninja`、生成脚本和子目录中也可能写入绝对路径。

一次配置会把这些输入留在构建目录里。

```text
源代码 + Board + SDK + Toolchain + Kconfig
                  │
                  ▼
            CMake build tree
```

只替换源代码或环境变量，并不会保证已有 build tree 自动变成另一套配置。Zephyr 官方文档也说明，首次选中的 Zephyr package 会被后续构建沿用；切换安装位置时需要 pristine build。

## 按阶段定位

### 确认最早报错的阶段

```text
pristine / clean
  -> CMake configure
  -> devicetree / Kconfig
  -> compile
  -> link
  -> package
```

如果最早的错误出现在 `pristine.cmake`、`find_package(Zephyr)` 或生成 Ninja 文件的地方，就沿着报错中的路径去查构建配置。

### 检查缓存中的路径

在明确的构建目录中检查关键项：

```bash
rg 'ZEPHYR_BASE|Zephyr_DIR|BOARD_DIR|TOOLCHAIN_ROOT' \
  build/app/CMakeCache.txt
```

重点确认：

- 路径是否存在；
- 是否仍指向临时目录；
- Board 和工具链是否属于当前环境；
- 当前命令使用的输出目录是否与预期一致。

### 识别上次留下的产物

有些构建脚本失败后，仍会列出目录里的 `.elf`、`.bin` 或 `.map`。要判断这些文件是不是本轮生成的，可以核对下面几项。

- 构建命令的退出码；
- 日志是否完整经过 link 和 package；
- 产物修改时间是否晚于本次开始时间；
- 版本、尺寸或哈希是否来自当前输入。

## 修复方法

如果缓存明确绑定到已经失效的 SDK，删除具体的生成目录，然后重新配置：

```bash
cmake -E remove_directory build/app
west build -b <board> -d build/app path/to/app
```

执行删除前应确认目标是项目内的生成目录，不要对工作区根目录使用宽泛的递归删除。

如果构建目录仍能正常执行 pristine，也可以使用：

```bash
west build -p always -b <board> -d build/app path/to/app
```

如果连 pristine 脚本本身都引用了已经失效的路径，它也会在清理时失败。这时才需要手动移走确认过的生成目录，重新配置。

## 如何避免再次发生

为不同 SDK、Board 和构建类型分配不同目录：

```text
build/
├── app-main-release/
├── app-main-debug/
└── app-sdk-experiment/
```

进一步可以在构建入口加入保护：

1. 输出实际 `ZEPHYR_BASE`、Board 和 Toolchain；
2. 检测缓存路径是否存在；
3. SDK 身份变化时拒绝增量构建；
4. 实验构建必须指定独立输出目录；
5. 成功摘要只在命令退出码为零后生成。

## 重新配置后仍然编不过

先在新日志里核对 SDK、编译器和应用路径。旧路径已经消失，报错转到了 Kconfig、Devicetree、编译或链接阶段，就从新的第一条错误继续查。反复清缓存通常解决不了后面的错误。

## 参考资料

- [Zephyr Application Development](https://docs.zephyrproject.org/latest/develop/application/index.html)
- [Zephyr west build](https://docs.zephyrproject.org/latest/develop/west/build-flash-debug.html)
- [Zephyr CMake Package](https://docs.zephyrproject.org/latest/build/zephyr_cmake_package.html)
