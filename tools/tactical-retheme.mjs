// One-off migration to the tactical theme: replaces page-specific blue-ish light-dark() colours
// with the shared theme tokens by the role the light value played (surface, rule, text, accent),
// keeps semantic hues (red / green / orange / purple) and shadows, and shrinks large radii.
//   node tools/tactical-retheme.mjs            dry run: prints the mapping per file
//   node tools/tactical-retheme.mjs --write    applies it
import fs from 'node:fs';

const write = process.argv.includes('--write');
const files = [
  'src/home/styles.css', 'src/accounts/style.css', 'src/datamine/styles.css', 'src/missiles/missiles.css',
  'src/missiles/telemetry.css', 'src/missiles3d/style.css', 'src/replays/replays.css', 'src/shot/styles.css',
  'src/uid/admin.css', 'src/uid/uid.css', 'src/tree/styles.css', 'src/shared/site-header.css', 'src/shared/navigation.css',
];

function parse(color) {
  color = color.trim();
  let m = /^#([0-9a-f]{3,8})$/i.exec(color);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
  }
  m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(color);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4] };
  if (/^white$/i.test(color)) return { r: 255, g: 255, b: 255, a: 1 };
  if (/^black$/i.test(color)) return { r: 0, g: 0, b: 0, a: 1 };
  return undefined;
}
function hsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: s * 100, l: l * 100 };
}
/** Token for a colour by the role its light-theme value played; undefined keeps it. */
function token(lightValue, property) {
  const c = parse(lightValue);
  if (!c || /shadow/.test(property)) return undefined; // shadows keep their depth cue
  const { h, s, l } = hsl(c);
  const neutralOrBlue = s < 14 || (h >= 185 && h <= 265);
  if (!neutralOrBlue) return undefined; // semantic hue: keep
  const bg = /background|fill/.test(property);
  if (c.a < 1) {
    if (l < 30) return undefined; // dark overlay
    if (l >= 90) return bg ? 'var(--surface)' : 'var(--line)'; // translucent white panel
    return bg ? (s > 45 ? 'var(--accent-soft)' : 'var(--surface-hover)') : 'var(--line)';
  }
  // Pale tints were neutral panel shading in the old palette; only strong blues were the accent.
  if (l >= 95) return bg ? 'var(--surface)' : 'var(--surface-floating)';
  if (l >= 88) return bg ? 'var(--surface-soft)' : 'var(--line)';
  if (l >= 78) return bg ? 'var(--surface-hover)' : 'var(--line-strong)';
  if (l >= 50) return s > 50 ? 'var(--accent)' : 'var(--muted)';
  if (l >= 35) return s > 55 ? 'var(--accent)' : 'var(--text-secondary)';
  return 'var(--text)';
}
// light-dark(a, b) where either side may itself contain parentheses (rgba / hsl).
const LIGHT_DARK = /light-dark\(\s*((?:[^(),]|\([^()]*\))+?)\s*,\s*((?:[^(),]|\([^()]*\))+?)\s*\)/g;
const BLUE_ACCENTS = /#(?:4c6ef5|557bea|5a6aee|596eec|566bdd|5265ec|4065cc|4568cd|5277df)\b/gi;

let total = 0;
for (const file of files) {
  let css = fs.readFileSync(file, 'utf8');
  const stats = new Map();
  // Track the property each declaration belongs to.
  css = css.replace(/([\w-]+)\s*:([^;{}]*;)/g, (decl, property, value) => {
    const next = value
      .replace(LIGHT_DARK, (whole, a) => {
        const t = token(a, property);
        if (t) stats.set(`${a} → ${t}`, (stats.get(`${a} → ${t}`) ?? 0) + 1);
        return t ?? whole;
      })
      .replace(BLUE_ACCENTS, (hex) => { stats.set(`${hex} → var(--accent)`, (stats.get(`${hex} → var(--accent)`) ?? 0) + 1); return 'var(--accent)'; });
    // Tactical style keeps corners tight; pills (999px) and circles (50%) stay round.
    const radius = property === 'border-radius'
      ? next.replace(/\b(\d+(?:\.\d+)?)px\b/g, (m, n) => (+n >= 999 ? m : +n >= 10 ? 'var(--radius-lg)' : +n >= 6 ? 'var(--radius)' : m))
      : next;
    return `${property}:${radius}`;
  });
  const changed = [...stats.values()].reduce((a, b) => a + b, 0);
  total += changed;
  console.log(`\n== ${file}: ${changed} colours mapped`);
  for (const [k, v] of [...stats].sort((a, b) => b[1] - a[1]).slice(0, write ? 0 : 12)) console.log(`   ${v}× ${k}`);
  if (write) fs.writeFileSync(file, css);
}
console.log(`\ntotal ${total}${write ? ' (written)' : ' (dry run)'}`);
