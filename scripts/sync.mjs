#!/usr/bin/env node
/**
 * Sync the reports produced by the two Multica autopilots
 * ("每日新闻摘要" and "GEO 情报日报") into VitePress markdown pages.
 *
 * Required env:
 *   MULTICA_TOKEN        Multica API token (Bearer)
 * Optional env:
 *   MULTICA_SERVER_URL   default: https://api.multica.ai
 *   MULTICA_WORKSPACE_ID default: 1e89cd66-f258-49bc-a9bf-f46db60cc6aa
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DOCS = path.join(ROOT, 'docs');

const SERVER = (process.env.MULTICA_SERVER_URL || 'https://api.multica.ai').replace(/\/$/, '');
const WORKSPACE_ID = process.env.MULTICA_WORKSPACE_ID || '1e89cd66-f258-49bc-a9bf-f46db60cc6aa';
const TOKEN = process.env.MULTICA_TOKEN;

if (!TOKEN) {
  console.error('MULTICA_TOKEN is required');
  process.exit(1);
}

const SOURCES = [
  {
    key: 'news',
    label: '每日新闻摘要',
    dir: 'news',
    intro: '每个工作日汇总大模型与 Agent 平台、工程效率、企业数据治理、GEO 与 AI 搜索、产业与资本等方向的行业新闻，服务产品研发团队。',
    match: /^每日新闻摘要\s*[·\-—]\s*(\d{4}-\d{2}-\d{2})/,
  },
  {
    key: 'geo',
    label: 'GEO 情报日报',
    dir: 'geo',
    intro: '每日追踪生成式引擎优化（GEO / Generative Engine Optimization）领域的平台更新、行业动态、研究标准与竞品情报，为 CiteProbe（引探 GEO）团队提供可直接使用的情报输入。',
    match: /^GEO\s*情报日报\s*[·\-—]\s*(\d{4}-\d{2}-\d{2})/,
  },
];

async function apiGet(url) {
  const res = await fetch(`${SERVER}${url}`, {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`GET ${url} failed: ${res.status} ${res.statusText} ${body.slice(0, 200)}`);
  }
  return res.json();
}

async function fetchAllIssues() {
  const issues = [];
  const limit = 100;
  let offset = 0;
  while (true) {
    const data = await apiGet(
      `/api/issues?workspace_id=${encodeURIComponent(WORKSPACE_ID)}&limit=${limit}&offset=${offset}`,
    );
    const page = data.issues || [];
    issues.push(...page);
    offset += page.length;
    if (!page.length || offset >= (data.total ?? issues.length)) break;
  }
  return issues;
}

async function fetchComments(issueId) {
  const data = await apiGet(`/api/issues/${encodeURIComponent(issueId)}/comments`);
  return Array.isArray(data) ? data : data.comments || [];
}

function pickReportComment(comments) {
  const candidates = comments
    .filter((c) => c.type !== 'system' && typeof c.content === 'string')
    .map((c) => ({ ...c, content: c.content.trim() }))
    .filter((c) => c.content.length >= 120);
  if (!candidates.length) return null;
  // Usually one long report comment; pick the longest and newest if tied.
  candidates.sort((a, b) => {
    if (b.content.length !== a.content.length) return b.content.length - a.content.length;
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
  return candidates[0];
}

function cleanMarkdown(content, label) {
  let md = content.replace(/\r\n/g, '\n').trim();
  // Drop a leading @all mention link.
  md = md.replace(/^\[@all\]\(mention:\/\/all\/all\)\s*/, '').trim();
  // Drop duplicated H1 title (VitePress renders the frontmatter title as H1).
  const lines = md.split('\n');
  if (lines[0] && /^#\s+/.test(lines[0]) && lines[0].includes(label)) {
    lines.shift();
    while (lines.length && lines[0].trim() === '') lines.shift();
  }
  md = lines.join('\n').trim();
  // Avoid Vue interpolation errors if the report contains template braces.
  md = md.replace(/\{\{/g, '&#123;&#123;');
  return md;
}

function escapeYaml(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

async function writeIfChanged(file, content) {
  let previous = '';
  try {
    previous = await fs.readFile(file, 'utf8');
  } catch {
    // new file
  }
  if (previous === content) return false;
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, content, 'utf8');
  return true;
}

async function syncSource(source, issues) {
  const matched = issues.filter((i) => source.match.test(i.title || ''));
  console.log(`[${source.key}] matched ${matched.length} issues`);

  const byDate = new Map();
  for (const issue of matched) {
    const date = issue.title.match(source.match)[1];
    const comments = await fetchComments(issue.id);
    const report = pickReportComment(comments);
    if (!report) continue;

    const body = cleanMarkdown(report.content, source.label);
    if (!body) continue;

    const candidate = {
      date,
      issue,
      body,
      updatedAt: issue.updated_at || issue.created_at || '',
      commentCreatedAt: report.created_at || '',
    };
    const existing = byDate.get(date);
    if (!existing || candidate.updatedAt >= existing.updatedAt) {
      byDate.set(date, candidate);
    }
  }

  const dir = path.join(DOCS, source.dir);
  await fs.mkdir(dir, { recursive: true });
  const entries = [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));

  // Remove stale date pages that no longer have a report.
  const validNames = new Set(entries.map((e) => `${e.date}.md`));
  for (const name of await fs.readdir(dir)) {
    if (/^\d{4}-\d{2}-\d{2}\.md$/.test(name) && !validNames.has(name)) {
      await fs.rm(path.join(dir, name));
    }
  }

  let changed = false;
  for (const entry of entries) {
    const title = `${source.label} · ${entry.date}`;
    const frontmatter = [
      '---',
      `title: "${escapeYaml(title)}"`,
      `date: "${entry.date}"`,
      `issue: "${escapeYaml(entry.issue.identifier || '')}"`,
      '---',
      '',
    ].join('\n');
    const page = `${frontmatter}${entry.body}\n`;
    changed = (await writeIfChanged(path.join(dir, `${entry.date}.md`), page)) || changed;
  }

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
      ? entries.map((e) => `- [${source.label} · ${e.date}](${e.date})`)
      : ['暂无已同步的报告。']),
    '',
  ];
  changed = (await writeIfChanged(path.join(dir, 'index.md'), lines.join('\n'))) || changed;

  console.log(`[${source.key}] wrote ${entries.length} pages (${changed ? 'updated' : 'no changes'})`);
  return entries.length;
}

async function main() {
  const issues = await fetchAllIssues();
  console.log(`Fetched ${issues.length} issues from workspace ${WORKSPACE_ID}`);
  let total = 0;
  for (const source of SOURCES) {
    total += await syncSource(source, issues);
  }
  console.log(`Sync complete: ${total} report pages.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
