// Browser tests of the built app (npm test). The recitation server is simulated; any other outside request is refused.
// First run on a new machine: npx playwright install chromium. Without it, an installed Google Chrome is used.
/* global phone, Capacitor -- read inside the page */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { NAMES } from '../src/library/names.js';
import { WORDS } from '../src/words/list.js';
import { CITIES } from '../src/prayer/cities.js';
import { MUEZZINS } from '../src/prayer/voices.js';
import { colourFont } from './colourfont.mjs';

const server = await preview({ preview: { port: 4173, strictPort: true }, logLevel: 'silent' });
const URL_ = 'http://localhost:4173/', K = 'CapacitorStorage.mushaf-';
const SHOTS = process.argv[2];
const launch = args => chromium.launch({ args }).catch(() => chromium.launch({ channel: 'chrome', args }));
const browser = await launch();
// the same, with somebody reciting in front of the microphone: tests/recite.wav, once
let voiced = null;
const reciting = () => voiced ||= launch(['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${resolve('tests/recite.wav')}%noloop`]);
const errors = [], failed = [];
let count = 0;
const check = (name, ok, extra = '') => { count++; if (!ok) failed.push(`${name} ${JSON.stringify(extra)}`); };

function wav(seconds) { // silent sound file
  const rate = 8000, n = Math.round(rate * seconds), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  return b;
}

const forecast = (sky, date) => ({ properties: { timeseries: Array.from({ length: 30 }, (_, i) => {
  const [symbol_code, wind_speed, air_temperature] = (typeof sky[0] === 'string' ? [sky] : sky)[i] || ['cloudy', 2, 9]; // one hour, or several
  return { time: new Date((Math.floor(date / 36e5) + i) * 36e5).toISOString(), data: { instant: { details: { wind_speed, air_temperature } }, next_1_hours: { summary: { symbol_code } } } };
}) } });
// prefs: null for a first launch. hour: fixed local time, for what depends on the time of day.
async function open(prefs, { w = 390, h = 844, hour, dark = false, seconds = 0.6, android, offline, sky, day = 24, scene = false, voice = false, ...options } = {}) {
  const context = await (voice ? await reciting() : browser).newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700, colorScheme: dark ? 'dark' : 'light', ...options });
  const audio = [], outside = [], fonts = [], weather = [], tafsirs = [];
  await context.route(u => u.hostname !== 'localhost', route => { // the two servers of the recitations
    const u = route.request().url(), colours = /^https:\/\/verses\.quran\.foundation\/fonts\/quran\/hafs\/v4\/colrv1\/woff\/p(\d+)\.woff$/.exec(u);
    if (colours) {
      if (offline) return route.abort();
      fonts.push(+colours[1]);
      return route.fulfill({ contentType: 'font/woff', headers: { 'access-control-allow-origin': '*' }, body: colourFont });
    }
    const long = /^https:\/\/aymch\.github\.io\/mushaf-et-tafsir\/(data\/f\/[a-z]+\/\d+\.json)$/.exec(u);
    if (long && android) { // the long tafsirs, in the app
      if (tafsirs.off) return route.abort();
      tafsirs.push(long[1]);
      return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(`public/${long[1]}`) });
    }
    if (u.startsWith('https://api.met.no/')) { // sky: [symbol, wind, temperature] for this hour, cloudy afterwards
      weather.push(u);
      if (!sky) return route.abort();
      return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(forecast(sky, new Date(2026, 11, day, hour ?? 0))) });
    }
    if (!/^https:\/\/(cdn\.islamic\.network|cdn\.mp3quran\.net)\//.test(u)) { outside.push(u); return route.abort(); }
    audio.push(u);
    // part by part, as the real servers do: needed to move inside a file
    const body = wav(seconds), from = +(/bytes=(\d+)/.exec(route.request().headers().range || '')?.[1] || 0);
    return route.fulfill({ status: 206, contentType: 'audio/wav', body: body.subarray(from), headers: { 'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${body.length - 1}/${body.length}` } });
  });
  if (android) await asAndroid(context, android);
  if (android && sky) await context.addInitScript(answer => { phone.met = o => ({ status: o.headers['If-Modified-Since'] ? 304 : 200, data: o.headers['If-Modified-Since'] ? '' : answer, headers: { Expires: new Date(Date.now() + 36e5).toUTCString(), 'Last-Modified': 'Sun, 27 Dec 2026 15:37:11 GMT' }, url: o.url }); }, forecast(sky, new Date(2026, 11, day, hour ?? 0)));
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(String(e)));
  if (hour !== undefined) await page.clock.install({ time: new Date(2026, 11, day, hour, 0) });
  if (prefs) await page.addInitScript(([K, p]) => { if (!localStorage.length) localStorage.setItem(K + 'prefs-v1', JSON.stringify(p)); }, [K, { lang: 'fr', page: 3, rev: 2, tips: ['tafsir', 'free', 'memo'], ...prefs }]); // the tips have their own test
  await page.goto(URL_);
  await page.waitForSelector('.leaf', { state: 'attached' });
  if (prefs && !scene) await page.evaluate(() => document.querySelector('#splash')?.click()); // the opening scene has its own test
  return { page, context, audio, outside, fonts, weather, tafsirs };
}
// silent MP3, 128 kbps: an empty frame lasts 26 ms
function mp3(seconds) {
  const frame = Buffer.alloc(417); frame.writeUInt32BE(0xFFFB9000, 0);
  return Buffer.concat(Array(Math.round(seconds * 44100 / 1152)).fill(frame));
}

// The Android app, with Capacitor's own bridge and a simulated phone behind it: window.phone records the calls.
const bridge = readFileSync('node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js', 'utf8');
const asAndroid = (context, granted) => context.addInitScript({ content: `
  window.phone = { calls: [], asked: [], files: {}, fetched: [], adhans: null, sound: ${JSON.stringify(granted.sound || '')}, pending: {}, listeners: {}, granted: ${JSON.stringify(granted)} };
  const answers = {
    Preferences: { get: o => ({ value: localStorage.getItem('CapacitorStorage.' + o.key) }), set: o => { localStorage.setItem('CapacitorStorage.' + o.key, o.value); } },
    LocalNotifications: {
      addListener() {}, checkPermissions: () => ({ display: phone.granted.display }), requestPermissions: () => { if (phone.granted.display === 'prompt') phone.granted.display = phone.granted.answer; return { display: phone.granted.display }; },
      checkExactNotificationSetting: () => ({ exact_alarm: phone.granted.exact }), changeExactNotificationSetting: () => { phone.granted.exact = 'granted'; return { exact_alarm: 'granted' }; },
      cancel: o => { for (const n of o.notifications) delete phone.pending[n.id]; }, schedule: o => { for (const n of o.notifications) phone.pending[n.id] = n; return { notifications: [] }; },
    },
    CapacitorHttp: { get: o => { if (o.url.includes('api.met.no')) return phone.met?.(o) || { status: 503, data: '', headers: {}, url: o.url }; phone.asked.push(o.url); return phone.sound ? { status: 200, data: phone.sound, headers: {}, url: o.url } : { status: 404, data: '', headers: {}, url: o.url }; } },
    Playback: { update() {}, stop() {}, addListener() {} }, App: { addListener() {}, exitApp() {} },
    Place: { find: () => typeof phone.granted.place === 'object' ? phone.granted.place : { refused: phone.granted.place || 'DENIED' }, settings() {} },
    ...(phone.granted.compass ? { Compass: { start: () => ({ found: true }), stop() {}, addListener() {} } } : {}),
    Adhan: { set: o => { phone.adhans = o.list; return { exact: phone.granted.exact === 'granted' }; } },
    StatusBar: { setOverlaysWebView() {} }, SystemBars: { hide() {}, show() {}, setStyle() {} },
    Filesystem: { getUri: () => ({ uri: 'file:///data/recitations' }), readdir: o => ({ files: o.path === 'recitations' ? (phone.granted.kept || []).map(name => ({ name, type: 'directory', size: 0 })) : Object.keys(phone.files).filter(f => f.startsWith(o.path + '/')).map(f => ({ name: f.split('/')[1], type: 'file', size: phone.files[f] })) }), rmdir() {}, addListener() {}, mkdir() {},
      stat: o => o.path in phone.files ? { size: phone.files[o.path] } : { refused: 'NONE' }, deleteFile: o => { delete phone.files[o.path]; }, rename: o => { phone.files[o.to] = phone.files[o.from]; delete phone.files[o.from]; },
      downloadFile: o => { phone.fetched.push(o.url); if (phone.offline) return { refused: 'OFFLINE' }; phone.files[o.path] = phone.sizes?.[o.url] ?? 1; return { path: o.path }; } },
  };
  window.androidBridge = { postMessage(json) {
    const { callbackId, pluginId, methodName, options } = JSON.parse(json), f = answers[pluginId]?.[methodName];
    phone.calls.push([pluginId, methodName, options]);
    if (methodName === 'addListener') { phone.listeners[pluginId + ':' + options.eventName] = callbackId; if (phone.granted.reminder && options.eventName === 'localNotificationActionPerformed') setTimeout(() => Capacitor.fromNative({ callbackId, pluginId, methodName, success: true, save: true, data: { notification: { id: phone.granted.reminder } } })); return; }
    if (callbackId && callbackId !== '-1' && f) { const data = f(options) || {}, refused = data.refused; setTimeout(() => Capacitor.fromNative({ callbackId, pluginId, methodName, success: !refused, ...(refused ? { error: { message: 'no position', code: refused } } : { data }) })); }
  } };
  window.Capacitor = { DEBUG: false, isLoggingEnabled: false, Plugins: {}, PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: Object.keys(m).map(x => ({ name: x, rtype: x === 'addListener' ? 'callback' : 'promise' })) })) };
` + bridge });
const text = (p, s) => p.locator(s).innerText();
const HERE = '#modeTabs [aria-pressed=true]', OTHER = '#modeTabs [aria-pressed=false]'; // the programme of the day (#today): its lines; the panel behind "Modifier"; "+ Ajouter"
const READ = '#dayList [data-kind=read]', SURAH = '#dayList [data-kind=surah]', MEMO = '#dayList [data-kind=memo]';
const act = (p, name) => p.locator('#taskActs button', { hasText: name }).click();
const change = async (line, name) => { await line.locator('.edit').click(); await act(line.page(), name); };
const remove = async line => { await change(line, 'Retirer du programme'); await act(line.page(), 'Confirmer'); };
const plus = async (p, n) => { await p.click('#dayAdd'); await p.locator('#taskActs button').nth(n).click(); };
const passage = async p => { if (await p.locator(`${MEMO}.add`).count()) await p.click(`${MEMO}.add`); else await plus(p, 1); };
const ticked = (p, line) => p.locator(line).first().evaluate(x => x.classList.contains('done') && Boolean(x.querySelector('.tick.ok')));
const words = async line => (await line.innerText()).split('\n').map(x => x.trim()).filter(x => x && !['›', 'Modifier', 'Change', 'تعديل'].includes(x)).join(' | ');
// what is being read, and the other tab
// their names in full: each as wide as a copy of it that has all the room
const whole = p => p.locator('#modeTabs span').evaluateAll(all => all.every(n => { const c = n.cloneNode(true); c.style.cssText = 'position:fixed;top:0;left:0;width:max-content;max-width:none'; n.parentNode.append(c); const w = c.getBoundingClientRect().width; c.remove(); return w <= n.getBoundingClientRect().width + 0.02; }));
const num = (p, s) => p.locator(s).count();
const screen = p => p.evaluate(() => document.body.dataset.screen);
const tab = p => p.locator('#prayerTabs [aria-pressed=true]').innerText();
const tabs = p => p.$$eval('#tabs button', l => l.filter(b => b.offsetWidth).map(b => b.textContent).join(', '));
const lit = p => p.locator('#tabs [aria-current]').allTextContents().then(l => l.join());
const home = async p => { for (let i = 0; i < 3 && await screen(p) !== 'home'; i++) await p.click('#backBtn:visible, #homeBtn:visible'); };
// a finger that slides, as the phone reports it
const drag = async (p, [x, y], [x2, y2]) => {
  const c = await p.context().newCDPSession(p), send = (type, ...at) => c.send('Input.dispatchTouchEvent', { type, touchPoints: at.length ? [{ x: at[0], y: at[1] }] : [] });
  await send('touchStart', x, y);
  for (let i = 1; i <= 8; i++) { await send('touchMove', x + (x2 - x) * i / 8, y + (y2 - y) * i / 8); await p.waitForTimeout(16); }
  await send('touchEnd'); // the session stays open: closing it would end the simulation of a touch screen
};
const stored = (p, name) => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K + name + '-v1');
const until = async (what, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await what()) return true; await new Promise(r => setTimeout(r, 50)); } return false; };
const shot = (p, name) => SHOTS ? p.screenshot({ path: `${SHOTS}/${name}.png` }) : null;
// nothing wider than the screen, no text cut inside a button
const layout = p => p.evaluate(() => ({
  over: Math.max(0, document.documentElement.scrollWidth - innerWidth),
  cut: [...document.querySelectorAll('button')].filter(b => b.offsetWidth && b.scrollWidth > b.clientWidth + 1 && !b.matches('#navBtn, .p-node')).map(b => b.id || b.textContent.trim().slice(0, 30)),
}));
const sound = l => !l.over && !l.cut.length;
// the home screen, once its card is drawn
const card = async (prefs, options) => {
  const all = await open(prefs, { w: 360, h: 640, ...options }), p = all.page;
  await p.waitForFunction(() => document.querySelector('#verseTitle').textContent && document.querySelector('#verseBody').children.length);
  return { ...all, title: () => text(p, '#verseTitle'), body: () => text(p, '#verseBody') };
};

