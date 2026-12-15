import { renderIcon } from './icons.mjs';
import { buildPortraitShades, mixHex } from './palette.mjs';
import {
  PIXEL_FONT_5X7,
  escapeXml,
  renderCardHeader,
  renderSampleBadge,
  shortHash,
  wrapSvg,
  wrapText,
} from './svg.mjs';

function seededRand(seedInit) {
  let seed = seedInit >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/**
 * 1. Header Card (1280 x 420)
 */
export async function renderHeaderCard({ config, portraitGrid, palette, mode }) {
  const width = config.layout.fullWidth; // 1280
  const height = 420;
  const shades = buildPortraitShades(palette, mode);

  // Left: 40x40 portrait grid
  const pSize = 7;
  const pGap = 1.5;
  const pPitch = pSize + pGap; // 8.5 -> 40*8.5-1.5 = 338.5
  const pX0 = 42;
  const pY0 = 41;

  const portraitRects = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const level = portraitGrid[y][x];
      const px = (pX0 + x * pPitch).toFixed(1);
      const py = (pY0 + y * pPitch).toFixed(1);
      const delay = (0.02 * (x + y)).toFixed(3);
      if (level === 0) {
        portraitRects.push(
          `<rect x="${px}" y="${py}" width="${pSize}" height="${pSize}" rx="1.8" fill="${shades[0]}"/>`
        );
      } else {
        // Base empty square underneath so clearing reveals the contribution-like grid
        portraitRects.push(
          `<rect x="${px}" y="${py}" width="${pSize}" height="${pSize}" rx="1.8" fill="${shades[0]}"/>` +
            `<rect class="p-sq" style="animation-delay:${delay}s" x="${px}" y="${py}" width="${pSize}" height="${pSize}" rx="1.8" fill="${shades[level]}"/>`
        );
      }
    }
  }

  // Right: 5x7 pixel name on a 43x11 square grid
  const nameStr = (config.github.headerName || 'kartik').toLowerCase();
  const cols = 43;
  const rows = 11;
  const nSize = 14;
  const nGap = 3;
  const nPitch = nSize + nGap; // 17 -> 43*17-3 = 728, 11*17-3 = 184
  const nX0 = 434;
  const nY0 = 46;

  // Compute which cells belong to the name (centered horizontally in 43 cols)
  const wordCols = nameStr.length * 5 + Math.max(0, nameStr.length - 1);
  const startCol = Math.max(1, Math.floor((cols - wordCols) / 2));
  const startRow = 2;
  const litCells = new Set();

  for (let i = 0; i < nameStr.length; i++) {
    const ch = nameStr[i];
    const glyph = PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[' '];
    const gx = startCol + i * 6;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] === '1') {
          litCells.add(`${gx + c},${startRow + r}`);
        }
      }
    }
  }

  const rand = seededRand(90210);
  const nameGridRects = [];
  const sheenColor = mode === 'light' ? '#FFFFFF' : '#FFE4E5';
  const litFill = mode === 'light' ? palette.squares[3] : palette.squares[4];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const rxPos = nX0 + c * nPitch;
      const ryPos = nY0 + r * nPitch;
      const pick = rand();
      const bgLevel = pick > 0.85 ? 2 : pick > 0.55 ? 1 : 0;
      const baseFill = palette.squares[bgLevel];
      const isLit = litCells.has(`${c},${r}`);

      nameGridRects.push(
        `<rect x="${rxPos}" y="${ryPos}" width="${nSize}" height="${nSize}" rx="3" fill="${baseFill}"/>`
      );

      if (isLit) {
        const litDelay = (c * 0.032).toFixed(3);
        const sheenDelay = (c * 0.032).toFixed(3);
        nameGridRects.push(
          `<rect class="n-lit" style="animation-delay:${litDelay}s" x="${rxPos}" y="${ryPos}" width="${nSize}" height="${nSize}" rx="3" fill="${litFill}"/>`,
          `<rect class="n-sheen" style="animation-delay:${sheenDelay}s" x="${rxPos}" y="${ryPos}" width="${nSize}" height="${nSize}" rx="3" fill="${sheenColor}"/>`
        );
      }
    }
  }

  const roleLines = wrapText(config.profile.role, 64);
  const roleSvg = roleLines
    .map(
      (line, idx) =>
        `<text x="${nX0}" y="${272 + idx * 28}" font-size="17" font-weight="400" fill="${palette.text}">${escapeXml(line)}</text>`
    )
    .join('');

  const locY = 272 + roleLines.length * 28 + 20;
  const handleText = `@${config.github.username}`;

  const body = `
    <g>${portraitRects.join('')}</g>
    <g>${nameGridRects.join('')}</g>
    <g class="h-meta">
      ${roleSvg}
      <g transform="translate(${nX0}, ${locY - 13})">
        <rect x="0" y="2" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
        <rect x="4" y="6" width="4" height="4" rx="1" fill="${palette.card}"/>
      </g>
      <text x="${nX0 + 20}" y="${locY}" font-size="14.5" font-weight="400" fill="${palette.secondaryText}">${escapeXml(config.profile.location)}</text>
      <text x="${nX0 + 728}" y="${locY}" text-anchor="end" font-size="14" font-weight="700" fill="${palette.squares[3]}">${escapeXml(handleText)}</text>
    </g>
  `;

  const css = `
    .p-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: popPortrait 20s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes popPortrait {
      0%, 1% { opacity: 0; transform: scale(0.35); }
      4%, 86% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0; transform: scale(0.45); }
    }
    .n-lit {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: lightName 20s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes lightName {
      0%, 4% { opacity: 0; transform: scale(0.5); }
      7%, 86% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0; transform: scale(0.6); }
    }
    .n-sheen {
      opacity: 0;
      animation: sweepLight 20s ease-in-out infinite both;
    }
    @keyframes sweepLight {
      0%, 15% { opacity: 0; }
      18% { opacity: 0.65; }
      22%, 48% { opacity: 0; }
      51% { opacity: 0.45; }
      55%, 100% { opacity: 0; }
    }
  `;

  const regularText = `${config.profile.role} ${config.profile.location}`;
  const boldText = handleText;

  return wrapSvg({
    width,
    height,
    title: `${config.github.displayName} — Profile Header`,
    palette,
    css,
    body,
    regularText,
    boldText,
  });
}

