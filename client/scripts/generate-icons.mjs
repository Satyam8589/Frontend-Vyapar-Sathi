import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const svgPath = path.join(rootDir, 'public', 'images', 'logo', 'vyapar-sakha-version2-logo.svg');
const buildDir = path.join(rootDir, 'build');
const electronDir = path.join(rootDir, 'electron');

const svgContent = fs.readFileSync(svgPath, 'utf8');
const match = svgContent.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/);
if (!match) {
  console.error('Could not find embedded PNG inside logo SVG.');
  process.exit(1);
}

const rawPngBuffer = Buffer.from(match[1], 'base64');

fs.mkdirSync(buildDir, { recursive: true });
fs.mkdirSync(electronDir, { recursive: true });

// 1. Generate 512x512 build/icon.png and 256x256 electron/icon.png
await sharp(rawPngBuffer)
  .resize(512, 512, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
  .png()
  .toFile(path.join(buildDir, 'icon.png'));

await sharp(rawPngBuffer)
  .resize(256, 256, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
  .png()
  .toFile(path.join(electronDir, 'icon.png'));

// 2. Generate multi-resolution Windows .ico (16, 24, 32, 48, 64, 128, 256)
const sizes = [16, 24, 32, 48, 64, 128, 256];
const pngBuffers = await Promise.all(
  sizes.map((size) =>
    sharp(rawPngBuffer)
      .resize(size, size, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .png()
      .toBuffer()
  )
);

function buildIco(images, dims) {
  const headerSize = 6;
  const entrySize = 16;
  const dirSize = headerSize + entrySize * images.length;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICO
  header.writeUInt16LE(images.length, 4);

  const entries = [];
  let offset = dirSize;
  for (let i = 0; i < images.length; i++) {
    const buf = images[i];
    const size = dims[i];
    const entry = Buffer.alloc(entrySize);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // Width (0 means 256)
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // Height
    entry.writeUInt8(0, 2); // Color palette
    entry.writeUInt8(0, 3); // Reserved
    entry.writeUInt16LE(1, 4); // Color planes
    entry.writeUInt16LE(32, 6); // Bits per pixel
    entry.writeUInt32LE(buf.length, 8); // Image data size
    entry.writeUInt32LE(offset, 12); // Offset
    entries.push(entry);
    offset += buf.length;
  }

  return Buffer.concat([header, ...entries, ...images]);
}

const icoBuffer = buildIco(pngBuffers, sizes);
fs.writeFileSync(path.join(buildDir, 'icon.ico'), icoBuffer);

console.log('Generated build/icon.png, build/icon.ico, and electron/icon.png');
