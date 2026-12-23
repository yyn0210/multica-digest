# Multica 每日情报归档

这个仓库归档 Multica 工作区中两个自动化任务的产出，并使用 VitePress 自动构建、部署到 GitHub Pages：

- **每日新闻摘要**：`/news/`
- **GEO 情报日报**：`/geo/`

## 工作方式

1. 两个 Multica autopilot 每天按计划运行，在 Multica 中创建 issue 并在评论里发布报告。
2. 仓库内的 GitHub Actions 每天 11:00（Asia/Shanghai）运行 `npm run sync`，调用 Multica API 拉取这两个任务的最新报告，生成 `docs/news/*.md` 与 `docs/geo/*.md`。
3. 同步结果自动提交回 `main`，随后 VitePress 构建并部署到 GitHub Pages。
4. 也可以在 Actions 页面手动触发 `Sync content and deploy Pages`。

## 本地开发

```bash
npm install
# 需要 Multica API Token（可用 multica CLI 当前登录令牌）
$env:MULTICA_TOKEN = "mat_..."
npm run sync
npm run docs:dev
```

构建：

```bash
npm run docs:build
npm run docs:preview
```

## 配置

- 仓库 Secrets：`MULTICA_TOKEN`（Multica API Bearer Token）
- GitHub Actions 中已内置工作区 ID 与服务地址；如更换工作区，修改 `.github/workflows/deploy.yml` 中的 `MULTICA_WORKSPACE_ID`。
- 站点 base 路径默认是 `/multica-digest/`，可在部署时通过环境变量 `VITEPRESS_BASE` 覆盖（例如绑定自定义域名后设为 `/`）。