/**
 * 2. About Card (1280 x 272) — git log --graph
 */
export async function renderAboutCard({ config, palette }) {
  const width = config.layout.fullWidth;
  const height = 276;
  const commits = config.about;
  const rowStartY = 82;
  const rowGap = 48;
  const lineX = 52;
  const lastY = rowStartY + (commits.length - 1) * rowGap;
  const lineLen = lastY - rowStartY;

  const rowsSvg = commits
    .map((c, idx) => {
      const y = rowStartY + idx * rowGap;
      const hash = shortHash(c.message);
      const isHead = idx === 0;
      const delay = (0.25 + idx * 0.38).toFixed(2);
      const nodeFill = isHead ? palette.squares[4] : palette.squares[3 - Math.min(2, idx - 1)];
      const branchLabel = isHead ? ' (HEAD -> main)' : '';
      const msgX = isHead ? 286 : 162;

      return `
        <g class="commit-row" style="animation-delay:${delay}s">
          <rect x="${lineX - 6}" y="${y - 6}" width="12" height="12" rx="3" fill="${nodeFill}" stroke="${palette.card}" stroke-width="2"/>
          <text x="80" y="${y + 4.5}" font-size="14" font-weight="700" fill="${palette.squares[3]}">${escapeXml(hash)}</text>
          ${isHead ? `<text x="150" y="${y + 4.5}" font-size="13.5" font-weight="700" fill="${palette.squares[4]}">${escapeXml(branchLabel)}</text>` : ''}
          <text x="${msgX}" y="${y + 4.5}" font-size="14.5" font-weight="400" fill="${palette.text}">${escapeXml(c.message)}</text>
          <text x="${width - 42}" y="${y + 4.5}" text-anchor="end" font-size="13" font-weight="400" fill="${palette.secondaryText}">${escapeXml(c.date)}</text>
        </g>
      `;
    })
    .join('');

  const body = `
    ${renderCardHeader({
      x: 40,
      y: 28,
      width,
      label: 'about',
      rightText: 'git log --graph --oneline',
      palette,
    })}
    <line class="branch-line" x1="${lineX}" y1="${rowStartY}" x2="${lineX}" y2="${lastY}" stroke="${palette.squares[2]}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${lineLen}" stroke-dashoffset="0"/>
    ${rowsSvg}
  `;

  const css = `
    .branch-line {
      animation: drawBranch 20s ease-in-out infinite both;
    }
    @keyframes drawBranch {
      0%, 1% { stroke-dashoffset: ${lineLen}; opacity: 0.3; }
      11%, 86% { stroke-dashoffset: 0; opacity: 1; }
      92%, 100% { stroke-dashoffset: ${lineLen}; opacity: 0.2; }
    }
    .commit-row {
      opacity: 1;
      animation: fadeCommit 20s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes fadeCommit {
      0%, 2% { opacity: 0; transform: translateX(-10px); }
      6%, 86% { opacity: 1; transform: translateX(0); }
      92%, 100% { opacity: 0; transform: translateX(-6px); }
    }
  `;

  const regularText =
    'git log --graph --oneline ' +
    commits.map((c) => `${c.message} ${c.date}`).join(' ');
  const boldText =
    'about (HEAD -> main) ' + commits.map((c) => shortHash(c.message)).join(' ');

  return wrapSvg({
    width,
    height,
    title: 'About — git log',
    palette,
    css,
    body,
    regularText,
    boldText,
  });
}

