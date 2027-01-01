// Images for the Google Play page: icon, banner, and screenshots of the real app in the three languages.
// Run: npm run build && node scripts/build_store.mjs → store/. Texts of the page: docs/FICHE_STORE.md.
import { NAMES } from '../src/library/names.js';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { SKYLINE } from '../src/home/intro.js';

const server = await preview({ preview: { port: 4899 } }), url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
mkdirSync('store', { recursive: true });

const art = await browser.newPage({ viewport: { width: 1024, height: 512 } });
await art.setContent(`<style>body{margin:0}svg{display:block;width:512px;height:512px}</style>${readFileSync('assets/icon.svg', 'utf8')}`);
await art.screenshot({ path: 'store/icone-512.png', clip: { x: 0, y: 0, width: 512, height: 512 } });

await art.goto(url); // for the fonts of the app
const words = { fr: 'Lire · Comprendre · Mémoriser', en: 'Read · Understand · Memorize', ar: 'اقرأ · تدبّر · احفظ' };
for (const [lang, line] of Object.entries(words)) {
  await art.evaluate(([sky, drawing, line, lang]) => {
    document.body.innerHTML = `<div id="ban" dir="ltr"><div class="in-stars" style="animation:none"></div>${sky}<div class="mark">${drawing}</div><div class="say"><b>Al-Khalil</b><span lang="${lang}" dir="auto">${line}</span></div></div>
      <style>#ban{position:fixed;inset:0 0 auto;width:1024px;height:500px;overflow:hidden;background:#0a4a3a;z-index:999}#ban *{animation:none!important}#ban .in-sky{position:absolute;left:664px;bottom:0;width:460px;height:345px;overflow:visible;opacity:.95}
      #ban .mark{position:absolute;left:14px;top:62px}#ban .mark svg{width:350px;height:350px}#ban .say{position:absolute;left:346px;top:150px;display:flex;flex-direction:column;gap:8px;align-items:flex-start}
      #ban b{font:600 76px/1.1 Figtree,sans-serif;color:#fcf6e6;letter-spacing:-1px}#ban span{font:500 31px/1.4 Figtree,Amiri,sans-serif;color:#f0d78e}#ban span[lang=ar]{font:700 40px/1.5 Amiri,serif}</style>`;
    document.querySelector('#ban .mark svg > path').remove(); // the square behind the drawing
  }, [SKYLINE, readFileSync('assets/icon.svg', 'utf8'), line, lang]);
  await art.evaluate(() => Promise.all(['600 76px Figtree', '500 31px Figtree', '700 40px Amiri'].map(f => document.fonts.load(f, 'Aا'))));
  await art.screenshot({ path: `store/banniere-${lang}.png`, clip: { x: 0, y: 0, width: 1024, height: 500 } });
}

const cities = { fr: 'paris', en: 'london', ar: 'makkah' }, methods = { fr: 'FR16', en: 'MWL', ar: 'UmmAlQura' };
const zones = { fr: 'Europe/Paris', en: 'Europe/London', ar: 'Asia/Riyadh' };
for (const lang of ['fr', 'en', 'ar']) {
  const context = await browser.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true, timezoneId: zones[lang], reducedMotion: 'reduce' }), p = await context.newPage();
  await p.clock.install({ time: new Date('2027-01-12T09:20:00Z') });
  await p.addInitScript(x => { if (!localStorage.length) localStorage.setItem('CapacitorStorage.mushaf-prefs-v1', JSON.stringify(x)); },
    { weather: true, tips: ['tafsir', 'free', 'memo'], lang, rev: 2, page: 293, theme: 'light', readCtx: 'tafsir', prayerCity: cities[lang], prayerMethod: methods[lang], names: { known: NAMES.slice(0, 12).map(n => n.ph), on: '' }, tr: lang === 'en' ? 'en1' : 'fr1', tf: { fr: 'mukhtasar-fr', en: 'mukhtasar-en', ar: 'saadi' }[lang] });
  // and of readings, the days before
  await p.addInitScript(x => { if (!localStorage.getItem('CapacitorStorage.mushaf-log-v1')) localStorage.setItem('CapacitorStorage.mushaf-log-v1', JSON.stringify(x)); },
    { days: Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`2027-01-${String(i + 1).padStart(2, '0')}`, { p: 3 + i % 3, v: 1 + i % 2 }])), pause: '' });
  // an example of weather, the same for every picture
  await p.route('https://api.met.no/**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ properties: { timeseries: Array.from({ length: 24 }, (_, i) => ({
    time: new Date(Date.parse('2027-01-12T09:00:00Z') + i * 36e5).toISOString(), data: { instant: { details: { wind_speed: 2, air_temperature: lang === 'ar' ? 24 : 11 } }, next_1_hours: { summary: { symbol_code: 'partlycloudy_day' } } },
  })) } }) }));
  await p.goto(url); await p.waitForSelector('#splash', { state: 'detached' });
  mkdirSync(`store/${lang}`, { recursive: true });
  const shot = async name => { await p.waitForTimeout(700); await p.evaluate(() => { document.querySelector('#toast').hidden = true; document.activeElement?.blur(); }); await p.screenshot({ path: `store/${lang}/${name}.png` }); };
  const home = async () => { for (let i = 0; i < 4 && await p.evaluate(() => document.body.dataset.screen) !== 'home'; i++) await p.locator('#backBtn:visible, #homeBtn:visible').first().click(); };
  const passage = async () => { const first = p.locator('#dayList .add[data-kind=memo]'); if (await first.count()) await first.click(); else { await p.click('#dayAdd'); await p.locator('#taskActs button').last().click(); } };
  await p.click('#dailyOpen'); await p.fill('#readFrom', '293'); await p.fill('#readGoal', '5'); await p.click('#readSave');
  await passage(); await p.selectOption('#mS', '67'); await p.fill('#mA', '1'); await p.fill('#mB', '11'); await p.click('#addForm .primary'); await home();
  await shot('1-accueil');
  await p.click('#hubRead'); await p.waitForSelector('.leaf .g'); await p.click('#fsBtn'); await shot('2-lecture');
  await p.locator('.leaf .ln .g').nth(40).tap(); await shot('3-tafsir');
  await p.click('#tfClose'); await p.touchscreen.tap(216, 14); await p.waitForTimeout(300); await home();
  await p.click('#dailyOpen'); await passage(); await p.selectOption('#mS', '112'); await p.fill('#mA', '1'); await p.fill('#mB', '4'); await p.click('#addForm .primary');
  await p.locator('#dayList [data-kind=memo] .go').last().click(); await p.waitForSelector('#memoBar:not([hidden])'); await p.locator('#memoBar .seg button').nth(1).click(); await shot('4-memorisation');
  await p.click('#tabs [data-screen=home]');
  await p.click('#hubListen'); await shot('5-ecoute'); await home();
  await p.click('#homePrayer'); await shot('6-priere'); await home();
  await p.click('#hubMore'); await shot('7-bibliotheque');
  await context.close();
}
await browser.close(); await server.close();
process.exit(0);
