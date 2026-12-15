import { createHash } from 'node:crypto';
import { buildEmbeddedFontCss } from './fonts.mjs';

export function escapeXml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function shortHash(text) {
  return createHash('sha256').update(String(text)).digest('hex').slice(0, 7);
}

/**
 * 5x7 bitmap font glyphs (each row is 5 bits wide).
 */
export const PIXEL_FONT_5X7 = {
  a: ['01110', '10001', '00001', '01111', '10001', '10001', '01111'],
  b: ['10000', '10000', '11110', '10001', '10001', '10001', '11110'],
  c: ['00000', '00000', '01110', '10001', '10000', '10001', '01110'],
  d: ['00001', '00001', '01111', '10001', '10001', '10001', '01111'],
  e: ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
  f: ['00110', '01001', '01000', '11100', '01000', '01000', '01000'],
  g: ['00000', '01111', '10001', '10001', '01111', '00001', '01110'],
  h: ['10000', '10000', '11110', '10001', '10001', '10001', '10001'],
  i: ['00100', '00000', '01100', '00100', '00100', '00100', '01110'],
  j: ['00010', '00000', '00110', '00010', '00010', '10010', '01100'],
  k: ['10000', '10000', '10010', '10100', '11000', '10100', '10010'],
  l: ['01100', '00100', '00100', '00100', '00100', '00100', '01110'],
  m: ['00000', '00000', '11010', '10101', '10101', '10001', '10001'],
  n: ['00000', '00000', '11110', '10001', '10001', '10001', '10001'],
  o: ['00000', '00000', '01110', '10001', '10001', '10001', '01110'],
  p: ['00000', '11110', '10001', '10001', '11110', '10000', '10000'],
  q: ['00000', '01111', '10001', '10001', '01111', '00001', '00001'],
  r: ['00000', '00000', '10110', '11001', '10000', '10000', '10000'],
  s: ['00000', '00000', '01111', '10000', '01110', '00001', '11110'],
  t: ['01000', '01000', '11100', '01000', '01000', '01001', '00110'],
  u: ['00000', '00000', '10001', '10001', '10001', '10011', '01101'],
  v: ['00000', '00000', '10001', '10001', '10001', '01010', '00100'],
  w: ['00000', '00000', '10001', '10001', '10101', '10101', '01010'],
  x: ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
  y: ['00000', '10001', '10001', '01111', '00001', '10001', '01110'],
  z: ['00000', '00000', '11111', '00010', '00100', '01000', '11111'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

export function wrapText(text, maxCharsPerLine) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (!line) {
      line = word;
    } else if (line.length + 1 + word.length <= maxCharsPerLine) {
      line += ' ' + word;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Wraps card content in a self-contained valid SVG with embedded subsetted JetBrains Mono,
 * base resting styles, and prefers-reduced-motion support.
 */
export async function wrapSvg({
  width,
  height,
  title,
  palette,
  css = '',
  body = '',
  regularText = '',
  boldText = '',
  rx = 16,
}) {
  const fontCss = await buildEmbeddedFontCss({ regularText, boldText });

  const baseCss = `
    ${fontCss}
    text { font-family: 'JetBrains Mono', monospace; }
    .mono { font-family: 'JetBrains Mono', monospace; }
    @media (prefers-reduced-motion: reduce) {
      * {
        animation: none !important;
        transition: none !important;
      }
    }
  `;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <title>${escapeXml(title)}</title>
  <style><![CDATA[
    ${baseCss}
    ${css}
  ]]></style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${rx}" fill="${palette.card}" stroke="${palette.border}" stroke-width="1.5"/>
  ${body}
</svg>
`;
}

export function renderSampleBadge({ x, y, palette }) {
  return `
    <g>
      <rect x="${x}" y="${y}" width="106" height="22" rx="5" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
      <rect x="${x + 8}" y="${y + 7}" width="8" height="8" rx="2" fill="${palette.squares[3]}"/>
      <text x="${x + 22}" y="${y + 15}" font-size="11" font-weight="400" fill="${palette.secondaryText}">Sample data</text>
    </g>
  `;
}

export function renderCardHeader({
  x = 36,
  y = 28,
  width = 1280,
  label,
  rightText = '',
  palette,
  accentIndex = 3,
}) {
  return `
    <g>
      <rect x="${x}" y="${y}" width="12" height="12" rx="3" fill="${palette.squares[accentIndex]}"/>
      <text x="${x + 20}" y="${y + 10.5}" font-size="14" font-weight="700" fill="${palette.text}">${escapeXml(label)}</text>
      ${rightText ? `<text x="${width - x}" y="${y + 10.5}" text-anchor="end" font-size="12" font-weight="400" fill="${palette.secondaryText}">${escapeXml(rightText)}</text>` : ''}
    </g>
  `;
}