/**
 * 3. Stack Card (1280 x 362) — 8 square tiles per row flipping in one by one
 */
export async function renderStackCard({ config, palette }) {
  const width = config.layout.fullWidth;
  const tileSize = 124;
  const gap = 24;
  const cols = 8;
  const rows = Math.ceil(config.stack.length / cols);
  const startX = (width - (cols * tileSize + (cols - 1) * gap)) / 2; // 60
  const startY = 72;
  const height = startY + rows * tileSize + (rows - 1) * gap + 34;

  const tiles = config.stack
    .map((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const tx = startX + col * (tileSize + gap);
      const ty = startY + row * (tileSize + gap);
      const delay = (idx * 0.1).toFixed(2);
      const nameLines = wrapText(item.name, 13);
      const lineBaseY = nameLines.length > 1 ? ty + 90 : ty + 97;

      const labelSvg = nameLines
        .slice(0, 2)
        .map(
          (line, lIdx) =>
            `<text x="${tx + tileSize / 2}" y="${lineBaseY + lIdx * 14}" text-anchor="middle" font-size="11.5" font-weight="400" fill="${palette.text}">${escapeXml(line)}</text>`
        )
        .join('');

      return `
        <g class="stack-tile" style="animation-delay:${delay}s">
          <rect x="${tx}" y="${ty}" width="${tileSize}" height="${tileSize}" rx="12" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
          <rect x="${tx + tileSize - 16}" y="${ty + 10}" width="6" height="6" rx="1.5" fill="${palette.squares[3]}"/>
          ${renderIcon(item.icon, {
            x: tx + (tileSize - 38) / 2,
            y: ty + 24,
            size: 38,
            color: palette.text,
          })}
          ${labelSvg}
        </g>
      `;
    })
    .join('');

  const body = `
    ${renderCardHeader({
      x: 40,
      y: 28,
      width,
      label: 'stack',
      rightText: `${config.stack.length} tools & technologies`,
      palette,
    })}
    ${tiles}
  `;

  const css = `
    .stack-tile {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: flipTile 20s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes flipTile {
      0%, 1% { opacity: 0; transform: scaleX(0.05); }
      4%, 86% { opacity: 1; transform: scaleX(1); }
      91%, 100% { opacity: 0; transform: scaleX(0.05); }
    }
  `;

  const regularText =
    `${config.stack.length} tools & technologies ` +
    config.stack.map((s) => s.name).join(' ');
  const boldText = 'stack';

  return wrapSvg({
    width,
    height,
    title: 'Tech Stack',
    palette,
    css,
    body,
    regularText,
    boldText,
  });
}

/**
 * 4. Stats Card (630 x 340) — half width, towers of stacked blocks (log scale)
 */
