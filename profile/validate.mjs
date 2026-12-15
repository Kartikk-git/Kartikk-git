import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = resolve(__dirname, 'cards');

async function validateSvg(filePath, name) {
  const content = readFileSync(filePath, 'utf8');
  const errors = [];

  if (!content.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
    errors.push('Missing XML declaration');
  }
  if (!/<svg\s[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(content)) {
    errors.push('Missing SVG namespace');
  }
  if (/<script[\s>]/i.test(content)) {
    errors.push('Contains forbidden <script> tag');
  }
  if (/:hover/i.test(content)) {
    errors.push('Contains forbidden :hover selector');
  }
  if (/https?:\/\//i.test(content.replace('http://www.w3.org/2000/svg', ''))) {
    errors.push('Contains external URL reference');
  }
  if (!content.includes("@font-face{font-family:'JetBrains Mono'")) {
    errors.push('Missing embedded JetBrains Mono @font-face');
  }
  if (!content.includes('prefers-reduced-motion: reduce')) {
    errors.push('Missing prefers-reduced-motion media query');
  }
  if (!content.includes('@keyframes')) {
    errors.push('Missing CSS @keyframes animation');
  }

  // Verify librsvg / sharp can parse and rasterize the SVG without XML errors
  try {
    const meta = await sharp(Buffer.from(content)).png().toBuffer({ resolveWithObject: true });
    if (!meta.info.width || !meta.info.height) {
      errors.push('Rasterized SVG has zero dimensions');
    }
  } catch (err) {
    errors.push(`SVG parse/rasterize error: ${err.message}`);
  }

  return { name, bytes: Buffer.byteLength(content, 'utf8'), errors };
}

async function main() {
  const files = readdirSync(CARDS_DIR)
    .filter((f) => f.endsWith('.svg'))
    .sort();

  if (files.length === 0) {
    console.error('No SVG files found in profile/cards/');
    process.exit(1);
  }

  let failed = 0;
  for (const file of files) {
    const res = await validateSvg(resolve(CARDS_DIR, file), file);
    if (res.errors.length > 0) {
      failed += 1;
      console.error(`FAIL ${res.name}: ${res.errors.join('; ')}`);
    } else {
      console.log(`OK   ${res.name} (${(res.bytes / 1024).toFixed(1)} KB)`);
    }
  }

  if (failed > 0) {
    console.error(`\n${failed} SVG(s) failed validation.`);
    process.exit(1);
  }
  console.log(`\nAll ${files.length} SVG cards passed validation.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
