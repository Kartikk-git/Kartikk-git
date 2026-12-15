import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../..');

const FONT_400_PATH = resolve(
  ROOT,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'
);
const FONT_700_PATH = resolve(
  ROOT,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'
);

const font400Buffer = readFileSync(FONT_400_PATH);
const font700Buffer = readFileSync(FONT_700_PATH);

const subsetCache = new Map();

function uniqueSortedChars(text) {
  return [...new Set([...text])].sort().join('');
}

/**
 * Subsets JetBrains Mono (400 and optionally 700) to only the exact characters
 * used inside a given card, returning CSS @font-face rules with base64 woff2.
 */
export async function buildEmbeddedFontCss({ regularText = '', boldText = '' }) {
  const regChars = uniqueSortedChars(regularText + ' ');
  const boldChars = uniqueSortedChars(boldText);

  const rules = [];

  if (regChars.length > 0) {
    const key400 = `400:${regChars}`;
    let b64 = subsetCache.get(key400);
    if (!b64) {
      const sub = await subsetFont(font400Buffer, regChars, { targetFormat: 'woff2' });
      b64 = sub.toString('base64');
      subsetCache.set(key400, b64);
    }
    rules.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url('data:font/woff2;base64,${b64}') format('woff2');}`
    );
  }

  if (boldChars.length > 0) {
    const key700 = `700:${boldChars}`;
    let b64 = subsetCache.get(key700);
    if (!b64) {
      const sub = await subsetFont(font700Buffer, boldChars, { targetFormat: 'woff2' });
      b64 = sub.toString('base64');
      subsetCache.set(key700, b64);
    }
    rules.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url('data:font/woff2;base64,${b64}') format('woff2');}`
    );
  }

  return rules.join('');
}
