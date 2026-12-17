export const W = 3;
export const H = 3.75;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Shown until a real photo is added: her initial inside a ring.
function placeholder(initial) {
  const c = document.createElement('canvas');
  c.width = 400;
  c.height = 500;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 400, 500);
  g.strokeStyle = '#c9a0a8';
  g.lineWidth = 7;
  g.beginPath();
  g.ellipse(200, 250, 145, 185, 0, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#fff';
  g.font = 'italic 230px "Cormorant Garamond", Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(initial, 200, 255);
  return c;
}

export async function buildParticles(src, initial, cols = 210) {
  // try the configured file, then common variations of its name
  const stem = src.replace(/\.(jpe?g|png|webp)$/i, '');
  const names = src.startsWith('blob:')
    ? [src]
    : [src, ...['.jpg', '.jpeg', '.png', '.webp', '.JPG', '.JPEG', '.PNG', '.jpg.jpg'].map((e) => stem + e)];
  let img;
  for (const name of names) {
    img = await loadImage(name).catch(() => null);
    if (img) break;
  }
  const missing = !img;
  if (missing) img = placeholder(initial);
  const rows = Math.round(cols * (H / W));
  const c = document.createElement('canvas');
  c.width = cols;
  c.height = rows;
  const g = c.getContext('2d', { willReadFrequently: true });
  // cover-crop to 4:5, favouring the upper part where faces usually are
  const s = Math.max(cols / img.width, rows / img.height);
  g.drawImage(img, (cols - img.width * s) / 2, (rows - img.height * s) * 0.3, img.width * s, img.height * s);
  const px = g.getImageData(0, 0, cols, rows).data;

  const position = [], scatter = [], heart = [], color = [], seed = [], kind = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      const r = px[i] / 255, gr = px[i + 1] / 255, b = px[i + 2] / 255;
      const lum = 0.299 * r + 0.587 * gr + 0.114 * b;
      const u = x / (cols - 1) - 0.5;
      const v = 0.5 - y / (rows - 1);
      const edge = Math.hypot(u * 2, v * 2); // oval vignette
      if (lum < 0.04 || edge > 1.08) continue;
      if (edge > 0.82 && Math.random() < (edge - 0.82) / 0.26) continue;

      const dome = Math.sqrt(Math.max(0, 1 - edge * edge)) * 0.45;
      position.push(u * W, v * H, dome + lum * 0.3 - 0.3);
      color.push(r, gr, b);
      seed.push(Math.random());
      kind.push(0);

      const radius = 1.5 + Math.random() * 3.5;
      const th = Math.random() * Math.PI * 2;
      scatter.push(Math.cos(th) * radius, (Math.random() - 0.5) * 4.5, Math.sin(th) * radius * 0.6);

      const t = Math.random() * Math.PI * 2;
      const k = 0.55 + 0.45 * Math.pow(Math.random(), 0.3);
      heart.push(
        ((16 * Math.sin(t) ** 3) / 11.5) * k,
        ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 11.5) * k,
        (Math.random() - 0.5) * 0.4 * (1.2 - k)
      );
    }
  }
  // the projector under her: three rings and a column of rising light
  const extra = (k, x, y, z) => {
    position.push(x, y, z);
    scatter.push(x, y, z);
    heart.push(x, y, z);
    color.push(1, 1, 1);
    seed.push(Math.random());
    kind.push(k);
  };
  [0.55, 0.85, 1.15].forEach((r, n) => {
    for (let i = 0; i < 900; i++) {
      const a = (i / 900) * Math.PI * 2;
      if (n && Math.floor((i / 900) * (n * 8)) % 2) continue; // dashed outer rings
      extra(1, Math.cos(a) * r, -2.1, Math.sin(a) * r);
    }
  });
  for (let i = 0; i < 700; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 1.05;
    extra(2, Math.cos(a) * r, -2.1, Math.sin(a) * r);
  }

  const f = (a) => new Float32Array(a);
  return {
    missing,
    spacing: W / cols,
    position: f(position), scatter: f(scatter), heart: f(heart), color: f(color), seed: f(seed), kind: f(kind),
  };
}
