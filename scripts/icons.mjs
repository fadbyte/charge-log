import { readFileSync } from "node:fs";
import sharp from "sharp";

const any = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#0C6B4D"/>
  <path fill="#F6F3EC" d="M292 96 176 268h96l-40 156 164-204h-104z"/>
</svg>`;

const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0C6B4D"/>
  <path fill="#F6F3EC" d="M300 132 204 268h78l-32 124 132-164h-82z"/>
</svg>`;

await sharp(Buffer.from(any)).resize(192, 192).png().toFile("public/icon-192.png");
await sharp(Buffer.from(any)).resize(512, 512).png().toFile("public/icon-512.png");
await sharp(Buffer.from(any)).resize(180, 180).png().toFile("public/apple-touch-icon.png");
await sharp(Buffer.from(maskable)).resize(512, 512).png().toFile("public/icon-maskable-512.png");
console.log("icons written", readFileSync("public/icon-192.png").length);
