import sharp from 'sharp';

// Turns the photo into a 40x40 grid of shades 0..7 (0 = empty background).
// Light mode: dark things get the strongest shade. Dark mode: light things do.
// The shades flip so the face reads correctly on both backgrounds.
export async function faceGrid(cfg, n = 40) {
  const light = new Uint8Array(n * n);
  const dark = new Uint8Array(n * n);
  let img;
  try {
    img = sharp(cfg.photo.file);
    await img.metadata();
  } catch {
    return placeholder(n);
  }
  const meta = await img.metadata();
  const { crop, circle } = cfg.photo;
  const size = Math.round(crop.size * Math.min(meta.width, meta.height));
  const left = Math.round(crop.left * meta.width);
  const top = Math.round(crop.top * meta.height);
  const px = 5;
  const N = n * px;
  const { data } = await sharp(cfg.photo.file)
    .extract({ left, top, width: size, height: size })
    .resize(N, N, { kernel: 'lanczos3' })
    .removeAlpha()
    .clahe({ width: 40, height: 40, maxSlope: 3 })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const cellLuma = new Float32Array(n * n);
  const fg = new Uint8Array(n * n);
  for (let cy = 0; cy < n; cy++)
    for (let cx = 0; cx < n; cx++) {
      let sum = 0;
      let cnt = 0;
      for (let y = 0; y < px; y++)
        for (let x = 0; x < px; x++) {
          const X = cx * px + x;
          const Y = cy * px + y;
          const i = (Y * N + X) * 3;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          const mx = Math.max(r, g, b);
          const sat = mx ? (mx - Math.min(r, g, b)) / mx : 0;
          const sx = left + ((X + 0.5) / N) * size;
          const sy = top + ((Y + 0.5) / N) * size;
          const outside = Math.hypot(sx - circle.cx * meta.width, sy - circle.cy * meta.height) > circle.r * meta.width;
          const bg = outside || (luma > 0.5 && sat < 0.22);
          if (!bg) {
            sum += luma;
            cnt++;
          }
        }
      const k = cy * n + cx;
      if (cnt >= px * px * 0.45) {
        fg[k] = 1;
        cellLuma[k] = sum / cnt;
      }
    }
  // Drop lonely specks.
  const clean = fg.slice();
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!fg[y * n + x]) continue;
      let nb = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && fg[(y + dy) * n + x + dx]) nb++;
      if (nb < 2) clean[y * n + x] = 0;
    }
  const vals = [];
  clean.forEach((v, k) => v && vals.push(cellLuma[k]));
  vals.sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.03)] ?? 0;
  const hi = vals[Math.floor(vals.length * 0.97)] ?? 1;
  clean.forEach((v, k) => {
    if (!v) return;
    const t = Math.min(1, Math.max(0, (cellLuma[k] - lo) / (hi - lo || 1))) ** 0.85;
    light[k] = 1 + Math.round((1 - t) * 6);
    dark[k] = 1 + Math.round(t * 6);
  });
  return { light, dark };
}

// Simple head-and-shoulders silhouette when no photo is available.
function placeholder(n) {
  const a = new Uint8Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const head = ((x - n / 2) / (n * 0.22)) ** 2 + ((y - n * 0.38) / (n * 0.26)) ** 2 < 1;
      const body = ((x - n / 2) / (n * 0.42)) ** 2 + ((y - n * 1.0) / (n * 0.4)) ** 2 < 1;
      if (head || body) a[y * n + x] = 4;
    }
  return { light: a, dark: a };
}
