import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const CONFIG = JSON.parse(readFileSync(resolve(__dirname, 'config.json'), 'utf8'));

const PORT = Number(process.env.PORT || 4321);

function cardImg(name, mode, widthAttr, alt) {
  return `<img src="/profile/cards/${name}-${mode}.svg" width="${widthAttr}" alt="${alt}" />`;
}

function renderColumn(mode) {
  const isDark = mode === 'dark';
  const bg = isDark ? '#0d1117' : '#ffffff';
  const border = isDark ? '#30363d' : '#d0d7de';
  const text = isDark ? '#e6edf3' : '#1f2328';
  const muted = isDark ? '#8b949e' : '#656d76';

  const projectRows = [];
  for (let i = 0; i < CONFIG.projects.length; i += 2) {
    const pair = CONFIG.projects.slice(i, i + 2);
    const pairHtml = pair
      .map(
        (p, off) =>
          `<a href="${p.url}" target="_blank" rel="noreferrer">${cardImg(
            `project-${i + off + 1}`,
            mode,
            '49%',
            p.name
          )}</a>`
      )
      .join(' ');
    projectRows.push(`<p align="center">${pairHtml}</p>`);
  }

  const linksRow = CONFIG.links
    .map(
      (l, idx) =>
        `<a href="${l.url}" target="_blank" rel="noreferrer">${cardImg(
          `link-${idx + 1}`,
          mode,
          '23%',
          l.label
        )}</a>`
    )
    .join(' ');

  return `
    <section class="gh-panel" style="background:${bg};border-color:${border};color:${text}">
      <div class="gh-bar" style="border-color:${border};color:${muted}">
        <span>${CONFIG.github.username}/README.md · <strong>${mode.toUpperCase()} MODE</strong></span>
        <span>896px GitHub README width</span>
      </div>
      <div class="gh-body">
        <p align="center">${cardImg('header', mode, '100%', 'Header')}</p>
        <p align="center">${cardImg('about', mode, '100%', 'About')}</p>
        <p align="center">${cardImg('stack', mode, '100%', 'Stack')}</p>
        <p align="center">
          ${cardImg('stats', mode, '49%', 'Stats')}
          ${cardImg('languages', mode, '49%', 'Languages')}
        </p>
        <p align="center">${cardImg('streak', mode, '100%', 'Streak')}</p>
        <p align="center">${cardImg('projects-heading', mode, '100%', 'Projects')}</p>
        ${projectRows.join('\n')}
        <p align="center">${linksRow}</p>
        <p align="center">${cardImg('footer', mode, '100%', 'Footer')}</p>
      </div>
    </section>
  `;
}

function buildHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${CONFIG.github.displayName} — Profile README Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: #161b22;
      color: #e6edf3;
    }
    header {
      max-width: 1840px;
      margin: 0 auto 20px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    h1 { font-size: 18px; margin: 0; }
    .controls { display: flex; gap: 8px; }
    button {
      background: #21262d;
      color: #e6edf3;
      border: 1px solid #30363d;
      border-radius: 6px;
      padding: 6px 12px;
      cursor: pointer;
      font-size: 13px;
    }
    button.active { background: #E1141A; border-color: #E1141A; color: #fff; }
    .grid {
      max-width: 1840px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 896px), 1fr));
      gap: 24px;
      align-items: start;
    }
    .gh-panel {
      width: 100%;
      max-width: 896px;
      margin: 0 auto;
      border: 1px solid;
      border-radius: 8px;
      overflow: hidden;
    }
    .gh-bar {
      display: flex;
      justify-content: space-between;
      padding: 10px 16px;
      font-size: 12px;
      border-bottom: 1px solid;
    }
    .gh-body {
      padding: 24px 32px;
    }
    .gh-body p {
      margin: 0 0 12px 0;
      line-height: 0;
    }
    .gh-body p:last-child { margin-bottom: 0; }
    .gh-body img {
      display: inline-block;
      vertical-align: middle;
      height: auto;
    }
    .gh-body a { text-decoration: none; }
  </style>
</head>
<body>
  <header>
    <h1>GitHub Profile README Preview — ${CONFIG.github.displayName}</h1>
    <div class="controls">
      <button id="btn-both" class="active" onclick="setView('both')">Side by Side</button>
      <button id="btn-light" onclick="setView('light')">Light Only</button>
      <button id="btn-dark" onclick="setView('dark')">Dark Only</button>
    </div>
  </header>
  <main class="grid" id="grid">
    <div id="col-light">${renderColumn('light')}</div>
    <div id="col-dark">${renderColumn('dark')}</div>
  </main>
  <script>
    function setView(mode) {
      document.getElementById('col-light').style.display = (mode === 'dark') ? 'none' : 'block';
      document.getElementById('col-dark').style.display = (mode === 'light') ? 'none' : 'block';
      for (const m of ['both', 'light', 'dark']) {
        document.getElementById('btn-' + m).classList.toggle('active', m === mode);
      }
    }
  </script>
</body>
</html>`;
}

const MIME = {
  '.svg': 'image/svg+xml; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
};

const server = createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(buildHtml());
    return;
  }

  if (urlPath.startsWith('/profile/cards/') && urlPath.endsWith('.svg')) {
    const safeName = urlPath.replace('/profile/cards/', '');
    if (safeName.includes('..') || safeName.includes('/')) {
      res.writeHead(400);
      res.end('Bad request');
      return;
    }
    try {
      const data = readFileSync(resolve(ROOT, 'profile', 'cards', safeName));
      res.writeHead(200, { 'Content-Type': MIME['.svg'] });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Profile README preview running at http://127.0.0.1:${PORT}`);
});
