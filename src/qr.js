// Draws a link as a QR code. Byte mode, low error correction, versions 1 to 20.
const EC = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28], BLOCKS = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8];
const raw = v => { let n = (16 * v + 128) * v + 64; if (v > 1) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v > 6) n -= 36; } return n; };
const words = v => Math.floor(raw(v) / 8) - EC[v] * BLOCKS[v];
const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
const poly = n => { const r = Array(n).fill(0); r[n - 1] = 1; let root = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = mul(r[j], root); if (j + 1 < n) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; };
const rest = (d, p) => { const r = p.map(() => 0); for (const b of d) { const f = b ^ r.shift(); r.push(0); p.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; };

export function qr(text) {
  const data = [...new TextEncoder().encode(text)]; let v = 1; while (v <= 20 && words(v) * 8 < 4 + (v < 10 ? 8 : 16) + data.length * 8) v++;
  if (v > 20) return null;
  const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); };
  put(4, 4); put(data.length, v < 10 ? 8 : 16); data.forEach(b => put(b, 8)); const cap = words(v) * 8; put(0, Math.min(4, cap - bits.length)); put(0, (8 - bits.length % 8) % 8);
  for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) put(p, 8);
  const bytes = []; for (let i = 0; i < bits.length; i += 8) bytes.push(bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0));
  const nb = BLOCKS[v], ec = EC[v], total = Math.floor(raw(v) / 8), short = nb - total % nb, len = Math.floor(total / nb), gen = poly(ec), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) { const d = bytes.slice(k, k + len - ec + (i < short ? 0 : 1)); k += d.length; const e = rest(d, gen); if (i < short) d.push(null); blocks.push(d.concat(e)); }
  const out = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach(b => { if (b[i] !== null) out.push(b[i]); });
  const n = v * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(false)), fixed = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (x, y, b) => { m[y][x] = b; fixed[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4); }
  if (v > 1) { const a = Math.floor(v / 7) + 2, step = Math.ceil((n - 13) / (a * 2 - 2)) * 2, pos = [6]; for (let p = n - 7; pos.length < a; p -= step) pos.splice(1, 0, p); pos.forEach((x, i) => pos.forEach((y, j) => { if ((i === 0 && j === 0) || (i === 0 && j === a - 1) || (i === a - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); })); }
  const format = mask => { const d = (1 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((d << 10) | r) ^ 0x5412, bit = i => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i)); for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i)); set(8, n - 8, true); };
  format(0);
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const x = n - 11 + i % 3, y = Math.floor(i / 3), on = ((b >>> i) & 1) === 1; set(x, y, on); set(y, x, on); } }
  let i = 0; for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - vert : vert; if (!fixed[y][x] && i < out.length * 8) { m[y][x] = ((out[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; } } }
  const MASK = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0];
  const flip = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y][x] && MASK[k](x, y)) m[y][x] = !m[y][x]; };
  const cost = () => { let c = 0, dark = 0; for (let y = 0; y < n; y++) { let a = 1, b = 1; for (let x = 0; x < n; x++) { if (m[y][x]) dark++; if (x) { if (m[y][x] === m[y][x - 1]) { if (++a === 5) c += 3; else if (a > 5) c++; } else a = 1; if (m[x][y] === m[x - 1][y]) { if (++b === 5) c += 3; else if (b > 5) c++; } else b = 1; if (y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) c += 3; } } } return c + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10; };
  let best = 0, low = Infinity; for (let k = 0; k < 8; k++) { flip(k); format(k); const c = cost(); if (c < low) { low = c; best = k; } flip(k); } flip(best); format(best);
  return m;
}
export const qrPath = m => m.map((r, y) => r.map((on, x) => on ? `M${x} ${y}h1v1h-1z` : '').join('')).join('');
