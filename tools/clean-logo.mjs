// Removes the soft glow around the client's logo: keeps solid pixels, feathers the edge.
// Step 1 of 2: node tools/clean-logo.mjs docs/brand/logo-original.png docs/brand/logo-clean.png
// Step 2: node tools/make-icon.mjs
import sharp from "sharp";
const [src, out, loArg, hiArg] = process.argv.slice(2);
const lo = Number(loArg ?? 215);
const hi = Number(hiArg ?? 250);
(async () => {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    data[i + 3] = a <= lo ? 0 : a >= hi ? 255 : Math.round(((a - lo) / (hi - lo)) * 255);
  }
  await sharp(data, { raw: info }).png().toFile(out);
  console.log("ok", info.width, info.height);
})();