export async function renderStatsCard({ config, data, palette }) {
  const width = config.layout.halfWidth; // 630
  const height = 340;
  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.pullRequests },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos },
  ];

  const maxBlocks = 10;
  const maxVal = Math.max(100, ...metrics.map((m) => m.value));
  const logMax = Math.log10(maxVal + 1);

  const colW = 78;
  const colGap = 32;
  const startX = (width - (metrics.length * colW + (metrics.length - 1) * colGap)) / 2; // 56
  const baseBottomY = 288;
  const blockH = 13;
  const blockGap = 4;
  const blockPitch = blockH + blockGap; // 17

  const towers = metrics
    .map((m, cIdx) => {
      const cx = startX + cIdx * (colW + colGap);
      const count =
        m.value <= 0
          ? 0
          : Math.max(
              1,
              Math.min(maxBlocks, Math.round((Math.log10(m.value + 1) / logMax) * maxBlocks))
            );

      const blocks = [];
      for (let b = 0; b < maxBlocks; b++) {
        const by = baseBottomY - (b + 1) * blockPitch;
        if (b < count) {
          const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
          const delay = (cIdx * 0.14 + b * 0.045).toFixed(3);
          blocks.push(
            `<rect x="${cx}" y="${by}" width="${colW}" height="${blockH}" rx="3.5" fill="${palette.squares[0]}"/>` +
              `<rect class="drop-blk" style="animation-delay:${delay}s" x="${cx}" y="${by}" width="${colW}" height="${blockH}" rx="3.5" fill="${palette.squares[shadeIdx]}"/>`
          );
        } else {
          blocks.push(
            `<rect x="${cx}" y="${by}" width="${colW}" height="${blockH}" rx="3.5" fill="${palette.squares[0]}" opacity="0.45"/>`
          );
        }
      }

      const numY = baseBottomY - count * blockPitch - 10;
      const numDelay = (cIdx * 0.14 + count * 0.045 + 0.12).toFixed(3);

      return `
        <g>
          ${blocks.join('')}
          <text class="stat-num" style="animation-delay:${numDelay}s" x="${cx + colW / 2}" y="${numY}" text-anchor="middle" font-size="16" font-weight="700" fill="${palette.text}">${escapeXml(String(m.value))}</text>
          <text x="${cx + colW / 2}" y="${baseBottomY + 22}" text-anchor="middle" font-size="13" font-weight="400" fill="${palette.secondaryText}">${escapeXml(m.label)}</text>
        </g>
      `;
    })
    .join('');

  const body = `
    ${renderCardHeader({
      x: 32,
      y: 26,
      width,
      label: 'stats',
      rightText: data.isSample ? '' : `${data.stats.followers} followers · log scale`,
      palette,
    })}
    ${data.isSample ? renderSampleBadge({ x: width - 138, y: 21, palette }) : ''}
    ${towers}
  `;

  const css = `
    .drop-blk {
      opacity: 1;
      animation: dropBlock 20s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes dropBlock {
      0%, 1% { opacity: 0; transform: translateY(-16px); }
      4%, 86% { opacity: 1; transform: translateY(0); }
      91%, 100% { opacity: 0; transform: translateY(-8px); }
    }
    .stat-num {
      opacity: 1;
      animation: popNum 20s ease-out infinite both;
    }
    @keyframes popNum {
      0%, 2.5% { opacity: 0; transform: translateY(-6px); }
      5.5%, 86% { opacity: 1; transform: translateY(0); }
      91%, 100% { opacity: 0; }
    }
  `;

  const regularText =
    'Sample data followers · log scale ' +
    metrics.map((m) => m.label).join(' ') +
    String(data.stats.followers);
  const boldText = 'stats ' + metrics.map((m) => String(m.value)).join('');

  return wrapSvg({
    width,
    height,
    title: 'GitHub Stats',
    palette,
    css,
    body,
    regularText,
    boldText,
  });
}

/**
 * 5. Languages Card (630 x 340) — half width, 10x10 waffle grid (1% per square) + legend
 */
