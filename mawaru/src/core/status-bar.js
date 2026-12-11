import * as THREE from 'three';
import { MODELS } from './device-model.js';

// ---- Status bar on phone screens: clock on the left, signal / Wi-Fi / battery on the right ----
// The screen texture becomes a canvas the size of the screen: a band on top painted with the colour
// of the design's top edge (so it reads as part of the app), the status bar drawn on it, and the
// design below the band. Designs that already include a status bar can turn it off per device.

// enabled: shown or not (the checkbox) · style: auto | ios | android ('off' from early files = disabled)
export const STATUS_DEFAULTS = { enabled: true, style: 'auto', time: '9:41', tone: 'auto' };
const MIN_W = 1170, MAX_W = 2048;           // canvas width: enough for crisp text, capped for the GPU

const tagsOf = type => MODELS[type]?.tags ?? (MODELS[type]?.category === 'iphone' ? ['iphone', 'phone'] : []);
export const isPhone = type => tagsOf(type).includes('phone') && !tagsOf(type).includes('multi');

/** 'ios', 'ios-classic' (home-button iPhones), 'android' or null (no status bar). */
export function resolveStyle(type, statusBar){
  const style = statusBar?.style ?? STATUS_DEFAULTS.style;
  if (statusBar?.enabled === false || style === 'off' || !isPhone(type)) return null;
  const android = style === 'android' || (style === 'auto' && tagsOf(type).includes('android'));
  if (android) return 'android';
  return /iphone (se|[678])\b/i.test(MODELS[type]?.label ?? '') ? 'ios-classic' : 'ios';
}

// Average colour of the design's top edge
function topColor(img){
  const c = document.createElement('canvas'); c.width = 16; c.height = 2;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 2);       // transparent designs sit on white
  g.drawImage(img, 0, 0, img.width, Math.max(1, Math.round(img.height * 0.012)), 0, 0, 16, 2);
  const d = g.getImageData(0, 0, 16, 2).data;
  let r = 0, gr = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; gr += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4;
  return [r / n, gr / n, b / n].map(Math.round);
}
const luminance = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

// Layout in points of a reference screen width (393 pt iPhone, 411 dp Android)
const LAYOUT = {
  ios:          { ref: 393, band: 54, cy: 30, time: { x: 64, align: 'center', size: 17, weight: 600 }, right: 28, gap: 6 },
  'ios-classic':{ ref: 375, band: 20, cy: 10, time: { x: 187.5, align: 'center', size: 12, weight: 600 }, right: 6, gap: 4, small: 0.72 },
  android:      { ref: 411, band: 36, cy: 18, time: { x: 24, align: 'left', size: 14, weight: 500 }, right: 22, gap: 5 },
};

