#!/usr/bin/env node
/**
 * Regenerate docs/news/index.md and docs/geo/index.md from date-named pages.
 * Run automatically before every VitePress build, and by autopilot agents
 * after they add a new report page.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(ROOT, 'docs');

const SOURCES = [
  {
    dir: 'news',
    label: '每日新闻摘要',
    intro: '每个工作日汇总大模型与 Agent 平台、工程效率、企业数据治理、GEO 与 AI 搜索、产业与资本等方向的行业新闻，服务产品研发团队。',
  },
  {
    dir: 'geo',
    label: 'GEO 情报日报',
    intro: '每日追踪生成式引擎优化（GEO / Generative Engine Optimization）领域的平台更新、行业动态、研究标准与竞品情报，为 CiteProbe（引探 GEO）团队提供可直接使用的情报输入。',
  },
];

async function writeIfChanged(file, content) {
  let previous = '';
  try {
    previous = await fs.readFile(file, 'utf8');
  } catch {
    // new file
  }
  if (previous === content) return false;
  await fs.writeFile(file, content, 'utf8');
  return true;
}

async function main() {
  for (const source of SOURCES) {
    const dir = path.join(DOCS, source.dir);
    await fs.mkdir(dir, { recursive: true });
    const entries = (await fs.readdir(dir))
      .filter((name) => /^\d{4}-\d{2}-\d{2}\.md$/.test(name))
      .map((name) => name.replace(/\.md$/, ''))
      .sort()
      .reverse();

    const lines = [
      `# ${source.label}`,
      '',
      source.intro,
      '',
      `共收录 ${entries.length} 期。`,
      '',
      '## 往期目录',
      '',
      ...(entries.length
        ? entries.map((date) => `- [${source.label} · ${date}](${date})`)
        : ['暂无已同步的报告。']),
      '',
    ];
    const changed = await writeIfChanged(path.join(dir, 'index.md'), lines.join('\n'));
    console.log(`[${source.dir}] index ${changed ? 'updated' : 'unchanged'} (${entries.length} pages)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
