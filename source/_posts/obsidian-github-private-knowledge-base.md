---
title: 用 GitHub 私有仓库同步多台设备上的 Obsidian 笔记
description: 多台设备共用一个 GitHub 私有仓库时，编辑前先拉取，写完再推送。桌面端、手机端和大附件各有需要留意的地方。
date: 2026-07-28 13:30:00
categories:
  - 搭建教程
tags:
  - Obsidian
  - Git
  - GitHub
  - 知识管理
---

Obsidian 的笔记保存在本地 Markdown 文件里，可以用 Git 跟踪修改，再通过 GitHub 私有仓库同步。换设备写作时，先拉取上一台设备推送的内容，尤其是两边都要编辑同一篇笔记的时候。

<!-- more -->

## 多台设备共用一个远端

```text
Desktop Obsidian + Git
             │
             ▼
     GitHub private repository
             ▲
             │
Mobile Git client / sync tool
             ▲
             │
Server native Git
```

同一个目录只交给一套同步工具管理。如果云盘也在后台改这些文件，解决冲突时就很难分清哪一份是自己刚写的。

## 创建私有仓库

使用 GitHub CLI：

```bash
gh repo create my-knowledge --private
git clone git@github.com:<username>/my-knowledge.git
cd my-knowledge
```

也可以先创建本地 vault，再初始化：

```bash
git init
git branch -M main
git remote add origin <private-repository-url>
```

首次推送前确认远端是否为空，避免把两个独立初始历史直接合并。

## 笔记目录怎么分

下面这套目录在电脑和手机上都能按编号排列。

```text
00-inbox/       临时捕获
10-personal/    个人记录
20-work/        工作日志与复盘
30-technical/   可复用技术知识
40-projects/    项目索引
50-library/     资料与阅读笔记
60-output/      整理完成的输出
90-archive/     非活跃内容
_assets/        普通附件
_templates/     模板
_meta/          写作与维护规则
```

随手记的内容先进 `00-inbox`，有空再按主题归档。

## 初始化 Obsidian

在 Obsidian 中选择“Open folder as vault”，打开仓库根目录。建议先配置：

- 默认新笔记位置；
- 附件统一放入 `_assets/`；
- 模板目录；
- 日记目录；
- Markdown 链接风格；
- 是否保存编辑器工作区状态。

Obsidian 的 UI 布局文件很容易在不同屏幕间冲突，可以在 `.gitignore` 排除：

```gitignore
.obsidian/workspace*.json
.obsidian/cache/
.trash/
.DS_Store
Thumbs.db
```

想让两台设备安装同一批插件，可以保留插件列表。窗口布局、当前打开的文件等本机状态适合忽略。其余配置按插件逐个检查。

## 桌面端使用 Obsidian Git

Obsidian Git 社区插件支持 commit、pull、push、diff 和定时同步。较稳妥的顺序是：

```text
pull
  -> edit
  -> review diff
  -> commit
  -> push
```

桌面端可以设置启动时拉取、定时提交。有个细节容易漏掉，commit 之后还要 push，另一台设备才能拉到这次修改。两台设备同时编辑时，自动同步间隔再短也可能发生冲突。

## 手机端的限制

Obsidian Git 官方项目明确提示移动端实现存在仓库大小、内存、SSH、rebase 和 submodule 限制。移动端可以选择更适合本机系统的 Git 客户端或 GitSync 类工具。

无论使用哪种工具，都应遵守：

1. 开始编辑前同步；
2. 同一篇长文尽量不要多设备同时修改；
3. 冲突出现后先备份双方内容；
4. 不用“强制覆盖远端”解决普通冲突；
5. 大附件先评估移动端 clone 和 pull 成本。

## 哪些内容不该进 Git 历史

私有仓库仍不应该保存：

- 密码和访问令牌；
- SSH 私钥；
- 设备证书与生产密钥；
- 未经授权的第三方机密资料；
- 可以重新生成的大型二进制文件。

文件从最新版本删除后，旧内容仍可能存在于 Git 历史。敏感数据一旦提交，应立即轮换凭据，并按需要清理历史。

## 大文件策略

Markdown 和小图片通常占不了多少空间。大型 PDF、视频和二进制文件频繁更新，仓库历史会很快膨胀，手机同步起来尤其吃力。

- 普通 PDF 控制大小；
- 原始资料与摘要分开；
- 超大、低频文件放独立资料库；
- 启用 Git LFS 前先验证所有移动端工具；
- 不把软件缓存和生成物提交进知识库。

## 哪些笔记可以发到博客

私人知识库可以包含临时假设、原始日志位置和项目上下文；公开站点只接收重新编写、脱敏和验证后的文章。

```text
快速记录
  -> 验证笔记
  -> 脱敏稿件
  -> 公开文章
```

格式、链接和敏感标记可以交给脚本检查。要公开的文章，单独挑出来放进博客仓库。这样即使整个 vault 同步到另一台电脑，临时笔记也不会跟着出现在公开站点。

## 参考资料

- [Obsidian Git](https://github.com/Vinzent03/obsidian-git)
- [Obsidian Git Getting Started](https://github.com/Vinzent03/obsidian-git/blob/master/docs/Getting%20Started.md)
- [GitHub Repository Quickstart](https://docs.github.com/en/repositories/creating-and-managing-repositories/quickstart-for-repositories)