export async function renderLanguagesCard({ config, data, palette }) {
  const width = config.layout.halfWidth; // 630
  const height = 340;

  // Pick top 4 languages + group remaining as Other (or top 5 if 5th is significant)
  const rawLangs = (data.languages || []).filter((l) => l.percentage > 0);
  const top = rawLangs.slice(0, 4);
  const restPct = Math.max(0, 100 - top.reduce((s, l) => s + l.percentage, 0));
  const items = [...top];
  if (rawLangs.length === 5 && restPct > 0) {
    items.push(rawLangs[4]);
  } else if (rawLangs.length > 4 && restPct > 0) {
    items.push({ name: 'Other', percentage: restPct });
  }

  // Largest-remainder integer allocation summing to exactly 100 squares
  const sumPct = items.reduce((s, l) => s + l.percentage, 0) || 100;
  const allocated = items.map((l) => {
    const exact = (l.percentage / sumPct) * 100;
    const floor = Math.floor(exact);
    return { name: l.name, count: floor, rem: exact - floor };
  });
  let totalSq = allocated.reduce((s, a) => s + a.count, 0);
  const byRem = [...allocated].sort((a, b) => b.rem - a.rem);
  let ptr = 0;
  while (totalSq < 100 && byRem.length > 0) {
    byRem[ptr % byRem.length].count += 1;
    totalSq += 1;
    ptr += 1;
  }

  const langShades = [
    palette.squares[4],
    palette.squares[3],
    palette.squares[2],
    palette.squares[1],
    mixHex(palette.secondaryText, palette.squares[1], 0.45),
  ];

  // Expand 100 cells
  const cells = [];
  allocated.forEach((lang, lIdx) => {
    const color = langShades[lIdx % langShades.length];
    for (let k = 0; k < lang.count; k++) {
      cells.push({ color, name: lang.name });
    }
  });
  while (cells.length < 100) {
    cells.push({ color: palette.squares[0], name: '' });
  }

  const gridX0 = 36;
  const gridY0 = 78;
  const sq = 19;
  const gap = 4;
  const pitch = sq + gap; // 23 -> 10*23-4 = 226

  const gridRects = [];
  for (let i = 0; i < 100; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const rx = gridX0 + col * pitch;
    const ry = gridY0 + row * pitch;
    const delay = (i * 0.017).toFixed(3);
    gridRects.push(
      `<rect x="${rx}" y="${ry}" width="${sq}" height="${sq}" rx="4" fill="${palette.squares[0]}"/>` +
        `<rect class="lang-sq" style="animation-delay:${delay}s" x="${rx}" y="${ry}" width="${sq}" height="${sq}" rx="4" fill="${cells[i].color}"/>`
    );
  }

  // Right side: Legend
  const legendX = 304;
  const legendY0 = 100;
  const legendGap = 42;
  const legendSvg = allocated
    .map((lang, idx) => {
      const ly = legendY0 + idx * legendGap;
      const color = langShades[idx % langShades.length];
      const delay = (0.15 + idx * 0.14).toFixed(2);
      return `
        <g class="lang-leg" style="animation-delay:${delay}s">
          <rect x="${legendX}" y="${ly - 13}" width="16" height="16" rx="4" fill="${color}"/>
          <text x="${legendX + 28}" y="${ly}" font-size="15" font-weight="400" fill="${palette.text}">${escapeXml(lang.name)}</text>
          <text x="${width - 36}" y="${ly}" text-anchor="end" font-size="15" font-weight="700" fill="${palette.text}">${lang.count}%</text>
          <line x1="${legendX}" y1="${ly + 14}" x2="${width - 36}" y2="${ly + 14}" stroke="${palette.border}" stroke-width="1"/>
        </g>
      `;
    })
    .join('');

  const body = `
    ${renderCardHeader({
      x: 32,
      y: 26,
      width,
      label: 'languages',
      rightText: data.isSample ? '' : '1 square = 1%',
      palette,
    })}
    ${data.isSample ? renderSampleBadge({ x: width - 138, y: 21, palette }) : ''}
    <g>${gridRects.join('')}</g>
    <g>${legendSvg}</g>
  `;

  const css = `
    .lang-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: fillLang 20s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes fillLang {
      0%, 1% { opacity: 0; transform: scale(0.3); }
      3.5%, 86% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0; transform: scale(0.35); }
    }
    .lang-leg {
      opacity: 1;
      animation: fadeLeg 20s ease-out infinite both;
    }
    @keyframes fadeLeg {
      0%, 1% { opacity: 0; transform: translateX(8px); }
      5%, 86% { opacity: 1; transform: translateX(0); }
      91%, 100% { opacity: 0; }
    }
  `;

  const regularText =
    'Sample data 1 square = 1% ' + allocated.map((a) => a.name).join(' ');
  const boldText = 'languages ' + allocated.map((a) => `${a.count}%`).join(' ');

  return wrapSvg({
    width,
    height,
    title: 'Top Languages',
    palette,
    css,
    body,
    regularText,
    boldText,
  });
}

/**
 * 6. Streak Card (1280 x 260) — Full-year contribution graph + animated longest streak + stats beside it
 */
