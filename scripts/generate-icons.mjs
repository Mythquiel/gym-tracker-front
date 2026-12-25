// Generates the PNG assets iOS needs (apple-touch-icon, PWA icons, splash screens)
// from the single source of truth: public/icon.svg. Runs automatically before `npm run build`.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');
const svg = fs.readFileSync(path.join(publicDir, 'icon.svg'));

// Splash background = fill of the first <rect> in the SVG (the icon background).
const background = svg.toString().match(/<rect[^>]*fill="(#[0-9a-fA-F]{3,8})"/)?.[1] ?? '#111318';

const render = (size) => sharp(svg, { density: 384 }).resize(size, size).png();

// Square, full-bleed: iOS rounds the corners itself and maskable icons need full bleed.
const icons = { 'icon-192.png': 192, 'icon-512.png': 512, 'apple-touch-icon.png': 180 };
for (const [name, size] of Object.entries(icons)) {
  await render(size).toFile(path.join(publicDir, name));
}

// iOS splash screens (portrait, pixel sizes). Keep in sync with <link rel="apple-touch-startup-image"> in index.html.
const splashes = [
  [640, 1136], [750, 1334], [1242, 2208], [1125, 2436], [1242, 2688],
  [828, 1792], [1170, 2532], [1284, 2778], [1179, 2556], [1290, 2796],
];
for (const [w, h] of splashes) {
  const logo = await render(Math.round(Math.min(w, h) * 0.22)).toBuffer();
  await sharp({ create: { width: w, height: h, channels: 4, background } })
    .composite([{ input: logo, gravity: 'centre' }])
    .png()
    .toFile(path.join(publicDir, `splash-${w}x${h}.png`));
}

console.log(`Generated ${Object.keys(icons).length} icons and ${splashes.length} splash screens from icon.svg`);
