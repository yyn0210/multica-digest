import { defineConfig } from 'vitepress';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const docsRoot = path.resolve(__dirname, '..');

const REPO = 'yyn0210/multica-digest';
const BASE = process.env.VITEPRESS_BASE || `/${REPO.split('/')[1]}/`;

function dateSidebar(dir: string) {
  const full = path.join(docsRoot, dir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((name) => /^\d{4}-\d{2}-\d{2}\.md$/.test(name))
    .sort()
    .reverse()
    .map((name) => {
      const date = name.replace(/\.md$/, '');
      return { text: date, link: `/${dir}/${date}` };
    });
}

export default defineConfig({
  lang: 'zh-CN',
  title: 'Multica 每日情报',
  description: '每日新闻摘要与 GEO 情报日报归档，由 Multica 自动化任务每日生成并同步。',
  base: BASE,
  cleanUrls: true,
  lastUpdated: true,
  head: [
    ['meta', { name: 'theme-color', content: '#3451b2' }],
  ],
  themeConfig: {
    nav: [
      { text: '首页', link: '/' },
      { text: '每日新闻摘要', link: '/news/' },
      { text: 'GEO 情报日报', link: '/geo/' },
      { text: 'GitHub', link: `https://github.com/${REPO}` },
    ],
    sidebar: {
      '/news/': [
        {
          text: '每日新闻摘要',
          items: [{ text: '全部', link: '/news/' }, ...dateSidebar('news')],
        },
      ],
      '/geo/': [
        {
          text: 'GEO 情报日报',
          items: [{ text: '全部', link: '/geo/' }, ...dateSidebar('geo')],
        },
      ],
    },
    search: {
      provider: 'local',
      options: {
        translations: {
          button: {
            buttonText: '搜索文档',
            buttonAriaLabel: '搜索文档',
          },
          modal: {
            noResultsText: '无法找到相关结果',
            resetButtonTitle: '清除查询条件',
            footer: {
              selectText: '选择',
              navigateText: '切换',
              closeText: '关闭',
            },
          },
        },
      },
    },
    outline: {
      level: [2, 3],
      label: '本页目录',
    },
    docFooter: {
      prev: '上一篇',
      next: '下一篇',
    },
    socialLinks: [{ icon: 'github', link: `https://github.com/${REPO}` }],
    footer: {
      message: '由 Multica 自动化任务生成 · 每日自动同步',
      copyright: 'CiteProbe / 产品研发团队',
    },
  },
});
