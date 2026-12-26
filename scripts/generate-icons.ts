import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';

function buildIconSvg(size: number): string {
  const pad = Math.round(size * 0.14);
  const crownW = size - pad * 2;
  const cx = size / 2;
  const cy = size / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFB347"/>
      <stop offset="55%" stop-color="#F27A1A"/>
      <stop offset="100%" stop-color="#D95D0A"/>
    </linearGradient>
    <linearGradient id="cream" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#FFF3DF"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${Math.round(size * 0.24)}" fill="url(#bg)"/>
  <circle cx="${Math.round(size * 0.85)}" cy="${Math.round(size * 0.18)}" r="${Math.round(size * 0.16)}" fill="#FFFFFF" fill-opacity="0.16"/>
  <g transform="translate(${pad}, ${Math.round(cy - crownW * 0.36)})">
    <path d="M ${crownW * 0.1} ${crownW * 0.62} L ${crownW * 0.16} ${crownW * 0.2} L ${crownW * 0.36} ${crownW * 0.42} L ${crownW * 0.5} ${crownW * 0.1} L ${crownW * 0.64} ${crownW * 0.42} L ${crownW * 0.84} ${crownW * 0.2} L ${crownW * 0.9} ${crownW * 0.62} Z" fill="url(#cream)"/>
    <rect x="${crownW * 0.12}" y="${crownW * 0.68}" width="${crownW * 0.76}" height="${crownW * 0.1}" rx="${crownW * 0.04}" fill="url(#cream)"/>
    <circle cx="${crownW * 0.5}" cy="${crownW * 0.07}" r="${crownW * 0.042}" fill="#FFFFFF"/>
    <circle cx="${crownW * 0.16}" cy="${crownW * 0.17}" r="${crownW * 0.036}" fill="#FFFFFF"/>
    <circle cx="${crownW * 0.84}" cy="${crownW * 0.17}" r="${crownW * 0.036}" fill="#FFFFFF"/>
  </g>
  <text x="${cx}" y="${Math.round(size * 0.87)}" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-weight="800" font-size="${Math.round(size * 0.095)}">ALAMER</text>
</svg>`;
}

async function main() {
  const outDir = path.resolve(process.cwd(), 'public', 'icons');
  await fs.mkdir(outDir, { recursive: true });
  for (const size of [192, 512]) {
    const svg = Buffer.from(buildIconSvg(size), 'utf8');
    await sharp(svg).png({ compressionLevel: 9 }).toFile(path.join(outDir, `icon-${size}.png`));
    console.log(`Generated public/icons/icon-${size}.png`);
  }
  const favSvg = Buffer.from(buildIconSvg(64), 'utf8');
  await sharp(favSvg).png({ compressionLevel: 9 }).toFile(path.resolve(process.cwd(), 'public', 'favicon.ico'));
  console.log('Generated public/favicon.ico');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