export async function renderStreakCard({ config, data, palette }) {
  const width = config.layout.fullWidth;
  const height = 264;
  const weeks = data.calendar?.weeks ?? [];
  const longestDates = data.streaks?.longest?.dates ?? [];
  const longestIndexMap = new Map();
  longestDates.forEach((d, idx) => longestIndexMap.set(d, idx));

  const sq = 12;
  const gap = 3;
  const pitch = sq + gap; // 15 -> 53*15-3 = 792
  const gX0 = 40;
  const gY0 = 96;

  const levelToIndex = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabels = [];
  let lastMonth = -1;

  const dayRects = [];
  weeks.slice(-53).forEach((week, wIdx) => {
    const firstDay = week.contributionDays?.[0];
    if (firstDay) {
      const m = parseInt(firstDay.date.slice(5, 7), 10) - 1;
      if (m !== lastMonth && wIdx < 51) {
        monthLabels.push(
          `<text x="${gX0 + wIdx * pitch}" y="${gY0 - 12}" font-size="11" font-weight="400" fill="${palette.secondaryText}">${monthNames[m]}</text>`
        );
        lastMonth = m;
      }
    }

    for (const day of week.contributionDays ?? []) {
      const dx = gX0 + wIdx * pitch;
      const dy = gY0 + day.weekday * pitch;
      const lvl = levelToIndex[day.contributionLevel] ?? (day.contributionCount > 0 ? 2 : 0);
      const streakOrder = longestIndexMap.get(day.date);

      dayRects.push(
        `<rect x="${dx}" y="${dy}" width="${sq}" height="${sq}" rx="2.5" fill="${palette.squares[lvl]}"/>`
      );

      if (streakOrder !== undefined) {
        const delay = (0.7 + streakOrder * 0.065).toFixed(3);
        dayRects.push(
          `<rect class="streak-hi" style="animation-delay:${delay}s" x="${dx}" y="${dy}" width="${sq}" height="${sq}" rx="2.5" fill="${palette.squares[4]}" stroke="${palette.text}" stroke-width="1"/>`
        );
      }
    }
  });

  const formatRange = (s) => {
    if (!s || !s.start || !s.end || s.count === 0) return 'No active streak';
    return `${s.start} → ${s.end}`;
  };

  const panelX = 876;
  const panelW = width - panelX - 40; // 364
  const statItems = [
    {
      label: 'Total contributions',
      value: `${data.calendar.totalContributions}`,
      sub: 'Last 12 months',
      y: 78,
    },
    {
      label: 'Current streak',
      value: `${data.streaks.current.count} days`,
      sub: formatRange(data.streaks.current),
      y: 136,
    },
    {
      label: 'Longest streak',
      value: `${data.streaks.longest.count} days`,
      sub: formatRange(data.streaks.longest),
      y: 194,
    },
  ];

  const statsPanel = statItems
    .map(
      (s) => `
      <g>
        <rect x="${panelX}" y="${s.y}" width="${panelW}" height="48" rx="8" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
        <text x="${panelX + 14}" y="${s.y + 20}" font-size="12" font-weight="400" fill="${palette.secondaryText}">${escapeXml(s.label)}</text>
        <text x="${panelX + 14}" y="${s.y + 38}" font-size="11" font-weight="400" fill="${palette.secondaryText}">${escapeXml(s.sub)}</text>
        <text x="${panelX + panelW - 14}" y="${s.y + 30}" text-anchor="end" font-size="18" font-weight="700" fill="${palette.squares[4]}">${escapeXml(s.value)}</text>
      </g>
    `
    )
    .join('');

  const body = `
    ${renderCardHeader({
      x: 40,
      y: 28,
      width,
      label: 'contributions & streak',
      rightText: data.isSample ? '' : `${weeks.length} weeks · longest streak highlighted`,
      palette,
    })}
    ${data.isSample ? renderSampleBadge({ x: width - 146, y: 22, palette }) : ''}
    <g>${monthLabels.join('')}</g>
    <g>${dayRects.join('')}</g>
    <g>${statsPanel}</g>
  `;

  const css = `
    .streak-hi {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: streakGlow 20s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes streakGlow {
      0%, 2.5% { opacity: 0; transform: scale(0.5); }
      5.5%, 86% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0; transform: scale(0.7); }
    }
  `;

  const regularText =
    'Sample data weeks · longest streak highlighted JanFebMarAprMayJunJulAugSepOctNovDec ' +
    statItems.map((s) => `${s.label} ${s.sub}`).join(' ');
  const boldText =
    'contributions & streak ' + statItems.map((s) => s.value).join(' ');

  return wrapSvg({
    width,
    height,
    title: 'Contribution Streak',
    palette,
    css,
    body,
    regularText,
    boldText,
  });
}

/**
 * 7a. Projects Heading Card (1280 x 76)
 */
export async function renderProjectsHeadingCard({ config, palette }) {
  const width = config.layout.fullWidth;
  const height = 76;

  // Decorative mini square bar on the right
  const barSquares = [];
  for (let i = 0; i < 12; i++) {
    const bx = width - 40 - (12 - i) * 16;
    const delay = (i * 0.08).toFixed(2);
    const shade = palette.squares[1 + (i % 4)];
    barSquares.push(
      `<rect x="${bx}" y="31" width="12" height="12" rx="3" fill="${palette.squares[0]}"/>` +
        `<rect class="ph-sq" style="animation-delay:${delay}s" x="${bx}" y="31" width="12" height="12" rx="3" fill="${shade}"/>`
    );
  }

  const subText = `${config.projects.length} featured repositories`;
  const body = `
    <rect x="40" y="30" width="14" height="14" rx="3.5" fill="${palette.squares[3]}"/>
    <text x="64" y="42.5" font-size="16" font-weight="700" fill="${palette.text}">projects</text>
    <text x="160" y="42" font-size="13" font-weight="400" fill="${palette.secondaryText}">${escapeXml(subText)}</text>
    <g>${barSquares.join('')}</g>
  `;

  const css = `
    .ph-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: phPop 20s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes phPop {
      0%, 1% { opacity: 0; transform: scale(0.35); }
      4%, 86% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0; transform: scale(0.35); }
    }
  `;

  return wrapSvg({
    width,
    height,
    title: 'Projects Heading',
    palette,
    css,
    body,
    regularText: subText,
    boldText: 'projects',
  });
}