function drawStatusBar(g, W, style, time, ink){
  const L = LAYOUT[style], u = W / L.ref, s = L.small ?? 1;
  const cy = L.cy * u;
  g.fillStyle = ink; g.strokeStyle = ink;
  g.font = `${L.time.weight} ${L.time.size * u}px system-ui, -apple-system, "SF Pro Text", "Helvetica Neue", Roboto, sans-serif`;
  g.textAlign = L.time.align; g.textBaseline = 'middle';
  g.fillText(time, L.time.x * u, cy + 0.5 * u);

  let x = W - L.right * u;                      // icons right to left
  if (style === 'android') {
    // battery (vertical), signal (triangle), Wi-Fi (fan)
    const bw = 7.5 * u, bh = 13 * u;
    x -= bw; roundRect(g, x, cy - bh / 2 + 0.8 * u, bw, bh - 0.8 * u, 1.4 * u); g.fill();
    g.fillRect(x + bw * 0.3, cy - bh / 2, bw * 0.4, 1.2 * u);
    x -= L.gap * u + 13 * u;
    g.beginPath(); g.moveTo(x, cy + 6.5 * u); g.lineTo(x + 13 * u, cy + 6.5 * u); g.lineTo(x + 13 * u, cy - 6.5 * u); g.closePath(); g.fill();
    x -= L.gap * u + 15 * u;
    const fx = x + 7.5 * u, fy = cy + 6.5 * u, R = 13 * u;
    g.beginPath(); g.moveTo(fx, fy); g.arc(fx, fy, R, -Math.PI * 3 / 4, -Math.PI / 4); g.closePath(); g.fill();
    return;
  }
  // iOS: battery, Wi-Fi, signal bars
  const bw = 25 * u * s, bh = 12 * u * s, r = 3.6 * u * s;
  x -= bw + 1.6 * u * s;
  g.globalAlpha = 0.4; g.lineWidth = 1.1 * u * s;
  roundRect(g, x + 0.55 * u * s, cy - bh / 2 + 0.55 * u * s, bw - 1.1 * u * s, bh - 1.1 * u * s, r); g.stroke();
  g.beginPath(); g.arc(x + bw + 0.4 * u * s, cy, 2.2 * u * s, -Math.PI / 2, Math.PI / 2); g.fill();
  g.globalAlpha = 1;
  roundRect(g, x + 2 * u * s, cy - bh / 2 + 2 * u * s, bw - 4 * u * s, bh - 4 * u * s, r - 1.6 * u * s); g.fill();
  x -= L.gap * u * s + 16 * u * s;
  const wx = x + 8 * u * s, wy = cy + 5.4 * u * s;
  g.lineCap = 'round';
  for (const [rad, w] of [[11.5, 2.4], [7.4, 2.4]]) {
    g.lineWidth = w * u * s; g.beginPath();
    g.arc(wx, wy, rad * u * s, -Math.PI * 0.78, -Math.PI * 0.22); g.stroke();
  }
  g.beginPath(); g.moveTo(wx, wy); g.arc(wx, wy, 3.6 * u * s, -Math.PI * 0.78, -Math.PI * 0.22); g.closePath(); g.fill();
  x -= L.gap * u * s + 17 * u * s;
  const barW = 3 * u * s, step = 4.6 * u * s;
  [4, 6.5, 9, 11.5].forEach((h, i) => { roundRect(g, x + i * step, cy + 5.6 * u * s - h * u * s, barW, h * u * s, 0.9 * u * s); g.fill(); });
}
function roundRect(g, x, y, w, h, r){ g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, r)); }

/**
 * Draws status bar + design into `canvas` (created if missing) at the screen's aspect.
 * Returns { canvas, overflows }: overflows = the design is taller than the area under the band (it scrolls).
 */
export function composeScreen(img, { screenAspect, style, statusBar, scroll = 0 }, canvas = document.createElement('canvas')){
  const W = THREE.MathUtils.clamp(img.width, MIN_W, MAX_W), H = Math.round(W / screenAspect);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const g = canvas.getContext('2d');
  const band = Math.round(LAYOUT[style].band * W / LAYOUT[style].ref), area = H - band;
  const color = topColor(img);
  g.fillStyle = `rgb(${color})`; g.fillRect(0, 0, W, H);
  // design under the band: full width, anchored at its top; scroll moves the window down
  const ih = img.height * W / img.width;
  let overflows = false;
  g.save(); g.beginPath(); g.rect(0, band, W, area); g.clip();
  if (ih >= area) {
    overflows = ih > area + 1;
    g.drawImage(img, 0, band - THREE.MathUtils.clamp(scroll, 0, 1) * (ih - area), W, ih);
  } else {                                      // wider than the area: cover, centred
    const k = area / img.height, iw = img.width * k;
    g.drawImage(img, (W - iw) / 2, band, iw, area);
  }
  g.restore();
  const tone = statusBar?.tone ?? 'auto';
  const ink = tone === 'light' ? '#fff' : tone === 'dark' ? '#000' : luminance(color) > 0.55 ? '#000' : '#fff';
  drawStatusBar(g, W, style, (statusBar?.time ?? STATUS_DEFAULTS.time).trim() || STATUS_DEFAULTS.time, ink);
  return { canvas, overflows };
}

/** A texture of the composed screen. */
export function statusTexture(img, opts){
  const { canvas, overflows } = composeScreen(img, opts);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { tex, overflows };
}
