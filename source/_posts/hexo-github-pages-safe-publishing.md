---
title: 用 Hexo 和 Fluid 搭建 GitHub Pages 博客
description: 用 Hexo 和 Fluid 在本地预览文章，再选择由 GitHub Actions 构建，或把本地生成的静态文件推送到发布分支。
date: 2026-07-28 14:00:00
categories:
  - 搭建教程
tags:
  - Hexo
  - GitHub Pages
  - Fluid
  - 隐私检查
---

Hexo 会把文章、主题和静态资源生成到 `public/`。发布到 GitHub Pages 时，既可以让 GitHub Actions 构建这个目录，也可以在本地构建后同步到发布分支。两种方式都要检查最终页面，尤其是首页上看不见的搜索索引和订阅源。

<!-- more -->

## 源文件和发布目录

Hexo 把 `source/` 中的 Markdown 和静态资源渲染到 `public/`：

```text
source Markdown
  -> Hexo generate
  -> public static files
  -> checks
  -> GitHub Pages
```

GitHub Pages 支持两类发布方式：

1. 从指定分支的根目录或 `docs/` 目录发布；
2. 使用 GitHub Actions 构建并部署 artifact。

如果只想在仓库里维护源码，可以采用 GitHub 和 Hexo 文档里的 Actions 方案，由 CI 生成 `public/`。选择从分支根目录发布时，还要负责同步生成文件，清理已经下线的页面。

## 初始化 Hexo

准备 Node.js 和 Git 后：

```bash
npm install -g hexo-cli
hexo init my-site
cd my-site
npm install
```

安装 Fluid：

```bash
npm install --save hexo-theme-fluid
```

在 `_config.yml` 中启用：

```yaml
title: My Notes
url: https://username.github.io
root: /
theme: fluid
language: zh-CN
```

把主题的自定义选项放进站点仓库里的 `_config.fluid.yml`。这样即便重新安装依赖，配置也还在，改了什么可以直接看 Git diff。

## 建立内容结构

建议至少区分：

```text
source/
├── _posts/       # 按日期发布的文章
├── about/        # 关于页面
├── projects/     # 项目与实践
├── css/          # 自定义样式
└── img/          # 公开图片
```

文章使用 YAML front matter：

```yaml
---
title: 一篇文章
date: 2026-07-28 10:00:00
categories:
  - 工程实践
tags:
  - 调试
---
```

## 在本地检查生成结果

先清理上次的输出，重新生成页面。

```bash
hexo clean
hexo generate
hexo server
```

构建通过后，打开生成目录，重点看下面几项。

- 首页、404、文章和独立页面是否存在；
- HTML 中的站内 `href`、`src` 是否有目标；
- 默认主题示例是否残留；
- sitemap、feed 和搜索索引是否包含新内容；
- 删除页面是否仍残留在生成目录；
- CSS 是否可以正常解析。

把检查写进 `package.json`：

```json
{
  "scripts": {
    "clean": "hexo clean",
    "build": "hexo generate",
    "check": "npm run clean && npm run build && node tools/check-site.mjs"
  }
}
```

## 在构建时检查敏感内容

私有路径、占位文字和内部标识有固定写法，适合交给脚本查。例如，可以列一份禁止出现在发布目录里的字符串。

```js
const forbiddenMarkers = [
  "真实姓名",
  "公司全称",
  "内部产品代号",
  "PRIVATE_KEY",
  "BEGIN CERTIFICATE"
];
```

扫描时把生成的 HTML、搜索索引、Feed 和站点地图也算进去。只看 Markdown 容易漏掉以下内容。

- 已删除源文件可能仍残留在旧生成目录；
- 页面摘要可能进入 meta description；
- 搜索索引可能保存正文副本；
- 导航和站点地图可能继续暴露旧地址。

手机号可以使用格式规则检测：

```js
const phonePattern = /\b1[3-9]\d{9}\b/g;
```

格式检查能找出形似手机号的字符串。邮箱、芯片型号等信息是否适合公开，仍要结合文章内容判断。

## 两种部署方式

### 方案 A：GitHub Actions

把 `public/` 加入 `.gitignore`，CI 中执行安装、构建、检查和部署：

```text
checkout
  -> npm ci
  -> npm run check
  -> upload-pages-artifact(public)
  -> deploy-pages
```

在仓库 `Settings → Pages` 中选择 GitHub Actions。Node.js 主版本应与本地验证环境一致。

### 方案 B：分支目录发布

如果从 `main / (root)` 发布，根目录必须包含最终 `index.html`。此时需要受控同步脚本：

```text
clean
  -> generate public/
  -> checks pass
  -> remove known old generated targets
  -> copy current output to publish root
```

不要简单覆盖现有文件，否则已经删除的文章目录可能继续在线。

## 核对 Pages 实际部署的版本

推送后，到仓库的 Pages 记录里找到对应提交，再打开正式域名核对。

1. Pages 构建对应的是当前提交；
2. 状态为成功；
3. 首页和核心页面返回 200；
4. 已删除页面返回 404；
5. 线上 HTML 不含禁止标记；
6. 本地与远端提交一致。

比如删掉一篇文章后，除了看首页列表，还要访问原链接，搜一遍旧标题。旧目录或搜索索引没有一起更新，读者就仍可能找到它。私人笔记中的案例也要另写成公开稿，补上复现条件，去掉身份和内部信息。

## 参考资料

- [Hexo Setup](https://hexo.io/docs/setup.html)
- [Hexo GitHub Pages](https://hexo.io/docs/github-pages)
- [Fluid Theme Repository](https://github.com/fluid-dev/hexo-theme-fluid)
- [GitHub Pages 发布源配置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