const tests = {
  async 'opening screen'() {
    const context = await browser.newContext({ viewport: { width: 360, height: 780 } }), p = await context.newPage();
    p.on('pageerror', e => errors.push(String(e)));
    let release; const held = new Promise(r => { release = r; });
    await context.route('**/data/core.json', async route => { await held; await route.continue(); }); // slow phone
    await p.addInitScript(K => localStorage.setItem(K + 'prefs-v1', JSON.stringify({ lang: 'fr', page: 3, rev: 2 })), K);
    await p.goto(URL_);
    const over = () => p.evaluate(() => Boolean(document.elementFromPoint(180, 20).closest('#splash')));
    check('covers the page while it loads', await over());
    const at = await p.$eval('#splash svg', x => { const r = x.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; });
    check('drawing in the middle, at the size of the phone', at.join() === '180,390,288', at);
    release(); const since = Date.now();
    await p.waitForSelector('#splash', { state: 'detached' });
    check('leaves by itself, soon', Date.now() - since < 4000 && !await num(p, '#splash'), Date.now() - since);
    check('home whole behind it', await p.locator('#homeVerse').isVisible());
    check('greeting and both dates', (await text(p, '#home h1')).includes('alaykum') && await num(p, '#homeDate span') === 2, await text(p, '#homeDate'));
    await context.close();
    const broken = await browser.newContext(), q = await broken.newPage();
    await broken.route('**/data/core.json', route => route.abort());
    await q.goto(URL_);
    check('leaves too when the data cannot be read', await until(async () => !await num(q, '#splash')));
    await broken.close();
  },
  async 'the calendar opened from the date'() {
    for (const [w, h] of [[360, 760], [360, 640], [320, 568], [1280, 800]]) {
      const { page: p, context } = await open({ prayerCity: 'paris' }, { w, h, hour: 10, day: 31 }), at = `${w} × ${h}`;
      await p.click('#homeDate'); await p.waitForTimeout(350);
      check(`${at}: this month, in both calendars`, await text(p, '#calMonth') === 'Décembre 2026' && await text(p, '#calLunar') === 'joumada ath-thania – rajab 1448' && (await text(p, '#calCells [aria-current]')).replace(/\s+/g, ' ') === '31 22', await text(p, '#calDlg'));
      const all = await p.evaluate(() => { const place = () => { const r = document.querySelector('#calNext').getBoundingClientRect(), b = document.querySelector('#calDlg .dbody'); return { at: [r.x, r.y].map(Math.round).join(), wide: b.scrollWidth - b.clientWidth, cut: [...document.querySelectorAll('#calDays th, #calMonth, #calLunar, #calSoon button')].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.textContent), over: b.scrollHeight - b.clientHeight }; }, seen = [place()]; for (let i = 0; i < 14; i++) { document.querySelector('#calNext').click(); seen.push(place()); } return seen; });
      check(`${at}: the arrows stay under the finger, nothing is cut`, new Set(all.map(x => x.at)).size === 1 && all.every(x => x.wide <= 0 && !x.cut.length) && (h < 760 || all.every(x => x.over <= 0)), all);
      await context.close();
    }
    const { page: p, context } = await open({ prayerCity: 'paris' }, { w: 360, h: 760, hour: 10, day: 31 });
    const key = async () => (await p.locator('#calKey li').allInnerTexts()).map(x => x.replace(/\s+/g, ' ')), month = () => text(p, '#calMonth');
    check('a drawing beside the date, which says that it opens', await p.locator('#homeDate .ico').isVisible() && await p.getAttribute('#homeDate', 'aria-haspopup') === 'dialog');
    check('the finger has room', await p.evaluate(() => { const r = document.querySelector('#homeDate').getBoundingClientRect(), hit = y => document.elementFromPoint(r.x + 20, y)?.closest('#homeDate'); let n = 0; for (let y = r.y - 30; y < r.bottom + 30; y++) n += Boolean(hit(y)); return n; }) >= 40);
    await p.click('#homeDate');
    check('the white days in gold, and named', (await p.locator('#calCells .gold').allInnerTexts()).map(x => parseInt(x, 10)).join() === '22,23,24' && (await key()).join() === 'Jours blancs : 22–24 décembre', await key());
    check('what is coming, and in how long', (await p.locator('#calSoon button').allInnerTexts()).map(x => x.replace(/\s+/g, ' ')).join('|').startsWith('Ramadan vers le 8 février dans 39 jours|Aïd al-Fitr vers le 9 mars dans 68 jours|Aïd al-Adha vers le 16 mai dans 136 jours'), await text(p, '#calSoon'));
    check('it says that a day more or less is possible', (await text(p, '#calDlg .cal-note')).includes('à un jour près'));
    check('no way back needed yet', !await p.locator('#calToday').isVisible());
    await p.click('#calNext'); await p.click('#calNext');
    check('Ramadan', await month() === 'Février 2027' && await num(p, '#calCells .gold') === 21 && /^Ramadan : 8 février\s?–\s?8 mars$/.test((await key()).join()), await key());
    await p.click('#calNext');
    check('the feast stands out from Ramadan', (await text(p, '#calCells .feast')).startsWith('9') && await num(p, '#calKey li') === 3, await key());
    await p.click('#calToday');
    check('back to this month', await month() === 'Décembre 2026' && !await p.locator('#calToday').isVisible());
    await p.click('#calPrev'); check('the month before', await month() === 'Novembre 2026');
    await p.click('#calSoon button:nth-child(3)');
    check('a tap on a feast shows its month', await month() === 'Mai 2027' && (await p.locator('#calCells .feast').allInnerTexts()).map(x => parseInt(x, 10)).join() === '15,16', await text(p, '#calCells'));
    const swipe = d => p.evaluate(d => { const z = document.querySelector('#calCells'), send = (type, x) => { const t = new Touch({ identifier: 1, target: z, clientX: x, clientY: 400 }); z.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true })); }; send('touchstart', 180); send('touchend', 180 + d); }, d);
    await swipe(-120); const next = await month(); await swipe(120); await swipe(120);
    check('the finger turns the months', next === 'Juin 2027' && await month() === 'Avril 2027', [next, await month()]);
    await p.click('#calDlg [data-close]'); await p.click('#homeDate');
    check('opens again on this month', await month() === 'Décembre 2026');
    await context.close();
    for (const [lang, title, soon, first] of [['en', 'December 2026', 'Eid al-Fitr', 'Mon'], ['ar', 'ديسمبر', 'عيد الفطر', 'الأحد']]) {
      const { page: q, context: other } = await open({ lang, prayerCity: 'paris' }, { w: 360, h: 760, hour: 10, day: 31 });
      await q.click('#homeDate'); await q.waitForTimeout(350);
      const day = await q.evaluate(() => { const x = [...document.querySelectorAll('#calDays th')].map(n => n.getBoundingClientRect().x); return x[0] > x[6]; });
      check(`${lang}: its names, in the direction of the writing`, (await text(q, '#calMonth')).startsWith(title) && (await text(q, '#calSoon')).includes(soon) && await text(q, '#calDays th:first-child') === first && day === (lang === 'ar'), await text(q, '#calDlg'));
      await q.click('#calNext'); await q.click('#calNext');
      check(`${lang}: nothing is cut`, await q.evaluate(() => { const b = document.querySelector('#calDlg .dbody'); return b.scrollWidth <= b.clientWidth && b.scrollHeight <= b.clientHeight && [...document.querySelectorAll('#calDays th, #calSoon button')].every(x => x.scrollWidth <= x.clientWidth + 1); }));
      await other.close();
    }
  },
  async 'names of Allah explained'() {
    const { page: p, context } = await open({ lang: 'fr', prayerCity: 'paris' }, { w: 360 }), card = name => p.locator(`.lib-name[data-name="${name}"]`);
    const openCard = async name => { await card(name).locator('summary').click(); await card(name).locator('.lib-body').waitFor(); return (await card(name).innerText()).replaceAll('\u00a0', ' '); };
    await p.click('#hubMore'); await p.click('[data-more=names]');
    const last = await openCard('Al-Âkhir');
    check('the meaning from the book, its author, then the verse', last.includes('Il est le Dernier : Celui après Lequel il n’y a rien.'.replace('’', "'")) && /Le Compagnon des aimants\s», ‘Abdullah ibn Mushabbib al-Qahtani\. Source\s: IslamHouse\.com/.test(last) && await card('Al-Âkhir').locator('a[href="https://islamhouse.com/fr/books/2838747/"]').count() === 1 && last.includes('Dans le Coran') && await card('Al-Âkhir').locator('.ar').count() === 1 && !await card('Al-Âkhir').locator('mark').count(), last);
    const quoted = await openCard('Al-Hayy'); check('a verse quoted in part, with what goes on', quoted.includes('…') && await card('Al-Hayy').locator('.book-ar .g').count() === 5, quoted);
    await card('Al-Hayy').scrollIntoViewIfNeeded(); await shot(p, 'name-book');
    await card('Al-Hayy').locator('button.quiet').click(); await p.waitForSelector('#thinkBody h3');
    check('the whole chapter, its title, its author at the end', (await text(p, '#thinkTitle')).startsWith('Le Vivant') && await num(p, '#thinkBody > p, #thinkBody > h3, #thinkBody > .book-ar') === 63 && await p.locator('#thinkBody > :last-child a').getAttribute('href') === 'https://islamhouse.com/fr/books/2838747/', await num(p, '#thinkBody > *'));
    const drawn = () => num(p, '#thinkBody .book-ar .ar'), some = await until(drawn) && await drawn(); await shot(p, 'name-chapter');
    for (let i = 0; i < 40 && await num(p, '#thinkBody .book-ar:empty'); i++) { await p.$eval('#thinkBody', b => b.querySelector('.book-ar:empty')?.scrollIntoView()); await p.waitForTimeout(120); }
    check('its verses are drawn on the way', await num(p, '#thinkBody .book-ar:empty') === 0 && some < await drawn(), [some, await drawn()]);
    await p.click('#thinkDlg [data-close]'); check('back to the list', await screen(p) === 'names' && await p.$eval('#thinkDlg', d => !d.open));
    const sunna = await openCard('Al-Jamîl'); check('a name from the Sunnah: the book, then the hadith', sunna.indexOf('IslamHouse') < sunna.indexOf('Dans la Sunna') && sunna.includes('HadeethEnc'), sunna);
    const alone = await openCard('Al-Mannân'); check('a name that had no explanation', alone.includes('Notre Seigneur') && !alone.includes('pas encore') && !alone.includes('Dans '), alone);
    const master = await openCard('As-Sayyid'); check('a chapter left out: HadeethEnc, as before', master.includes('HadeethEnc') && !master.includes('IslamHouse'), master);
    const absent = await openCard('Al-Hafiyy'); check('a name the book does not have: the commentary, its words highlighted', absent.includes('Mukhtasar') && await card('Al-Hafiyy').locator('mark').count() === 1, absent);
    await context.close();
    for (const [lang, name, says, by] of [['en', 'Al-Âkhir', 'He is the Last, after Whom there will be nothing.', /Close Companion of His Loving Servants”, ‘Abdullah ibn Mushabbib al-Qahtani\. Source: IslamHouse\.com/], ['en', 'Al-Witr', '', /HadeethEnc/], ['ar', 'Al-Âkhir', 'وهو الآخر؛ الذي ليس بعده شيء.', /«الله جل جلاله أنيس المحبين»، عبد الله بن مشبب القحطاني\. المصدر: IslamHouse\.com/], ['ar', 'Al-Hafiyy', '', /الملك فهد|Fahd/]]) {
      const { page: q, context: other } = await open({ lang, prayerCity: 'paris' }), box = q.locator(`.lib-name[data-name="${name}"]`);
      await q.click('#hubMore'); await q.click('[data-more=names]'); await box.locator('summary').click(); await box.locator('.lib-body').waitFor();
      const said = await box.innerText(); check(`${lang}, ${name}`, said.includes(says) && by.test(said) && (await box.locator('.book').count() === 1) === Boolean(says) && !said.includes('undefined'), said);
      if (lang === 'ar' && says) {
        const kind = q.locator('.lib-name[data-name="Al-Latîf"]'); await kind.locator('summary').click(); await kind.locator('.book-q .g').first().waitFor();
        check('in Arabic, the verse is in the sentence, drawn as in the mushaf', await kind.locator('p .book-q .g').count() === 6 && /يعلمون، ﴿[^﴾]+﴾ \[الشورى:١٩\]/.test(await kind.locator('.book').innerText()), await kind.innerText());
        await kind.locator('button.quiet').click(); await q.waitForSelector('#thinkBody h3');
        check('the whole chapter in Arabic, its poetry in two halves', await num(q, '#thinkBody > .book-b') > 0 && await q.$$eval('#thinkBody > .book-b', l => l.every(b => b.children.length === 2)) && await q.locator('#thinkBody > :last-child a').getAttribute('href') === 'https://islamhouse.com/ar/books/2829723/');
        for (let i = 0; i < 40 && await num(q, '#thinkBody .book-q:empty'); i++) { await q.$eval('#thinkBody', b => b.querySelector('.book-q:empty')?.scrollIntoView()); await q.waitForTimeout(120); }
        check('all its verses drawn', await num(q, '#thinkBody .book-q') > 5 && !await num(q, '#thinkBody .book-q:empty') && await q.$$eval('#thinkBody .book-q', l => l.every(v => /^﴿[^﴿﴾]+﴾$/.test(v.textContent))));
      }
      await other.close();
    }
  },
  async 'moving about'() {
    const { page: p, context } = await open({ prayerCity: 'paris' });
    const back = () => p.click('#backBtn:visible, #homeBtn:visible'), title = () => text(p, '#topTitle');
    check('home: the same bar, home lit, no section twice', await tabs(p) === 'Accueil, Coran, Hifz, Écouter, Bibliothèque' && await lit(p) === 'Accueil' && !await num(p, '#home .hub-card'), [await tabs(p), await lit(p)]);
    await p.click('#hubMore'); check('title in the bar', await title() === 'Bibliothèque', await title());
    check('the bar: every section, this one lit', await tabs(p) === 'Accueil, Coran, Hifz, Écouter, Bibliothèque' && await lit(p) === 'Bibliothèque', [await tabs(p), await lit(p)]);
    await p.click('[data-more=mood]'); check('section', (await title()).startsWith('Comment je me sens') && await p.evaluate(() => document.body.dataset.move) === 'in', await title());
    check('eight feelings, each with its drawing', await p.locator('#moodTiles use').evaluateAll(l => l.length === 8 && new Set(l.map(u => u.getAttribute('href'))).size === 8 && l.every(u => document.querySelector(u.getAttribute('href')))));
    await p.click('[data-mood=lost]'); check('a feeling', await title() === 'Perdu / En doute', await title());
    await p.waitForSelector('.mood-verse-body .ar'); await p.locator('.mood-acts button').nth(1).click();
    check('to the reader', await until(async () => await screen(p) === 'read')); await p.click('#tfClose');
    await back(); check('back where it came from', await screen(p) === 'moods' && await p.evaluate(() => document.body.dataset.move) === 'back');
    await back(); check('back to the feelings', await screen(p) === 'mood');
    await back(); check('then the library', await screen(p) === 'more');
    await p.click('[data-more=wudu]'); check('in a section, the library stays lit', await lit(p) === 'Bibliothèque', await lit(p));
    await p.click('#hubRead'); await p.waitForSelector('.leaf .g'); check('to the reader, where reading is not offered', await screen(p) === 'read' && await tabs(p) === 'Accueil, Hifz, Écouter, Bibliothèque', await tabs(p));
    await p.click('#hubMemo'); check('memorisation, with the bar', await screen(p) === 'hifz' && await p.locator('#tabs').isVisible() && await lit(p) === 'Hifz', await lit(p)); await home(p);
    await p.click('#hubListen'); check('listening', await screen(p) === 'listen' && await lit(p) === 'Écouter', await lit(p));
    await p.click('#hubMore'); check('library', await screen(p) === 'more');
    await p.click('[data-more=dua]'); check('ten themes, each with its drawing', await p.locator('#duaThemes use').evaluateAll(l => l.length === 10 && l.every(u => document.querySelector(u.getAttribute('href')))));
    await p.click('[data-dua=travel]'); check('a theme', await title() === 'Voyage' && await num(p, '#duaContent .dua-card') > 0, await title());
    await back(); check('back to the themes', await screen(p) === 'dua');
    await p.click('#tabs [data-screen=home]'); check('home in one touch', await screen(p) === 'home' && await lit(p) === 'Accueil', await lit(p));
    await p.click('#homeSet'); check('settings from home, with the language', await p.locator('#appLangSel').isVisible());
    await p.selectOption('#appLangSel', 'ar'); await p.click('#setDlg [data-close]');
    await p.click('#hubMore'); check('title in the language of the app', await title() === 'المكتبة', await title());
    const drawn = await p.evaluate(() => [...document.querySelectorAll('use')].filter(u => !document.querySelector(u.getAttribute('href'))).map(u => u.getAttribute('href')));
    check('every drawing exists', !drawn.length, drawn);
    check('no emoji left in the cards', !await p.evaluate(() => /\p{Extended_Pictographic}/u.test([...document.querySelectorAll('.hub-card, #homePrayers, #tabs, header, #topbar')].map(x => x.textContent).join(''))));
    await context.close();
  },
  async 'sheets, switches and lists'() {
    const { page: p, context } = await open({});
    const at = s => p.$eval(s, x => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.width, r.bottom].map(Math.round); });
    await p.click('#homeSet'); await p.waitForTimeout(350);
    const [left, top, width, bottom] = await at('#setDlg');
    check('settings at the bottom, on the whole width', left === 0 && width === 390 && bottom === 844 && top > 40, [left, top, width, bottom]);
    await drag(p, [195, top + 12], [195, top + 40]); await p.waitForTimeout(350);
    check('hardly pushed: stays', await p.locator('#setDlg').isVisible());
    await drag(p, [195, top + 12], [195, top + 300]);
    check('pushed down: closes', await until(async () => !await p.locator('#setDlg').isVisible()));
    await p.click('#homeSet'); check('privacy policy within the app', (await p.locator('#privacyLink').getAttribute('href')).endsWith('/privacy.html') && await p.locator('#privacyLink').isVisible());
    await p.click('[data-pick-theme=dark]');
    check('dark on a light phone', await p.evaluate(() => document.documentElement.dataset.theme === 'dark' && getComputedStyle(document.body).backgroundColor === 'rgb(11, 17, 14)') && (await stored(p, 'prefs')).theme === 'dark');
    await p.emulateMedia({ colorScheme: 'dark' }); await p.click('[data-pick-theme=light]');
    check('light on a dark phone', await p.evaluate(() => document.documentElement.dataset.theme) === 'light');
    await p.click('[data-pick-theme=auto]'); check('as the phone', await p.evaluate(() => document.documentElement.dataset.theme) === 'dark');
    await p.emulateMedia({ colorScheme: 'light' }); check('and it follows', await until(() => p.evaluate(() => document.documentElement.dataset.theme === 'light')));
    await p.click('#setDlg [data-close]'); await p.click('#hubListen');
    const tap = async s => { const b = await p.locator(s).boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
    await tap('#lS'); await p.waitForSelector('#pickDlg[open]');
    check('surahs in a sheet', await num(p, '.pick') === 114 && await text(p, '#pickTitle') === 'Sourate' && await p.locator('#pickSearch').isVisible());
    await p.fill('#pickSearch', 'yasin'); check('found by name', await p.locator('.pick:visible').count() === 1, await p.locator('.pick:visible').count());
    await p.locator('.pick:visible').click();
    check('chosen', await p.$eval('#lS', x => x.value) === '36' && await p.$eval('#lB', x => x.value) === '83', await p.$eval('#lB', x => x.value));
    const was = await p.$eval('#lChain', x => x.checked); await p.click('#lChain'); check('switch', await p.$eval('#lChain', x => x.checked) !== was);
    await home(p); await p.click('#hubRead'); await p.check('#showTafsir'); await p.locator('.ln .g').nth(8).click(); await p.waitForTimeout(350);
    const t = await at('#tafsir'); check('tafsir in a sheet', t[1] >= 60 && t[3] === 844, t);
    await p.touchscreen.tap(195, 30); check('a tap beside closes it', await until(async () => !await p.locator('#tafsir').isVisible()) && await screen(p) === 'read');
    await p.$eval('#slider', x => { x.value = 305; x.dispatchEvent(new Event('input')); });
    check('the slider says where it leads', await p.$eval('#slideTo', x => x.textContent) === 'Page 305 · Maryam', await p.$eval('#slideTo', x => x.textContent));
    await p.click('#navBtn'); check('it is in the index', await p.locator('#slider').isVisible()); await p.$eval('#slider', x => { x.value = 305; x.dispatchEvent(new Event('change')); });
    check('and leads there', await until(async () => await text(p, '.leaf-foot') === '305' && await p.locator('#navDlg').isHidden())); // the sheet takes .26 s to slide away
    await context.close();
  },
  async 'memorisation on the whole screen'() {
    const { page: p, context } = await open({ page: 604 }, { w: 360, h: 780, android: { display: 'granted', exact: 'granted' } });
    await p.click('#dailyOpen'); await passage(p); await p.selectOption('#mS', '112'); await p.fill('#mA', '1'); await p.fill('#mB', '4'); await p.click('#addForm .primary');
    await p.locator(`${MEMO} .go`).first().click(); await p.waitForSelector('#memoBar:not([hidden])'); await p.waitForTimeout(400);
    const bar = () => p.$eval('#memoBar', x => Math.round(x.getBoundingClientRect().height)), leaf = () => p.$eval('.leaf', x => x.getBoundingClientRect().height / innerHeight);
    const high = await bar(), small = await leaf(), y = 780 - high;
    await p.click('[data-level="2"]');
    await drag(p, [60, y + 40], [60, y + 200]); await p.waitForTimeout(300);
    check('pushed down: the page has the screen', await bar() < 40 && await leaf() > .93, [high, await bar(), small, await leaf()]);
    check('nothing cut', await p.$eval('#leafWrap', x => x.scrollHeight <= x.clientHeight + 1 && x.scrollWidth <= x.clientWidth + 1));
    check('without the bars of the phone', await p.evaluate(() => phone.calls.filter(([a, , o]) => a === 'SystemBars' && o.bar === 'NavigationBar').at(-1)[1]) === 'hide');
    const hidden = await num(p, '.g.hid'); await p.locator('.g.hid').first().click(); check('words still uncovered by a tap', await num(p, '.g.hid') === hidden - 1);
    await drag(p, [180, 500], [180, 380]); check('pulled up from the page: the bar is back', await until(async () => await bar() === high), [high, await bar()]);
    await p.click('#memoGrip'); check('a tap on the grip too', await until(async () => await bar() < 40)); await p.click('#memoGrip'); check('both ways', await until(async () => await bar() === high));
    check('the sections stay at hand', await tabs(p) === 'Accueil, Coran, Hifz, Écouter, Bibliothèque' && await lit(p) === 'Hifz', [await tabs(p), await lit(p)]);
    await p.click('#memoGrip'); check('but not on the whole screen', !await p.locator('#tabs').isVisible()); await p.keyboard.press('Escape');
    check('leaving puts everything back', await screen(p) === 'today' && !await p.evaluate(() => document.body.classList.contains('memo-min')));
    await context.close();
  },
  async 'a passage known: the next verses, one touch away'() {
    const item = (s, a, b, more) => ({ s, a, b, lvl: 0, last: '', n: 0, due: '2026-12-28', by: '2027-01-04', ...more });
    for (const [what, start, done, offered, then] of [
      ['three verses', { '67-1-3': item(67, 1, 3) }, '67-1-3', 'Al-Mulk 67:4–6', 'Al-Mulk 67:7–9'],
      ['none left alone at the end of a surah', { '93-6-9': item(93, 6, 9) }, '93-6-9', 'Ad-Duhaa 93:10–11', 'Ash-Sharh 94:1–2'],
      ['the last surah: the one before', { '114-1-6': item(114, 1, 6) }, '114-1-6', 'Al-Falaq 113:1–5', 'Al-Ikhlas 112:1–4'],
      ['already chosen: that one', { '67-1-3': item(67, 1, 3), '67-4-10': item(67, 4, 10) }, '67-1-3', 'Al-Mulk 67:4–10', 'Al-Mulk 67:11–17'],
      ['a page', { 'page-50-50': { u: 'page', p: 50, q: 50, lvl: 0, last: '', n: 0, due: '2026-12-28', by: '2027-01-04' } }, 'page-50-50', 'Page 51', 'Page 52'],
      ['a review: the next review of the day', { '112-1-4': item(112, 1, 4, { lvl: 1, by: undefined }), '113-1-5': item(113, 1, 5, { lvl: 1, by: undefined }) }, '112-1-4', 'Al-Falaq 113:1–5', 'An-Nas 114:1–6'],
    ]) {
      const { page: p, context } = await open({ page: 50, weather: false }, { w: 360, h: 740, hour: 10, day: 28 });
      await p.evaluate(([k, items]) => localStorage.setItem(k, JSON.stringify({ items })), [K + 'hifz-v1', start]); await p.reload(); await p.waitForSelector('.leaf', { state: 'attached' }); await p.evaluate(() => document.querySelector('#splash')?.click());
      const items = async () => (await stored(p, 'hifz')).items, know = async () => { await p.click('#memoKnow'); await p.click('#knowAll'); await p.waitForSelector('#nextDlg[open]'); };
      await p.click('#hubMemo'); await p.locator('#memoDue .goal', { hasText: what.startsWith('a review') ? 'Al-Ikhlas' : '' }).first().locator('.go').click(); await p.waitForSelector('#memoBar:not([hidden])');
      if (what === 'three verses') { await p.waitForTimeout(400); await shot(p, 'session-title'); }
      await know(); check(`${what}: offered`, await text(p, '#nextWhat') === offered && (await items())[done].lvl > 0, await text(p, '#nextWhat'));
      await p.waitForTimeout(400); check(`${what}: nothing cut`, sound(await layout(p)), await layout(p)); if (what === 'three verses') await shot(p, 'next-verses');
      await p.click('#nextGo'); await until(() => p.locator('#nextDlg').isHidden());
      check(`${what}: the session goes on with it`, await until(async () => (await text(p, '#memoSub')).includes('0/')) && await screen(p) === 'read' && Object.keys(await items()).length === 2, [await text(p, '#memoTitle'), await text(p, '#memoSub'), Object.keys(await items())]);
      await know(); check(`${what}: and so on`, await text(p, '#nextWhat') === then, await text(p, '#nextWhat'));
      if (what === 'three verses') { await p.click('#nextOther'); check('or another one', await p.locator('#addDlg').isVisible()); await p.click('#addDlg [data-close]'); } else await p.click('#nextDlg [data-close]');
      await until(() => p.locator('dialog[open]').count().then(n => !n)); await p.click('#memoPick'); check(`${what}: back to Hifz`, await screen(p) === 'hifz'); await context.close();
    }
  },
  async 'a passage changed: its date, its verses, what is known is kept'() {
    const base = { lvl: 0, last: '', n: 0, due: '2026-12-20' };
    const start = {
      '3-190-200': { s: 3, a: 190, b: 200, ...base, by: '2027-01-06', ok: [190, 191, 192], hes: [193], on: '2026-12-29', had: [190] },
      '67-1-5': { s: 67, a: 1, b: 5, ...base, by: '2026-12-20', ok: [1] },
      '112-1-4': { s: 112, a: 1, b: 4, ...base, lvl: 2, n: 2, due: '2027-01-08' },
    };
    const { page: p, context } = await open({ page: 50, weather: false }, { w: 360, h: 740, hour: 10, day: 30 });
    await p.evaluate(([k, items]) => localStorage.setItem(k, JSON.stringify({ items })), [K + 'hifz-v1', start]); await p.reload(); await p.waitForSelector('.leaf', { state: 'attached' }); await p.evaluate(() => document.querySelector('#splash')?.click());
    const items = async () => (await stored(p, 'hifz')).items, card = name => p.locator('#memoDue .goal', { hasText: name }), sum = () => text(p, '#mSum'), closed = () => until(() => p.locator('#addDlg').isHidden());
    const edit = async name => { await card(name).locator('.quiet').click(); await p.waitForTimeout(350); }, keep = async () => { await p.click('#mSave'); await closed(); };
    await p.click('#hubMemo'); await p.waitForTimeout(700); await shot(p, 'edit-cards'); check('the cards: nothing cut', sound(await layout(p)), await layout(p));
    await edit('Imran'); await shot(p, 'edit-form');
    check('the form holds the passage', await text(p, '#addTitle') === 'Modifier ce passage' && await p.inputValue('#mU') === 'verses' && await p.inputValue('#mS') === '3' && await p.inputValue('#mA') === '190' && await p.inputValue('#mB') === '200' && await p.inputValue('#mBy') === '2027-01-06' && await text(p, '#mSave') === 'Enregistrer' && sound(await layout(p)), await layout(p));
    check('what is known is said', await sum() === '3 versets acquis sur 11 · 1 hésitant · 1 verset par jour', await sum());
    await p.fill('#mBy', '2027-01-02'); check('sooner: more a day', (await sum()).endsWith('· 2 versets par jour'), await sum()); await keep();
    let r = (await items())['3-190-200']; check('another date, nothing else', r.by === '2027-01-02' && r.ok.join() === '190,191,192' && r.hes.join() === '193' && (await card('Imran').innerText()).includes('2 janvier'), r);
    await edit('Imran'); await p.fill('#mA', '192'); check('fewer verses: said before it is saved', (await sum()).includes('Attention : 2 versets déjà acquis ne seront plus comptés.'), await sum()); await shot(p, 'edit-fewer');
    await p.click('#addDlg [data-close]'); await closed(); check('closed: nothing changed', Boolean((await items())['3-190-200']) && Object.keys(await items()).length === 3);
    await edit('Imran'); await p.fill('#mA', '187'); check('more verses: no warning', !(await sum()).includes('Attention') && (await sum()).startsWith('3 versets acquis sur 14'), await sum()); await keep();
    r = await items(); check('more verses: the same passage goes on', !r['3-190-200'] && r['3-187-200'].ok.join() === '190,191,192' && r['3-187-200'].hes.join() === '193' && Object.keys(r).length === 3, r);
    await edit('Imran'); await p.selectOption('#mU', 'page'); check('by pages: those of the passage', await p.inputValue('#mP') === '75' && await p.inputValue('#mQ') === '76', [await p.inputValue('#mP'), await p.inputValue('#mQ')]); await p.click('#addDlg [data-close]'); await closed();
    check('the way of choosing a new one is left alone', !((await stored(p, 'prefs')).hifzBy) || (await stored(p, 'prefs')).hifzBy === 'verses');
    await edit('Mulk'); check('a date gone by: another one is offered', await p.inputValue('#mBy') === '2027-01-06', await p.inputValue('#mBy'));
    await p.selectOption('#mS', '112'); await p.fill('#mB', '4'); await p.click('#mSave'); check('already in the list: refused', await text(p, '#addMsg') === 'Ce passage est déjà dans votre liste.' && Boolean((await items())['67-1-5'])); await p.click('#addDlg [data-close]'); await closed();
    await edit('Mulk'); await p.fill('#mB', '1'); await p.click('#mSave'); await p.waitForSelector('#nextDlg[open]'); r = (await items())['67-1-1']; check('only what is known is left: acquired', r?.lvl === 1 && !r.by && !(await items())['67-1-5'], r); await p.click('#nextDlg [data-close]'); await until(() => p.locator('#nextDlg').isHidden());
    await p.click('#memoMore summary'); await p.locator('#memoLater .pass', { hasText: 'Ikhlas' }).locator('button').last().click(); await p.waitForTimeout(350); await shot(p, 'edit-review');
    check('acquired: only its next review', (await text(p, '#addTitle')).startsWith('Al-Ikhlas') && await p.locator('#mU').isHidden() && await p.locator('#mS').isHidden() && await p.inputValue('#mBy') === '2027-01-08' && (await text(p, '#addForm')).includes('Prochaine révision le'));
    await p.fill('#mBy', '2026-12-30'); await keep(); r = (await items())['112-1-4']; check('its review today', r.due === '2026-12-30' && r.lvl === 2 && await card('Ikhlas').count() === 1, r);
    await edit('Imran'); await p.click('#mDel'); check('asked twice before it goes', await text(p, '#mDel') === 'Confirmer' && Boolean((await items())['3-187-200'])); await p.click('#mDel'); await closed(); check('taken out', !(await items())['3-187-200']);
    await p.click('#hifz [data-add]'); check('a new passage: the usual form', await text(p, '#addTitle') === 'Que voulez-vous mémoriser ?' && await p.locator('#mDel').isHidden() && await p.locator('#mU').isVisible() && await text(p, '#mSave') === 'Ajouter'); await context.close();
  },
  async 'revising freely'() {
    const { page: p, context } = await open({ page: 50 }, { w: 360, h: 740 });
    const sub = async () => (await text(p, '#memoPick')).replace(/\s+/g, ' '), start = async () => { await p.click('#hubMemo'); await p.click('#reviseGo'); await p.waitForSelector('#memoBar:not([hidden])'); };
    await p.click('#hubMemo'); await p.waitForTimeout(400); await shot(p, 'revise-panel'); check('the panel: nothing cut', sound(await layout(p)), await layout(p)); await p.click('#reviseGo');
    const buttons = () => p.$$eval('#memoBar button', l => l.filter(b => b.offsetWidth && b.id !== 'memoPick').map(b => `${b.textContent.trim()} ${Math.round(b.getBoundingClientRect().x)}`).join(', ')); let same = '';
    check('straight to the page, every word visible', /^Al.* Page 50 · Révision libre ▾$/.test(await sub()) && !await num(p, '.g.hid'), await sub());
    await p.click('[data-level="2"]'); check('all hidden', await p.evaluate(() => [...document.querySelectorAll('.ln .g .wd')].every(n => n.parentElement.classList.contains('hid'))));
    await p.click('[data-level="1"]'); check('all but the first word of each verse', await p.evaluate(() => { const seen = new Set(); return [...document.querySelectorAll('.ln .g .wd')].every(({ parentElement: g }) => { const first = !seen.has(g.dataset.v); seen.add(g.dataset.v); return g.classList.contains('hid') !== first; }); })); same = await buttons(); await p.waitForTimeout(400); await shot(p, 'revise');
    check('nothing cut', sound(await layout(p)), await layout(p));
    const hidden = await num(p, '.g.hid'); await p.click('#memoWord'); check('a word at a time', await num(p, '.g.hid') === hidden - 1);
    // the number of a verse: all of it, then covered again
    const verse = v => p.evaluate(k => { const all = [...document.querySelectorAll(`.ln .g[data-v="${k}"]`)], r = all.at(-1).getBoundingClientRect(); return { x: r.left + 8, y: r.top + r.height / 2, hid: all.filter(n => n.classList.contains('hid')).length }; }, v);
    const key = await p.evaluate(() => [...document.querySelectorAll('.ln .g.hid')].filter(n => n.getBoundingClientRect().bottom < 400 && n.childNodes.length > 1).at(-1).dataset.v), at = await verse(key); await p.mouse.click(at.x, at.y);
    check('the number of a verse uncovers it whole, and nothing else', at.hid > 1 && !(await verse(key)).hid && await num(p, '.g.hid') === hidden - 1 - at.hid, [key, at, await verse(key)]);
    await p.mouse.click(at.x, at.y); check('and covers it again', (await verse(key)).hid === at.hid, await verse(key));
    await p.evaluate(() => { while (document.querySelector('.g.hid')) document.querySelector('#memoWord').click(); document.querySelector('#memoWord').click(); });
    check('one touch too many after the last word covers nothing', !await num(p, '.g.hid') && (await text(p, '#memoWord')).trim() === 'Recacher', await text(p, '#memoWord'));
    await p.waitForTimeout(800); await p.click('#memoWord'); check('then the same button covers the page again', await num(p, '.g.hid') === hidden && (await text(p, '#memoWord')).trim() === 'Mot suivant', await num(p, '.g.hid'));
    await p.click('#memoNextPage'); check('the next page', await until(async () => (await sub()).includes('Page 51 ')) && await until(async () => await num(p, '.g.hid') > 20), await sub());
    await p.click('#memoPick'); await p.fill('#go', '18:1'); await p.press('#go', 'Enter'); check('any other from the index, both surahs named', await until(async () => (await sub()).startsWith('Al-Isra · Al-Kahf Page 293 ')) && await until(async () => await num(p, '.g.hid') > 20), await sub());
    // a verse known, said without a passage: the page is followed from then on; taken back, it is not
    const items = async () => (await stored(p, 'hifz'))?.items || {}, shut = async () => { await p.click('#knowDlg [data-close]'); await until(() => p.locator('#knowDlg').isHidden()); }, chip = p.locator('#knowChips button').first(),
      know = async () => { await p.click('#memoKnow'); await p.$eval('#knowDlg', d => Promise.all(d.getAnimations().map(x => x.finished.catch(() => {})))); }; // once it has finished sliding up
    await know(); check('the verses of the page', await text(p, '#knowWhat') === 'Page 293' && await num(p, '#knowChips button') === 11, await text(p, '#knowWhat')); await shut(); check('only looked at: nothing followed', !Object.keys(await items()).length);
    await know(); await chip.click(); await shut(); check('one verse known: the page is followed', (await items())['page-293-293']?.ok.length === 1 && (await text(p, '#toast')).includes('Page 293'), await items());
    await p.click('#hubMemo'); check('in the list of the passages', await num(p, '#memoDue .goal') === 1 && (await text(p, '#memoDue')).includes('1 verset acquis sur 11')); await start();
    await know(); check('still green', await chip.getAttribute('data-state') === 'ok'); await chip.click(); await chip.click(); await shut(); check('taken back: nothing followed any more', !Object.keys(await items()).length, await items());
    await p.click('#tabs [data-screen=home]'); check('left: home, nothing followed, the reader where it was', await screen(p) === 'home' && !await p.locator('#memoBar').isVisible() && !Object.keys((await stored(p, 'hifz'))?.items || {}).length && (await stored(p, 'prefs')).page === 50, (await stored(p, 'prefs')).page);
    await start(); check('taken up where it was left', await until(async () => (await sub()).includes('Page 293 ')), await sub());
    await p.click('#hubRead'); check('straight to the mushaf, where it was', await until(async () => await text(p, '.leaf-foot') === '50') && !await p.locator('#memoBar').isVisible() && !await num(p, '.g.hid') && await lit(p) === 'Coran', [await text(p, '.leaf-foot'), await lit(p)]);
    await p.click('#homeBtn'); check('back to Hifz', await screen(p) === 'hifz'); await home(p);
    await p.click('#dailyOpen'); await passage(p); await p.selectOption('#mU', 'page'); await p.click('#addForm .primary'); await p.locator(`${MEMO} .go`).first().click();
    await p.waitForSelector('#memoBar:not([hidden])'); await p.waitForTimeout(300); check('a passage: the same buttons at the same places', await buttons() === same && same.split(',').length === 10, [same, await buttons()]);
    check('its name and what is known', /^Al.* Page 50 · 0\/\d+ acquis ▾$/.test(await sub()), await sub()); await p.click('#memoPick'); check('its name leads to the other passages', await screen(p) === 'hifz'); await context.close();
  },
  async 'the first opening, once'() {
    const { page: p, context } = await open(null, { permissions: [] });
    await p.waitForSelector('#splash.intro'); const start = Date.now();
    check('starts from the drawing of the phone', await num(p, '#splash > svg:not(.in-sky)') === 1);
    check('with the basmala of the mushaf, whole on the screen, above the Quran', await p.evaluate(() => { const b = document.querySelector('.in-ink').getBoundingClientRect(), q = document.querySelector('#splash > svg:not(.in-sky) g').getBoundingClientRect(); return b.left >= 8 && b.right <= innerWidth - 8 && b.top > 20 && b.bottom < q.top; }));
    await p.waitForSelector('#splash', { state: 'detached' }); const ms = Date.now() - start;
    check('lasts 3 to 5 seconds', ms > 3000 && ms < 5000, ms);
    check('then the language', await screen(p) === 'lang' && await p.locator('[data-pick-lang=fr]').isVisible());
    await p.click('[data-pick-lang=fr]'); await p.reload();
    await p.waitForSelector('#splash.intro'); const again = Date.now();
    check('then short, with the basmala too', await num(p, '#splash.short .in-sky') === 1 && await num(p, '.in-bsm') === 1);
    await p.waitForSelector('#splash', { state: 'detached' }); const brief = Date.now() - again;
    check('2 seconds, up to the home screen', brief > 1200 && brief < 3000 && await screen(p) === 'home', brief);
    await context.close();
    const { page: q, context: other } = await open(null, { permissions: [] });
    await q.waitForSelector('#splash.intro'); const from = Date.now(); await q.mouse.click(195, 300);
    await q.waitForSelector('#splash', { state: 'detached' }); check('a tap skips it', Date.now() - from < 2000, Date.now() - from);
    await other.close();
    for (const [name, options] of [['opened by a reminder: straight to the home screen', { android: { display: 'granted', exact: 'granted', reminder: true } }], ['fewer animations asked: no scene', { reducedMotion: 'reduce' }]]) {
      const { page: r, context: third } = await open({}, { scene: true, ...options });
      const none = !await num(r, '#splash.intro'); await r.waitForSelector('#splash', { state: 'detached' });
      check(name, none && await screen(r) === 'home'); await third.close();
    }
  },
  async 'first launch'() {
    const { page: p, context, outside } = await open(null, { permissions: [] }); // the position is refused
    check('language asked', await screen(p) === 'lang');
    await p.click('[data-pick-lang=fr]'); check('Hamidullah by default in French', await p.locator('#trSel').inputValue() === 'fr1', await p.locator('#trSel').inputValue());
    check('then home', await screen(p) === 'home');
    check('no prayer times before a place is chosen', await p.locator('#prayerDay').isHidden() && await until(async () => await text(p, '#homeCity') === 'Choisir ou écrire ma ville'), await text(p, '#homePrayer'));
    await p.click('#homePrayer');
    for (const i of [0, 1, 2]) {
      await p.locator('#prayerTabs button').nth(i).click();
      check(`place asked in tab ${i + 1}`, await num(p, '.pr-row') === 0 && (await text(p, '#prayerContent')).includes('Où êtes-vous'));
    }
    check('nothing sent', !outside.length, outside);
    await home(p); await p.click('#homeQibla');
    check('Qibla from the home screen: the place first', await tab(p) === 'Qibla' && (await text(p, '#prayerContent')).includes('Où êtes-vous'), await tab(p));
    await home(p); await p.click('#homePrayer'); check('the times open the times', await tab(p) === 'Horaires', await tab(p));
    await p.locator('#prayerContent select').selectOption('paris');
    await p.waitForSelector('.pr-row');
    check('times of the chosen city', await num(p, '.pr-row') === 6 && (await text(p, '.pr-loc')).includes('Paris'));
    await home(p);
    check('the time left before the next prayer, second by second', /^\d\d:\d\d:\d\d$/.test(await text(p, '#nextIn')) && (await text(p, '#nextName')).endsWith(' dans') && await (async () => { const was = await text(p, '#nextIn'); return until(async () => await text(p, '#nextIn') !== was); })(), await text(p, '#homeNext'));
    check('home follows', await num(p, '#prayerDay > span') === 5 && (await text(p, '#prayerPlace')).includes('Paris'));
    await p.click('#homeQibla'); check('Qibla in one tap', await tab(p) === 'Qibla' && await p.locator('#qiblaDial').isVisible(), await tab(p));
    await home(p); await p.click('#homeMosques'); check('mosques in one tap', await tab(p) === 'Mosquées' && await num(p, '.pr-mosque-list') === 1, await tab(p));
    await home(p);
    const saved = await stored(p, 'prefs');
    check('city and its method kept', saved.prayerCity === 'paris' && saved.prayerMethod === 'FR16', saved);
    await p.reload(); await p.waitForSelector('#prayerDay > span');
    check('still there after a restart', (await text(p, '#prayerPlace')).includes('Paris'));
    await context.close();
  },
  async 'position'() {
    for (const [name, latitude, longitude, method, town] of [['Cairo', 30.05, 31.24, 'Egyptian', 'Le Caire (EG)'], ['Jakarta', -6.2, 106.8, 'MWL', '(ID)'], ['Namur', 50.467, 4.867, 'BEL', 'Namur (BE)'], ['Metz', 49.119, 6.176, 'FR16', 'Metz (FR)'], ['Utrecht', 52.0907, 5.1214, 'Turkey', '(NL)'], ['Gabès', 33.8815, 10.0982, 'Tunisia', '(TN)'], ['Oran', 35.6971, -0.6308, 'Algeria', '(DZ)'], ['Oujda, next to Algeria', 34.6814, -1.9086, 'Morocco', '(MA)'], ['Aachen, next to Belgium', 50.7753, 6.0839, 'Turkey', '(DE)']]) {
      const { page: p, context, outside, weather } = await open({}, { geolocation: { latitude, longitude }, permissions: ['geolocation'] });
      await p.waitForSelector('#prayerDay > span');
      check(`town found by itself near ${name}`, (await text(p, '#prayerPlace')).includes(town), await text(p, '#prayerPlace'));
      await p.click('#homePrayer'); await p.waitForSelector('.pr-row');
      check(`method near ${name}`, (await stored(p, 'prefs')).prayerMethod === method, await stored(p, 'prefs'));
      check('position stays on the device', !outside.length, outside);
      check('but for the weather, to 0.1 degree', weather.length === 1 && weather.every(u => /\?lat=-?\d+(\.\d)?&lon=-?\d+(\.\d)?$/.test(u)), weather);
      await p.locator('#prayerTabs button').nth(2).click();
      check('sent to OpenStreetMap from the mosques tab only', await until(() => outside.length > 0) && outside.every(u => u.includes('overpass')), outside);
      await context.close();
    }
  },
  async 'mosques nearby'() {
    const { page: p, context } = await open({}, { geolocation: { latitude: 48.769, longitude: 2.523 }, permissions: ['geolocation'] });
    await p.waitForSelector('#prayerDay > span'); await p.click('#homePrayer'); await p.locator('#prayerTabs button').nth(2).click();
    const names = () => p.$$eval('.pr-mosque-card b', l => l.map(x => x.textContent));
    check('those of the app, without OpenStreetMap', await until(async () => (await names()).includes('Mosquée Bilal') && (await text(p, '#prayerContent')).includes('peut être incomplète')), await names());
    await context.unroute('**/*'); await context.route('**/api/interpreter', r => r.fulfill({ json: { elements: [{ type: 'node', id: 1, lat: 48.7752, lon: 2.5265, tags: { name: 'Mosquée Bilal (ACMS)' } }, { type: 'way', id: 2, center: { lat: 48.76, lon: 2.52 }, tags: {} }] } }));
    await p.locator('#prayerContent .primary').first().click();
    check('with OpenStreetMap: each one once', await until(async () => { const l = await names(); return l.filter(n => n.includes('Bilal')).join() === 'Mosquée Bilal (ACMS)' && l.includes('Mosquée / salle de prière'); }), await names());
    check('a missing one can be looked for and reported', await p.$$eval('.pr-missing a', l => l.map(a => a.href).join()).then(h => h.includes('google.com/maps/search') && h.includes('openstreetmap.org/note')));
    const l = await layout(p); check('fits', sound(l), l);
    await context.close();
    // the distances start from where the phone is, not from the place saved for the prayers, here 3 km away
    const near = { elements: [{ type: 'node', id: 1, lat: 48.776, lon: 2.523, tags: { name: 'Mosquée du test' } }] }, saved = { lat: 48.796, lng: 2.523, town: { cc: 'FR', name: 'Créteil' } };
    for (const [accuracy, far, says] of [[2000, '< 1 km', 'approximative'], [20, '800 m', 'depuis votre position, à 30 m près']]) {
      const { page: q, context: app } = await open({ prayerGps: saved }, { w: 360, h: 740, android: { display: 'denied', place: { lat: 48.769, lng: 2.523, accuracy } } }), asked = [];
      await app.route('**/api/interpreter', r => { asked.push(decodeURIComponent(r.request().postData())); return r.fulfill({ json: near }); });
      await q.click('#homeMosques'); const badge = () => q.locator('.pr-mosque-card', { hasText: 'Mosquée du test' }).locator('.pr-dist-badge').innerText().catch(() => '');
      check(`from where the phone is, to ${accuracy} m`, await until(async () => await badge() === far) && (await text(q, '.pr-from')).includes(says), [await badge(), await text(q, '.pr-from')]);
      const sent = asked.map(a => a.match(/around:(\d+),([\d.]+),([\d.]+)\)/).slice(1).map(Number)), kept = (await stored(q, 'prefs')).prayerGps;
      check('never the exact place: another one is sent, in a wider circle, and each question once', sent.length > 0 && sent.length === new Set(sent.map(String)).size && sent.every(([r, lat, lng]) => r === 6300 && Math.abs(lat - 48.769) + Math.abs(lng - 2.523) > .001), sent);
      check('nor is it kept', kept.lat === saved.lat && kept.lng === saved.lng && !(await q.evaluate(() => JSON.stringify(localStorage))).includes('48.769'), kept);
      check('asked as sharp as it can be', await q.evaluate(() => phone.calls.some(([a, b, o]) => a === 'Place' && b === 'find' && o.exact === true)));
      const m = await layout(q); check('it fits', sound(m), m); await shot(q, `mosques-${accuracy}`);
      await app.close();
    }
    const { page: c, context: town } = await open({ prayerCity: 'paris' }); await c.click('#homeMosques');
    check('a town chosen: from its centre, and it says so', (await text(c, '.pr-from')).includes('depuis le centre de Paris (FR)'), await text(c, '.pr-from')); await town.close();
  },
  async 'travelling, or saying no'() {
    const { page: p, context } = await open({ prayerGps: { lat: 48.8566, lng: 2.3522 } }, { geolocation: { latitude: 50.467, longitude: 4.867 }, permissions: ['geolocation'] });
    check('the place follows', await until(async () => (await text(p, '#prayerPlace')).includes('Namur')), await text(p, '#prayerPlace'));
    await context.close();
    const { page: n, context: app } = await open({ prayerGps: { lat: 48.8566, lng: 2.3522, town: { cc: 'FR', id: 'paris' } } }, { android: { display: 'denied' }, permissions: [] });
    check('in the app, a refusal is remembered and the place kept', await until(async () => (await stored(n, 'prefs')).prayerAsked === true) && (await text(n, '#prayerPlace')).includes('Paris'));
    await app.close();
    const { page: q, context: other } = await open({}, { permissions: [] });
    check('refused: not asked again', await until(async () => (await stored(q, 'prefs')).prayerAsked === true) && await text(q, '#homeCity') === 'Choisir ou écrire ma ville' && await text(q, '#prayerNext') === 'Position refusée', await text(q, '#homePrayers'));
    const l = await layout(q); check('the choice of a town fits', sound(l), l);
    await q.click('#cityPick'); await q.fill('#pickSearch', 'charler'); await until(async () => (await text(q, '#pickBody')).startsWith('Charleroi (BE)')); await q.locator('#pickBody .pick').first().click();
    check('chosen from the home screen: the times take its place', await screen(q) === 'home' && await until(async () => (await text(q, '#prayerPlace')).includes('Charleroi')) && await q.locator('#prayerDay').isVisible() && await q.locator('#homeCity').isHidden(), await text(q, '#homePrayers'));
    await other.close();
    const { page: r, context: third } = await open({ prayerCity: 'paris' }, { geolocation: { latitude: 50.467, longitude: 4.867 }, permissions: ['geolocation'] });
    await r.waitForTimeout(500);
    check('a chosen city stays', (await text(r, '#prayerPlace')).includes('Paris'));
    await third.close();
  },
  async 'a town written by hand'() {
    const { page: p, context, outside } = await open({}, { permissions: [], android: { display: 'denied' } });
    await p.click('#homePrayer'); await p.waitForSelector('#prayerContent select');
    await p.locator('#prayerContent label.wide').first().tap(); await p.waitForSelector('#pickDlg[open]');
    check('the list, and where to write', await p.locator('#pickSearch').isVisible() && await num(p, '#pickBody .pick') === CITIES.length, await num(p, '#pickBody .pick'));
    await p.fill('#pickSearch', 'xzqk'); check('unknown: what to do', await until(async () => (await text(p, '#pickBody')).includes('ville proche')), await text(p, '#pickBody'));
    await p.fill('#pickSearch', 'saint denis'); check('told apart', await until(async () => (await text(p, '#pickBody')).includes('Province de Namur · Belgique')), (await text(p, '#pickBody')).slice(0, 200));
    await p.fill('#pickSearch', 'wavr'); await until(async () => (await text(p, '#pickBody')).startsWith('Wavre (BE)')); await p.locator('#pickBody .pick').first().tap();
    const saved = await stored(p, 'prefs'); check('kept, with the method of its country', saved.prayerTown.name === 'Wavre' && saved.prayerCity === '' && saved.prayerMethod === 'BEL', saved.prayerTown);
    check('its times', await num(p, '.pr-row') >= 5 && (await text(p, '#prayerContent')).includes('Wavre (BE)') && !outside.length, outside);
    await home(p); check('on the home screen', (await text(p, '#prayerPlace')).includes('Wavre'), await text(p, '#prayerPlace'));
    await p.reload(); check('still there', await until(async () => (await text(p, '#prayerPlace')).includes('Wavre')));
    await context.close();
    const { page: q, context: wide } = await open({ prayerTown: { cc: 'BE', name: 'Wavre', lat: 50.72, lng: 4.61 } }, { w: 1200, h: 800 });
    await q.click('#homePrayer'); const city = q.locator('#prayerContent select').filter({ has: q.locator('option[value=other]') });
    check('chosen in the list', await city.inputValue() === 'town'); await city.selectOption('other');
    check('with a mouse too: ready to write', await q.locator('#pickDlg').isVisible() && await q.evaluate(() => document.activeElement.id) === 'pickSearch');
    await q.fill('#pickSearch', 'bruxelles'); await until(async () => await num(q, '#pickBody .pick') === 1); await q.click('#pickBody .pick');
    const now = await stored(q, 'prefs'); check('a city of the list', now.prayerCity === 'brussels' && !now.prayerTown.name, now.prayerCity); await wide.close();
  },
  async 'settings of before'() {
    const place = async prefs => { const { page: p, context } = await open(prefs); await p.waitForFunction(() => document.querySelector('#homeDate').textContent); const x = await p.locator('#prayerDay').isVisible(); await context.close(); return x; };
    check('Brussels by default is asked again', !await place({ rev: 1, prayerCity: 'brussels' }));
    check('Brussels with reminders is kept', await place({ rev: 1, prayerCity: 'brussels', prayerNotifs: true }));
    check('another city is kept', await place({ rev: 1, prayerCity: 'lille' }));
    check('Brussels chosen is kept', await place({ prayerCity: 'brussels' }));
    check('unknown city is asked again', !await place({ prayerCity: 'nowhere' }));
    const method = async prefs => { const { page: p, context } = await open(prefs); await p.waitForSelector('#prayerDay > span'); await p.click('#homePrayer'); const x = await p.locator('#prayerContent select').evaluateAll(all => all.map(s => s.value)); await context.close(); return x; };
    const gps = { lat: 48.692, lng: 6.184, town: { cc: 'FR', name: 'Nancy' } };
    for (const [name, prefs, id] of [['the Netherlands, from the method of Belgium to their own', { rev: 5, prayerMethod: 'BEL', prayerGps: { lat: 52.09, lng: 5.12, town: { cc: 'NL', name: 'Utrecht' } } }, 'Turkey'], ['Tunisia, from the most common method to its own', { rev: 5, prayerCity: 'tunis', prayerMethod: 'MWL' }, 'Tunisia'], ['Belgium chosen there stays', { rev: 5, prayerMethod: 'BEL', prayerMethodCustom: true, prayerGps: { lat: 52.09, lng: 5.12, town: { cc: 'NL', name: 'Utrecht' } } }, 'BEL'], ['set on a mosque: back to the calculation', { rev: 4, prayerCity: 'paris', prayerMethod: 'Custom', prayerMethodCustom: true, prayerAngles: [13, 13], prayerAdjust: { asr: 2 } }, 'FR16'], ['France goes from 12° to 16°', { prayerCity: 'paris', prayerMethod: 'UOIF' }, 'FR16'], ['12° chosen stays', { prayerCity: 'paris', prayerMethod: 'UOIF', prayerMethodCustom: true }, 'UOIF'], ['a French town near Luxembourg', { prayerGps: gps, prayerMethod: 'A15' }, 'FR16']]) {
      const all = await method(prefs); check(name, all.includes(id), all);
    }
  },
  async 'four days of cards'() {
    const day = await card({ prayerCity: 'paris', weather: false }, { hour: 0, h: 780 }), alone = [], big = [], seen = new Set();
    await day.page.evaluate(() => document.fonts.ready);
    // two ordinary days, a Friday, the white days; half past the hour, and just after: the times of the prayers
    for (const [d, h, m] of [27, 28, 32, 51].flatMap(d => Array.from({ length: 24 }, (_, h) => [d, h, h % 2 ? 5 : 30]))) {
      const at = new Date(2026, 11, d, h, m);
      await day.page.clock.setSystemTime(at); await day.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await day.page.waitForTimeout(60);
      seen.add(await day.title()); if (!await num(day.page, '#verseBody :is(.tr, .dua-tr)') || !await num(day.page, '#verseBody :is(.ar, .dua-ar)')) alone.push(`${h} h ${await day.title()}`);
      const over = await day.page.evaluate(() => { const x = document.querySelector('#home'); return x.scrollHeight - x.clientHeight; });
      if (over > 1) big.push(`${h} h ${await day.title()} ${over}`);
    }
    check('in French, always the Arabic with its translation', !alone.length && ![...seen].some(x => x.startsWith('Dou‘a')), alone.length ? alone : [...seen]); check('and the home screen never scrolls', !big.length, big); await day.context.close();
  },
  async 'a town far to the east'() {
    // the clock is that of the phone: at 23 h in Europe, the Fajr of tomorrow is already over in Jakarta
    const { page: p, context } = await open({ prayerGps: { lat: -6.2, lng: 106.8, town: { cc: 'ID', name: 'Jakarta' } }, weather: false }, { hour: 23 });
    await p.waitForSelector('#prayerDay > span');
    check('the next prayer is still to come', (await text(p, '#nextName')).startsWith('Dhuhr') && /^\d\d:\d\d:\d\d$/.test(await text(p, '#nextIn')), await text(p, '#homeNext'));
    await context.close();
  },
  async 'card of the moment'() {
    const first = await card({}, { hour: 8 });
    check('no weather without a place', !first.weather.length && !await first.page.locator('#homeSky').isVisible(), first.weather);
    await first.context.close();
    const rain = await card({ prayerCity: 'paris' }, { hour: 14, sky: ['rain', 2, 9] });
    check('in the rain', await until(async () => await rain.title() === 'Quand il pleut') && (await rain.body()).includes('صَيِّبًا نَافِعًا'), await rain.title());
    check('the sky of the home screen: rain, by day', await rain.page.evaluate(() => { const { part, cover } = document.documentElement.dataset; return `${part} ${cover}`; }) === 'day rain' && await rain.page.locator('.hs-fall').isVisible() && await rain.page.locator('.hs-sun').isHidden());
    check('the temperature beside the town', await text(rain.page, '#homeSky') === '9°' && await rain.page.locator('#homeSky use').getAttribute('href') === '#i-rain' && await rain.page.getAttribute('#homeSky', 'aria-label') === 'Pluie, 9°', await text(rain.page, '#homeSky'));
    check('the home screen does not name the weather service', !/MET Norway|meteo/i.test(await rain.page.locator('#home').innerText()));
    await rain.page.click('#verseOpen'); await until(async () => await screen(rain.page) === 'duas'); check('leads to the invocations of the weather', await text(rain.page, '#topTitle') === 'Pluie, vent & orage' && await num(rain.page, '#duaContent .dua-card') === 5, await text(rain.page, '#topTitle'));
    await home(rain.page); await rain.page.click('#homeSky');
    check('a tap leads to its setting, which names it', await until(() => rain.page.locator('#setDlg a[href="https://www.met.no/en"]').first().isVisible()));
    await rain.page.uncheck('#weatherOn'); await rain.page.keyboard.press('Escape');
    check('without the weather, a clear sky', await until(() => rain.page.evaluate(() => document.documentElement.dataset.cover === 'clear')));
    check('weather switched off', await until(async () => await rain.title() !== 'Quand il pleut') && (await stored(rain.page, 'prefs')).weather === false && !await rain.page.locator('#homeSky').isVisible(), await rain.title());
    await rain.context.close();
    const off = await card({ prayerCity: 'paris', weather: false }, { hour: 14, sky: ['rain', 2, 9] });
    await off.page.waitForTimeout(500); check('nothing asked once off', !off.weather.length, off.weather); await off.context.close();
    const white = await card({ prayerCity: 'paris' }, { hour: 10, day: 21 });
    check('white days', await white.title() === 'Jours blancs' && (await white.body()).includes('jeûne le treize') && (await white.body()).includes('Mardi 22 – jeudi 24 décembre') && await white.page.locator('#homeVerse.special').isVisible(), await white.body());
    check('a hadith: no site named', await text(white.page, '#verseRef') === 'Explication ›', await text(white.page, '#verseRef'));
    await white.page.click('#verseBody'); const sheet = () => text(white.page, '#thinkBody');
    check('a tap: the whole hadith, its explanation, its source, on the home screen', await until(async () => (await sheet()).includes('HadeethEnc.com · 10108')) && (await sheet()).includes('Explication') && !await num(white.page, '#thinkBody a') && await screen(white.page) === 'home' && white.context.pages().length === 1, await sheet());
    await shot(white.page, 'think-hadith'); await white.page.click('#thinkDlg [data-close]'); check('closed: the card', await until(async () => !await white.page.locator('#thinkDlg').isVisible()) && await white.title() === 'Jours blancs', await white.title());
    await white.page.click('#homeSet'); check('its source is in the settings', await white.page.locator('#setDlg a[href^="https://hadeethenc.com"]').count() === 1);
    await white.context.close();
    const isha = await card({ prayerCity: 'paris', weather: false }, { hour: 19 }), called = async (h, m) => { await isha.page.clock.setSystemTime(new Date(2026, 11, 24, h, m)); await isha.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await isha.page.waitForTimeout(250); return `${await isha.title()} ${await isha.body()}`; };
    await shot(isha.page, 'salat-isha');
    check('at Isha', (await isha.title()) === 'Hadith du moment' && (await isha.body()).includes('hypocrites'), await isha.body());
    let sunset, noon; await until(async () => { sunset = await called(17, 20); return sunset.includes('étoiles'); }); await shot(isha.page, 'salat-maghrib'); await until(async () => { noon = await called(13, 5); return noon.startsWith('Verset') && noon.includes('la prière médiane'); }); await shot(isha.page, 'salat-dhuhr'); let later; await until(async () => { later = await called(14, 0); return !later.includes('la prière médiane'); }); check('at Maghrib and Dhuhr', sunset.includes('étoiles') && sunset.includes('Abou Dawoud') && noon.startsWith('Verset du moment') && await until(async () => (await called(13, 5)).includes('la prière médiane')), [sunset, noon]);
    check('then the usual card', later !== noon && !later.includes('la prière médiane'), later); await isha.context.close();
    const wind = await card({ prayerCity: 'paris' }, { hour: 14, sky: ['partlycloudy_day', 10, 9] });
    check('in the wind', await until(async () => await wind.title() === 'Quand le vent souffle'), await wind.title()); await wind.context.close();
    for (const [tf, now] of [['kathir-en', 'mukhtasar-en'], ['maarif-en', 'mukhtasar-en'], ['tabari', 'tabari']]) {
      const { page: p, context } = await open({ tf }); check(`tafsir ${tf}: ${now}`, await p.locator('#tfSel').inputValue() === now, await p.locator('#tfSel').inputValue()); await context.close();
    }
    const app = await card({ prayerCity: 'paris' }, { hour: 11, sky: ['rain', 2, 9], android: { display: 'granted', exact: 'granted' } });
    const met = () => app.page.evaluate(() => phone.calls.filter(([a, , o]) => a === 'CapacitorHttp' && o.url.includes('api.met.no')).map(([, , o]) => o.headers));
    check('asked by the Android app, which says who it is', await until(async () => await app.title() === 'Quand il pleut') && !app.weather.length && (await met()).length === 1 && /^Al-Khalil\/1\.0 .*https:/.test((await met())[0]['User-Agent']), await met());
    await app.page.clock.runFor(50 * 60e3); check('not again before it expires', (await met()).length === 1, await met());
    await app.page.clock.runFor(12 * 60e3); check('then only if it has changed; after the rain', await until(async () => await app.title() === 'Après la pluie') && (await met()).length === 2 && Boolean((await met())[1]['If-Modified-Since']), [await app.title(), await met()]);
    await app.context.close();
  },
  async 'a reciter who changed server'() {
    const old = 'everyayah.yasseraldossary', { page: p, context, audio } = await open({ reciter: old, page: 604 }, { android: { display: 'granted', exact: 'granted', kept: [old, 'ar.hudhaify'] } });
    await home(p); await p.click('#hubListen'); check('still the one chosen', await p.locator('#lR').inputValue() === 'mp3q.yasseraldosari', await p.locator('#lR').inputValue());
    const gone = () => p.evaluate(() => phone.calls.filter(([a, b]) => a === 'Filesystem' && b === 'rmdir').map(([, , o]) => o.path));
    check('his old files are removed, no others', await until(async () => (await gone()).length > 0) && (await gone()).join() === `recitations/${old}`, await gone());
    await p.click('#listenForm button[type=submit]'); check('played from mp3quran.net', await until(() => audio.some(u => u.includes('mp3quran.net/audio/yasser-dosari/r1/'))), audio);
    const list = await p.$$eval('#lR option', l => l.map(o => o.textContent)); check('one list, each reciter once', list.length === 27 && !await num(p, '#lR optgroup') && new Set(list).size === 27 && list.filter(x => /Husary|Minshawi/.test(x)).length === 2 && !list.some(x => x.includes('Suwayd')) && !list.some(x => /Mur|Muj/.test(x)), list);
    await context.close();
    for (const [was, now] of [['ar.minshawimujawwad', 'mp3q.minshawi'], ['mp3q.sudais', 'ar.abdurrahmaansudais'], ['ar.aymanswoaid', 'mp3q.husary'], ['mp3q.hazzaalbalushi', 'mp3q.alafasy'], ['ar.mahermuaiqly', 'ar.mahermuaiqly'], [undefined, 'mp3q.alafasy']]) {
      const { page: q, context: other } = await open(was ? { reciter: was } : {}); check(`reciter ${was}: ${now}`, await q.locator('#lR').inputValue() === now, await q.locator('#lR').inputValue()); await other.close();
    }
  },
  async 'my reciter, kept'() {
    const { page: p, context, audio } = await open({ page: 604, showTr: true });
    await p.click('#homeSet'); await p.selectOption('#setReciter', 'mp3q.husary'); await p.keyboard.press('Escape');
    await p.reload(); await p.waitForSelector('.leaf', { state: 'attached' }); await p.evaluate(() => document.querySelector('#splash')?.click());
    check('chosen in the settings, kept after a restart', (await stored(p, 'prefs')).reciter === 'mp3q.husary' && await p.inputValue('#setReciter') === 'mp3q.husary');
    await p.click('#hubListen'); check('the same while listening, and said to be kept', await p.inputValue('#lR') === 'mp3q.husary' && (await text(p, '#listenForm .mine')).includes('Mon récitateur') && (await text(p, '#keptHint')).includes('Gardé'));
    await p.selectOption('#lR', 'mp3q.banna'); check('and the other way round', await p.inputValue('#setReciter') === 'mp3q.banna');
    await home(p); await p.click('#hubRead'); await p.click('.card[data-v="112:1"] .vplay'); check('used in the reader', await until(() => audio.some(u => u.endsWith('mahmoud-banna/r1/112.mp3'))), audio);
    await context.close();
  },
  async 'tips, once each'() {
    const { page: p, context } = await open({ tips: [] }, { w: 360, h: 740 });
    const tip = p.locator('#tip'), says = async x => { const seen = await until(() => tip.isVisible()); await p.waitForTimeout(300); return seen && (await text(p, '#tipText')).includes(x); }; // the time to come in
    const clear = () => p.evaluate(() => { const r = document.querySelector('#tip').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && ['.opts', 'footer', '#memoBar'].every(q => { const n = document.querySelector(q); return !n?.offsetHeight || r.bottom <= n.getBoundingClientRect().top; }); });
    await p.waitForTimeout(1200); check('none on the home screen', !await tip.isVisible());
    await p.click('#hubRead'); await p.waitForTimeout(1300); check('none when the page opens', !await tip.isVisible());
    await p.locator('label:has(#showTafsir)').click(); check('the tafsir, once it is ticked', await says('Touchez un verset') && await clear() && await p.locator('#tipGo').isHidden());
    await shot(p, 'tip-tafsir');
    await p.locator('label:has(#showTafsir)').click(); check('unticked: gone', !await tip.isVisible());
    await p.locator('label:has(#showTafsir)').click(); await p.waitForTimeout(400); check('once only', !await tip.isVisible());
    await p.locator('.ln .g').first().click(); check('then a verse opens it', await until(() => p.locator('#tafsir').isVisible())); await p.click('#tfClose');
    await home(p); await p.click('#hubRead'); await p.waitForTimeout(1300); check('not twice, nor another one without a daily reading', !await tip.isVisible());
    await home(p); await p.click('#dailyOpen'); await p.fill('#readFrom', '57'); await p.fill('#readGoal', '5'); await p.click('#readSave');
    await home(p); await p.click('#dailyRead'); await p.waitForTimeout(1300); check('none in the daily reading', !await tip.isVisible());
    await home(p); await p.click('#hubRead'); check('read freely: how it counts', await says('Dès 5 pages') && await clear());
    await shot(p, 'tip-free');
    await p.click('#tipGo'); check('its button opens the daily reading', await until(async () => await text(p, '.leaf-foot') === '57') && !await tip.isVisible());
    await home(p); await p.click('#dailyOpen'); await passage(p); await p.selectOption('#mU', 'page'); await p.click('#addForm .primary');
    await p.locator(`${MEMO} .go`).first().click(); check('first session', await says('masquez des mots') && await clear() && await p.locator('#tipGo').isHidden());
    await shot(p, 'tip-memo');
    await p.click('#tipOk'); check('closed', !await tip.isVisible() && (await stored(p, 'prefs')).tips.join() === 'tafsir,free,memo', (await stored(p, 'prefs')).tips);
    await context.close();
  },
  async 'reading and tafsir'() {
    const { page: p, context, outside } = await open({});
    await p.click('#hubRead'); await p.waitForSelector('.ln .g');
    check('page opened', await text(p, '.leaf-foot') === '3');
    await p.click('#next'); await p.waitForFunction(() => document.querySelector('.leaf-foot').textContent === '4');
    await p.click('#prev'); await p.waitForFunction(() => document.querySelector('.leaf-foot').textContent === '3');
    await p.check('#showTr'); await p.waitForSelector('.card .tr');
    check('ticking a box leaves the menus in place', await p.locator('#homeBtn').isVisible() && await p.locator('#showTafsir').isVisible());
    check('translation', await num(p, '.card .tr') > 5);
    await p.check('#showTafsir'); await p.click('.card[data-v="2:7"] .tr');
    await p.waitForSelector('#tafsir:not([hidden]) #tfBody p');
    check('tafsir', await until(async () => (await text(p, '#tfBody')).length > 60), await text(p, '#tfBody'));
    check('nothing asked outside', !outside.length, outside);
    await context.close();
  },
  async 'listening'() {
    const { page: p, context, audio } = await open({}, { seconds: 1.5 });
    await p.click('#hubListen');
    await p.selectOption('#lR', 'ar.mahermuaiqly'); await p.selectOption('#lS', '2'); await p.fill('#lA', '8'); await p.fill('#lB', '9');
    await p.click('#listenForm button[type=submit]'); await p.waitForSelector('#mini:not([hidden])');
    check('first file', await until(() => audio.length) && audio[0].endsWith('/ar.mahermuaiqly/15.mp3'), audio[0]); // 2:8 is verse 15 of the book
    await p.waitForFunction(() => document.querySelector('#miniTitle').textContent.endsWith('2:9'));
    check('goes on to the next verse', true);
    await p.waitForFunction(() => document.querySelector('#mini').hidden);
    check('stops at the end of the range', audio.every(u => /\/(15|16)\.mp3$/.test(u)), audio);
    await context.close();
  },
  async 'continuous sound on Android'() {
    const { page: p, context, audio } = await open({ reciter: 'ar.mahermuaiqly' }, { android: { display: 'granted', exact: 'granted', sound: mp3(1).toString('base64') } });
    await p.evaluate(() => { window.said = []; new MutationObserver(() => { const x = document.querySelector('#miniTitle').textContent; if (x !== said.at(-1)) said.push(x); }).observe(document.querySelector('#miniTitle'), { childList: true, characterData: true, subtree: true }); });
    const said = () => p.evaluate(() => said.map(x => x.split(' ').pop()).join(' '));
    await p.click('#hubListen'); await p.selectOption('#lS', '112'); await p.selectOption('[data-pref=verseRepeat]', '2'); await p.fill('#lA', '3');
    await p.click('#listenForm button[type=submit]');
    check('verses asked by the system', await until(() => p.evaluate(() => phone.asked.length >= 2)) && !audio.length, audio);
    await p.waitForFunction(() => document.querySelector('#miniSub').textContent.includes('verset 2/2'));
    await p.selectOption('[data-pref=verseRepeat]', '1'); // the verses already prepared twice are prepared again
    check('goes on to the next surah', await until(async () => (await said()).endsWith('112:3 112:4 113:1 113:2'), 9000), await said());
    await p.click('#miniPlay'); check('pause', (await text(p, '#miniSub')).startsWith('En pause'));
    const at = await text(p, '#miniTitle'); await p.waitForTimeout(1300); check('stays there', await text(p, '#miniTitle') === at);
    await p.click('#miniPlay'); check('resumes', await until(async () => await text(p, '#miniTitle') !== at));
    await p.click('#miniPrev'); check('still one sound, no file played apart', !audio.length, audio);
    await p.click('#miniStop');
    await p.selectOption('#lS', '112'); await p.selectOption('[data-pref=gap]', '1'); await p.click('#listenForm button[type=submit]');
    check('with a pause between verses: file by file', await until(() => audio.length), audio);
    await context.close();
  },
  async 'whole surahs, verse by verse'() {
    // times of An-Nas for Adel Rayyan, from the published timings
    const ts = JSON.parse(readFileSync('src/listen/timings/mp3q.adelrayyan.json', 'utf8'))[114];
    const { page: p, context } = await open({ page: 1, reciter: 'mp3q.adelrayyan', chain: false }, { seconds: ts.at(-1) / 1000 + 1 });
    const title = () => p.locator('#miniTitle').textContent();
    await p.evaluate(() => { const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.sound = this; return play.call(this); }; });
    const now = () => p.evaluate(() => sound.currentTime * 1000);
    await p.click('#hubListen'); await p.selectOption('#lS', '114'); await p.fill('#lA', '2'); await p.fill('#lB', '4');
    await p.click('#listenForm button[type=submit]');
    check('starts at the chosen verse', await until(async () => await title() === 'An-Nas 114:2' && await now() >= ts[1] - 60) && await now() < ts[2], [await title(), await now(), ts]);
    await p.click('#miniInfo');
    check('the page follows', await until(async () => await text(p, '.leaf-foot') === '604' && await num(p, '.ln .g.playing[data-v="114:2"]') > 0));
    await p.click('#miniNext'); check('next verse', await until(async () => await title() === 'An-Nas 114:3' && await now() >= ts[2] - 60));
    check('then by itself, at its time', await until(async () => await title() === 'An-Nas 114:4') && Math.abs(await now() - ts[3]) < 600, [await now(), ts[3]]);
    check('the page shows it', await until(async () => await num(p, '.ln .g.playing[data-v="114:4"]') > 0));
    check('stops at the end of the range', await until(async () => await p.locator('#mini').isHidden(), 12000));
    await context.close();
    const { page: q, context: long } = await open({ page: 1, reciter: 'mp3q.adelrayyan', chain: false }, { seconds: ts.at(-1) / 1000 + 90 });
    await q.click('#hubListen'); await q.selectOption('#lS', '114'); await q.fill('#lA', '6'); await q.click('#listenForm button[type=submit]');
    check('a recording that goes on for minutes is left after its last verse', await until(async () => (await q.locator('#miniTitle').textContent()).endsWith('114:6')) && await until(() => q.locator('#mini').isHidden(), ts[6] - ts[5] + 6000));
    await long.close();
  },
  async 'one surah after another'() {
    const { page: p, context, audio } = await open({}, { seconds: 0.5 });
    const title = () => p.locator('#miniTitle').textContent(), listen = async (r, s) => { await p.selectOption('#lR', r); await p.selectOption('#lS', String(s)); await p.click('#listenForm button[type=submit]'); };
    await p.click('#hubListen');
    await listen('ar.mahermuaiqly', 112);
    check('verse by verse: goes on', await until(async () => await title() === 'Al-Falaq 113:1'), await title());
    await p.click('#miniPrev'); check('back to the surah before', await until(async () => await title() === 'Al-Ikhlas 112:1'), await title());
    await listen('ar.mahermuaiqly', 114);
    check('stops after the last surah', await until(async () => await p.locator('#mini').isHidden(), 15000));
    await listen('mp3q.adelrayyan', 113);
    check('whole surahs: goes on', await until(async () => await title() === 'An-Nas 114:1'), await title());
    await until(async () => await p.locator('#mini').isHidden());
    await p.uncheck('#lChain'); audio.length = 0;
    await listen('ar.mahermuaiqly', 112);
    check('box unticked: stops at the end', await until(async () => audio.some(u => u.endsWith('/6225.mp3')) && await p.locator('#mini').isHidden()) && !audio.some(u => u.endsWith('/6226.mp3')), audio);
    await context.close();
  },
  async 'adhkar, tasbih and names from the home screen'() {
    const { page: p, context } = await open({ prayerCity: 'paris', weather: false }, { w: 360, hour: 8, day: 28 });
    const label = () => text(p, '#goAdhkar'), at = async (h, m = 0) => { await p.clock.setSystemTime(new Date(2026, 11, 28, h, m)); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(150); return label(); };
    const said = [await at(8), await at(15), await at(18), await at(22), await at(8)];
    check('they follow the time of the day', said.join() === 'Adhkar du matin,Après la prière,Adhkar du soir,Adhkar du coucher,Adhkar du matin', said);
    check('three buttons, nothing cut', await p.locator('#homeGo button:visible').count() === 3 && sound(await layout(p)), await layout(p));
    await p.click('#goAdhkar'); check('the whole list, waking up first', await text(p, '#topTitle') === 'Matin' && await num(p, '#duaContent .dua-card') === 9 && (await p.locator('#duaContent .dua-card').first().innerText()).includes('rendu la vie'), await num(p, '#duaContent .dua-card'));
    check('in the library', await lit(p) === 'Bibliothèque', await lit(p));
    const three = p.locator('#duaContent .dua-card', { hasText: 'Trois fois, le matin et le soir' });
    check('the three surahs, from the Quran, with a counter', await until(async () => await three.locator('.ar').count() === 15) && await text(p, '#duaContent .dua-count >> nth=0') === '0 / 3', await three.locator('.ar').count());
    await three.locator('.dua-count').click(); check('counted', await three.locator('.dua-count').innerText() === '1 / 3');
    await shot(p, 'adhkar'); await p.click('#backBtn'); check('back home, where it was opened', await screen(p) === 'home');
    await at(15); await p.click('#goAdhkar'); await p.click('.dua-beads'); check('tasbih, from the adhkar after the prayer', await text(p, '#topTitle') === 'Tasbih' && await lit(p) === 'Bibliothèque');
    for (let i = 0; i < 34; i++) await p.click('#tsTap');
    check('a second round after 33', await text(p, '#tsCount') === '1' && await text(p, '#tsOf') === 'sur 33 · tour 2' && await num(p, '#tsTap circle.on') === 1, [await text(p, '#tsCount'), await text(p, '#tsOf')]);
    await p.locator('#tsGoal button').nth(1).click(); for (let i = 0; i < 10; i++) await p.click('#tsTap');
    check('to a hundred', await text(p, '#tsCount') === '10' && await num(p, '#tsTap circle.on') === 3 && await text(p, '#tsOf') === 'sur 100');
    await shot(p, 'tasbih'); check('fits on one screen', sound(await layout(p)) && await p.$eval('#tasbih', x => x.scrollHeight <= x.clientHeight + 1), await p.$eval('#tasbih', x => x.scrollHeight - x.clientHeight));
    await p.click('#backBtn'); check('back to these adhkar, then home', await text(p, '#topTitle') === 'Après la prière'); await p.click('#backBtn'); check('home again', await screen(p) === 'home');
    await p.reload(); await p.waitForSelector('#goWords'); await p.evaluate(() => document.querySelector('#splash')?.click()); await p.click('#hubMore'); await p.click('[data-more=tasbih]');
    check('kept, and in the library too', await text(p, '#tsCount') === '10');
    await p.selectOption('#tsWhat', 'istighfar'); check('other words: from zero, with their source', await text(p, '#tsCount') === '0' && (await text(p, '#tsText')).includes('6307'), await text(p, '#tsText'));
    await p.click('#tsTap'); await p.click('#tsReset'); check('back to zero', await text(p, '#tsCount') === '0');
    await p.click('#backBtn'); check('opened from the library: back to it', await screen(p) === 'more');
    await context.close();
  },
  async 'the names of Allah, one after the other'() {
    const { page: p, context } = await open({ prayerCity: 'paris', weather: false }, { w: 360, hour: 10, day: 28 });
    const now = () => text(p, '#nameNow .lib-names b'), left = () => text(p, '#goNamesN'), learn = () => p.click('#nameNow .primary');
    check('none yet', await left() === '0/99' && (await text(p, '#goNames')).includes('Apprendre les noms d’Allah'), await left());
    await p.click('#goNames'); check('the first one, with its explanation', await now() === 'Allâh' && await until(async () => await num(p, '#nameNow .book') === 1 && await num(p, '#nameNow .lib-body .ar') === 1), await text(p, '#nameNow'));
    check('the button without scrolling', await p.$eval('#nameNow .primary', b => b.getBoundingClientRect().bottom < innerHeight - 90)); await shot(p, 'name-to-learn');
    await learn(); check('learnt: the next one tomorrow', (await text(p, '#nameNow')).includes('demain') && await now() === 'Allâh' && (await text(p, '#nameNow .name-head')).includes('1 sur 99'), await text(p, '#nameNow'));
    check('ticked in the list', await p.locator('.lib-name.known').count() === 1); await shot(p, 'name-learnt');
    await p.click('.name-more'); check('or now', await now() === 'Al-Ahad'); await learn(); check('one more at a time', (await text(p, '#nameNow')).includes('demain') && await now() === 'Al-Ahad');
    await p.click('#backBtn'); check('back home, counted', await screen(p) === 'home' && await left() === '2/99', await left());
    check('nothing cut', sound(await layout(p)), await layout(p));
    await p.clock.setSystemTime(new Date(2026, 11, 31, 9)); await p.reload(); await p.waitForSelector('#goNames'); await p.evaluate(() => document.querySelector('#splash')?.click());
    check('kept', await until(async () => await left() === '2/99')); await p.click('#goNames'); check('days later: the next one, nothing late', await now() === 'Al-A‘lâ', await now());
    const card = i => p.locator('.lib-name').nth(i), tap = async i => { await card(i).locator('summary').click(); await card(i).locator('.name-mark').click(); };
    await tap(4); check('one already known, from the list', (await stored(p, 'prefs')).names.known.length === 3 && await now() === 'Al-A‘lâ' && (await card(4).locator('.name-mark').innerText()).startsWith('✓'));
    await tap(0); check('forgotten: it comes back', await until(async () => await now() === 'Allâh') && await p.locator('.lib-name.known').count() === 2, await now());
    await context.close();
    const all = NAMES.map(n => n.ph), { page: q, context: last } = await open({ prayerCity: 'paris', lang: 'ar', names: { known: all.slice(1), on: '' } }, { w: 360 });
    check('Arabic: the tasbih, not the words', await q.locator('#goTasbih').isVisible() && await q.locator('#goWords').isHidden()); await q.click('#goTasbih'); check('its button', await screen(q) === 'tasbih'); await q.click('#backBtn');
    await q.click('#goNames'); await q.click('#nameNow .primary'); check('all of them', (await text(q, '#nameNow')).includes('التسعة والتسعين') && !await num(q, '#nameNow > button'), await text(q, '#nameNow'));
    check('Arabic: nothing cut', sound(await layout(q)), await layout(q)); await last.close();
  },
  async 'words of the Quran, at one’s own pace'() {
    for (const lang of ['fr', 'en']) {
      const en = lang === 'en', { page: p, context, audio } = await open({ lang, tr: 'es', prayerCity: 'paris', weather: false, rev: 5 }, { w: 360, h: 720, hour: 10, day: 28 });
      await p.waitForSelector('#splash', { state: 'detached' });
      const left = () => text(p, '#goWordsN'), big = () => p.locator('#wordBody .w-word .w-ar').count(), next = () => p.click('#wordFoot .primary');
      const answer = async right => { await p.waitForSelector('.w-choices button:not(:disabled)'); await p.locator(right ? '.w-choices [data-ok]' : '.w-choices button:not([data-ok])').first().click(); };
      const kept = async () => (await stored(p, 'words')) || { known: {} };
      check(`words ${lang} none yet, home without scrolling`, await left() === '0/100' && sound(await layout(p)) && await p.$eval('#home', h => h.scrollHeight <= h.clientHeight + 1), await layout(p)); await shot(p, `words-${lang}-home`);
      const lines = () => p.$$eval('#homeGo button:not([hidden]) > span:last-child', (l, names) => { const n = x => Math.round(x.getBoundingClientRect().height / parseFloat(getComputedStyle(x).lineHeight)), was = l[0].textContent, all = names.map(s => { l[0].textContent = s; return n(l[0]); }); l[0].textContent = was; return [...all, ...l.map(n)]; }, en ? ['Morning adhkar', 'After prayer', 'Evening adhkar', 'Bedtime adhkar'] : ['Adhkar du matin', 'Après la prière', 'Adhkar du soir', 'Adhkar du coucher']); check(`words ${lang} the buttons on two lines`, (await lines()).every(n => n <= 2), await lines());
      await p.click('#goWords'); check(`words ${lang} what they are worth`, await text(p, '#wordsN') === '100' && await p.locator('#wordsWhy').isVisible() && !/\d ?%|environ|about|par jour|a day/i.test(await text(p, '#words')) && await p.locator('#wordsMore').isHidden() && (await text(p, '#wordsGo')) === (en ? 'Start: 5 new words' : 'Commencer : 5 nouveaux mots'), [await text(p, '#words'), await text(p, '#wordsGo')]);
      check(`words ${lang} page`, sound(await layout(p)), await layout(p)); await shot(p, `words-${lang}-start`);
      await p.click('#wordsGo'); await p.waitForSelector('.w-verse');
      check(`words ${lang} a word, its meaning marked in its verse`, await text(p, '.w-word b') === (en ? 'Lord' : 'Seigneur') && await p.locator('.w-verse mark').allTextContents().then(l => l.join()) === (en ? 'Lord' : 'Seigneur') && await num(p, '.w-verse .wd.hit') === 1 && await big() === 1, await text(p, '#wordBody'));
      check(`words ${lang} always the translation it comes from`, (await text(p, '.w-verse small')).includes(en ? 'Saheeh International' : 'Muhammad Hamidullah'), await text(p, '.w-verse small'));
      check(`words ${lang} nothing cut, nothing to scroll`, sound(await layout(p)) && await p.$eval('#wordBody', b => b.scrollHeight <= b.clientHeight + 1), await layout(p)); await shot(p, `words-${lang}-lesson`);
      await p.locator('#wordFoot button').first().click(); check(`words ${lang} the verse is heard, once`, await until(() => audio.length === 1 || audio.length === 2) && await until(async () => await p.locator('#wordFoot button').first().innerText() === (en ? 'Listen' : 'Écouter')), audio);
      await next(); await p.waitForFunction(() => document.querySelector('.w-word b')?.textContent.match(/hommes|mankind/)); await next(); await p.waitForSelector('.w-word .seg');
      check(`words ${lang} several meanings`, await p.locator('.w-word .seg button').allTextContents().then(l => l.join()) === (en ? 'from,than,among' : 'de,que,parmi'));
      await p.locator('.w-word .seg button').nth(2).click(); check(`words ${lang} its verse whole, without scrolling`, await until(() => p.$eval('#wordBody', b => b.scrollHeight <= b.clientHeight + 1)), await p.$eval('#wordBody', b => b.scrollHeight - b.clientHeight)); check(`words ${lang} each with its verse`, await until(async () => await p.locator('.w-verse mark').innerText() === (en ? 'among' : 'parmi')) && (await text(p, '.w-verse small')).includes('38:48'), await text(p, '.w-verse small')); await shot(p, `words-${lang}-meanings`);
      await next(); await p.waitForFunction(() => document.querySelector('.w-word b')?.textContent === 'Allah');
      await p.click('#wordFoot .quiet'); check(`words ${lang} already known: another one instead`, await until(async () => await text(p, '.w-word b') === (en ? 'Say' : 'Dis')) && (await kept()).known.allah?.[0] === 3 && Object.keys((await kept()).known).length === 1);
      await next(); check(`words ${lang} the one more`, await until(async () => await text(p, '.w-word b') === (en ? 'Day' : 'Jour'))); await next();
      await answer(true); check(`words ${lang} right: tomorrow`, (await text(p, '.said')).includes(en ? 'tomorrow' : 'demain') && (await kept()).known.rabb?.[0] === 0 && await p.locator('.w-choices button').count() === 1, await text(p, '.said'));
      check(`words ${lang} and its verse`, await until(async () => await num(p, '.w-verse mark') === 1)); await p.waitForTimeout(400); await shot(p, `words-${lang}-right`); await next();
      await answer(false); check(`words ${lang} missed: asked again, not counted`, await p.locator('.w-choices .ok').count() === 1 && await p.locator('.w-choices .no').count() === 1 && !(await kept()).known.nas, await text(p, '.said')); await p.waitForTimeout(400); check(`words ${lang} the word still in sight`, await p.$eval('#wordBody', b => b.scrollTop) < 8, await p.$eval('#wordBody', b => b.scrollTop)); await shot(p, `words-${lang}-missed`); await next();
      for (let i = 0; i < 4; i++) { await answer(true); await next(); }
      await p.waitForSelector('.w-end'); check(`words ${lang} done`, (await text(p, '.w-end')).includes(en ? '6 words out of 100.' : '6 mots sur 100.') && (await p.locator('#wordFoot button').first().innerText()) === (en ? '5 new words' : '5 nouveaux mots'), await text(p, '.w-end')); await shot(p, `words-${lang}-done`);
      await next(); check(`words ${lang} the panel keeps its shape while it closes`, await p.$eval('#wordDlg', d => getComputedStyle(d).flexDirection) === 'column');
      check(`words ${lang} counted, five more at once`, await text(p, '#wordsN') === '6' && (await text(p, '#wordsGo')) === (en ? 'Continue: 5 new words' : 'Continuer : 5 nouveaux mots') && await p.locator('#wordsMore').isHidden() && await num(p, '#wordsList button') === 6 && await until(async () => await num(p, '#wordsList .w-ar .wd') === 6), await num(p, '#wordsList .w-ar .wd')); await p.waitForTimeout(300); await shot(p, `words-${lang}-list`);
      check(`words ${lang} list, nothing cut`, sound(await layout(p)), await layout(p));
      await p.locator('#wordsList button').first().click(); check(`words ${lang} seen again from the list`, await until(async () => await text(p, '.w-word b') === (en ? 'Day' : 'Jour'))); await next();
      await p.click('#backBtn'); check(`words ${lang} back home`, await screen(p) === 'home' && await left() === '6/100');
      await p.evaluate(() => { document.querySelector('#goWordsN').textContent = '100/100'; }); check(`words ${lang} all of them: it fits`, sound(await layout(p)) && (await lines()).every(n => n <= 2), [await layout(p), await lines()]); await p.waitForTimeout(400); await shot(p, `words-${lang}-all`);
      await p.clock.setSystemTime(new Date(2026, 11, 29, 9)); await p.reload(); await p.waitForSelector('#goWords'); await p.evaluate(() => document.querySelector('#splash')?.click());
      check(`words ${lang} the next day`, await until(async () => await left() === '6/100')); await p.click('#goWords'); check(`words ${lang} five to review, or five new`, (await text(p, '#wordsGo')) === (en ? 'Review 5 words' : 'Revoir 5 mots') && (await text(p, '#wordsMore')) === (en ? '5 new words' : '5 nouveaux mots') && sound(await layout(p)), [await text(p, '#wordsGo'), await text(p, '#wordsMore')]); await shot(p, `words-${lang}-review`);
      await p.click('#wordsMore'); check(`words ${lang} the new ones, without the review`, await until(async () => await text(p, '.w-word b') !== '' && await num(p, '.w-verse') === 1) && await num(p, '.w-choices') === 0); await p.click('#wordDlg [data-close]');
      await p.click('#wordsGo'); await answer(true); check(`words ${lang} asked again in three days`, (await text(p, '.said')).includes(en ? 'in 3 days' : 'dans 3 jours'), await text(p, '.said')); await next();
      await answer(false); await next(); await p.click('#wordDlg [data-close]'); check(`words ${lang} left half way: kept`, (await text(p, '#wordsGo')).includes('3 ') && await left() === '6/100' && Object.values((await kept()).known).filter(x => x[0] === 1).length === 1, await kept());
      await context.close();
    }
  },
  async 'a quiz on the words known'() {
    const at = Math.round(Date.UTC(2026, 11, 28) / 864e5), ids = WORDS.map(x => x.id);
    for (const [lang, n] of [['fr', 24], ['en', 10]]) {
      const en = lang === 'en', { page: p, context } = await open({ lang, prayerCity: 'paris', weather: false, rev: 5 }, { w: 360, h: 720, hour: 10, day: 28 });
      const seed = async count => { await p.evaluate(([k, v]) => localStorage.setItem(k, v), [`${K}words-v1`, JSON.stringify({ pace: 10, on: at, n: 3, known: Object.fromEntries(ids.slice(0, count).map((id, i) => [id, [i ? 2 : 1, i ? at + 3 : at]])) })]); await p.reload(); await p.waitForSelector('#goWords'); await p.waitForSelector('#splash', { state: 'detached' }); };
      if (!en) { await seed(9); await p.click('#goWords'); check('quiz: not yet with nine words', await text(p, '#wordsN') === '9' && await p.locator('#wordsQuiz').isHidden(), await text(p, '#words')); }
      await seed(n); check(`quiz ${lang}: what an older version kept`, await text(p, '#goWordsN') === `${n}/100`, await text(p, '#goWordsN')); await p.click('#goWords');
      check(`quiz ${lang}: offered`, (await text(p, '#wordsQuiz')) === (en ? 'Quiz on your 10 words' : 'Quiz sur vos 24 mots') && (await text(p, '#wordsGo')) === (en ? 'Review 1 word' : 'Revoir 1 mot') && sound(await layout(p)), [await text(p, '#wordsQuiz'), await layout(p)]); await shot(p, `quiz-${lang}-offer`);
      await p.click('#wordsQuiz'); const seen = new Set(), missed = [], asked = () => p.$eval('.w-choices [data-ok]', b => b.textContent);
      for (let i = 0; i < n; i++) {
        await p.waitForFunction(x => document.querySelector('#wordBar').value === x && document.querySelector('.w-choices button:not(:disabled)'), i); const right = await asked(); seen.add(right);
        if (i !== 2 && i !== 5) { await p.click('.w-choices [data-ok]'); continue; }
        missed.push(right); await p.locator('.w-choices button:not([data-ok])').first().click();
        check(`quiz ${lang}: missed, the verse is shown`, await until(async () => await num(p, '.w-verse mark') >= 1) && !/instant|moment/.test(await text(p, '.said')), await text(p, '.said')); if (i === 2) await shot(p, `quiz-${lang}-missed`); await p.click('#wordFoot .primary');
      }
      await p.waitForSelector('.w-end'); check(`quiz ${lang}: the result`, (await text(p, '.w-end b')) === (en ? '8 out of 10' : '22 sur 24') && await p.locator('.w-missed > div > span').allTextContents().then(l => l.join()) === missed.join() && seen.size > n - 4 && sound(await layout(p)), [await text(p, '#wordBody'), missed, seen.size]); await p.waitForTimeout(400); await shot(p, `quiz-${lang}-result`);
      const known = (await stored(p, 'words')).known, steps = Object.values(known).map(x => x[0]); check(`quiz ${lang}: only the missed ones are learnt again`, steps.filter(x => x === 0).length === 2 && steps.filter(x => x === 2).length === n - 2 && Object.values(known).filter(x => x[1] === at + 1).length === 2, known);
      await p.locator('#wordFoot button').first().click(); for (let i = 0; i < 2; i++) { await p.waitForSelector('.w-choices button:not(:disabled)'); check(`quiz ${lang}: those missed, again`, missed.includes(await asked())); await p.click('.w-choices [data-ok]'); await p.click('#wordFoot .primary'); }
      await p.waitForSelector('.w-end'); await p.click('#wordFoot .primary'); check(`quiz ${lang}: still known`, await text(p, '#wordsN') === String(n));
      await p.click('#wordsQuiz'); await p.waitForSelector('.w-choices button:not(:disabled)'); await p.click('.w-choices [data-ok]'); await p.click('#wordDlg [data-close]'); await p.waitForTimeout(900); check(`quiz ${lang}: left half way`, !await p.locator('#wordDlg').isVisible() && await text(p, '#wordsN') === String(n));
      await context.close();
    }
  },
  async 'a verse to reflect on, with its tafsir'() {
    for (const [lang, tf, by] of [['fr', 'mukhtasar-fr', 'Tafsir Center'], ['ar', 'saadi', 'تيسير الكريم الرحمن'], ['fr', 'kathir', 'Tafsir Center']]) {
      // the last one: a long tafsir of the app, without a connection
      const { page: p, context, tafsirs } = await open({ lang, tf, prayerCity: 'paris', weather: false, rev: 5 }, { w: 360, hour: 13, day: 28, ...(tf === 'kathir' && { android: { display: 'denied' } }) }); tafsirs.off = true;
      const ref = () => text(p, '#verseRef'), body = () => text(p, '#thinkBody');
      check(`${lang} ${tf}: the card says it`, await until(async () => /(Tafsir|التفسير) ›$/.test(await ref()) && (await ref()).includes('2:238')), await ref()); await shot(p, `think-card-${lang}`);
      const nothing = await p.locator('#verseOpen').evaluate(b => b.offsetHeight <= 30); check('on one line', nothing);
      await p.click('#verseBody'); await p.waitForSelector('#thinkBody .lib-tafsir p');
      check('the verse and the tafsir', await num(p, '#thinkBody .ar') === 1 && (await body()).includes(by) && (await text(p, '#thinkBody .lib-tafsir')).length > 100 && await screen(p) === 'home', await body());
      check('nothing cut', sound(await layout(p)), await layout(p)); await shot(p, `think-${lang}-${tf}`);
      await p.click('#thinkBody .primary'); check('then the mushaf, at this verse', await until(async () => await screen(p) === 'read' && await p.locator('#tafsir').isVisible() && await num(p, '#tfVerse .ar') === 1) && (await text(p, '#tfTitle')).includes('238'), await text(p, '#tfTitle'));
      await p.click('#tfClose'); await p.click('#homeBtn'); check('and back home', await screen(p) === 'home');
      await context.close();
    }
  },
  async 'the compass starts by itself'() {
    const turn = (q, more = {}) => q.evaluate(x => window.dispatchEvent(new window.DeviceOrientationEvent('deviceorientationabsolute', { alpha: 90, beta: 0, gamma: 0, absolute: true, ...x })), more);
    const { page: p, context } = await open({ prayerCity: 'paris' }, { android: { display: 'denied' } }), heading = () => text(p, '#qiblaHeading');
    for (const time of ['first', 'second']) {
      await p.click('#homeQibla'); await turn(p); // 270° for the magnet, 272° from the true north in Paris
      check(`${time} time: no button, the heading`, await until(async () => (await heading()).endsWith('272')) || (await heading()).includes('272'), await text(p, '#qiblaBox'));
      check('no button', !await p.locator('#qiblaBox .primary').isVisible());
      await p.locator('#prayerTabs button').first().click(); await turn(p); await p.locator('#prayerTabs button').nth(1).click(); await turn(p);
      check('and from the tabs', await until(async () => (await heading()).includes('272')), await heading()); await home(p);
    }
    await p.click('#homeQibla'); check('a phone without a compass says so', await until(() => p.locator('#qiblaNone').isVisible()));
    await p.evaluate(() => window.dispatchEvent(new window.DeviceOrientationEvent('deviceorientation', { alpha: 10, beta: 0, gamma: 0, absolute: false }))); await p.waitForTimeout(150);
    check('angles that do not start from the north are never taken for a compass', await heading() === '' && (await text(p, '#qiblaSay')) === 'Qibla à 119° du nord', await text(p, '#qiblaBox')); await context.close();
    const { page: i, context: iphone } = await open({ prayerCity: 'paris' });
    await i.evaluate(() => { window.askedFor = 0; window.DeviceOrientationEvent.requestPermission = async () => { window.askedFor++; return 'granted'; }; });
    await i.click('#homeQibla'); check('iPhone: the button, once', await i.locator('#qiblaBox .primary').isVisible() && await i.evaluate(() => window.askedFor) === 0);
    await i.click('#qiblaBox .primary'); check('allowed', await until(async () => !await i.locator('#qiblaBox .primary').isVisible()));
    await i.evaluate(() => window.dispatchEvent(Object.assign(new window.Event('deviceorientation'), { webkitCompassHeading: 117, webkitCompassAccuracy: 8 })));
    check('iPhone: facing it', await until(async () => (await text(i, '#qiblaSay')) === 'Vous êtes face à la Qibla') && await until(async () => (await text(i, '#qiblaSure')) === 'Boussole précise'), await text(i, '#qiblaBox'));
    await home(i); await i.click('#homeQibla'); check('then without it', await until(async () => !await i.locator('#qiblaBox .primary').isVisible()) && await i.evaluate(() => window.askedFor) === 2); await iphone.close();
  },
  async 'the compass of the phone, towards the Qibla'() {
    for (const [lang, dark] of [['fr', false], ['ar', true]]) {
      const { page: p, context } = await open({ lang, prayerCity: 'brussels', theme: dark ? 'dark' : 'light' }, { w: 360, h: 740, hour: 14, day: 28, android: { display: 'denied', compass: true } });
      await p.click('#homeQibla'); await until(() => p.evaluate(() => Boolean(phone.listeners['Compass:turn'])));
      // held flat, its top towards a heading of the magnetic compass
      const point = async (deg, more = {}) => { await p.evaluate(([deg, more]) => { const a = deg * Math.PI / 180; Capacitor.fromNative({ callbackId: phone.listeners['Compass:turn'], pluginId: 'Compass', methodName: 'addListener', success: true, save: true, data: { upE: Math.sin(a), upN: Math.cos(a), backE: 0, backN: 0, status: 3, error: -1, strength: 48, ...more } }); }, [deg, more]); await p.waitForTimeout(60); };
      const say = () => text(p, '#qiblaSay'), mid = () => text(p, '.qb-mid'), sure = () => p.$eval('#qiblaSure', n => n.hidden ? '' : n.dataset.is), words = lang === 'fr' ? ['Tournez à droite', 'Tournez à gauche', 'Vous êtes face à la Qibla', 'Par ici, mais à confirmer'] : ['استدر يمينًا', 'استدر يسارًا', 'أنت مستقبل القبلة', 'من هنا، لكن تأكّد'];
      const until2 = async (deg, more, is) => { for (let n = 0; n < 60; n++) { await point(deg, more); if (await is()) return true; } return false; };
      check(`${lang}: to the right`, await until2(60, {}, async () => await say() === words[0] && await mid() === '61°'), [await say(), await mid()]); await shot(p, `qibla-${lang}-right`); // 123.4 - 62.6
      check(`${lang}: to the left`, await until2(170, {}, async () => await say() === words[1] && await mid() === '49°'), [await say(), await mid()]);
      check(`${lang}: facing it, from the true north`, await until2(120.8, {}, async () => await say() === words[2]) && await p.locator('#qiblaBox.facing .qb-mid svg').count() === 1 && await until2(120.8, {}, async () => await sure() === 'good'), [await say(), await sure()]); await shot(p, `qibla-${lang}-facing`);
      check(`${lang}: a magnet nearby, nothing is promised`, await until2(120.8, { strength: 120 }, async () => await sure() === 'metal' && await say() === words[3]) && !await num(p, '#qiblaBox.facing') && !await num(p, '.qb-mid svg'), [await say(), await sure()]); await shot(p, `qibla-${lang}-metal`);
      check(`${lang}: to calibrate`, await until2(60, { status: 1 }, async () => await sure() === 'bad'), await sure());
      check(`${lang}: all of it on the screen, the sun too`, await num(p, '.qb-sun') === 1 && sound(await layout(p)), await layout(p));
      await home(p); check(`${lang}: the compass rests once left`, await until(() => p.evaluate(() => phone.calls.some(c => c[0] === 'Compass' && c[1] === 'stop')))); await context.close();
    }
  },
  // the real model, and people reciting: 111:4, then 112, without 111:5
  async 'the words uncover as they are recited'() {
    const { page: p, context, outside } = await open({ page: 603 }, { voice: true, android: { display: 'denied' } });
    const kinds = () => p.evaluate(() => { const n = {}; for (const w of document.querySelectorAll('.ln .g')) for (const c of w.classList) if (c === 'hid' || c.startsWith('v-')) (n[c] ||= []).push(w.dataset.v); return n; });
    await p.click('#hubMemo'); await p.click('#reviseGo'); await p.waitForSelector('#memoBar:not([hidden])'); await p.click('[data-level="2"]');
    const covered = (await kinds()).hid.length; check('all covered', covered > 60 && !(await kinds())['v-ok']);
    await p.click('#memoVoice');
    check('listening, with what the colours mean', await until(async () => await p.getAttribute('#memoVoice', 'aria-pressed') === 'true' && await num(p, '#memoHint .mark') === 4), await text(p, '#memoHint'));
    // the second word is said in a muffled way: right, or not heard well, never a mistake
    const first = async () => { const k = await kinds(); return [...(k['v-ok'] || []), ...(k['v-near'] || [])].join(); };
    check('uncovered while reciting', await until(async () => await first() === '111:4,111:4,111:4', 25000), await kinds()); await shot(p, 'recite-1');
    check('the page turns with the voice', await until(async () => (await text(p, '#memoPick')).includes('604'), 25000), await text(p, '#memoPick'));
    check('the whole surah is right, nothing else is uncovered', await until(async () => (await kinds())['v-ok']?.length === 15, 25000) && await p.evaluate(() => [...document.querySelectorAll('.ln .g:not(.hid)')].every(w => w.dataset.v.startsWith('112:') || !w.querySelector('.wd'))), await kinds()); await shot(p, 'recite-2');
    await p.click('#memoVoice');
    check('stopped, with the count', await until(async () => /1[78] mots justes/.test(await text(p, '#memoHint'))) && (await text(p, '#memoHint')).includes('5 sautés') && await p.getAttribute('#memoVoice', 'aria-pressed') === 'false', await text(p, '#memoHint')); await shot(p, 'recite-3');
    await p.click('#memoPrevPage'); check('the verse left out is shown on its page', await until(async () => (await kinds())['v-err']?.join() === Array(5).fill('111:5').join()), await kinds()); await shot(p, 'recite-4');
    check('no fault that was not one', !(await kinds())['v-mis'], await kinds());
    await p.click('#memoVoice'); await until(async () => await p.getAttribute('#memoVoice', 'aria-pressed') === 'true'); await p.click('#memoListen');
    check('listening to the reciter closes the microphone', await until(async () => await p.getAttribute('#memoVoice', 'aria-pressed') === 'false') && await until(() => p.evaluate(() => phone.calls.some(([a, m]) => a === 'Playback' && m === 'update'))));
    await p.click('[data-level="2"]'); check('all covered again', (await kinds()).hid.length === covered && !(await kinds())['v-err'], await kinds());
    check('nothing is sent anywhere', !outside.length, outside); await context.close();
    const { page: q, context: refused } = await open({ page: 603 }, { permissions: [] });
    await q.click('#hubMemo'); await q.click('#reviseGo'); await q.click('#memoVoice');
    check('without the microphone, it says so', await until(async () => (await text(q, '#memoHint')).toLowerCase().includes('micro')) && await q.getAttribute('#memoVoice', 'aria-pressed') === 'false', await text(q, '#memoHint')); await refused.close();
  },
  async 'reading left unfinished in the evening'() {
    const evenings = q => q.evaluate(() => Object.values(phone.pending).filter(n => n.id >= 2000).map(n => ({ ...n, at: new Date(n.schedule.at) })).map(n => ({ ...n, when: `${n.at.getDate()} ${n.at.getHours()}:${n.at.getMinutes()}` })));
    const asked = q => q.evaluate(() => phone.calls.filter(c => c[1] === 'requestPermissions').length);
    const { page: p, context } = await open({ prayerCity: 'paris' }, { w: 360, hour: 15, android: { display: 'prompt', answer: 'granted', exact: 'denied' } });
    check('nothing asked nor planned without a daily reading', !await asked(p) && !(await evenings(p)).length);
    await p.click('#dailyOpen'); await p.fill('#readFrom', '57'); await p.fill('#readGoal', '2'); await p.click('#readSave');
    check('reading chosen: allowed, then planned', await until(async () => (await evenings(p)).length === 14) && await asked(p) === 1);
    const [first, second] = await evenings(p);
    check('tonight at nine, then every evening', first.when === '24 21:0' && second.when === '25 21:0', [first, second]);
    check('the hadith, whole', first.title.includes('lecture du jour') && first.largeBody === first.body && first.body.includes('ce qui fait 30') && first.body.includes('1164') && first.body.length < 400, first);
    check('no settings screen opened by surprise', first.isExactNotification === false);
    check('nothing more to ask', !await p.isVisible('#eveAsk'));
    check('the reminder of the morning of the older versions is taken back', await p.evaluate(() => phone.calls.some(([a, m, o]) => a === 'LocalNotifications' && m === 'cancel' && o.notifications.some(n => n.id === 1))));
    await p.click(`${READ} .go`); await p.click('#next'); await p.waitForTimeout(300);
    check('one page out of two: still there', (await evenings(p))[0].when === '24 21:0');
    await p.click('#next');
    check('reading done: not tonight', await until(async () => (await evenings(p))[0]?.when === '25 21:0') && (await evenings(p)).length === 13, await evenings(p));
    await home(p); await p.click('#homeSet');
    check('one reminder of the reading, no copy of the data', await num(p, '#setDlg input[type=time]') === 1 && !await num(p, '#setDlg textarea'));
    check('on in the settings', await p.isChecked('#eveOn') && await p.inputValue('#eveAt') === '21:00');
    await p.locator('#eveOn').scrollIntoViewIfNeeded(); await shot(p, 'evening-settings');
    check('settings fit', sound(await layout(p)), await layout(p));
    await p.fill('#eveAt', '21:30');
    check('another time', await until(async () => (await evenings(p))[0]?.when === '25 21:30'));
    await p.click('#eveOn');
    check('switched off: none left, kept', await until(async () => !(await evenings(p)).length) && (await stored(p, 'journey')).evening.on === false);
    await context.close();
    const set = JSON.stringify({ reading: { goal: 2, date: '2026-12-24', from: 57, at: 57, set: true } });
    const late = async (granted, hour) => {
      const o = await open({ prayerCity: 'paris' }, { w: 360, hour, android: { exact: 'granted', ...granted } });
      await o.page.evaluate(([k, v]) => { localStorage.setItem('CapacitorStorage.' + k, v); localStorage.setItem(k, v); }, [K + 'journey-v1', set]);
      await o.page.reload(); await o.page.waitForFunction(() => document.body.dataset.screen);
      return o;
    };
    const { page: q, context: other } = await late({ display: 'granted' }, 23);
    check('older data, after nine: from tomorrow', await until(async () => (await evenings(q))[0]?.when === '25 21:0'), await evenings(q));
    await other.close();
    const { page: r, context: third } = await late({ display: 'denied' }, 15);
    await r.click('#dailyOpen');
    check('refused: said where the reading is, never asked by itself', await until(() => r.isVisible('#eveAsk')) && !await asked(r) && (await text(r, '#eveAsk')).includes('21:00'));
    await shot(r, 'evening-refused'); check('fits', sound(await layout(r)), await layout(r));
    await r.click('#eveAsk');
    check('leads to the settings of the phone', await until(() => r.evaluate(() => phone.calls.some(c => c[0] === 'Place' && c[1] === 'settings'))));
    await r.evaluate(() => { phone.granted.display = 'granted'; document.dispatchEvent(new Event('visibilitychange')); });
    check('allowed there: planned on the way back', await until(async () => (await evenings(r)).length === 14 && !await r.isVisible('#eveAsk')));
    await third.close();
    const { page: s, context: fourth } = await late({ display: 'granted', reminder: 2000 }, 22);
    check('tapped: opens the daily reading', await until(async () => await screen(s) === 'today'));
    await fourth.close();
  },
  async 'prayer reminders on Android'() {
    const names = { prayerCity: 'paris', prayerMethod: 'UOIF', prayerNotifs: true };
    const { page: p, context } = await open(names, { android: { display: 'granted', exact: 'denied' } });
    check('renewed when the app opens', await until(() => p.evaluate(() => Object.keys(phone.pending).length > 140)));
    const list = await p.evaluate(() => Object.values(phone.pending));
    check('one date for each', list.every(n => n.schedule.at && !n.schedule.on && new Date(n.schedule.at) > new Date()) && new Set(list.map(n => n.schedule.at)).size === list.length, list[0]);
    check('no settings screen opened by surprise', list.every(n => n.isExactNotification === false));
    check('the last one says so', list.at(-1).body.includes('Ouvrez') && list.filter(n => n.body.includes('Ouvrez')).length === 1);
    await p.click('#homePrayer');
    await p.locator('#prayerContent .chk').click();
    check('unticked: none left', await until(() => p.evaluate(() => !Object.keys(phone.pending).length)));
    await p.locator('#prayerContent .chk').click();
    check('ticked: exact times asked for', await until(() => p.evaluate(() => Object.values(phone.pending).length > 140 && Object.values(phone.pending).every(n => n.isExactNotification))));
    const before = await p.evaluate(() => phone.pending[1010].schedule.at);
    await p.locator('#prayerContent select:has([value=algiers])').selectOption('algiers');
    check('another city: other times', await until(() => p.evaluate(x => phone.pending[1010] && phone.pending[1010].schedule.at !== x, before)));
    await context.close();
    const { page: q, context: other } = await open({ ...names, prayerNotifs: false }, { android: { display: 'denied', exact: 'denied' } });
    await q.click('#homePrayer'); await q.locator('#prayerContent .chk').click();
    check('refused: box unticked and said', await until(async () => !(await q.locator('#prayerContent .chk input').isChecked()) && (await text(q, '#toast')).includes('Autorisez')));
    await other.close();
  },
  async 'the adhan on Android'() {
    const VOICES = MUEZZINS.flatMap(m => [m.adhan, m.fajr].filter(Boolean)), sizes = Object.fromEntries(VOICES.map(v => [v.url, v.size])), own = MUEZZINS.find(m => m.fajr), other = MUEZZINS.find(m => !m.fajr);
    const { page: p, context, outside } = await open({ prayerCity: 'paris', prayerNotifs: true, rev: 4 }, { android: { display: 'granted', exact: 'denied' } });
    await p.evaluate(s => { phone.sizes = s; }, sizes); await p.click('#homePrayer');
    const mode = async name => p.locator('.pr-adhan .seg button', { hasText: name }).click(), pick = m => p.locator('.pr-adhan select').selectOption(m.id), adhans = () => p.evaluate(() => phone.adhans), waiting = () => p.evaluate(() => Object.keys(phone.pending).length), box = () => text(p, '.pr-adhan');
    check('off at first: a plain notification', await until(async () => await waiting() > 140) && !(await adhans()).length && await text(p, '.pr-adhan .seg [aria-pressed=true]') === 'Désactivé' && !await num(p, '.pr-adhan select'));
    check('off, short or full', (await p.locator('.pr-adhan .seg button').allInnerTexts()).join() === 'Désactivé,Court,Complet');
    await mode('Complet'); await pick(own); check('told that Android needs a permission', await until(async () => (await box()).includes('Alarmes et rappels')), await box());
    check('meanwhile, notifications', await until(async () => await waiting() > 140) && !(await adhans()).length);
    await p.locator('.pr-exact button').click();
    check('allowed: adhans instead of notifications', await until(async () => (await adhans()).length > 140 && !await waiting()), await adhans());
    check('nothing more to allow', await until(async () => !(await box()).includes('Alarmes et rappels')));
    const list = await adhans(), fajr = list.filter(a => a.title.startsWith('Fajr'));
    check('each at its time, in the future', list.every((a, i) => a.at > Date.now() && (!i || a.at > list[i - 1].at) && a.end === 0 && a.stop === 'Arrêter' && a.channel && a.reminders), list[0]);
    check('Fajr has its own adhan', fajr.length >= 29 && fajr.every(a => a.file === `${own.fajr.id}.mp3`) && list.filter(a => !fajr.includes(a)).every(a => a.file === `${own.adhan.id}.mp3`), fajr[0]);
    check('both files kept on the phone', await until(async () => (await box()).includes('même sans connexion')) && await p.evaluate(() => Object.keys(phone.files).length === 2 && phone.fetched.length === 2), await p.evaluate(() => [phone.files, phone.fetched]));
    await mode('Court'); check('only the beginning', await until(async () => (await adhans()).every(a => a.end === VOICES.find(x => `${x.id}.mp3` === a.file).short)));
    await p.getByRole('button', { name: 'Essayer dans 10 secondes' }).click();
    check('tried in real conditions', await until(async () => { const [a] = await adhans(); return a.title.includes('Essai') && a.at - Date.now() < 10000 && a.at > Date.now(); }), (await adhans())[0]);
    await p.locator('.pr-adhan').scrollIntoViewIfNeeded(); await shot(p, 'adhan'); const l = await layout(p); check('layout', sound(l), l);
    await pick(other); check('no Fajr adhan of his own: said, with the name of the other', await until(async () => (await box()).includes('Pour le Fajr, l’adhan de')), await box());
    check('the other files are removed', await until(() => p.evaluate(n => Object.keys(phone.files).length === 2 && !phone.files['adhan/' + n], `${own.adhan.id}.mp3`)), await p.evaluate(() => phone.files));
    const before = outside.length; await p.locator('.pr-adhan').getByRole('button', { name: 'Écouter', exact: true }).click(); check('listened to from its site', await until(async () => outside.slice(before).includes(other.adhan.url)), outside);
    await p.evaluate(() => { phone.sizes = {}; phone.files = {}; }); await pick(own);
    check('another file than the one checked is refused', await until(async () => (await box()).includes('Réessayer')) && await p.evaluate(() => !Object.keys(phone.files).length), await p.evaluate(() => phone.files));
    await p.evaluate(s => { phone.sizes = s; }, sizes); await p.locator('.pr-kept button').click(); check('tried again', await until(async () => (await box()).includes('même sans connexion')));
    await mode('Désactivé'); check('off: notifications again, files removed', await until(async () => await waiting() > 140 && !(await adhans()).length && await p.evaluate(() => !Object.keys(phone.files).length)));
    await p.locator('.pr-adhan .chk').click(); check('unticked: nothing left', await until(async () => !await waiting() && !(await adhans()).length));
    await context.close();
  },
  async 'listening with the screen off'() {
    const { page: p, context } = await open({}, { android: { display: 'granted', exact: 'granted' }, seconds: 2 });
    const calls = () => p.evaluate(() => phone.calls.filter(c => c[0] === 'Playback' && c[1] !== 'addListener').map(c => [c[1], c[2].title, c[2].playing]));
    const press = action => p.evaluate(action => Capacitor.fromNative({ callbackId: phone.listeners['Playback:action'], pluginId: 'Playback', methodName: 'addListener', success: true, save: true, data: { action } }), action);
    const last = async (...x) => until(async () => JSON.stringify((await calls()).at(-1)) === JSON.stringify(x));
    await p.click('#hubListen'); await p.selectOption('#lR', 'ar.mahermuaiqly'); await p.selectOption('#lS', '112'); await p.fill('#lA', '1'); await p.fill('#lB', '4');
    check('nothing before listening', !(await calls()).length);
    await p.click('#listenForm button[type=submit]');
    check('service told', await last('update', 'Al-Ikhlas 112:1', true), await calls());
    await press('pause'); check('pause from the lock screen', await last('update', 'Al-Ikhlas 112:1', false), await calls());
    await press('play'); check('play', await last('update', 'Al-Ikhlas 112:1', true), await calls());
    await press('next'); check('next', await last('update', 'Al-Ikhlas 112:2', true), await calls());
    check('goes on by itself', await last('update', 'Al-Ikhlas 112:3', true), await calls());
    await press('stop'); check('stop', await last('stop', null, null) && await p.locator('#mini').isHidden(), await calls());
    await context.close();
  },
  async 'tajweed in the letters of the page'() {
    const { page: p, context, fonts } = await open({ page: 56 });
    const words = () => p.$$eval('.leaf .ln', l => l.map(x => [getComputedStyle(x).fontSize, ...[...x.querySelectorAll('.g')].map(w => w.dataset.v)].join()).join('|')), family = () => p.$eval('.leaf .wd', x => getComputedStyle(x).fontFamily);
    const tick = on => p.evaluate(v => { const b = document.querySelector('#showTajweed'); if (b.checked !== v) b.click(); }, on);
    await p.click('#hubRead');
    const size = () => p.$eval('.lines', x => [x.style.fontSize, x.style.width].join()), tops = () => p.$$eval('.leaf .g', l => l.map(x => { const r = x.getBoundingClientRect(), o = x.closest('.leaf').getBoundingClientRect(); return [r.y - o.y, r.height].map(n => n.toFixed(1)).join(); }).join('|')), before = await words(), was = await size();
    check('usual letters', await family() === 'qpc5', await family());
    await tick(true); await p.waitForSelector('.leaf .wd.tj');
    check('same lines, same sizes', await words() === before && await size() === was, [was, await size()]);
    await p.click('#fsBtn'); await p.waitForTimeout(400);
    check('coloured page on one screen', await p.$eval('#leafWrap', x => x.scrollHeight <= x.clientHeight + 1) && await p.locator('.tj-legend').isHidden(), await p.$eval('#leafWrap', x => [x.scrollHeight, x.clientHeight]));
    const high = await tops(); await tick(false); await p.waitForSelector('.leaf .wd:not(.tj)'); await p.waitForTimeout(300);
    check('no line moves with the colours', await tops() === high, [high.slice(0, 40), (await tops()).slice(0, 40)]); await tick(true); await p.waitForSelector('.leaf .wd.tj');
    await p.locator('#leafWrap').click({ position: { x: 190, y: 400 } }); await p.waitForTimeout(400);
    check('coloured font', await family() === 'qtj56' && fonts.includes(56), [await family(), fonts]);
    const [ink, green] = await p.$eval('.leaf .tj-l', l => [...l.children].map(x => { const s = getComputedStyle(x), r = x.getBoundingClientRect(); return [s.color, s.webkitTextStrokeWidth, r.x, r.y, r.width].join(); }));
    check('its colours, as heavy as the usual letters', green.startsWith('rgb(9, 176, 0)') && ink.startsWith('rgb(21, 33, 27)') && parseFloat(green.split('),')[1]) > .2, [ink, green]);
    check('the pieces of a letter lie one over the other', ink.split('),')[1] === green.split('),')[1], [ink, green]);
    check('legend', await num(p, '.tj-chip') === 9);
    check('lines within the page', await p.$$eval('.leaf .ln', l => l.every(x => x.scrollWidth <= x.clientWidth + 1)));
    await p.waitForTimeout(400); const asked = fonts.length;
    await p.reload(); await p.waitForSelector('.leaf .wd.tj', { state: 'attached' });
    check('kept on the device', fonts.length === asked, fonts);
    await context.close();
    const { page: q, context: other } = await open({ page: 56, showTajweed: true }, { offline: true });
    await q.click('#hubRead');
    check('without a connection: the page, and a word about it', await num(q, '.leaf .wd') > 50 && !await num(q, '.leaf .wd.tj') && (await q.locator('#toast').textContent()).includes('connexion'));
    await other.close();
  },
  async 'the page fills the screen'() {
    const { page: p, context } = await open({ page: 305 }, { w: 360, h: 780, android: { display: 'granted', exact: 'granted' } });
    const box = () => p.evaluate(() => { const r = document.querySelector('.leaf').getBoundingClientRect(), w = document.querySelector('#leafWrap'); return [r.width / innerWidth, r.height / innerHeight, w.scrollHeight <= w.clientHeight + 1 && w.scrollWidth <= w.clientWidth + 1]; });
    await p.click('#hubRead'); await p.waitForTimeout(400);
    const [w1, , fits1] = await box(); check('with the menus: the whole width, nothing cut', w1 > .94 && fits1, w1);
    await p.click('#fsBtn'); await p.waitForTimeout(400);
    const [w2, h2, fits2] = await box(); check('full screen: the page takes it all', w2 > .95 && h2 > .95 && fits2, [w2, h2, fits2]);
    check('and hides the bars of the phone', await p.evaluate(() => ['StatusBar', 'NavigationBar'].every(bar => phone.calls.some(([a, m, o]) => a === 'SystemBars' && m === 'hide' && o.bar === bar))));
    const [frame, name] = await p.evaluate(() => { const f = document.querySelector('.ln.title').getBoundingClientRect(); return [f.height, parseFloat(document.querySelector('.sname').style.fontSize)]; });
    check('the name of the surah in its frame', frame > 20 && name > 10, [frame, name]);
    await p.locator('#leafWrap').click({ position: { x: 180, y: 300 } }); await p.waitForTimeout(300);
    check('a tap brings the buttons back', await p.evaluate(() => { const c = phone.calls.filter(([a, , o]) => a === 'SystemBars' && o.bar === 'NavigationBar'); return c.at(-1)[1] === 'show'; }));
    await context.close();
  },
  async 'the page in larger letters'() {
    for (const [n, lang, dark] of [[305, 'fr', false], [604, 'ar', true], [1, 'en', false]]) {
      const { page: p, context } = await open({ page: n, lang, readCtx: 'tafsir', showTajweed: n === 305 }, { w: 360, h: 780, dark }), at = `page ${n}`;
      const look = () => p.evaluate(() => { const w = document.querySelector('#leafWrap'), box = document.querySelector('.lines'), r = box.getBoundingClientRect(), words = [...box.querySelectorAll('.g')], seen = words.map(x => x.getBoundingClientRect()); return { size: parseFloat(box.style.fontSize), words: words.map(x => x.textContent).join(' '), flow: box.classList.contains('flow'), tall: w.scrollHeight - w.clientHeight, wide: w.scrollWidth - w.clientWidth, out: seen.filter(x => x.left < r.left - 2 || x.right > r.right + 2).length, over: seen.filter((x, i) => i && Math.abs(x.top - seen[i - 1].top) < 4 && x.right > seen[i - 1].left + 2).length, alone: [...box.querySelectorAll('.alone')].map(x => [x.scrollWidth <= x.clientWidth + 1, Math.round(x.getBoundingClientRect().width / r.width * 100)].join()) }; });
      const set = async v => { await p.evaluate(x => { const s = document.querySelector('#arSize'); s.value = x; s.dispatchEvent(new Event('input', { bubbles: true })); }, v); await p.waitForTimeout(150); };
      await p.click('#hubRead'); await p.waitForTimeout(500); const usual = await look(); check(`${at}: as it was`, !usual.flow && usual.wide <= 1, { ...usual, words: '' });
      await set(24); const small = await look(); check(`${at}: smaller, the page still fills the screen`, small.size === usual.size && !small.flow, small.size);
      for (const v of [36, 44, 52]) {
        await set(v); const big = await look(); check(`${at}, ${v}: larger, nothing lost, nothing out`, Math.abs(big.size / usual.size - v / 30) < .02 && big.words === usual.words && big.flow && big.wide <= 1 && !big.out && !big.over && big.alone.every(x => x === 'true,100'), { ...big, words: '' }); await shot(p, `big-${n}-${v}`);
      }
      check(`${at}: the rest is further down`, n !== 604 || (await look()).tall > 400, (await look()).tall);
      if (n === 305) {
        await p.evaluate(() => { document.querySelector('#leafWrap').scrollTop = 400; }); await p.click('#next'); await p.waitForFunction(() => document.querySelector('.leaf-foot').textContent === '306'); await p.waitForTimeout(300); check('another page: from its top', await p.evaluate(() => document.querySelector('#leafWrap').scrollTop) === 0 && (await look()).flow); await p.click('#prev'); await p.waitForFunction(() => document.querySelector('.leaf-foot').textContent === '305'); await p.waitForTimeout(300);
        const between = await p.evaluate(() => { const g = [...document.querySelectorAll('.lines .g')].map(x => [x.getBoundingClientRect(), x.dataset.v]), i = g.findIndex(([r], k) => k && Math.abs(r.top - g[k - 1][0].top) < 4 && g[k - 1][0].left - r.right > 4 && g[k][1] === g[k - 1][1] && r.top > 150); return { x: (g[i][0].right + g[i - 1][0].left) / 2, y: g[i][0].top + g[i][0].height / 2, v: g[i][1] }; });
        await p.mouse.click(between.x, between.y); check('a touch between two words: its verse', await until(async () => await num(p, `.g.sel[data-v="${between.v}"]`) > 0), between); await p.click('#tfClose');
      }
      await p.click('#setBtn'); check(`${at}: said in the settings`, await p.locator('#arSizeHint').isVisible() && sound(await layout(p)), await layout(p)); await p.locator('#arNormal').scrollIntoViewIfNeeded(); await shot(p, `big-settings-${lang}`);
      await p.click('#arNormal'); await p.waitForTimeout(150); const back = await look(); check(`${at}: back to the usual page`, back.size === usual.size && !back.flow && back.tall === usual.tall && back.words === usual.words && await p.locator('#arSizeHint').isHidden() && (await stored(p, 'prefs')).arSize === 30, back.size);
      await context.close();
    }
    // a large screen: the lines of the mushaf stay as long as they fit
    const { page: w, context: wide } = await open({ page: 305, arSize: 36 }, { w: 1280, h: 800 }); await w.click('#hubRead'); await w.waitForTimeout(400);
    const rows = () => w.evaluate(() => { const b = document.querySelector('.lines'), l = document.querySelector('#leafWrap'); return [b.classList.contains('flow'), parseFloat(b.style.fontSize), [...b.children].every(x => x.scrollWidth <= x.clientWidth + 1), l.scrollHeight > l.clientHeight + 1]; }), first = await rows();
    check('a tablet: larger, with the same lines', !first[0] && first[2] && first[3], first); await shot(w, 'big-tablet'); await wide.close();
    // in a session: the next word is always in sight
    const { page: q, context } = await open({ page: 305, revise: 305, arSize: 52 }, { w: 360, h: 780 });
    await q.click('#hubMemo'); await q.click('#reviseGo'); await q.waitForSelector('#memoBar:not([hidden])'); await q.click('[data-level="2"]'); await q.waitForTimeout(200);
    for (let i = 0; i < 45; i++) await q.click('#memoWord');
    check('the word just uncovered is in sight', await q.evaluate(() => { const last = [...document.querySelectorAll('.lines .g:not(.hid)')].at(-1).getBoundingClientRect(), w = document.querySelector('#leafWrap').getBoundingClientRect(); return document.querySelector('#leafWrap').scrollTop > 50 && last.top >= w.top && last.bottom <= w.bottom; })); await shot(q, 'big-session'); await context.close();
  },
  async 'long tafsirs, read online by the app'() {
    const { page: p, context, tafsirs } = await open({ page: 1, readCtx: 'tafsir', rev: 4, tf: 'kathir' }, { android: { display: 'granted', exact: 'granted' } });
    const parts = JSON.parse(readFileSync('public/data/core.json', 'utf8')).tf.find(x => x.id === 'kathir').starts.length, body = () => text(p, '#tfBody'), back = async () => { await p.reload(); await p.waitForSelector('.leaf', { state: 'attached' }); await p.evaluate(() => document.querySelector('#splash')?.click()); };
    const verse = async k => { await p.click('#hubRead'); await p.locator(`.ln .g[data-v="${k}"]`).first().click(); };
    await p.evaluate(() => Object.defineProperty(navigator, 'connection', { value: { type: 'cellular' } }));
    await verse('1:2'); check('a long tafsir', await until(async () => (await body()).length > 300) && tafsirs.join() === 'data/f/kathir/0.json', tafsirs);
    check('offers to keep it', (await text(p, '#tfKeep')).includes('(5 Mo)') && tafsirs.length === 1, await text(p, '#tfKeep')); await shot(p, 'tafsir-online');
    tafsirs.off = true; await back(); await verse('1:2'); check('kept: read again without a connection', await until(async () => (await body()).length > 300) && tafsirs.length === 1, await body());
    const bubble = () => p.evaluate(() => { const n = document.querySelector('#toast'), r = n.getBoundingClientRect(); return !n.hidden && r.left >= 0 && r.right <= innerWidth && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === n ? n.textContent : ''; });
    await p.selectOption('#tfSel', 'tabari'); check('a bubble says that a connection is needed', await until(async () => (await bubble()).includes('la première fois')), await bubble()); await shot(p, 'tafsir-bubble'); check('another, without a connection: said plainly', await until(async () => (await body()).includes('une connexion la première fois')), await body());
    await p.evaluate(() => { document.querySelector('#toast').hidden = true; }); await p.selectOption('#tfSel', 'saadi'); check('a short one is in the app', await until(async () => (await body()).length > 100 && !(await body()).includes('connexion')) && !await p.locator('#tfKeep').isVisible() && !await bubble(), await body());
    tafsirs.off = false; await p.selectOption('#tfSel', 'kathir'); check('kept whole by itself', await until(async () => (await text(p, '#tfKeep')).startsWith('✓')) && new Set(tafsirs).size === parts && tafsirs.length === parts, [tafsirs.length, parts, await text(p, '#tfKeep')]);
    tafsirs.off = true; await back(); await verse('1:7'); check('nothing more to keep', await until(async () => (await body()).length > 300) && !await p.locator('#tfKeep').isVisible());
    await p.selectOption('#tfSel', 'saadi'); await p.selectOption('#tfSel', 'kathir'); await p.waitForTimeout(400); check('on the device: no bubble any more', !await bubble(), await bubble());
    await context.close();
  },
  async 'the tafsir in full screen'() {
    const { page: p, context } = await open({ page: 305, readCtx: 'tafsir', rev: 1 }, { w: 360, h: 780 });
    const alone = () => p.evaluate(() => document.body.classList.contains('chrome-hidden')), sheet = p.locator('#tafsir');
    await p.click('#hubRead'); await p.waitForSelector('.leaf .g'); await p.click('#fsBtn'); await p.waitForTimeout(400);
    check('told how it works', (await p.locator('#toast').textContent()).includes('tafsir'));
    const word = p.locator('.leaf .ln .g').nth(30), verse = await word.getAttribute('data-v');
    await word.tap(); await p.waitForTimeout(400);
    check('a verse opens its tafsir, still in full screen', await sheet.isVisible() && await alone() && (await text(p, '#tfTitle')).includes(verse.split(':')[1]), verse);
    await p.click('#tfNext'); await p.waitForTimeout(300); check('next verse', await sheet.isVisible() && await alone());
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); check('closed first, the page stays alone', await sheet.isHidden() && await alone());
    const gap = await p.evaluate(() => { // between two words of a line
      for (const row of document.querySelectorAll('.leaf .ln')) {
        const g = [...row.querySelectorAll('.g')].map(x => x.getBoundingClientRect());
        for (let i = 1; i < g.length; i++) { const x = (g[i - 1].left + g[i].right) / 2, y = g[i].top + g[i].height / 2; if (y > 60 && y < innerHeight - 60 && document.elementFromPoint(x, y) === row) return [x, y]; }
      }
      return null;
    });
    if (gap) { await p.touchscreen.tap(...gap); await p.waitForTimeout(400); }
    check('between two words too', gap && await sheet.isVisible() && await alone(), gap);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await p.touchscreen.tap(180, 14); await p.waitForTimeout(300); check('the top brings the menus back', !await alone() && await sheet.isHidden());
    await p.click('#fsBtn'); await p.waitForTimeout(300); await p.touchscreen.tap(180, 768); await p.waitForTimeout(300); check('the bottom too', !await alone() && await sheet.isHidden());
    await context.close();
  },
  async 'sources of the views of the schools'() {
    const { page: p, context } = await open({});
    for (const [name, n] of [['learn', 4], ['wudu', 2], ['ghusl', 1], ['fasting', 5], ['janaza', 2]]) {
      await p.click('#hubMore'); await p.click(`[data-more=${name}]`);
      check(`${name}: views with their sources`, await until(async () => await num(p, `#${name} .om-views a[href^="https://"]`) >= n), await num(p, `#${name} .om-views`));
      await home(p);
    }
    await context.close();
  },
  async 'Al-Kahf by itself on Friday'() {
    for (const [w, h] of [[360, 720], [412, 860]]) {
      const { page: p, context } = await open({ prayerCity: 'brussels' }, { w, h, hour: 10, day: 25, sky: ['rain', 2, 4] }), at = `${w} × ${h}`, row = () => text(p, '#dailySurah');
      check(`${at}: its hadith, even when it rains`, await until(async () => (await text(p, '#homeVerse')).includes('entre les deux vendredis')) && await until(async () => (await text(p, '#homeSky')).includes('4')), await text(p, '#homeVerse'));
      check(`${at}: in the programme`, (await row()).includes('Lire Al-Kahf') && (await row()).includes('12 pages · chaque vendredi') && !await ticked(p, '#dailySurah'), await row());
      const room = await p.evaluate(() => { const n = document.querySelector('#home'); return [n.scrollHeight, n.clientHeight]; }); check(`${at}: all on one screen`, room[0] <= room[1] + 1, room); await shot(p, `kahf-${w}`);
      if (w === 360) {
        await p.click('#dailyOpen'); check('what to read is still asked, Al-Kahf under it', await p.locator('#readForm').isVisible() && await p.locator(SURAH).isVisible() && await p.locator('#readCancel').isHidden() && await p.locator(`${MEMO}.add`).isVisible() && await p.locator('#dayAdd').isHidden()); const l = await layout(p); check('fits', sound(l), l); await shot(p, 'kahf-programme');
        await remove(p.locator(SURAH)); await home(p); check('taken out', await p.locator('#dailySurah').isHidden()); await p.reload(); await p.waitForSelector('#dailyOpen'); check('for good', await p.locator('#dailySurah').isHidden());
      } else {
        await p.click('#dailySurah'); await p.waitForFunction(() => document.querySelector('.leaf-foot').textContent === '293'); await p.click('#next'); await p.waitForFunction(() => document.querySelector('.leaf-foot').textContent === '294'); await home(p);
        check('opened from its line, it goes on', (await row()).includes('1 sur 12'), await row());
        await p.clock.setSystemTime(new Date(2026, 11, 26, 9)); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); check('not on Saturday', await until(() => p.locator('#dailySurah').isHidden()), await row());
        await p.clock.setSystemTime(new Date(2027, 0, 1, 9)); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); check('from its beginning the Friday after', await until(async () => (await row()).includes('12 pages') && !(await row()).includes(' sur ')), await row());
      }
      await context.close();
    }
  },
  async 'the home screen fits the phone, its bars included'() {
    const kahf = { s: 18, every: 'friday', date: '2026-12-25', at: 304, done: true }, set = { set: true, date: '2026-12-25', from: 57, at: 57, goal: 5 }, free = { date: '2026-12-25', pages: [] };
    // [width, height, bar of the time, bar of the buttons, size of the text in the settings of the phone]: the first one is the phone of the author
    await Promise.all([[384, 832, 33, 48], [360, 780, 28, 48], [412, 915, 36, 24], [360, 740, 24, 48], [360, 640, 24, 48], [320, 568, 20, 0], [430, 932, 59, 34], [480, 1060, 40, 24], [384, 832, 33, 48, 130], [360, 740, 24, 48, 130]].map(async ([w, h, top, bottom, letters = 100]) => {
      const { page: p, context } = await open({ prayerCity: 'paris', rev: 5 }, { w, h, hour: 10, day: 25, sky: [['heavyrain', 2, 5], ['heavyrain', 2, 5]] }), at = `${w} × ${h}, ${letters} %`;
      await p.clock.setSystemTime(new Date(2026, 11, 25, 11, 5)); // the second hour of a heavy rain: its longest invocation
      for (const [name, surahs, reading] of [['rain and Al-Kahf read', [kahf], null], ['everything', [{ ...kahf, done: false, at: 294 }], set]]) {
        await p.evaluate(([k, v]) => localStorage.setItem(k, v), [`${K}journey-v1`, JSON.stringify({ reading, free, surahs })]); await p.reload();
        await p.addStyleTag({ content: `:root{padding:${top}px 0 ${bottom}px!important;-webkit-text-size-adjust:${letters}%!important}` }); await p.evaluate(() => dispatchEvent(new Event('resize')));
        await p.waitForSelector('#splash', { state: 'detached' }); await until(async () => (await text(p, '#homeSky')).includes('5') && (await text(p, '#homeVerse')).includes(surahs[0].done ? 'les dunes' : 'entre les deux vendredis'));
        const room = () => p.evaluate(() => { const n = document.querySelector('#home'), last = [...document.querySelectorAll('.home-wrap > *')].at(-1).getBoundingClientRect(); return [n.scrollHeight - n.clientHeight, Math.round(n.getBoundingClientRect().bottom - last.bottom), n.className.replace('gutter screen', ''), n.style.zoom, document.querySelector('.home-wrap').style.cssText]; });
        check(`${at}, ${name}: nothing to scroll`, await until(async () => (await room())[0] <= 1) && (await room())[1] <= 60, await room()); const l = await layout(p); check(`${at}, ${name}: nothing cut`, sound(l), l); await shot(p, `fit-${w}x${h}${letters > 100 ? '-big' : ''}-${surahs[0].done ? 'rain' : 'all'}`);
      }
      await context.close();
    }));
  },
  async 'a surah in full, on Friday'() {
    const { page: p, context } = await open({ page: 57 }, { hour: 10, day: 25 });
    const foot = n => p.waitForFunction(x => document.querySelector('.leaf-foot').textContent === x, String(n));
    check('Friday card', (await text(p, '#homeVerse')).includes('entre les deux vendredis'), await text(p, '#homeVerse'));
    await p.click('#dailyOpen'); await p.fill('#readFrom', '57'); await p.fill('#readGoal', '5'); await p.click('#readSave');
    await plus(p, 0); check('beside a reading: a surah is offered', await p.inputValue('#readBy') === 'surah' && await p.locator('#dayList').isHidden()); await p.click('#surahKahf');
    check('added, every Friday', (await text(p, SURAH)).includes('chaque vendredi') && (await p.locator('#toast').textContent()).includes('Al-Kahf') && await p.locator('#readForm').isHidden(), await text(p, '#dayList'));
    check('one dark button, the next thing to do', await num(p, '#dayList .primary') === 1 && await p.locator(`${READ} .primary`).isVisible() && await p.locator(`${SURAH} .go`).isVisible());
    await p.click(`${SURAH} .go`); await foot(293);
    await p.click('#next'); await foot(294); await p.click('#next'); await foot(295);
    await home(p);
    check('the surah went on', (await text(p, '#dailySurah')).includes('2 sur 12'), await text(p, '#dailySurah'));
    check('the daily reading did not move', await words(p.locator('#dailyRead')) === 'Lire 5 pages | Page 57 · Ali \'Imran', await words(p.locator('#dailyRead')));
    await p.click('#dailyRead'); await foot(57); await p.click('#next'); await foot(58); await home(p);
    check('and goes on by itself', await words(p.locator('#dailyRead')) === 'Lire 5 pages | Page 58 · Ali \'Imran | 1 sur 5' && (await text(p, '#dailySurah')).includes('2 sur 12'), await words(p.locator('#dailyRead')));
    await p.click('#homeVerse #verseOpen'); await foot(295);
    await p.evaluate(() => { location.hash = '#page-304'; }); await foot(304); await p.click('#next'); await foot(305);
    check('finished', (await p.locator('#toast').textContent()).includes('lecture terminée'));
    await home(p);
    check('the usual card comes back', await words(p.locator('#dailySurah')) === 'Lire Al-Kahf' && await ticked(p, '#dailySurah') && await until(async () => !(await text(p, '#homeVerse')).includes('vendredi')), await text(p, '#homeVerse'));
    await p.click('#dailyOpen'); await plus(p, 0); await p.selectOption('#readSurah', '67'); await p.click('#readSave');
    check('another one', await num(p, SURAH) === 2);
    await home(p); check('on the home screen', (await text(p, '#dailySurah')).includes('Al-Mulk') && await layout(p).then(sound), await text(p, '#dailySurah'));
    await p.click('#dailyOpen'); await p.locator(SURAH).nth(1).locator('.edit').click(); await p.selectOption('#taskEvery', 'day'); await p.click('#taskDlg [data-close]'); await plus(p, 0); await p.selectOption('#readSurah', '36'); await p.click('#readSave');
    check('three surahs, one every day', await num(p, SURAH) === 3 && (await p.locator(SURAH).nth(1).innerText()).includes('chaque jour'), await text(p, '#dayList'));
    await home(p); check('all named on the home screen', await words(p.locator('#dailySurah')) === 'Lire 3 sourates | Al-Kahf, Al-Mulk, Ya-Sin | 1 sur 3', await words(p.locator('#dailySurah')));
    await p.click('#dailySurah'); check('several: the list opens', await screen(p) === 'today');
    await remove(p.locator(SURAH).nth(2)); await remove(p.locator(SURAH).nth(1));
    check('removed', await num(p, SURAH) === 1);
    await context.close();
    const { page: q, context: other } = await open({}, { hour: 10 });
    check('nothing on a Thursday', !(await text(q, '#homeVerse')).includes('vendredi'));
    await q.setViewportSize({ width: 320, height: 568 }); await q.click('#dailyOpen'); await q.selectOption('#readBy', 'surah'); await q.click('#surahKahf'); await home(q);
    check('a Friday surah: not for a Thursday', await q.locator('#dailySurah').isHidden()); await q.click('#dailyOpen');
    check('but still seen in the programme', (await text(q, SURAH)).includes('À lire vendredi') && !await num(q, `${SURAH} .go`) && sound(await layout(q)), await text(q, '#dayList')); await shot(q, 'programme-thursday');
    await other.close();
  },
  async 'the verses one under the other'() {
    const { page: p, context, audio } = await open({ page: 604, showTr: true, showPh: true });
    await p.click('#hubRead'); await p.waitForSelector('.card .tr');
    const seen = await p.evaluate(() => { const x = s => document.querySelector('.card[data-v="112:2"] ' + s).getBoundingClientRect(), c = x('.card-side').x, r = document.querySelector('.card').getBoundingClientRect(); return { wide: r.x === 0 && r.width === innerWidth, side: c < x('.ar').x, order: x('.ar').y < x('.ph').y && x('.ph').y < x('.tr').y, inFrame: Math.abs(x('.vnum span').x + x('.vnum span').width / 2 - x('.vnum .ico').x - x('.vnum .ico').width / 2) < 1, tints: new Set([...document.querySelectorAll('.card')].slice(0, 4).map(n => getComputedStyle(n).backgroundColor)).size }; });
    check('over the whole width, number beside, two tints', seen.wide && seen.side && seen.order && seen.inFrame && seen.tints === 2, seen);
    check('15 verses, numbered', await num(p, '.card') === 15 && (await p.locator('.vnum').allInnerTexts()).join() === '1,2,3,4,1,2,3,4,5,1,2,3,4,5,6');
    await p.$eval('#study', x => { x.scrollTop = 700; });
    const low = () => p.evaluate(() => Math.round(innerHeight - document.querySelector('.opts .chk').getBoundingClientRect().bottom)), below = await low();
    check('the choices are at the bottom', below < 130, below);
    check('further down, the choices are still there', await p.$eval('#study', x => x.scrollTop) > 300 && await p.evaluate(() => { const r = document.querySelector('.opts .chk').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.id === 'showPh'; }));
    await p.$eval('#study', x => { x.scrollTop = 0; });
    await p.uncheck('#showPh'); await p.uncheck('#showTr'); await p.waitForSelector('.leaf .g'); const page = await low(); await p.check('#showTr'); await p.waitForSelector('.card .tr'); const list = await low(); await p.check('#showPh');
    check('they do not move when the translation is ticked', Math.abs(page - list) <= 12, [page, list]);
    await p.click('.card[data-v="112:2"] .vnum'); check('the number opens the tafsir', await until(async () => await p.locator('#tafsir').isVisible() && await text(p, '#tfTitle') === 'Al-Ikhlas, verset 2'), await text(p, '#tfTitle'));
    await p.click('#tfClose'); await p.click('.card[data-v="113:1"] .vplay');
    check('the recitation starts from the verse', await until(async () => audio[0]?.endsWith('/113.mp3') && await p.locator('#miniTitle').textContent() === 'Al-Falaq 113:1'), audio);
    await context.close();
  },
  async 'memorising by page, hizb or juz'() {
    const { page: p, context, audio } = await open({ page: 604 }, { hour: 10 }); // a Thursday: no surah of Friday beside
    const add = async (unit, fill) => { await passage(p); await p.selectOption('#mU', unit); await fill?.(); };
    const goal = i => p.locator(MEMO).nth(i), open_ = i => words(goal(i)), know = line => change(line, 'J’ai appris'), total = async line => { await line.locator('.edit').click(); const x = await text(p, '#taskState'); await p.click('#taskDlg [data-close]'); return x; }, known = '#knowChips button', shut = async () => { await p.click('#knowDlg [data-close]'); await until(() => p.locator('#knowDlg').isHidden()); };
    await p.click('#dailyOpen');
    await add('page'); check('only the fields of the choice', await p.locator('#mP').isVisible() && !await p.locator('#mA').isVisible() && !await p.locator('#mI').isVisible() && await p.inputValue('#mP') === '604' && await text(p, '#mSum') === '2 versets par jour', await text(p, '#mSum'));
    await p.click('#addForm .primary');
    await know(goal(0));
    check('one page: its verses', await num(p, known) === 15 && await open_(0) === 'Mémoriser 2 versets | Page 604 · Al-Ikhlas 112:1–2 | Commencer', await open_(0));
    await p.locator(known).nth(4).click();
    check('the verse of the right surah', (await stored(p, 'hifz')).items['page-604-604'].ok.join() === '6226', (await stored(p, 'hifz')).items);
    await shut(); await goal(0).locator('.go').click(); await p.waitForSelector('#memoBar:not([hidden])'); await p.waitForTimeout(300);
    check('three surahs in the session', !await num(p, '.ln .g.dim') && await text(p, '#memoSub') === 'Page 604 · 1/15 acquis', await text(p, '#memoSub'));
    await p.click('[data-level="2"]'); const last = await p.evaluate(() => { const r = [...document.querySelectorAll('.ln .g[data-v="112:1"]')].at(-1).getBoundingClientRect(); return [r.left + 8, r.top + r.height / 2]; }); await p.mouse.click(...last);
    check('a whole verse, not its namesakes', await p.evaluate(() => { const shown = new Set([...document.querySelectorAll('.ln .g:not(.hid)')].filter(n => n.querySelector('.wd')).map(n => n.dataset.v)); return [...shown].join(); }) === '112:1');
    await p.click('#memoListen'); check('the page is recited from one surah to the next', await until(() => [112, 113, 114].every(n => audio.some(u => u.endsWith(`/${n}.mp3`)))), audio);
    await p.keyboard.press('Escape'); check('back to the programme', await screen(p) === 'today');
    await add('page', async () => { await p.fill('#mP', '9'); await p.fill('#mQ', '3'); }); await p.click('#addForm .primary');
    check('pages in the wrong order refused', (await text(p, '#addMsg')).includes('entre 1 et 604'), await text(p, '#addMsg'));
    await p.selectOption('#mU', 'juz'); check('the juz’ of the page is offered', await p.inputValue('#mI') === '30' && (await text(p, '#mSum')).includes('Pages 582 à 604 · 23 pages · 1 page par jour'), await text(p, '#mSum'));
    await p.click('#addForm .primary');
    await add('hizb', () => p.selectOption('#mI', '1')); check('the choice is kept, and the hizb said in pages', (await text(p, '#mSum')).startsWith('Pages 1 à '), await text(p, '#mSum')); await p.click('#addForm .primary');
    const juz = p.locator(MEMO, { hasText: 'Juz’ 30' }), items = async () => (await stored(p, 'hifz')).items;
    check('how far the whole of it is: behind « Modifier »', (await total(juz)).startsWith('0 page acquise sur 23 · objectif'), await total(juz)); await know(juz);
    check('a juz’: page by page', await num(p, known) === 23 && (await words(juz)).startsWith('Mémoriser 1 page | Juz’ 30 · page 582 |'), await words(juz));
    for (const i of [0, 1, 1, 2, 2, 2]) await p.locator(known).nth(i).click();
    check('pages known and hesitant', (await items())['juz-30'].ok.join() === '582' && (await items())['juz-30'].hes.join() === '583' && (await text(p, '#knowCount')).includes('1 page acquise sur 23 · 1 hésitante') && await words(juz) === 'Mémoriser 1 page | Juz’ 30 · Demain : page 583', [await words(juz), await text(p, '#knowCount')]);
    await shut(); await change(juz, 'Prendre de l’avance'); await p.waitForFunction(() => document.querySelector('.leaf-foot').textContent === '583');
    check('goes on at the next page', await text(p, '#memoSub') === 'Page 583 · 1/23 acquises', await text(p, '#memoSub'));
    const l = await layout(p); check('fits', sound(l), l);
    await p.click('#hubMemo'); check('Hifz, from the session', await screen(p) === 'hifz' && await num(p, '#memoDue .goal') === 3);
    await p.click('#hubRead'); check('the mushaf is still where it was read', await until(async () => await text(p, '.leaf-foot') === '604'), await text(p, '.leaf-foot')); await home(p);
    const rows = [await words(p.locator('#dailyMemo')), await words(p.locator('#dailyMemo2')), await words(p.locator('#dailyMemo3'))]; check('home: a line each, verses and pages never added up', rows.length === 3 && /^Mémoriser \d versets \| Page 604 · /.test(rows[0]) && /^Mémoriser \d pages? \| Hizb 1 · /.test(rows[1]) && rows[2] === 'Mémoriser 1 page | Juz’ 30 · Demain : page 583', rows);
    await p.click('#dailyOpen'); await know(juz); await p.click('#knowAll'); check('the juz’ before is offered', await until(async () => await text(p, '#nextWhat') === 'Juz’ 29'), await text(p, '#nextWhat')); await p.click('#nextDlg [data-close]'); await until(() => p.locator('#nextDlg').isHidden());
    check('acquired: reviewed later', (await items())['juz-30'].lvl === 1 && (await text(p, '#goalMsg')).includes('Juz’ 30'), await text(p, '#goalMsg'));
    await home(p); await p.click('#hubMemo'); check('its 564 verses are counted', await p.locator('#stDone').textContent() === '564', await p.locator('#stDone').textContent());
    await p.click('#memoMore summary'); await p.locator('#memoLater .pass button').first().click();
    check('quiz on the juz’', await until(async () => await num(p, '#quizBody .option') === 4) && (await text(p, '#quizTitle')).includes('Juz’ 30'), await text(p, '#quizTitle'));
    await context.close();
  },
  async 'the town, asked to the Android phone'() {
    const phoneWith = place => open({}, { android: { display: 'granted', exact: 'granted', place }, permissions: [] });
    const asked = p => p.evaluate(() => phone.calls.filter(([a]) => a === 'Place').map(([, b, o]) => b + (o.why || '')).join());
    const { page: p, context } = await phoneWith({ lat: 50.467, lng: 4.867 });
    check('found', await until(async () => (await text(p, '#prayerPlace')).includes('Namur')), await text(p, '#homePrayer'));
    const { lat, lng } = (await stored(p, 'prefs')).prayerGps; check('kept to 2 km or so only', Math.abs(lat - 50.467) + Math.abs(lng - 4.867) > .001 && Math.abs(lat - 50.467) < .013 && Math.abs(lng - 4.867) < .02, [lat, lng]); await context.close();
    const { page: q, context: other } = await phoneWith('OFF');
    check('switched off: said at once', await until(async () => await text(q, '#prayerNext') === 'Localisation éteinte'), await text(q, '#prayerNext'));
    await q.click('#homePrayer'); check('and how to put it right', (await text(q, '.pr-gps')).includes('éteinte. L’activer'), await text(q, '.pr-gps'));
    const l = await layout(q); check('fits', sound(l), l);
    await q.click('.pr-gps'); check('leads to the right settings', (await asked(q)).endsWith('settingsOFF'), await asked(q));
    await q.evaluate(() => { phone.granted.place = { lat: 50.467, lng: 4.867 }; document.dispatchEvent(new Event('visibilitychange')); });
    check('found on the way back', await until(async () => await num(q, '.pr-row') === 6 && (await text(q, '.pr-loc')).includes('Namur')) && (await text(q, '.pr-gps >> nth=0')).startsWith('✓'), await text(q, '#prayerContent')); await other.close();
    const { page: r, context: third } = await phoneWith('DENIED');
    await until(async () => (await stored(r, 'prefs')).prayerAsked === true); await r.click('#homePrayer'); await r.click('.pr-gps');
    check('refused: the settings of the app', (await asked(r)).endsWith('settingsDENIED'), await asked(r));
    await r.evaluate(() => { phone.granted.place = 'TIMEOUT'; document.dispatchEvent(new Event('visibilitychange')); });
    check('not found: try again', await until(async () => (await text(r, '.pr-gps')).includes('Réessayer')), await text(r, '.pr-gps'));
    await r.evaluate(() => { phone.granted.place = { lat: 48.8566, lng: 2.3522 }; }); await r.click('.pr-gps');
    check('found the second time', await until(async () => await num(r, '.pr-row') === 6)); await third.close();
  },
  async 'reading by hizb, juz or verses'() {
    const { page: p, context } = await open({ page: 42 }, { hour: 9 });
    const foot = n => p.waitForFunction(n => document.querySelector('.leaf-foot').textContent === String(n), n), sum = () => text(p, '#readSum');
    await p.click('#dailyOpen');
    check('by pages: how long for the whole', (await sum()).includes('Pages 42 à 43 · tout le Coran en 302 jours') && await p.locator('#readCancel').isHidden(), await sum());
    await p.selectOption('#readBy', 'hizb');
    check('by hizb: one a day, the one of the page', await p.inputValue('#readUnit') === '5' && await p.inputValue('#readAmount') === '4' && (await sum()).startsWith('Hizb 5 · Pages 42 à ') && (await sum()).endsWith('en 60 jours') && await p.locator('#readFrom').isHidden() && await p.locator('#readA').isHidden(), await sum());
    await p.selectOption('#readAmount', '2'); check('half a hizb', (await sum()).startsWith('Hizb 5, 1ʳᵉ moitié') && (await sum()).endsWith('120 jours'), await sum());
    const l = await layout(p); check('fits', sound(l), l);
    await p.selectOption('#readAmount', '4'); await p.click('#readSave');
    check('the plan', await words(p.locator(READ)) === 'Lire le hizb 5 | Page 42 · Al-Baqarah | Commencer', await words(p.locator(READ)));
    await p.locator(`${READ} .edit`).click(); check('in full behind « Modifier »', (await text(p, '#taskState')).startsWith('Hizb 5 · Pages 42 à '), await text(p, '#taskState')); await p.click('#taskDlg [data-close]');
    await p.click(`${READ} .go`); await foot(42); await p.click('#next'); await foot(43); await home(p);
    check('home: the hizb and what is left', /^Lire le hizb 5 \| Page 43 · Al-Baqarah \| 1 sur \d+ pages$/.test(await words(p.locator('#dailyRead'))), await words(p.locator('#dailyRead')));
    await p.click('#dailyOpen'); await change(p.locator(READ), 'Changer ma lecture'); check('the present choice is shown', await p.inputValue('#readBy') === 'hizb' && (await text(p, '#readHint')).includes('remplace'));
    await p.click('#readSave'); check('saved as it was: nothing lost', (await text(p, READ)).includes('1 sur '), await text(p, READ));
    await plus(p, 0); await p.selectOption('#readSurah', '2'); await p.fill('#readA', '285'); await p.fill('#readB', '290'); await p.click('#readSave');
    check('verses that do not exist', (await text(p, '#readMsg')).includes('286'), await text(p, '#readMsg'));
    await p.fill('#readB', '286'); await p.selectOption('#readEvery', 'day'); await p.click('#readSave');
    check('verses every day, beside the reading', (await text(p, SURAH)).includes('Lire Al-Baqarah 2:285–286') && await p.locator(READ).isVisible(), await text(p, '#dayList'));
    await p.click(`${SURAH} .go`); await foot(49); await p.click('#next'); await foot(50);
    check('read once the page is turned', (await stored(p, 'journey')).surahs[0].done && (await stored(p, 'journey')).reading.at === 43, await stored(p, 'journey'));
    await p.reload(); await p.waitForSelector('.leaf', { state: 'attached' }); await p.evaluate(() => document.querySelector('#splash')?.click());
    check('kept when the app is opened again', await until(async () => (await text(p, '#dailyRead')).includes('Lire le hizb 5') && (await text(p, '#dailySurah')).includes('2:285–286')), await text(p, '#home'));
    await home(p); await p.click('#dailyOpen'); await remove(p.locator(READ));
    check('the daily reading can be taken away', await words(p.locator(READ)) === 'Choisir ma lecture' && await p.locator('#readForm').isHidden() && await num(p, SURAH) === 1, await text(p, '#dayList'));
    await p.click(READ); check('and chosen again', await p.locator('#readForm').isVisible() && await p.inputValue('#readBy') === 'page');
    await context.close();
  },
  async 'free reading beside the daily one'() {
    const { page: p, context } = await open({ page: 200, lang: 'fr' });
    const foot = n => p.waitForFunction(x => document.querySelector('.leaf-foot').textContent === x, String(n)), at = async () => (await stored(p, 'journey')).reading.at;
    const mode = () => text(p, '#readMode'), goto = async n => { await p.evaluate(x => { location.hash = '#page-' + x; }, n); await foot(n); };
    await p.click('#hubRead'); await foot(200); check('no daily reading: nothing to say', await p.locator('#readMode').isHidden()); await home(p);
    await p.click('#dailyOpen'); await p.fill('#readFrom', '57'); await p.fill('#readGoal', '5'); await p.click('#readSave');
    await p.locator(`${READ} .edit`).click(); check('it is said what counts', (await text(p, '#taskNote')).includes('onglet «\u00a0Coran\u00a0»'), await text(p, '#taskNote')); await p.click('#taskDlg [data-close]');
    await home(p); await p.click('#hubRead'); await foot(200);
    check('read freely: said, with the way to the daily reading', await text(p, HERE) === 'Lecture libre' && await text(p, OTHER) === 'Lecture du jour' && await p.locator('#modeBar').isHidden(), await mode());
    await goto(57); await p.click('#next'); await foot(58); await p.click('#next'); await foot(59);
    check('the same pages read freely do not move it', await at() === 57, await at());
    await goto(201); await p.click(OTHER); await foot(57);
    check('the daily reading: how far it is', await text(p, HERE) === 'Lecture du jour' && (await mode()).includes('0 / 5 pages') && await p.locator('#modeBar').isVisible() && await text(p, OTHER) === 'Lecture libre', await mode());
    await p.click('#next'); await foot(58); check('it counts', await at() === 58 && (await mode()).includes('1 / 5 pages'), await mode());
    await p.click('#fsBtn'); await p.waitForTimeout(300); check('nothing above the page in full screen', await p.locator('#readMode').isHidden());
    await p.touchscreen.tap(180, 14); await p.waitForTimeout(300);
    const l = await layout(p); check('fits', sound(l) && await p.evaluate(() => document.querySelector('footer').getBoundingClientRect().bottom <= innerHeight + 1), l);
    await goto(300); check('elsewhere: reading freely', await text(p, HERE) === 'Lecture libre' && await text(p, OTHER) === 'Lecture du jour', await mode());
    await p.click('#fsBtn'); await p.waitForTimeout(300); check('the tabs are not there in full screen either', await p.locator('#readMode').isHidden() && await p.locator('#modeTabs').isHidden()); await p.touchscreen.tap(180, 14); await p.waitForTimeout(300); check('and come back with the menus', await p.locator('#modeTabs').isVisible());
    await p.click('#next'); await foot(301); check('the place is kept', await at() === 58);
    await p.click(OTHER); await foot(58); check('and taken up again', (await mode()).includes('1 / 5 pages'), await mode());
    for (const n of [59, 60, 61, 62]) { await p.click('#next'); await foot(n); }
    check('goal reached', (await mode()).includes('Objectif atteint') && (await p.locator('#toast').textContent()).includes('Objectif'), await mode());
    await home(p); await p.click('#hubRead'); await foot(301); check('the free reading has its own place; the goal is reached, the way to the daily reading stays', (await mode()).includes('Objectif atteint') && await text(p, OTHER) === 'Lecture du jour', await mode());
    await home(p); await p.evaluate(() => document.dispatchEvent(new Event('langchange'))); check('kept', (await stored(p, 'prefs')).page === 301 && await at() === 62);
    await context.close();
  },
  async 'five pages read freely reach the goal'() {
    const { page: p, context } = await open({ page: 293, prayerCity: 'paris', weather: false }, { w: 360, h: 740, hour: 10, day: 25 }); // a Friday
    const foot = n => p.waitForFunction(x => document.querySelector('.leaf-foot').textContent === x, String(n)), turn = async (n, b = '#next') => { await p.click(b); await foot(n); };
    const mode = () => text(p, '#readMode'), stay = s => p.clock.runFor(s * 1000), journey = () => stored(p, 'journey'), pages = async () => (await journey()).free?.pages.join() || '', read = async () => (await stored(p, 'log'))?.days['2026-12-25']?.p || 0;
    const hide = on => p.evaluate(x => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => x }); document.dispatchEvent(new Event('visibilitychange')); }, on);
    await p.click('#dailyOpen'); await p.fill('#readFrom', '57'); await p.fill('#readGoal', '10'); await p.click('#readSave');
    await p.locator(`${READ} .edit`).click(); check('said in the programme', (await text(p, '#taskNote')).includes('dès 5 pages, 1 minute') && sound(await layout(p))); await p.waitForTimeout(350); await shot(p, 'free-before'); await p.click('#taskDlg [data-close]');
    await plus(p, 0); await p.click('#surahKahf'); await home(p);
    check('the Friday card', await until(async () => (await text(p, '#homeVerse')).includes('entre les deux vendredis')), await text(p, '#homeVerse'));
    await p.click('#hubRead'); await foot(293); await stay(50); check('not yet a minute', await pages() === '');
    await turn(294); await turn(293, '#prev'); await stay(12); check('a minute in two times', await until(async () => await pages() === '293') && (await mode()).includes('1 / 5 pages') && await text(p, OTHER) === 'Lecture du jour', [await pages(), await mode()]);
    const l = await layout(p); check('it fits', sound(l), l); await shot(p, 'free-count');
    await turn(294); await hide(true); await stay(180); check('the phone asleep: nothing', await pages() === '293', await pages()); await hide(false); await stay(61);
    await turn(295); await stay(61); await turn(296); await stay(61); check('four pages: not yet', await pages() === '293,294,295,296' && await read() === 0 && (await mode()).includes('4 / 5 pages'), [await pages(), await read(), await mode()]);
    await turn(297); await stay(61); check('the fifth: the goal, whatever it is', await until(async () => (await mode()).includes('Objectif atteint')) && (await p.locator('#toast').textContent()).includes('Objectif') && await text(p, OTHER) === 'Lecture du jour' && await read() === 5, [await mode(), await read()]); await shot(p, 'free-done');
    await turn(296, '#prev'); await stay(61); check('the same page again: once', await read() === 5, await read());
    await home(p); check('the home screen says so; the surah goes on', await words(p.locator('#dailyRead')) === 'Lire 10 pages | Demain : page 57 · Ali \'Imran' && await ticked(p, '#dailyRead') && !await ticked(p, '#dailySurah') && (await journey()).reading.at === 57 && (await text(p, '#homeVerse')).includes('vendredis'), await text(p, '#dailyRead')); await shot(p, 'free-home');
    await p.click('#dailyOpen'); check('and the programme', (await words(p.locator(READ))).includes('Grâce à 5 pages lues librement. Demain : page 57') && !await num(p, `${READ} .go`), await words(p.locator(READ))); await shot(p, 'free-programme');
    await p.locator(`${READ} .edit`).click(); check('nothing left to tick', (await text(p, '#taskActs')).includes('Continuer à la page 57') && !(await text(p, '#taskActs')).includes('C’est déjà lu') && (await text(p, '#taskState')).includes('5 pages lues librement'), await text(p, '#taskDlg')); await p.click('#taskDlg [data-close]'); await home(p);
    await p.click('#hubRead'); await foot(296); await turn(297); for (let n = 298; n <= 304; n++) { await turn(n); await stay(61); }
    check('every page counts from then on', await read() === 12, await read());
    await home(p); check('Al-Kahf is read', (await journey()).surahs[0].done && await until(async () => !(await text(p, '#homeVerse')).includes('vendredis')), [(await journey()).surahs, await text(p, '#homeVerse')]);
    await p.click('#dailyRead'); await foot(57); await turn(58); check('the daily reading goes on from its place', (await journey()).reading.at === 58 && await read() === 13 && (await mode()).includes('1 / 10 pages'), [await read(), await mode()]); await home(p);
    await p.clock.setSystemTime(new Date(2026, 11, 26, 9)); await hide(false); check('another day: everything to read', await until(async () => await words(p.locator('#dailyRead')) === 'Lire 10 pages | Page 58 · Ali \'Imran'), await words(p.locator('#dailyRead')));
    await context.close();
  },
  async 'Al-Kahf finished is enough for the day'() {
    const says = { fr: ['Page 91 ', 'Demain : page 91 ', 'objectif du jour atteint', 'Grâce à Al-Kahf.'], en: ['Page 91 ', 'Tomorrow: page 91 ', 'goal of the day reached', 'Thanks to Al-Kahf.'], ar: ['صفحة 91 ', 'غدًا: الصفحة 91 ', 'واكتمل هدف اليوم', 'بقراءة سورة الكهف.'] };
    await Promise.all(Object.entries(says).map(async ([lang, [left, done, goal, read]]) => {
      const { page: p, context } = await open({ page: 200, prayerCity: 'paris', weather: false, lang }, { w: 360, h: 720, hour: 10, day: 25 }), tile = () => text(p, '#dailyRead'), line = () => text(p, '#dailySurah');
      const foot = n => p.waitForFunction(x => document.querySelector('.leaf-foot').textContent === x, String(n)), toast = () => p.locator('#toast').textContent();
      const put = async surahs => { await p.evaluate(([k, v]) => localStorage.setItem(k, v), [`${K}journey-v1`, JSON.stringify({ reading: { set: true, date: '2026-12-25', from: 91, at: 91, goal: 5 }, surahs })]); await p.reload(); await p.waitForSelector('#splash', { state: 'detached' }); };
      const day = { every: 'once', date: '2026-12-25' };
      await put([{ ...day, s: 18, at: 304, done: false }]); check(`${lang}, its last page still to read: not yet`, (await tile()).includes(left) && !await ticked(p, '#dailyRead'), await tile());
      await p.click('#dailySurah'); await foot(304); await p.click('#next'); await foot(305); check(`${lang}, finished: said at once`, await until(async () => (await toast()).includes(goal)), await toast());
      await home(p); check(`${lang}, the home screen: done, the place does not move`, (await tile()).includes(done) && await ticked(p, '#dailyRead') && await ticked(p, '#dailySurah') && !(await tile()).includes(read), [await tile(), await line()]);
      let l = await layout(p); check(`${lang}, home: it fits`, sound(l), l); await shot(p, `enough-home-${lang}`);
      await p.click('#hubRead'); await foot(200); check(`${lang}, in the mushaf: said too, and the way to the daily reading is there`, (await text(p, '#modeState')).includes('✓') && await p.locator(OTHER).isVisible(), await text(p, '#readMode')); await p.click(OTHER); await foot(91); await p.click('#homeBtn'); await foot(200); await home(p);
      await p.click('#dailyOpen'); const plan = await text(p, READ); check(`${lang}, the programme: done, thanks to which surah`, plan.includes(`${read} ${done}`) && await ticked(p, READ) && !await num(p, `${READ} .go`), plan); l = await layout(p); check(`${lang}, programme: it fits`, sound(l), l); await shot(p, `enough-programme-${lang}`);
      await plus(p, 0); l = await layout(p); check(`${lang}, adding a surah says it`, sound(l) && (await text(p, '#readHint')).includes('5'), [l, await text(p, '#readHint')]); await shot(p, `enough-add-${lang}`); await p.click('#readCancel');
      if (lang === 'fr') {
        await p.clock.setSystemTime(new Date(2026, 11, 26, 9)); await home(p); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); check('the day after: everything to read', await until(async () => (await tile()).includes(left) && !await ticked(p, '#dailyRead')), await tile());
        await p.clock.setSystemTime(new Date(2026, 11, 25, 10)); await put([{ ...day, s: 67, at: 562, done: true }]); check('a short surah, finished: not enough', (await tile()).includes(left) && !await ticked(p, '#dailyRead'), await tile());
        // the one of the Friday, in the programme by itself, ticked as read
        await put([]); await p.click('#dailyOpen'); await change(p.locator(SURAH), 'J’ai terminé'); check('ticked as read: the same', (await text(p, READ)).includes(`${read} ${done}`) && await ticked(p, READ), await text(p, READ));
        await p.locator(`${READ} b`).click(); await foot(91); await p.click('#next'); await foot(92); await home(p); check('the daily reading still goes on for whoever wants', (await tile()).includes('Demain : page 92 ') && await ticked(p, '#dailyRead'), await tile());
      }
      await context.close();
    }));
  },
  async 'from one reading to the other, and back'() {
    const names = { fr: ['Lecture libre', 'Lecture du jour'], en: ['Free reading', 'Daily reading'], ar: ['قراءة حرّة', 'قراءة اليوم'] };
    await Promise.all([['fr', 384, 832], ['fr', 320, 568], ['fr', 360, 740], ['en', 360, 740], ['ar', 360, 740]].map(async ([lang, w, h]) => {
      const { page: p, context } = await open({ page: 50, verseMarks: ['18:10'], prayerCity: 'paris', weather: false, lang }, { w, h, hour: 10, day: 25, ...(lang === 'en' && { android: { display: 'granted', exact: 'granted' } }) }), at = `${lang} ${w}`, [free, daily] = names[lang];
      // in English, the button of the Android phone in place of the arrow
      const goBack = () => (lang === 'en' ? p.evaluate(() => Capacitor.fromNative({ callbackId: phone.listeners['App:backButton'], pluginId: 'App', methodName: 'addListener', success: true, save: true, data: { canGoBack: false } })) : p.click('#homeBtn'));
      await p.evaluate(([k, v]) => localStorage.setItem(k, v), [`${K}journey-v1`, JSON.stringify({ reading: { set: true, date: '2026-12-25', from: 91, at: 91, goal: 5 }, surahs: [] })]); await p.reload(); await p.waitForSelector('#splash', { state: 'detached' });
      const foot = n => p.waitForFunction(x => document.querySelector('.leaf-foot')?.textContent === x, String(n)), turn = async n => { await p.click('#next'); await foot(n); };
      const is = async (n, name, button) => { await foot(n); return await screen(p) === 'read' && await text(p, HERE) === name && await text(p, OTHER) === button; }, seen = () => text(p, '#readMode');
      await p.click('#hubRead'); check(`${at}: the page where the reader stopped, not the marked verse`, await is(50, free, daily), await seen()); await turn(51); await turn(52);
      await p.click(OTHER); check(`${at}: to the daily reading`, await is(91, daily, free), await seen()); let l = await layout(p); check(`${at}: it fits`, sound(l) && await whole(p) && (await text(p, '#modeState')).startsWith('0 / 5'), [l, await seen()]); await shot(p, `swap-daily-${lang}-${w}`);
      await goBack(); check(`${at}: back to the page read freely, not to the home screen`, await is(52, free, daily), await seen()); l = await layout(p); check(`${at}: it fits too`, sound(l), l); await shot(p, `swap-free-${lang}-${w}`);
      await goBack(); check(`${at}: then to the home screen`, await until(async () => await screen(p) === 'home'));
      if (lang === 'en') { const out = () => p.evaluate(() => phone.calls.some(c => c[1] === 'exitApp')); check('not out of the app yet', !await out()); await goBack(); check('once more: out of the app', await until(out)); }
      await p.click('#hubRead'); check(`${at}: opened again, the same page`, await is(52, free, daily), await seen());
      if (w !== 384) {
        // the goal reached: the button stays, on the longest line
        await p.evaluate(([k, v]) => localStorage.setItem(k, v), [`${K}journey-v1`, JSON.stringify({ reading: { set: true, date: '2026-12-25', from: 91, at: 96, goal: 5 }, surahs: [] })]); await p.reload(); await p.waitForSelector('#splash', { state: 'detached' });
        await p.click('#hubRead'); check(`${at}: the goal reached, the button is still there`, await is(52, free, daily) && (await seen()).includes('✓'), await seen()); l = await layout(p); check(`${at}: and it fits`, sound(l) && await whole(p), l); await shot(p, `swap-reached-${lang}-${w}`);
        await p.click(OTHER); check(`${at}: to read further`, await is(96, daily, free), await seen()); return context.close();
      }
      await turn(53); await p.click(OTHER); await is(91, daily, free); await turn(92); await p.click(OTHER); check('the button leads back to the free reading too', await is(53, free, daily), await seen());
      await p.click('#homeBtn'); check('there and back: then out', await screen(p) === 'home'); check('each has kept its place', (await stored(p, 'prefs')).page === 53 && (await stored(p, 'journey')).reading.at === 92);
      // from the programme
      await p.click('#dailyRead'); check('opened from the programme: the way to the free reading is there', await is(92, daily, free), await seen()); await p.click(OTHER); await is(53, free, daily); await p.click('#homeBtn'); check('back: to the daily reading', await is(92, daily, free), await seen()); await p.click('#homeBtn'); check('then home', await screen(p) === 'home');
      await p.click('#dailySurah'); await foot(293); check('a surah of the programme: the same', await is(293, 'Al-Kahf', free), await seen()); await p.click(OTHER); check('and back to it', await is(53, free, 'Al-Kahf'), await seen()); await p.click(OTHER); check('by the button', await is(293, 'Al-Kahf', free), await seen()); await p.click('#homeBtn'); check('home', await screen(p) === 'home');
      // elsewhere in the mushaf from the daily reading: reading freely, back leads out
      await p.click('#hubRead'); await foot(53); await p.click(OTHER); await foot(92); await p.evaluate(() => { location.hash = '#page-300'; }); check('elsewhere: reading freely', await is(300, free, daily), await seen()); await p.click('#homeBtn'); check('and back leads out', await screen(p) === 'home');
      // the marked verse: in the list opened from the title
      await p.click('#hubRead'); await foot(300); await p.click('#navBtn'); await p.click('[data-tab=marks]'); await p.locator('#navList .item').first().click(); check('the marked verse is in the list', await is(294, free, daily), await seen());
      // the goal reached: the longest line
      await p.click(OTHER); await foot(92); for (const n of [93, 94, 95, 96]) await turn(n); await p.click(OTHER); check('the goal reached, in words, in the free reading too', await is(294, free, daily) && await text(p, '#modeState') === '✓ Objectif atteint' && await whole(p), await seen()); await shot(p, 'swap-reached-fr-384'); await p.click(OTHER); await foot(96); check('the goal reached: still readable', (await seen()).includes('Objectif atteint') && await text(p, OTHER) === 'Lecture libre', await seen()); l = await layout(p); check('it fits once more', sound(l), l); await shot(p, 'swap-done');
      await context.close();
    }));
  },
  async 'six pages read freely, with and without a programme'() {
    await Promise.all([false, true].map(async set => {
      const { page: p, context } = await open({ page: 200, prayerCity: 'paris', weather: false }, { w: 360, h: 720, hour: 10, day: 24 }), at = set ? 'page 100 chosen' : 'nothing chosen', tile = () => text(p, '#dailyRead'), name = set ? 'six-set' : 'six-none';
      if (set) { await p.click('#dailyOpen'); await p.fill('#readFrom', '100'); await p.fill('#readGoal', '5'); await p.click('#readSave'); await home(p); }
      check(`${at}: before`, (await tile()).includes(set ? 'Lire 5 pages' : 'Choisir ma lecture') && !await ticked(p, '#dailyRead'), await tile());
      await p.click('#hubRead');
      for (let n = 200; n <= 205; n++) {
        if (n > 200) await p.click('#next');
        await p.waitForFunction(x => document.querySelector('.leaf-foot').textContent === x, String(n)); await p.clock.runFor(61000);
        if (n === 204) check(`${at}: said at the fifth`, await until(async () => (await p.locator('#toast').textContent()).includes(set ? 'Objectif de lecture atteint' : '5 pages lues librement')), await p.locator('#toast').textContent());
      }
      await home(p); check(`${at}: the home screen`, (await tile()).includes(set ? 'Demain : page 100' : 'Lecture libre') && (await tile()).includes(set ? 'Lire 5 pages' : '6 pages lues') && await ticked(p, '#dailyRead'), await tile());
      const l = await layout(p); check(`${at}: fits`, sound(l), l); await shot(p, `${name}-home`);
      await p.click('#dailyOpen'); check(`${at}: the programme`, (await text(p, READ)).includes(set ? 'Grâce à 6 pages lues librement. Demain : page 100' : '6 pages lues') && await ticked(p, READ) && await p.locator('#readForm').isVisible() === !set && await num(p, `${READ} .edit`) === +set, await text(p, READ)); await shot(p, `${name}-programme`);
      check(`${at}: the summary`, (await stored(p, 'log'))?.days['2026-12-24']?.p === 6, await stored(p, 'log')); await home(p);
      await p.clock.setSystemTime(new Date(2026, 11, 26, 9)); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      check(`${at}: another day`, await until(async () => (await tile()).includes(set ? 'Page 100' : 'Choisir ma lecture') && !await ticked(p, '#dailyRead')), await tile());
      await context.close();
    }));
  },
  async 'days in a row and summaries'() {
    const { page: p, context } = await open({}, { hour: 10, day: 30 }), day = async () => (await stored(p, 'log'))?.days['2026-12-30'];
    const book = () => p.evaluate(() => [document.querySelector('#pcN').textContent, document.querySelector('#pcStreak use').getAttribute('href')].join(' ')), summary = async () => { await p.click('#dailyOpen'); await p.click('#todayStreak'); };
    check('no book in the programme', !await p.locator('.daily .streak').isVisible() && !await num(p, '.daily-head svg')); await summary();
    check('book closed at first', await book() === '0 #i-shut', await book());
    check('nothing yet, said kindly', (await text(p, '#pcSay')).includes('s’ouvre') && (await text(p, '#pcCharts')).includes('apparaîtront ici') && await p.locator('#pcPause').isHidden(), await text(p, '#parcours'));
    await p.click('#backBtn'); check('back to the programme', await screen(p) === 'today'); await home(p);
    // the daily reading: pages turned, back and forth
    await p.click('#dailyOpen'); await p.fill('#readFrom', '57'); await p.fill('#readGoal', '5'); await p.click('#readSave');
    await p.click(`${READ} .go`); await p.waitForFunction(() => document.querySelector('.leaf-foot').textContent === '57');
    const turn = async (b, n) => { await p.click(b); await p.waitForFunction(x => document.querySelector('.leaf-foot').textContent === x, String(n)); };
    await turn('#next', 58); await turn('#next', 59); await turn('#prev', 58); await turn('#next', 59);
    check('two pages, each once', (await day())?.p === 2, await day());
    await home(p);
    await shot(p, 'streak-home');
    await summary(); check('book open, with the number', await book() === '1 #i-open', await book()); await home(p);
    // pages turned quickly, read freely: nothing
    await p.click('#hubRead'); await p.click('#next'); await p.waitForTimeout(200); await home(p);
    check('free reading not counted', (await day()).p === 2, await day());
    await p.click('#dailyOpen'); await change(p.locator(READ), 'C’est déjà lu');
    check('read elsewhere', (await day()).p === 5, await day());
    // a surah beside
    await plus(p, 0); await p.selectOption('#readBy', 'surah'); await p.selectOption('#readSurah', '18'); await p.locator('#readSurah').dispatchEvent('change'); await p.click('#readSave');
    await change(p.locator(SURAH), 'J’ai terminé');
    check('a whole surah', (await day()).p === 17, await day());
    // verses: known, taken back, known again
    await passage(p); await p.selectOption('#mS', '112'); await p.fill('#mA', '1'); await p.fill('#mB', '4'); await p.click('#addForm .primary');
    const verse = n => p.click(`#knowChips button:nth-child(${n})`), shut = async () => { await p.click('#knowDlg [data-close]'); await until(() => p.locator('#knowDlg').isHidden()); };
    await change(p.locator(MEMO), 'J’ai appris'); await verse(1); await verse(2); await verse(1); // known, then hesitant
    check('a verse taken back', (await day()).v === 1, await day());
    await verse(1); await verse(1); await verse(3); await verse(4); await verse(4);
    check('the last one may still be changed', (await day()).v === 3 && (await text(p, '#knowCount')).includes('1 hésitant') && !(await text(p, '#goalMsg')), [await day(), await text(p, '#knowCount')]);
    await verse(4); await verse(4); await shut();
    check('all known, one by one: acquired when the window closes', await until(async () => (await text(p, '#goalMsg')).includes('prochaine révision')) && await words(p.locator(MEMO)) === 'Mémorisation | À jour' && (await day()).v === 4, [await day(), await text(p, '#dayList')]);
    await p.click('#nextDlg [data-close]'); await until(() => p.locator('#nextDlg').isHidden());
    await p.click('#goalMsg button'); await change(p.locator(MEMO), 'J’ai appris'); await verse(4); await verse(4); check('taken back', (await day()).v === 3, await day());
    await p.click('#knowAll'); await p.click('#nextDlg [data-close]'); await until(() => p.locator('#nextDlg').isHidden()); check('passage known', (await day()).v === 4, await day());
    await p.click('#goalMsg button');
    check('undone', (await day()).v === 3, await day());
    await p.locator('#todayStreak').scrollIntoViewIfNeeded(); await shot(p, 'streak-today');
    await p.click('#todayStreak');
    await p.waitForTimeout(300); await shot(p, 'streak-lit');
    check('its own screen', await screen(p) === 'parcours' && await text(p, '#pcP') === '17' && await text(p, '#pcV') === '3' && await text(p, '#pcOn') === '1', await text(p, '#parcours'));
    check('a chart for each measure', await num(p, '.pc-chart') === 2 && await num(p, '.pc-chart.p .pc-col') === 7);
    await p.click('.pc-chart.p .pc-col:nth-of-type(3)');
    check('a touch says how much', (await text(p, '.pc-chart.p figcaption span')).endsWith(': 17'), await text(p, '.pc-chart.p figcaption'));
    await p.click('[data-unit=year]'); check('year', await num(p, '.pc-chart.p .pc-col') === 12 && await text(p, '#pcWhen') === '2026' && await text(p, '#pcP') === '17');
    await p.click('#backBtn'); check('back where it was opened', await screen(p) === 'today');
    await context.close();
  },
  async 'days in a row paused, months of readings'() {
    const { page: p, context } = await open({}, { hour: 10, day: 30 });
    const days = {};
    for (let i = 1; i < 200; i++) if (i !== 4 && i !== 60 && i !== 61) days[new Date(Date.UTC(2026, 11, 30 - i)).toISOString().slice(0, 10)] = { p: 1 + i * 7 % 6, ...(i % 3 ? { v: 1 + i % 5 } : {}) };
    await p.evaluate(([k, x]) => localStorage.setItem(k, JSON.stringify(x)), [K + 'log-v1', { days, pause: '' }]);
    await p.reload(); await p.waitForSelector('.leaf', { state: 'attached' });
    await p.click('#dailyOpen'); await p.click('#todayStreak');
    check('kept, still to do today', await until(async () => await text(p, '#pcN') === '58') && await p.getAttribute('#pcStreak', 'data-done') === 'false', await text(p, '#pcN'));
    check('longest', (await text(p, '#pcBest')).includes('138'), await text(p, '#pcBest'));
    await shot(p, 'parcours-week');
    await p.click('#pcPause');
    check('paused', (await stored(p, 'log')).pause === '2026-12-30' && (await text(p, '#pcSay')).startsWith('En pause') && await text(p, '#pcN') === '58', await text(p, '#pcStreak'));
    await p.click('#pcPause'); check('goes on', (await stored(p, 'log')).pause === '' && await text(p, '#pcPause') === 'Mettre en pause');
    await p.click('[data-unit=month]'); check('days of the month', await num(p, '.pc-chart.p .pc-col') === 31);
    await shot(p, 'parcours-month');
    await p.click('#pcPrev'); check('month before', await text(p, '#pcWhen') === 'Novembre 2026' && await num(p, '.pc-chart.p .pc-col') === 30, await text(p, '#pcWhen'));
    await p.click('#pcNext'); check('nothing after today', await p.isDisabled('#pcNext'));
    await p.click('[data-unit=year]'); check('nothing before the first day', await p.isDisabled('#pcPrev'));
    await p.locator('#pcCharts').scrollIntoViewIfNeeded(); await shot(p, 'parcours-year');
    await context.close();
  },
  async 'memorisation, a share each day'() {
    const { page: p, context } = await open({ prayerCity: 'paris' }, { w: 360, h: 760, hour: 10, day: 30 });
    const tile = () => words(p.locator('#dailyMemo')), part = q => p.$eval(`${q} .tick`, x => x.style.getPropertyValue('--part')), goal = i => p.locator(MEMO).nth(i), said = i => words(goal(i));
    const total = async i => { await goal(i).locator('.edit').click(); const x = await text(p, '#taskState'); await p.click('#taskDlg [data-close]'); return x; };
    const mark = async (i, ...verses) => { await change(goal(i), 'J’ai appris'); for (const n of verses) await p.click(`#knowChips button:nth-child(${n})`); await p.click('#knowDlg [data-close]'); await until(() => p.locator('#knowDlg').isHidden()); };
    const on = async (d, lang) => { await p.clock.setSystemTime(new Date(2026, 11, d, 10, 0)); if (lang) await p.evaluate(([k, l]) => localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), lang: l })), [K + 'prefs-v1', lang]); await p.reload(); await p.waitForSelector('.leaf', { state: 'attached' }); await until(async () => await text(p, '#dailyMemo')); };
    const add = async (fill, by) => { await passage(p); await fill(); await p.fill('#mBy', by); };
    await p.click('#dailyOpen');
    await add(async () => { await p.selectOption('#mU', 'verses'); await p.selectOption('#mS', '3'); await p.fill('#mA', '190'); await p.fill('#mB', '200'); }, '2027-01-06');
    check('the pace is said when the date is chosen', await text(p, '#mSum') === '2 versets par jour', await text(p, '#mSum')); await p.click('#addForm .primary');
    check('what to learn today', await said(0) === 'Mémoriser 2 versets | Ali \'Imran · versets 190 et 191 | Commencer' && await total(0) === '0 verset acquis sur 11 · objectif le 6 janvier', [await said(0), await total(0)]);
    await goal(0).scrollIntoViewIfNeeded(); await shot(p, 'share-today'); await home(p);
    check('home: the same', await tile() === 'Mémoriser 2 versets | Ali \'Imran · versets 190 et 191' && await part('#dailyMemo') === '0%', await tile()); await shot(p, 'share-home');
    await p.click('#dailyMemo'); check('a touch: the session', await until(async () => await p.locator('#memoBar').isVisible() && (await text(p, '#memoSub')).includes('0/11')), await text(p, '#memoPick')); await p.keyboard.press('Escape'); check('and back home', await until(async () => await screen(p) === 'home'), await screen(p));
    await p.click('#dailyOpen'); await mark(0, 1);
    check('half of it', await said(0) === 'Mémoriser 2 versets | Ali \'Imran · versets 190 et 191 · 1 sur 2 | Continuer' && await part(MEMO) === '50%', await said(0));
    await on(30); check('kept when the app is opened again', await tile() === 'Mémoriser 2 versets | Ali \'Imran · versets 190 et 191 | 1 sur 2' && await part('#dailyMemo') === '50%', await tile());
    await p.click('#dailyOpen'); await mark(0, 2);
    check('done, and what comes tomorrow', await said(0) === 'Mémoriser 2 versets | Ali \'Imran · Demain : versets 192 et 193' && await ticked(p, MEMO), await said(0)); await goal(0).locator('.edit').click(); check('one may go further', (await text(p, '#taskActs')).startsWith('Prendre de l’avance'), await text(p, '#taskActs')); await p.click('#taskDlg [data-close]');
    await goal(0).scrollIntoViewIfNeeded(); await shot(p, 'share-done'); await home(p); check('home: done, and what comes tomorrow', await tile() === 'Mémoriser 2 versets | Ali \'Imran · Demain : versets 192 et 193' && await ticked(p, '#dailyMemo'), await tile()); await shot(p, 'share-home-done');
    // the day after, then two days missed
    await on(31); check('the next day, the next verses', await tile() === 'Mémoriser 2 versets | Ali \'Imran · versets 192 et 193', await tile());
    await p.click('#dailyOpen'); await mark(0, 3, 4, 5, 6, 7); check('ahead: less tomorrow', (await said(0)).endsWith('Demain : verset 197') && (await total(0)).includes('7 versets acquis sur 11'), await said(0));
    await on(31 + 4); check('days missed: what is left is spread again', await tile() === 'Mémoriser 2 versets | Ali \'Imran · versets 197 et 198', await tile());
    // after the date: no more at once
    await on(31 + 9); await p.click('#dailyOpen'); check('date gone by: said, and still a small share', (await total(0)).includes('objectif le 6 janvier · 3 jours de retard') && (await said(0)).startsWith('Mémoriser 1 verset | Ali \'Imran · verset 197 |'), [await said(0), await total(0)]);
    await shot(p, 'share-late');
    // two pages in a week: a page every few days; beside the verses, only what is for today is counted
    await add(async () => { await p.selectOption('#mU', 'page'); await p.fill('#mP', '582'); await p.locator('#mP').blur(); await p.fill('#mQ', '583'); }, '2027-01-16');
    check('pages: the pace', await text(p, '#mSum') === 'Pages 582 à 583 · 2 pages · 1 page tous les 4 jours', await text(p, '#mSum')); await p.click('#addForm .primary');
    check('a page under way', (await said(1)).startsWith('Mémoriser 1 page | Pages 582 à 583 · page 582 · 1 page tous les 4 jours |'), await said(1)); await home(p); const other = () => words(p.locator('#dailyMemo2')); check('home: a line each', await tile() === 'Mémoriser 1 verset | Ali \'Imran · verset 197' && await other() === 'Mémoriser 1 page | Pages 582 à 583 · page 582 · 1 page tous les 4 jours', [await tile(), await other()]); await p.click('#dailyOpen');
    await mark(0, 8); await home(p); check('only the page is left', await ticked(p, '#dailyMemo') && !await ticked(p, '#dailyMemo2') && (await tile()).startsWith('Mémoriser 1 verset | Ali \'Imran · '), await tile());
    await p.click('#dailyOpen'); await mark(1, 1); check('the page after', (await said(1)).includes('Ensuite : page 583') && await ticked(p, MEMO), await said(1)); await home(p); check('home: all of it done', await ticked(p, '#dailyMemo') && await ticked(p, '#dailyMemo2') && (await other()).endsWith('Ensuite : page 583'), [await tile(), await other()]); await p.click('#dailyOpen');
    // acquired, then to be reviewed the day after
    await change(goal(0), 'J’ai appris'); await p.click('#knowAll'); await p.click('#nextDlg [data-close]'); await until(() => p.locator('#nextDlg').isHidden()); const kept = Object.values((await stored(p, 'hifz')).items).find(x => x.s === 3);
    check('acquired: nothing left of the days', kept.lvl === 1 && !('had' in kept) && !('on' in kept) && !('ok' in kept), kept);
    await on(31 + 10); await p.click('#dailyOpen'); check('its review, whole', (await words(p.locator('#dayList'))).includes('Réviser 11 versets | Ali \'Imran · versets 190 à 200 |'), await words(p.locator('#dayList')));
    // a passage kept by an older version, without the days
    await p.evaluate(k => localStorage.setItem(k, JSON.stringify({ items: { '3-190-200': { s: 3, a: 190, b: 200, lvl: 0, last: '', n: 0, due: '2027-01-10', by: '2027-01-14', ok: [190, 191, 193], hes: [192] } } })), K + 'hifz-v1');
    await on(31 + 10); check('saved by an older version', await tile() === 'Mémoriser 2 versets | Ali \'Imran · versets 192 et 194', await tile());
    for (const [lang, now] of [['en', 'Memorise 2 verses | Ali \'Imran · verses 192 and 194'], ['ar', 'حفظ آيتين | آل عمران · الآيات 192 و194']]) { await on(31 + 10, lang); check(`in ${lang}`, await tile() === now, await tile()); await p.click('#dailyOpen'); await goal(0).scrollIntoViewIfNeeded(); const l = await layout(p); check(`${lang}: fits`, sound(l), l); await shot(p, `share-${lang}`); }
    await context.close();
  },
  // the author's own case: the home screen added up two passages and named one (« Mémoriser 7 versets, Qaf, 5 sur 7 »), and opened a third thing
  async 'several passages, a line each'() {
    const date = '2027-01-01', put = { lvl: 0, last: '', n: 0, due: date, hes: [] }, qaf = { ...put, s: 50, a: 1, b: 5, by: '2027-01-03', ok: [] }, imran = { ...put, s: 3, a: 190, b: 200, by: '2027-01-08', ok: [190, 191, 192, 193, 194], on: date, had: [] };
    const two = { '50-1-5': qaf, '3-190-200': imran }, four = { ...two, '112-1-4': { ...put, s: 112, a: 1, b: 4, lvl: 1, n: 1, last: '2026-12-31' }, 'juz-30': { ...put, u: 'juz', i: 30, by: '2027-01-23', ok: [] } };
    const reading = { set: true, date, from: 91, at: 96, goal: 5 }, kahf = { s: 18, every: 'friday', date, at: 304, done: true };
    await Promise.all([['fr', 320, 568], ['fr', 384, 832], ['fr', 480, 1060], ['en', 360, 740], ['ar', 360, 740]].map(async ([lang, w, h]) => {
      const { page: p, context } = await open({ page: 50, prayerCity: 'paris', weather: false, lang }, { w, h, hour: 10, day: 32 }), at = `${lang} ${w}`;
      const rows = () => p.locator('.daily .todo:not([hidden])').evaluateAll(all => all.map(x => x.id).join()), line = i => words(p.locator(`#dailyMemo${i || ''}`));
      const set = async (items, surahs = [kahf]) => { await p.evaluate(([k, j, i]) => { localStorage.setItem(k + 'journey-v1', j); localStorage.setItem(k + 'hifz-v1', i); }, [K, JSON.stringify({ reading, surahs, noKahf: !surahs.length }), JSON.stringify({ items })]); await p.reload(); await p.waitForSelector('#splash', { state: 'detached' }); await until(async () => await text(p, '#dailyMemo')); await p.waitForTimeout(300); };
      const fits = async name => { const l = await layout(p), more = () => p.evaluate(() => { const n = document.querySelector('#home'); return n.scrollHeight - n.clientHeight; }); check(`${at}, ${name}: it fits, nothing to scroll`, sound(l) && await until(async () => await more() <= 1), [l, await more()]); await shot(p, `lines-${name}-${lang}-${w}`); };
      await set(two); await fits('two');
      if (lang === 'fr') check(`${at}: each passage with its own verses`, await line() === 'Mémoriser 2 versets | Qaf · versets 1 et 2' && await line(2) === 'Mémoriser 5 versets | Ali \'Imran · Demain : verset 195' && !await ticked(p, '#dailyMemo') && await ticked(p, '#dailyMemo2'), [await line(), await line(2)]);
      const home_ = [await line(), await line(2)]; await p.click('#dailyOpen');
      check(`${at}: the same words in the programme`, (await words(p.locator(MEMO).first())).startsWith(home_[0]) && await words(p.locator(MEMO).nth(1)) === home_[1], [home_, await words(p.locator('#dayList'))]); await home(p);
      await p.click('#dailyMemo'); await until(() => p.locator('#memoBar').isVisible()); await p.waitForTimeout(400);
      const day = { fr: 'Aujourd’hui : versets 1 et 2', en: 'Today: verses 1 and 2', ar: 'اليوم: الآيات 1 و2' }[lang]; check(`${at}: the session says the verses of the line`, await text(p, '#memoDay') === day && (await text(p, '#memoTitle')).includes('50:1–5'), await text(p, '#memoPick'));
      check(`${at}: the name of the surah is whole`, await p.evaluate(() => document.querySelector('#leafWrap').scrollTop) === 0);
      const l = await layout(p); check(`${at}: the session fits`, sound(l), l); await shot(p, `lines-session-${lang}-${w}`);
      if (w === 384) {
        await p.click('#memoKnow'); for (const n of [1, 2]) await p.click(`#knowChips button:nth-child(${n})`); await p.click('#knowDlg [data-close]'); await until(() => p.locator('#knowDlg').isHidden());
        check('learned: what comes tomorrow', await text(p, '#memoDay') === 'Demain : versets 3 et 4' && (await text(p, '#memoSub')).endsWith('2/5 acquis'), await text(p, '#memoPick')); await shot(p, 'lines-session-done'); await p.keyboard.press('Escape'); await until(async () => await screen(p) === 'home');
        check('home: both done', await line() === 'Mémoriser 2 versets | Qaf · Demain : versets 3 et 4' && await ticked(p, '#dailyMemo') && await ticked(p, '#dailyMemo2'), await line()); await fits('done');
        await p.click('#dailyMemo2'); check('done: the programme', await screen(p) === 'today'); await home(p);
      }
      // more than there is room for: the next one, and how many others
      await set(four); await fits('four'); check(`${at}: four lines at most`, await rows() === 'dailyRead,dailySurah,dailyMemo,dailyMemo2', await rows());
      if (lang === 'fr') check(`${at}: the others are counted, not added up`, await line() === 'Réviser 4 versets | Al-Ikhlas · versets 1 à 4' && await line(2) === '3 autres passages | Qaf, Ali \'Imran, Juz’ 30 | 1 sur 3', [await line(), await line(2)]);
      if (w === 384) { await p.click('#dailyMemo2'); check('the others: the programme', await screen(p) === 'today' && await num(p, MEMO) === 4); await home(p); }
      await set(four, []); await fits('four-alone'); check(`${at}: without a surah, three passages`, await rows() === 'dailyRead,dailyMemo,dailyMemo2,dailyMemo3', await rows());
      await set(Object.fromEntries(Object.entries(four).filter(([k]) => k !== 'juz-30').map(([k, r]) => [k, r.by ? { ...r, on: date, had: [], ok: [r.a, r.a + 1] } : { ...r, on: date, had: [], ok: [1, 2, 3, 4] }])));
      await fits('all-done'); if (lang === 'fr') check(`${at}: all done: one line`, await line() === '3 passages | Al-Ikhlas, Qaf, Ali \'Imran' && await ticked(p, '#dailyMemo') && await rows() === 'dailyRead,dailySurah,dailyMemo', [await line(), await rows()]);
      await context.close();
    }));
  },
  async 'the programme of the day, line by line'() {
    const date = '2026-12-25', learning = { s: 50, a: 1, b: 45, lvl: 0, last: '', n: 0, due: date, by: '2027-01-08', ok: [1], hes: [], on: date, had: [] }, review = { s: 112, a: 1, b: 4, lvl: 1, last: '2026-12-24', n: 1, due: date };
    const reading = { set: true, date, from: 96, at: 98, goal: 5 }, kahf = { s: 18, every: 'friday', date, at: 296, done: false }, later = { s: 67, every: 'friday', date: '2026-12-24', at: 562, done: false };
    await Promise.all([['fr', 320, 568], ['fr', 384, 832], ['en', 360, 740], ['ar', 360, 740, true]].map(async ([lang, w, h, dark]) => {
      const { page: p, context } = await open({ page: 50, prayerCity: 'paris', weather: false, lang, theme: dark ? 'dark' : 'light' }, { w, h, hour: 10, day: 25, dark }), at = `${lang} ${w}`;
      const put = async (journey, items) => { await p.evaluate(([k, j, i]) => { localStorage.setItem(k + 'journey-v1', j); localStorage.setItem(k + 'hifz-v1', i); }, [K, JSON.stringify(journey), JSON.stringify({ items })]); await p.reload(); await p.waitForSelector('#splash', { state: 'detached' }); await until(async () => await text(p, '#dailyRead')); };
      const fits = async name => { const l = await layout(p); check(`${at}, ${name}: it fits`, sound(l), l); await p.waitForTimeout(350); await shot(p, `plan-${name.replaceAll(' ', '-')}-${lang}-${w}`); };
      const room = () => p.evaluate(() => { const n = document.querySelector('#home'); return n.scrollHeight - n.clientHeight; });
      await put({ reading, surahs: [kahf] }, { '50-1-45': learning, '112-1-4': review });
      await fits('home'); check(`${at}: nothing to scroll`, await until(async () => await room() <= 1), await room());
      if (lang === 'fr') {
        check(`${at}: what to do, one line each`, [await words(p.locator('#dailyRead')), await words(p.locator('#dailySurah')), await words(p.locator('#dailyMemo')), await words(p.locator('#dailyMemo2'))].join(' / ') === 'Lire 5 pages | Page 98 · An-Nisa | 2 sur 5 / Lire Al-Kahf | 12 pages · chaque vendredi | 3 sur 12 / Réviser 4 versets | Al-Ikhlas · versets 1 à 4 / Mémoriser 3 versets | Qaf · versets 1 à 3 | 1 sur 3', await words(p.locator('section.daily')));
        check(`${at}: the circle fills up`, await p.$eval('#dailyRead .tick', x => x.style.getPropertyValue('--part')) === '40%' && !await p.locator('#dailyRead .tick').getAttribute('role'));
        await p.click('#dailyMemo2'); check(`${at}: a touch opens the passage of the line`, await until(async () => await p.locator('#memoBar').isVisible() && (await text(p, '#memoTitle')).startsWith('Qaf')), await text(p, '#memoPick')); await p.keyboard.press('Escape'); await until(async () => await screen(p) === 'home'); await p.click('#dailyOpen');
      } else await p.click('#dailyOpen');
      check(`${at}: a line for each thing, in the same order`, await p.locator('#dayList > *').evaluateAll(all => all.map(x => x.dataset.kind).join()) === 'read,surah,memo,memo'); await fits('programme');
      // everything that could be done before is behind « Modifier »
      const panel = async (line, name) => { await p.locator(line).last().locator('.edit').click(); await fits(name); const x = [await text(p, '#taskTitle'), await words(p.locator('#taskActs')), await p.locator('#taskWhen').isVisible()]; await p.click('#taskDlg [data-close]'); await until(() => p.locator('#taskDlg').isHidden()); return x; };
      const [a, b, c] = [await panel(READ, 'panel reading'), await panel(SURAH, 'panel surah'), await panel(MEMO, 'panel passage')];
      await p.click('#dayAdd'); await fits('panel add'); await p.click('#taskDlg [data-close]');
      if (lang !== 'fr') return context.close();
      check(`${at}: the reading`, a[0] === 'Lecture du jour' && ['Changer ma lecture', 'C’est déjà lu', 'Retirer du programme'].every(x => a[1].includes(x)) && !a[2], a);
      check(`${at}: a surah, and when`, b[0] === 'Al-Kahf' && ['J’ai terminé', 'Retirer du programme'].every(x => b[1].includes(x)) && b[2], b);
      check(`${at}: a passage`, c[0].startsWith('Qaf ') && ['J’ai appris', 'Changer le passage ou la date', 'Retirer du programme'].every(x => c[1].includes(x)) && !c[2], c);
      if (w !== 384) return context.close();
      await change(p.locator(MEMO).last(), 'Changer le passage'); check('the passage can be changed', await p.locator('#addDlg').isVisible() && await p.inputValue('#mS') === '50'); await p.click('#addDlg [data-close]');
      await p.locator(MEMO).last().locator('.edit').click(); await act(p, 'Retirer du programme'); check('asked twice before it is taken out', (await text(p, '#taskActs')).includes('Confirmer') && Object.keys((await stored(p, 'hifz')).items).length === 2); await act(p, 'Confirmer'); check('taken out', Object.keys((await stored(p, 'hifz')).items).join() === '112-1-4' && await num(p, MEMO) === 1);
      await home(p); check('only a review: said so, and a touch opens it', await words(p.locator('#dailyMemo')) === 'Réviser 4 versets | Al-Ikhlas · versets 1 à 4', await words(p.locator('#dailyMemo'))); await p.click('#dailyMemo'); check('its session', await until(() => p.locator('#memoBar').isVisible()));
      // everything done: the home screen only ticks, and says where the reading goes on
      await put({ reading, surahs: [{ ...kahf, at: 304, done: true }] }, { '50-1-45': { ...learning, ok: [1, 2, 3, 4] } });
      check('all done', await words(p.locator('section.daily')) === 'Mon programme du jour | Lire 5 pages | Demain : page 98 · An-Nisa | Lire Al-Kahf | Mémoriser 4 versets | Qaf · Demain : versets 5 à 7' && (await Promise.all(['#dailyRead', '#dailySurah', '#dailyMemo'].map(x => ticked(p, x)))).every(Boolean), await words(p.locator('section.daily'))); await fits('home done');
      check('read aloud as done', await p.locator('#dailyRead .tick').getAttribute('aria-label') === 'Fait' && await p.locator('#dailyRead .tick').getAttribute('role') === 'img');
      await p.click('#dailyOpen'); check('the programme says why', (await text(p, READ)).includes('Grâce à Al-Kahf. Demain : page 98 · An-Nisa') && !await num(p, '#dayList .go'), await text(p, '#dayList')); await fits('programme done');
      // a surah of another day is not in what there is to do today
      await put({ reading: null, surahs: [later], noKahf: true }, {}); await p.clock.setSystemTime(new Date(2026, 11, 24, 10)); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      check('nothing chosen: what there is to choose', await until(async () => await words(p.locator('section.daily')) === 'Mon programme du jour | Choisir ma lecture | Choisir un passage à mémoriser'), await words(p.locator('section.daily'))); await fits('home empty');
      await p.click('#dailyMemo'); check('the passage is asked at once', await p.locator('#addDlg').isVisible() && await screen(p) === 'today'); await p.click('#addDlg [data-close]');
      check('the surah of Friday, at the end', (await words(p.locator(SURAH))).startsWith('Lire Al-Mulk | À lire vendredi') && !await num(p, `${SURAH} .go`) && await p.locator('#dayList > *').evaluateAll(all => all.at(-1).dataset.kind) === 'surah', await text(p, '#dayList'));
      await context.close();
    }));
  },
  async 'daily reading and memorisation'() {
    const { page: p, context } = await open({});
    await p.click('#dailyOpen');
    check('asks what to read', (await text(p, '#readForm')).includes('Que souhaitez-vous lire'));
    await p.fill('#readFrom', '57'); await p.fill('#readGoal', '5'); await p.click('#readSave');
    check('reading set', await words(p.locator(READ)) === 'Lire 5 pages | Page 57 · Ali \'Imran | Commencer', await words(p.locator(READ)));
    await passage(p); await p.selectOption('#mS', '112'); await p.fill('#mA', '1'); await p.fill('#mB', '4'); await p.click('#addForm .primary');
    await change(p.locator(MEMO), 'J’ai appris'); await p.click('#knowChips button:first-child'); await p.click('#knowDlg [data-close]'); await until(() => p.locator('#knowDlg').isHidden());
    check('verse known, a verse a day', await ticked(p, MEMO) && (await text(p, MEMO)).includes('Demain : verset 2'), await text(p, MEMO));
    await p.click(`${READ} .go`); await p.waitForFunction(() => document.querySelector('.leaf-foot').textContent === '57');
    await p.click('#next'); await p.waitForFunction(() => document.querySelector('.leaf-foot').textContent === '58');
    await home(p);
    check('home follows the reading', await words(p.locator('#dailyRead')) === 'Lire 5 pages | Page 58 · Ali \'Imran | 1 sur 5', await words(p.locator('#dailyRead')));
    await p.reload(); await p.waitForSelector('.leaf', { state: 'attached' });
    check('kept when the app is opened again', await until(async () => (await text(p, '#dailyRead')).includes('Page 58') && await ticked(p, '#dailyMemo')), await text(p, '#dailyMemo'));
    await context.close();
  },
};

