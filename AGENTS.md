# AGENTS.md — Oniums Blog

## Scope And Entry Points

- Read `README.md` for the current site layout, build commands, and publication boundaries.
- This repository owns public-ready technical articles in `source/_posts/`. Private notes are source material, not a replacement delivery location.
- This is a Hexo site task, not a firmware change. Do not apply product classification, firmware plan approval, hardware builds, mirror sync, or Jenkins gates to article work.
- Keep this file and `CLAUDE.md` aligned.

## Intent And Completion

- Standing authorization (2026-09-10): “写博客”, “写文章” or “整理成教程” defaults to preparing the article here, de-identifying it, verifying generated pages, then committing, pushing `main`, and verifying Pages plus the live article. Do not repeatedly ask for publication approval.
- “先看大纲” or an explicit request for review only: provide that reviewable result without expanding into a full article or publication.
- “发布到博客” or “推送上线”: after content/privacy checks, commit only the authorized source and its generated output, push the blog branch, and verify Pages plus the live article. Preserve any explicit narrower instruction.
- Explicit draft-only, outline-only, review-only or no-push requests override the standing publication authorization. If unrelated local commits or edits would be published, stop at that specific boundary and report it; do not publish them incidentally.
- In the final response, distinguish local draft, checks passed, committed, pushed, and live verification. Do not label a local build as published.

## Article Style

- 技术文章直接写主题、现象、操作和结果。标题和小标题用陈述式短语，摘要给出具体内容，开头从实际场景或已核实的结果写起。
- 不用虚空问话、自问自答、反问或悬念引出下文。不替读者提问，不编造对白、第一人称经历、习惯或心理活动。缺少证据时直接说明未验证的部分。
- 教程给出可执行的步骤和预期结果。排障记录写清触发条件、证据和结论。区分演示数据、仿真结果与实机观察。
- 发布前逐篇复核本次改动的标题、摘要、导语、小标题、正文、结尾、分镜和封面。检查问号以及“为什么”“怎么办”“怎么会”“你可能会问”等无问号设问，改写整句，不能只删问号。保留代码、URL 和必要的原文引用。同步核对首页、搜索、订阅和动画中的文案。

## Content And Verification

- Keep public content within the privacy boundaries in `README.md`. Do not copy raw work logs, confidential source material, credentials, device identifiers, or private filesystem links into public articles.
- Follow existing article frontmatter and lowercase English kebab-case filenames. Link related public posts; keep private-source provenance in the private source area when necessary.
- For site content, template, configuration, or build-tool changes, run `npm run prepare-pages`. It includes the full checks and controlled generated-output synchronization; do not run the same checks twice without a new reason.
- For changes confined to root instruction files or the repository README, review consistency, Markdown links, privacy, and the scoped diff. A full site rebuild is unnecessary because these are not article sources.
- Inspect the affected source and generated diff before publication. Never hand-edit generated HTML as a substitute for editing Hexo source.
- After an authorized push, verify the Pages build revision and live article. If verification fails, report the actual state rather than claiming completion.
- Do not automatically copy the full article back into a private knowledge base. Use a link or distinct private supporting notes when needed.
