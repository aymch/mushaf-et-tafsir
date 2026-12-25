// Icons and opening images of the Android and iPhone apps, drawn from assets/icon.svg and assets/splash.svg.
// Run: node scripts/build_icons.mjs, after changing one of them. The opening drawing is also in index.html (#splash): this script copies it there.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium } from 'playwright';

const icon = readFileSync('assets/icon.svg', 'utf8'), splash = readFileSync('assets/splash.svg', 'utf8');
const RES = 'android/app/src/main/res', IOS = 'ios/App/App/Assets.xcassets';
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' })), page = await browser.newPage({ viewport: { width: 1200, height: 1200 } });

/** corner: roundness of the corners, in % of the side; clear: transparent around the drawing. */
async function draw(svg, size, file, { corner = 0, clear = false } = {}) {
  await page.setContent(`<style>html,body{margin:0;background:none}svg{display:block;width:${size}px;height:${size}px;border-radius:${corner}%}</style>${svg}`);
  mkdirSync(dirname(file), { recursive: true });
  await page.screenshot({ path: file, omitBackground: clear, clip: { x: 0, y: 0, width: size, height: size } });
}

await draw(icon, 1024, `${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`); // no transparency: Apple refuses it
for (const [name, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  // Android 7 only: later versions use the drawings of drawable/ and drawable-v24/
  await draw(icon, 48 * k, `${RES}/mipmap-${name}/ic_launcher.png`, { corner: 22, clear: true });
  await draw(icon, 48 * k, `${RES}/mipmap-${name}/ic_launcher_round.png`, { corner: 50, clear: true });
  if (k >= 2) await draw(splash, 288 * k, `${RES}/drawable-${name}/splash_logo.png`, { clear: true });
}
for (const [end, k] of [['', 1], ['@2x', 2], ['@3x', 3]]) await draw(splash, 288 * k, `${IOS}/Splash.imageset/splash${end}.png`, { clear: true });
await browser.close();

const html = readFileSync('index.html', 'utf8'), inline = splash.trim().replace(/\n\s*/g, '');
writeFileSync('index.html', html.replace(/(<div id="splash"[^>]*>).*?(<\/div>)/s, (all, a, b) => a + inline + b));