// every screen, in the three languages, small and large, light and dark
const sections = ['wudu', 'ghusl', 'learn', 'cases', 'fasting', 'janaza', 'omra', 'dua', 'tasbih', 'mood', 'names', 'words', 'nawawi', 'prophets'];
for (const [tag, lang, prefs, options] of [
  ['fr 320', 'fr', {}, { w: 320, h: 568 }], ['fr 390', 'fr', { prayerCity: 'paris' }, {}], ['ar 360 dark', 'ar', {}, { w: 360, h: 740, dark: true }],
  ['en 360', 'en', { tr: 'en1', prayerCity: 'london' }, { w: 360, h: 640 }], ['fr 1280', 'fr', { prayerCity: 'lyon' }, { w: 1280, h: 800 }],
]) tests[`screens ${tag}`] = async () => {
  const { page: p, context, outside } = await open({ lang, ...prefs }, options);
  const look = async name => { await p.waitForTimeout(150); const l = await layout(p); check(`${tag} ${name}`, sound(l), l); await shot(p, `${tag}-${name}`.replaceAll(' ', '-')); };
  await look('home');
  if (options.h === 740 || !options.h) check(`${tag} the card with its Arabic`, await num(p, '#verseBody :is(.ar, .dua-ar)') === 1);
  check(`${tag} card of the moment always there`, await p.locator('#verseBody').isVisible() && await num(p, '#verseBody > *') > 0);
  if (options.h !== 568 && options.h !== 640) check(`${tag} home without scrolling`, await p.evaluate(() => { const h = document.querySelector('#home'); return h.scrollHeight <= h.clientHeight + 1; }));
  for (const [name, button] of [['today', '#dailyOpen'], ['parcours', '#todayStreak'], ['prayer', '#homePrayer'], ['listen', '#hubListen'], ['read', '#hubRead']]) {
    if (name === 'parcours') await p.click('#dailyOpen');
    await p.click(button); check(`${tag} opens ${name}`, await screen(p) === name); await look(name); await home(p);
  }
  await p.click('#hubMore'); await look('library');
  check(`${tag} library complete`, await num(p, '[data-more]') === sections.length && await p.locator('[data-more=words]').isVisible() === (lang !== 'ar'));
  for (const name of sections) { if (name === 'words' && lang === 'ar') continue; /* the meanings are those of the translations */ await p.click(`[data-more=${name}]`); check(`${tag} opens ${name}`, await screen(p) === name); await look(name); await p.click('#backBtn'); }
  await home(p); await p.click('#hubMemo'); await look('hifz'); await p.click('#hifz [data-add]'); await p.selectOption('#mU', 'juz'); await p.click('#addForm .primary'); await look('hifz-passage');
  await p.click('#memoDue .go'); await p.waitForTimeout(300); await look('session'); await p.click('#memoKnow'); await look('know'); await p.click('#knowDlg [data-close]'); await p.click('#tabs [data-screen=home]');
  check(`${tag} nothing asked outside`, !outside.length, outside);
  await context.close();
};

// three at a time; then, alone, the one that listens: on a busy computer the browser loses sound before the app gets it
const queue = Object.entries(tests);
const listens = ([name]) => name === 'the words uncover as they are recited', others = queue.filter(x => !listens(x));
const work = async list => {
  while (list.length) { const [name, run] = list.shift(); try { await run(); } catch (e) { count++; failed.push(`${name} stopped: ${String(e).slice(0, 400)}`); } }
};
await Promise.all([1, 2, 3].map(() => work(others)));
await work(queue.filter(listens));

console.log(`${count - failed.length}/${count} checks passed`);
for (const f of failed) console.log('FAIL', f);
if (errors.length) console.log('page errors:', errors.slice(0, 8));
await browser.close(); await (await voiced)?.close(); await server.close();
process.exit(failed.length || errors.length ? 1 : 0);
