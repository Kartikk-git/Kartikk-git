import sharp from 'sharp';

/**
 * Reads the user's photo with sharp, crops to the face, separates the foreground
 * portrait from the background, and quantizes into a 40x40 grid of levels 0..7
 * where 0 = empty background square and 1..7 = brightest highlight to darkest shadow.
 */
export async function buildPortraitGrid(photoPath, customCrop = null) {
  const image = sharp(photoPath);
  const meta = await image.metadata();
  const w = meta.width;
  const h = meta.height;

  // Default centered portrait crop if photoCrop is not specified
  const cropSpec = customCrop ?? {
    left: Math.round(w * 0.25),
    top: Math.round(h * 0.12),
    width: Math.round(w * 0.56),
    height: Math.round(w * 0.56),
  };

  const { data, info } = await sharp(photoPath)
    .extract({
      left: Math.max(0, Math.min(w - 1, cropSpec.left)),
      top: Math.max(0, Math.min(h - 1, cropSpec.top)),
      width: Math.min(cropSpec.width, w - cropSpec.left),
      height: Math.min(cropSpec.height, h - cropSpec.top),
    })
    .resize(40, 40, { kernel: 'lanczos3' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const N = 40;
  const fg = new Uint8Array(N * N);
  const lum = new Float32Array(N * N);

  // Sample top-left and top-right corners to detect plain/sky backgrounds
  const topCorners = [0, N - 1, 2, N - 3].map((idx) => {
    const i = idx * 4;
    return [data[i], data[i + 1], data[i + 2], data[i + 3]];
  });
  const avgTop = [0, 1, 2].map(
    (c) => topCorners.reduce((s, p) => s + p[c], 0) / topCorners.length
  );
  const topSpread = Math.max(
    ...topCorners.map(
      (p) =>
        Math.abs(p[0] - avgTop[0]) +
        Math.abs(p[1] - avgTop[1]) +
        Math.abs(p[2] - avgTop[2])
    )
  );
  const hasSmoothTopBg = topSpread < 45;

  for (let i = 0; i < N * N; i++) {
    const k = i * info.channels;
    lum[i] = 0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2];
  }

  if (hasSmoothTopBg) {
    // Flood-fill background from top and side edges for plain/sky backgrounds
    const isBg = new Uint8Array(N * N);
    const isBgPixel = (idx) => {
      const k = idx * info.channels;
      const r = data[k];
      const g = data[k + 1];
      const b = data[k + 2];
      const a = data[k + 3];
      if (a < 128) return true;
      const dist =
        Math.abs(r - avgTop[0]) +
        Math.abs(g - avgTop[1]) +
        Math.abs(b - avgTop[2]);
      const isCoolSky = avgTop[2] > avgTop[0] && b >= r - 2 && lum[idx] >= 32;
      return dist < 55 || isCoolSky;
    };

    const queue = [];
    for (let x = 0; x < N; x++) {
      if (isBgPixel(x)) {
        isBg[x] = 1;
        queue.push(x);
      }
    }
    for (let y = 0; y < N; y++) {
      const lIdx = y * N;
      const rIdx = y * N + (N - 1);
      if (!isBg[lIdx] && isBgPixel(lIdx)) {
        isBg[lIdx] = 1;
        queue.push(lIdx);
      }
      if (!isBg[rIdx] && isBgPixel(rIdx)) {
        isBg[rIdx] = 1;
        queue.push(rIdx);
      }
    }

    while (queue.length > 0) {
      const cur = queue.shift();
      const x = cur % N;
      const y = Math.floor(cur / N);
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ]) {
        if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
        const nIdx = ny * N + nx;
        if (!isBg[nIdx] && isBgPixel(nIdx)) {
          isBg[nIdx] = 1;
          queue.push(nIdx);
        }
      }
    }

    for (let i = 0; i < N * N; i++) {
      fg[i] = isBg[i] ? 0 : 1;
    }
  } else {
    // Fallback portrait foreground segmentation for textured outdoor photos
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const idx = y * N + x;
        const i = idx * info.channels;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];
        if (a < 128) {
          fg[idx] = 0;
          continue;
        }
        const isSkin = r - b >= 22 && r > g && r > 95 && x >= 10 && x <= 30 && y >= 8 && y <= 39;
        const isHair = lum[idx] < 48 && x >= 11 && x <= 29 && y >= 4 && y <= 20;
        const dx = (x - 19.5) / 8.5;
        const dy = (y - 16.5) / 11.5;
        const inHead = dx * dx + dy * dy <= 1.0 && y >= 5;
        const inNeck = x >= 15 && x <= 25 && y >= 26 && y <= 36;
        const isCollar = y >= 34 && Math.abs(x - 19.5) <= 5 + (y - 34) * 1.6;
        fg[idx] = isSkin || isHair || inHead || inNeck || isCollar ? 1 : 0;
      }
    }
  }

  // Morphological cleanup: remove 1px isolated foreground noise and fill 1px interior holes
  const cleaned = new Uint8Array(fg);
  for (let y = 1; y < N - 1; y++) {
    for (let x = 1; x < N - 1; x++) {
      const idx = y * N + x;
      const neighbors =
        fg[idx - 1] + fg[idx + 1] + fg[idx - N] + fg[idx + N];
      if (fg[idx] === 1 && neighbors <= 1) cleaned[idx] = 0;
      if (fg[idx] === 0 && neighbors >= 3) cleaned[idx] = 1;
    }
  }

  // Percentile-clipped normalization for rich tonal contrast across all 7 shades
  const fgLums = [];
  for (let i = 0; i < N * N; i++) {
    if (cleaned[i]) fgLums.push(lum[i]);
  }
  fgLums.sort((a, b) => a - b);
  const lowLum = fgLums[Math.floor(fgLums.length * 0.03)] ?? 0;
  const highLum = fgLums[Math.floor(fgLums.length * 0.97)] ?? 255;
  const span = Math.max(1, highLum - lowLum);

  const grid = [];
  for (let y = 0; y < N; y++) {
    const row = [];
    for (let x = 0; x < N; x++) {
      const idx = y * N + x;
      if (!cleaned[idx]) {
        row.push(0);
      } else {
        const clamped = Math.max(lowLum, Math.min(highLum, lum[idx]));
        const norm = (highLum - clamped) / span;
        const level = Math.min(7, Math.max(1, Math.floor(norm * 7) + 1));
        row.push(level);
      }
    }
    grid.push(row);
  }

  return grid;
}
