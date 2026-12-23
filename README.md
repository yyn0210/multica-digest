# Multica 每日情报归档

这个仓库归档 Multica 工作区中两个自动化任务的产出，并使用 VitePress 自动构建、部署到 GitHub Pages：

- **每日新闻摘要**：`docs/news/` → `/news/`
- **GEO 情报日报**：`docs/geo/` → `/geo/`

## 工作方式

1. 两个 Multica autopilot 以 `run_only` 模式每天定时运行，不创建 issue。
2. 任务执行完成后，agent 直接克隆本仓库，把当天的 Markdown 报告写入 `docs/news/YYYY-MM-DD.md` 或 `docs/geo/YYYY-MM-DD.md`，运行 `npm run index` 更新目录，然后提交并推送到 `main`。
3. 推送会触发 GitHub Actions：安装依赖 → 构建 VitePress → 部署到 GitHub Pages。
4. 历史迁移脚本 `npm run sync` 保留用于从旧 issue 补录内容，日常流程不依赖它。

## 本地开发

```bash
npm install
npm run index
npm run docs:dev
```

构建：

```bash
npm run docs:build
npm run docs:preview
```

## 页面格式

新增报告页面需包含 frontmatter：

```markdown
---
title: "每日新闻摘要 · 2026-12-23"
date: "2026-12-23"
---
```

`docs/*/index.md` 由 `npm run index` 自动生成，请勿手工编辑。