/**
 * 7b. Individual Project Card (630 x 220) — half width, clickable via <a href> in README
 */
export async function renderProjectCard({ project, index, config, palette }) {
  const width = config.layout.halfWidth; // 630
  const height = 220;

  const langColorMap = {
    Kotlin: palette.squares[4],
    TypeScript: palette.squares[3],
    HTML: palette.squares[2],
    JavaScript: palette.squares[3],
    Python: palette.squares[2],
  };
  const dotColor = langColorMap[project.language] ?? palette.squares[3];

  // Top-right 4x2 square matrix motif
  const motif = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const mx = width - 82 + c * 13;
      const my = 26 + r * 13;
      const delay = (index * 0.12 + (c + r) * 0.08).toFixed(2);
      const shade = palette.squares[1 + ((c + r + index) % 4)];
      motif.push(
        `<rect x="${mx}" y="${my}" width="9" height="9" rx="2.5" fill="${palette.squares[0]}"/>` +
          `<rect class="pr-sq" style="animation-delay:${delay}s" x="${mx}" y="${my}" width="9" height="9" rx="2.5" fill="${shade}"/>`
      );
    }
  }

  const descLines = wrapText(project.description, 56).slice(0, 3);
  const descSvg = descLines
    .map(
      (line, lIdx) =>
        `<text x="32" y="${88 + lIdx * 22}" font-size="13.5" font-weight="400" fill="${palette.secondaryText}">${escapeXml(line)}</text>`
    )
    .join('');

  // Bottom row: language dot + name on left, tags as pills flowing right
  let tagX = 165;
  const tagPills = project.tags
    .map((tag, tIdx) => {
      const pillW = Math.round(tag.length * 7.2 + 20);
      const x = tagX;
      tagX += pillW + 8;
      const delay = (0.2 + tIdx * 0.1).toFixed(2);
      return `
        <g class="pr-tag" style="animation-delay:${delay}s">
          <rect x="${x}" y="169" width="${pillW}" height="24" rx="6" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
          <text x="${x + pillW / 2}" y="185" text-anchor="middle" font-size="11.5" font-weight="400" fill="${palette.text}">${escapeXml(tag)}</text>
        </g>
      `;
    })
    .join('');

  const body = `
    <g>
      <rect x="32" y="30" width="14" height="14" rx="3.5" fill="${palette.squares[3]}"/>
      <text x="56" y="43" font-size="17" font-weight="700" fill="${palette.text}">${escapeXml(project.name)}</text>
      <g>${motif.join('')}</g>
      ${descSvg}
      <circle cx="38" cy="181" r="5.5" fill="${dotColor}"/>
      <text x="51" y="185" font-size="13" font-weight="700" fill="${palette.text}">${escapeXml(project.language)}</text>
      ${tagPills}
    </g>
  `;

  const css = `
    .pr-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: prPop 20s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes prPop {
      0%, 1% { opacity: 0; transform: scale(0.35); }
      4%, 86% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0; transform: scale(0.35); }
    }
    .pr-tag {
      opacity: 1;
      animation: prFade 20s ease-out infinite both;
    }
    @keyframes prFade {
      0%, 2% { opacity: 0; transform: translateY(4px); }
      5.5%, 86% { opacity: 1; transform: translateY(0); }
      91%, 100% { opacity: 0; }
    }
  `;

  const regularText = `${project.description} ${project.tags.join(' ')}`;
  const boldText = `${project.name} ${project.language}`;

  return wrapSvg({
    width,
    height,
    title: `${project.name} — ${project.language}`,
    palette,
    css,
    body,
    regularText,
    boldText,
  });
}

/**
 * 8. Link Button Card (305 x 92) — 4 across at 23% width
 */
