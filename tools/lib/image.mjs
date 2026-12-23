// Shrinks logos and show artwork, and notes a colour to paint behind each.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { get } from './probe.mjs';

sharp.cache(false);
export const keyOf = u => crypto.createHash('sha1').update(u).digest('hex').slice(0, 10);
const hex = (r, g, b) => '#' + [r, g, b].map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');

async function download(url, limit = 14e6) {
  const r = await get(url, 20000, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; guide-thumbnailer/1.0)', Origin: undefined } });
  if (!r.ok || +r.headers.get('content-length') > limit) { await r.body?.cancel(); throw Error('http ' + r.status); }
  return Buffer.from(await r.arrayBuffer());
}

/** 16:9 artwork. Returns the picture's most characteristic colour. */
export async function artwork(url, file) {
  // Pluto's posters are square, and its image server can crop around the faces.
  const pluto = /images\.pluto\.tv/.test(url), raw = await download(pluto ? url.split('?')[0] + '?fit=crop&crop=faces,entropy&fm=webp&w=640&h=360&q=70' : url);
  const img = sharp(raw, { failOn: 'none', limitInputPixels: 6e7 });
  await fs.promises.writeFile(file, pluto ? raw : await img.clone().resize(640, 360, { fit: 'cover' }).webp({ quality: 66, effort: 4 }).toBuffer());
  const { data } = await img.resize(12, 7, { fit: 'cover' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < data.length; i += 3) { const hi = Math.max(data[i], data[i + 1], data[i + 2]), lo = Math.min(data[i], data[i + 1], data[i + 2]), k = .15 + (hi - lo) / 255; r += data[i] * k; g += data[i + 1] * k; b += data[i + 2] * k; w += k; }
  return { c: hex(r / w, g / w, b / w) };
}

const LIGHT = '#e8eeec', DARK = '#0b2129', linear = Array.from({ length: 256 }, (_, v) => v / 255 <= .04045 ? v / 255 / 12.92 : ((v / 255 + .055) / 1.055) ** 2.4);
const lost = ratio => { const x = Math.max(0, Math.min(1, (3.2 - Math.max(ratio, 1 / ratio)) / 2.2)); return x * x; };   // 0 is easy to see, 1 is invisible
/** Picks the tile, dark or light, that hides less of a see-through logo. */
export function ground(rgba) {
  let onDark = 0, onLight = 0, n = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 130) continue; n++;
    const l = .2126 * linear[rgba[i]] + .7152 * linear[rgba[i + 1]] + .0722 * linear[rgba[i + 2]];
    onDark += lost((l + .05) / .0627); onLight += lost(.886 / (l + .05));
  }
  return n && onDark / n > .015 && onDark > onLight ? LIGHT : DARK;
}

/** Channel logo. `f` means it fills its tile; otherwise it needs the background in `c`. */
export async function logo(url, file) {
  let img = sharp(await download(url, 6e6), { failOn: 'none', limitInputPixels: 6e7, density: 200 });
  const m = await img.metadata();
  const alpha = m.hasAlpha && !(await img.stats()).isOpaque;
  if (!alpha && m.width / m.height > .85 && m.width / m.height < 1.18) {
    await fs.promises.writeFile(file, await img.clone().resize(176, 176, { fit: 'cover' }).webp({ quality: 80 }).toBuffer());
    const d = await img.resize(1, 1).removeAlpha().toColourspace('srgb').raw().toBuffer();
    return { c: hex(d[0], d[1], d[2]), f: 1 };
  }
  if (alpha) img = sharp(await img.trim({ threshold: 8 }).png().toBuffer().catch(() => img.png().toBuffer()));
  const out = img.resize(200, 132, { fit: 'inside', withoutEnlargement: false });
  await fs.promises.writeFile(file, await out.clone().webp({ quality: 84, alphaQuality: 90 }).toBuffer());
  const { data, info } = await out.ensureAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  if (!alpha) return { c: hex(data[0], data[1], data[2]) };
  return { c: /pluto\.tv/.test(url) ? DARK : ground(data), w: info.width };   // Pluto draws its logos for a dark screen
}

/** Remembers finished work between runs. */
export function shelf(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'index.json');
  let index = {}; try { index = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* first run */ }
  return { index, file: k => path.join(dir, k + '.webp'), has: k => !!index[k] && (index[k].x || fs.existsSync(path.join(dir, k + '.webp'))), save: () => fs.writeFileSync(file, JSON.stringify(index)) };
}
