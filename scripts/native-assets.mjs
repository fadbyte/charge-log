import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bolt = "M292 96 176 268h96l-40 156 164-204h-104z";

function iconSvg(size, rounded) {
  const radius = rounded ? Math.round(size * 0.22) : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">
    <rect width="512" height="512" rx="${radius}" fill="#0C6B4D"/>
    <path fill="#F6F3EC" d="${bolt}"/>
  </svg>`;
}

function foregroundSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">
    <path fill="#F6F3EC" d="M300 132 204 268h78l-32 124 132-164h-82z"/>
  </svg>`;
}

function splashSvg(size, background, boltFill) {
  const mark = Math.round(size * 0.22);
  const x = Math.round((size - mark) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
    <rect width="${size}" height="${size}" fill="${background}"/>
    <svg x="${x}" y="${x}" width="${mark}" height="${mark}" viewBox="0 0 512 512">
      <rect width="512" height="512" rx="112" fill="#0C6B4D"/>
      <path fill="${boltFill}" d="${bolt}"/>
    </svg>
  </svg>`;
}

async function writePng(svg, file, size) {
  await mkdir(dirname(file), { recursive: true });
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(file);
}

async function writeSplash(file, width, height, background) {
  const size = Math.max(width, height);
  const svg = splashSvg(size, background, "#F6F3EC");
  await mkdir(dirname(file), { recursive: true });
  await sharp(Buffer.from(svg)).resize(width, height, { fit: "cover" }).png().toFile(file);
}

const iosIcon = join(root, "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png");
await sharp(Buffer.from(iconSvg(1024, false))).resize(1024, 1024).flatten({ background: "#0C6B4D" }).png().toFile(iosIcon);

const splashDir = join(root, "ios/App/App/Assets.xcassets/Splash.imageset");
await writeSplash(join(splashDir, "splash-2732x2732.png"), 2732, 2732, "#FFFFFF");
await writeSplash(join(splashDir, "splash-2732x2732-1.png"), 2732, 2732, "#FFFFFF");
await writeSplash(join(splashDir, "splash-2732x2732-2.png"), 2732, 2732, "#FFFFFF");
await writeSplash(join(splashDir, "splash-2732x2732-dark.png"), 2732, 2732, "#000000");
await writeSplash(join(splashDir, "splash-2732x2732-dark-1.png"), 2732, 2732, "#000000");
await writeSplash(join(splashDir, "splash-2732x2732-dark-2.png"), 2732, 2732, "#000000");

const androidRes = join(root, "android/app/src/main/res");
const densities = [
  ["mdpi", 48, 108],
  ["hdpi", 72, 162],
  ["xhdpi", 96, 216],
  ["xxhdpi", 144, 324],
  ["xxxhdpi", 192, 432],
];
for (const [density, launcher, foreground] of densities) {
  const folder = join(androidRes, `mipmap-${density}`);
  await writePng(iconSvg(launcher, true), join(folder, "ic_launcher.png"), launcher);
  await writePng(iconSvg(launcher, true), join(folder, "ic_launcher_round.png"), launcher);
  await writePng(foregroundSvg(foreground), join(folder, "ic_launcher_foreground.png"), foreground);
}

const port = {
  mdpi: [320, 480],
  hdpi: [480, 800],
  xhdpi: [720, 1280],
  xxhdpi: [960, 1600],
  xxxhdpi: [1280, 1920],
};
const land = {
  mdpi: [480, 320],
  hdpi: [800, 480],
  xhdpi: [1280, 720],
  xxhdpi: [1600, 960],
  xxxhdpi: [1920, 1280],
};

await writeSplash(join(androidRes, "drawable/splash.png"), 1280, 1920, "#FFFFFF");
await writeSplash(join(androidRes, "drawable-night/splash.png"), 1280, 1920, "#000000");
for (const [density, [width, height]] of Object.entries(port)) {
  await writeSplash(join(androidRes, `drawable-port-${density}/splash.png`), width, height, "#FFFFFF");
  await writeSplash(join(androidRes, `drawable-port-night-${density}/splash.png`), width, height, "#000000");
}
for (const [density, [width, height]] of Object.entries(land)) {
  await writeSplash(join(androidRes, `drawable-land-${density}/splash.png`), width, height, "#FFFFFF");
  await writeSplash(join(androidRes, `drawable-land-night-${density}/splash.png`), width, height, "#000000");
}

console.log("native icons and splash screens written");