export async function renderLinkCard({ link, index, palette }) {
  const width = 305;
  const height = 92;

  const miniSquares = [];
  for (let i = 0; i < 4; i++) {
    const sx = width - 22 - (4 - i) * 10;
    const delay = (index * 0.1 + i * 0.08).toFixed(2);
    miniSquares.push(
      `<rect x="${sx}" y="18" width="7" height="7" rx="1.8" fill="${palette.squares[0]}"/>` +
        `<rect class="lk-sq" style="animation-delay:${delay}s" x="${sx}" y="18" width="7" height="7" rx="1.8" fill="${palette.squares[1 + i]}"/>`
    );
  }

  const body = `
    <rect x="18" y="18" width="56" height="56" rx="12" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
    ${renderIcon(link.icon, {
      x: 32,
      y: 32,
      size: 28,
      color: palette.squares[4],
    })}
    <text x="88" y="42" font-size="16" font-weight="700" fill="${palette.text}">${escapeXml(link.label)}</text>
    <text x="88" y="63" font-size="12" font-weight="400" fill="${palette.secondaryText}">${escapeXml(link.handle)}</text>
    <g>${miniSquares.join('')}</g>
  `;

  const css = `
    .lk-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: lkPop 20s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes lkPop {
      0%, 1% { opacity: 0; transform: scale(0.35); }
      4%, 86% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0; transform: scale(0.35); }
    }
  `;

  return wrapSvg({
    width,
    height,
    title: `${link.label}: ${link.handle}`,
    palette,
    css,
    body,
    regularText: link.handle,
    boldText: link.label,
    rx: 14,
  });
}

/**
 * 9. Footer Card (1280 x 116) — "git push origin main", square progress bar, "Everything up-to-date"
 */
export async function renderFooterCard({ config, palette }) {
  const width = config.layout.fullWidth;
  const height = 116;

  const totalSq = 48;
  const sqSize = 12;
  const sqGap = 4;
  const pitch = sqSize + sqGap; // 16 -> 48*16-4 = 764
  const barX0 = 40;
  const barY = 66;

  const barRects = [];
  for (let i = 0; i < totalSq; i++) {
    const x = barX0 + i * pitch;
    const delay = (0.3 + i * 0.042).toFixed(3);
    const shade = palette.squares[1 + Math.min(3, Math.floor((i / totalSq) * 4))];
    barRects.push(
      `<rect x="${x}" y="${barY}" width="${sqSize}" height="${sqSize}" rx="3" fill="${palette.squares[0]}"/>` +
        `<rect class="ft-sq" style="animation-delay:${delay}s" x="${x}" y="${barY}" width="${sqSize}" height="${sqSize}" rx="3" fill="${shade}"/>`
    );
  }

  const promptStr = '$ git push origin main';
  const doneStr = 'Everything up-to-date';

  const body = `
    <rect x="40" y="29" width="10" height="10" rx="2.5" fill="${palette.squares[3]}"/>
    <text class="ft-cmd" x="58" y="39" font-size="14.5" font-weight="700" fill="${palette.text}">${escapeXml(promptStr)}</text>
    <g>${barRects.join('')}</g>
    <g class="ft-done">
      <rect x="${barX0 + totalSq * pitch + 14}" y="66" width="12" height="12" rx="3" fill="${palette.squares[4]}"/>
      <text x="${barX0 + totalSq * pitch + 34}" y="77" font-size="14" font-weight="700" fill="${palette.squares[4]}">${escapeXml(doneStr)}</text>
    </g>
    <text x="${width - 40}" y="39" text-anchor="end" font-size="12" font-weight="400" fill="${palette.secondaryText}">${escapeXml(config.github.username)}</text>
  `;

  const css = `
    .ft-cmd {
      opacity: 1;
      animation: ftCmd 20s ease-out infinite both;
    }
    @keyframes ftCmd {
      0% { opacity: 0; transform: translateX(-6px); }
      2.5%, 86% { opacity: 1; transform: translateX(0); }
      92%, 100% { opacity: 0; }
    }
    .ft-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: ftFill 20s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes ftFill {
      0%, 2% { opacity: 0; transform: scale(0.3); }
      4.5%, 86% { opacity: 1; transform: scale(1); }
      92%, 100% { opacity: 0; transform: scale(0.4); }
    }
    .ft-done {
      opacity: 1;
      animation: ftDone 20s ease-out infinite both;
    }
    @keyframes ftDone {
      0%, 14% { opacity: 0; transform: translateX(-6px); }
      16.5%, 86% { opacity: 1; transform: translateX(0); }
      92%, 100% { opacity: 0; }
    }
  `;

  return wrapSvg({
    width,
    height,
    title: 'Git Push Footer',
    palette,
    css,
    body,
    regularText: config.github.username,
    boldText: `${promptStr} ${doneStr}`,
  });
}
