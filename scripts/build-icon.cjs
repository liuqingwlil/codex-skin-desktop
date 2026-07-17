const { join } = require("node:path");
const { writeFile } = require("node:fs/promises");
const sharp = require("sharp");

const root = join(__dirname, "..");
const source = join(root, "desktop", "assets", "app-logo-source.png");
const output = join(root, "desktop", "assets", "app-icon.png");
const icoOutput = join(root, "desktop", "assets", "app-icon.ico");

function ico(png) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt8(0, 6);
  header.writeUInt8(0, 7);
  header.writeUInt8(0, 8);
  header.writeUInt8(0, 9);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(header.length, 18);
  return Buffer.concat([header, png]);
}

async function buildIcon() {
  const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let offset = 0; offset < data.length; offset += 4) {
    const level = Math.max(data[offset], data[offset + 1], data[offset + 2]);
    if (level <= 12) data[offset + 3] = 0;
    else if (level < 42) data[offset + 3] = Math.round(data[offset + 3] * ((level - 12) / 30));
  }
  await sharp(data, { raw: info })
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 4 })
    .resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(output);
  const iconPng = await sharp(data, { raw: info })
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 4 })
    .resize(256, 256, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  await writeFile(icoOutput, ico(iconPng));
}

buildIcon().catch((error) => {
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 1;
});
