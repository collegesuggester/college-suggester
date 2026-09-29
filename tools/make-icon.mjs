// Step 2 of 2 (after tools/clean-logo.mjs): every brand image the site serves,
// made from docs/brand/logo-clean.png. The square icon is the graduation cap
// and the "C" only.
import sharp from "sharp";
(async () => {
  const trimmed = await sharp("docs/brand/logo-clean.png").trim().toBuffer({ resolveWithObject: true });
  const k = trimmed.info.width / 900; // coordinates below are in a 900 px wide view
  const box = { left: 0, top: 0, width: Math.round(348 * k), height: Math.round(396 * k) };
  const { data, info } = await sharp(trimmed.data).extract(box).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const X = x / k, Y = y / k;
    if ((X > 322 && Y > 205) || Y > 388) data[(y * info.width + x) * 4 + 3] = 0;
  }
  const emblem = await sharp(data, { raw: info }).png().trim().toBuffer();
  const m = await sharp(emblem).metadata();
  const n = Math.max(m.width, m.height);
  const square = "docs/brand/icon-square.png";
  await sharp(emblem).resize({ width: n, height: n, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).resize(1024, 1024).png().toFile(square);

  // What the site serves.
  const clean = "docs/brand/logo-clean.png";
  await sharp(clean).trim().resize({ width: 480 }).png({ palette: true, quality: 90, effort: 10 }).toFile("public/brand/logo.png");
  await sharp(square).resize(192, 192).png({ palette: true, quality: 90, effort: 10 }).toFile("src/app/icon.png");
  await sharp(square).resize(150, 150).extend({ top: 15, bottom: 15, left: 15, right: 15, background: "#ffffff" }).png().toFile("src/app/apple-icon.png");
  const wide = await sharp(clean).trim().resize({ height: 470 }).toBuffer();
  await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#ffffff" } })
    .composite([{ input: wide, gravity: "center" }])
    .png({ palette: true, quality: 90, effort: 10 })
    .toFile("src/app/opengraph-image.png");
})();
