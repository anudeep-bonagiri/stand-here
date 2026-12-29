// Draws docs/media/same-coat.png, the first gallery picture. Usage: PLAYWRIGHT=<path to playwright> node scripts/picture.cjs
const { chromium } = require(process.env.PLAYWRIGHT || "playwright"), fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, ".."), b64 = (f) => fs.readFileSync(path.join(root, f)).toString("base64");
const face = (n, f) => `@font-face{font-family:${n};font-weight:400 800;src:url(data:font/woff2;base64,${b64("node_modules/@fontsource-variable/" + f)})}`;
const html = `<!doctype html><meta charset="utf-8"><style>${face("G", "eb-garamond/files/eb-garamond-latin-wght-normal.woff2")}${face("F", "familjen-grotesk/files/familjen-grotesk-latin-wght-normal.woff2")}
*{box-sizing:border-box;margin:0}body{width:1800px;height:1200px;background:#d6cdc1;color:#1c1a15;overflow:hidden}
.p{position:absolute;top:0;height:930px;width:900px;overflow:hidden}.p img{width:100%;height:100%;object-fit:cover;object-position:50% 42%}.b{left:900px;border-left:8px solid #d6cdc1}
.p b{position:absolute;left:36px;top:32px;font:600 40px/1 F;background:#1c1a15;color:#fff;padding:16px 22px}.b b{background:#e9d82b;color:#1c1a15}
h1{position:absolute;left:0;right:0;top:958px;text-align:center;font:560 106px/1.05 G;letter-spacing:-.01em}p{position:absolute;left:0;right:0;top:1096px;text-align:center;font:500 38px/1.3 F}
</style><div class="p"><img src="data:image/jpeg;base64,${b64("public/looks/ada-standing--patchwork-coat.jpg")}"><b>What shops show</b></div><div class="p b"><img src="data:image/jpeg;base64,${b64("public/looks/ada-seated--patchwork-coat.jpg")}"><b>What Have a Seat shows</b></div>
<h1>Same coat. Same person. Sitting down.</h1><p>Made-up person. AI-generated with Clothsy's try-on. It shows the look, not the fit.</p>`;
(async () => { const b = await chromium.launch({ channel: "chrome" }), p = await b.newPage({ viewport: { width: 1800, height: 1200 } }); await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await p.screenshot({ path: path.join(root, "docs/media/same-coat.png") }); await b.close(); })();
