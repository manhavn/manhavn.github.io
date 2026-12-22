import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';
import sirv from 'sirv';
import type { Plugin, PreviewServer, ViteDevServer } from 'vite';
import { guides, repositories } from './src/guides.ts';

const pages = [
  ...guides.map(([slug, title]) => ({ slug, title, file: `${slug}/README.md`, repo: `manhavn.github.io/tree/main/${slug}` })),
  ...repositories.map(repo => ({ slug: `guides/${repo}`, title: repo, file: `src/readmes/${repo}.md`, repo })),
];
const md = new MarkdownIt({ linkify: true });
const escape = md.utils.escapeHtml;
md.renderer.rules.fence = (tokens, i) => {
  const { info, content } = tokens[i];
  const label = info.trim().split(/\s/)[0] || 'text';
  const language = label === 'shell' ? 'bash' : label === 'vue' ? 'html' : label;
  const code = hljs.getLanguage(language) ? hljs.highlight(content, { language }).value : escape(content);
  return `<div class="snippet"><div class="toolbar">${escape(label)}<button type="button">Copy</button></div><pre><code>${code}</code></pre></div>`;
};

function render(template: string, page: typeof pages[number]) {
  const tokens = md.parse(readFileSync(page.file, 'utf8'), {});
  const links: string[] = [];
  for (const [i, token] of tokens.entries()) {
    if (token.type !== 'heading_open') continue;
    const heading = tokens[i + 1].children?.map(child => child.content).join('') || tokens[i + 1].content;
    const id = `section-${links.length + 1}`;
    token.attrSet('id', id);
    if (token.tag === 'h1') token.tag = tokens[i + 2].tag = 'h2';
    links.push(`<a href="#${id}">${escape(heading)}</a>`);
  }
  const menu = pages.map(item => `<a href="/${item.slug}/"${item === page ? ' aria-current="page"' : ''}>${escape(item.title)}</a>`).join('');
  return template.replaceAll('GUIDE_TITLE', escape(page.title))
    .replace('GUIDE_REPO', page.repo)
    .replace('GUIDE_LIST', menu)
    .replace('GUIDE_TOC', links.length > 1 ? `<strong>On this page</strong>${links.join('')}` : '')
    .replace('GUIDE_BODY', () => md.renderer.render(tokens, md.options, {}));
}

// Keep screenshots and downloads in their original folders, outside Vite's root.
function attachments(server: ViteDevServer | PreviewServer) {
  for (const [slug] of guides) {
    const serve = sirv(resolve(slug), { dev: true, extensions: [] });
    server.middlewares.use(`/${slug}`, (req, res, next) => {
      if (!req.url || !/^\/[^/?]+(?:\?.*)?$/.test(req.url) || req.url.startsWith('/index.html')) return next();
      serve(req, res, next);
    });
  }
}

export function guidePages(): Plugin {
  return {
    name: 'markdown-guides',
    configurePreviewServer: attachments,
    configureServer(server) {
      attachments(server);
      server.watcher.add(pages.map(page => resolve(page.file)));
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url!, 'http://localhost');
        const page = pages.find(item => `/${item.slug}` === url.pathname.replace(/\/(index\.html)?$/, ''));
        if (!page) return next();
        if (url.pathname === `/${page.slug}`) {
          res.writeHead(302, { Location: `${url.pathname}/${url.search}` }).end();
          return;
        }
        const template = await server.transformIndexHtml('/guide.html', readFileSync('src/guide.html', 'utf8'));
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(render(template, page));
      });
    },
    hotUpdate({ file, server }) {
      if (pages.some(page => file === resolve(page.file))) server.ws.send({ type: 'full-reload' });
    },
    writeBundle({ dir }) {
      const path = resolve(dir!, 'guide.html');
      const template = readFileSync(path, 'utf8');
      for (const page of pages) {
        const folder = resolve(dir!, page.slug);
        mkdirSync(folder, { recursive: true });
        writeFileSync(resolve(folder, 'index.html'), render(template, page));
      }
      unlinkSync(path);
    },
  };
}
