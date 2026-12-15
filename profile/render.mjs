import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderAboutCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeadingCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard,
} from './lib/cards.mjs';
import { buildSampleData } from './lib/palette.mjs';
import { buildPortraitGrid } from './lib/portrait.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const CONFIG_PATH = resolve(__dirname, 'config.json');
const DATA_PATH = resolve(__dirname, 'data', 'github.json');
const CARDS_DIR = resolve(__dirname, 'cards');
const README_PATH = resolve(ROOT, 'README.md');

function pictureTag({ name, widthAttr, alt }) {
  return [
    `<picture>`,
    `<source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />`,
    `<source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />`,
    `<img src="profile/cards/${name}-light.svg" width="${widthAttr}" alt="${alt}" />`,
    `</picture>`,
  ].join('');
}

function buildReadme(config, data) {
  const name = config.github.displayName;
  const projectLines = [];
  for (let i = 0; i < config.projects.length; i += 2) {
    const pair = config.projects.slice(i, i + 2);
    const pairHtml = pair
      .map((p, offset) => {
        const idx = i + offset + 1;
        return `<a href="${p.url}">${pictureTag({
          name: `project-${idx}`,
          widthAttr: '49%',
          alt: `${p.name} — ${p.description}`,
        })}</a>`;
      })
      .join(' ');
    projectLines.push(`<p align="center">\n  ${pairHtml}\n</p>`);
  }

  const linksHtml = config.links
    .map((l, idx) => {
      return `<a href="${l.url}">${pictureTag({
        name: `link-${idx + 1}`,
        widthAttr: '23%',
        alt: `${l.label} (${l.handle})`,
      })}</a>`;
    })
    .join(' ');

  return [
    `<p align="center">`,
    `  ${pictureTag({
      name: 'header',
      widthAttr: '100%',
      alt: `${name} (${config.github.headerName}) — ${config.profile.role} Located in ${config.profile.location}`,
    })}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${pictureTag({
      name: 'about',
      widthAttr: '100%',
      alt: `About ${name} as a git log timeline`,
    })}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${pictureTag({
      name: 'stack',
      widthAttr: '100%',
      alt: `Tech stack: ${config.stack.map((s) => s.name).join(', ')}`,
    })}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${pictureTag({
      name: 'stats',
      widthAttr: '49%',
      alt: `GitHub stats: ${data.stats.commits} commits, ${data.stats.pullRequests} PRs, ${data.stats.issues} issues, ${data.stats.stars} stars, ${data.stats.repos} repos`,
    })} ${pictureTag({
      name: 'languages',
      widthAttr: '49%',
      alt: `Top languages breakdown on a 10x10 grid`,
    })}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${pictureTag({
      name: 'streak',
      widthAttr: '100%',
      alt: `Contribution graph and streaks: ${data.calendar.totalContributions} total contributions, ${data.streaks.longest.count}-day longest streak`,
    })}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${pictureTag({
      name: 'projects-heading',
      widthAttr: '100%',
      alt: `Featured projects heading`,
    })}`,
    `</p>`,
    ``,
    ...projectLines,
    ``,
    `<p align="center">`,
    `  ${linksHtml}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${pictureTag({
      name: 'footer',
      widthAttr: '100%',
      alt: `git push origin main — Everything up-to-date`,
    })}`,
    `</p>`,
    ``,
  ].join('\n');
}

async function main() {
  const config = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'));

  let data;
  if (existsSync(DATA_PATH)) {
    data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
    console.log('Loaded GitHub data from profile/data/github.json');
  } else {
    data = buildSampleData(config);
    console.log('No profile/data/github.json found; using sample data.');
  }

  const photoPath = resolve(ROOT, config.profile.photo);
  const portraitGrid = await buildPortraitGrid(photoPath, config.profile.photoCrop ?? null);

  mkdirSync(CARDS_DIR, { recursive: true });

  const jobs = [
    {
      name: 'header',
      render: (palette, mode) =>
        renderHeaderCard({ config, portraitGrid, palette, mode }),
    },
    {
      name: 'about',
      render: (palette) => renderAboutCard({ config, palette }),
    },
    {
      name: 'stack',
      render: (palette) => renderStackCard({ config, palette }),
    },
    {
      name: 'stats',
      render: (palette) => renderStatsCard({ config, data, palette }),
    },
    {
      name: 'languages',
      render: (palette) => renderLanguagesCard({ config, data, palette }),
    },
    {
      name: 'streak',
      render: (palette) => renderStreakCard({ config, data, palette }),
    },
    {
      name: 'projects-heading',
      render: (palette) => renderProjectsHeadingCard({ config, palette }),
    },
    ...config.projects.map((project, idx) => ({
      name: `project-${idx + 1}`,
      render: (palette) =>
        renderProjectCard({ project, index: idx, config, palette }),
    })),
    ...config.links.map((link, idx) => ({
      name: `link-${idx + 1}`,
      render: (palette) => renderLinkCard({ link, index: idx, palette }),
    })),
    {
      name: 'footer',
      render: (palette) => renderFooterCard({ config, palette }),
    },
  ];

  let count = 0;
  for (const mode of ['light', 'dark']) {
    const palette = config.palette[mode];
    for (const job of jobs) {
      const svg = await job.render(palette, mode);
      const outPath = resolve(CARDS_DIR, `${job.name}-${mode}.svg`);
      writeFileSync(outPath, svg, 'utf8');
      count += 1;
    }
  }

  const readme = buildReadme(config, data);
  writeFileSync(README_PATH, readme, 'utf8');
  console.log(`Rendered ${count} SVG cards into profile/cards/ and updated README.md`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
