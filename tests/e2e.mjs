// Browser tests of the built app (npm test). The recitation server is simulated.
/* global lS, lA, lB, mini, miniTitle, miniSub, memoListen, pathListen, notes, navList, backupMsg -- element ids read inside the page */
// First run on a new machine: npx playwright install chromium
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { wordCut } from '../src/data.js';

const server = await preview({ preview: { port: 4173, strictPort: true }, logLevel: 'silent' });
const URL_ = 'http://localhost:4173/';
const SHOTS = process.argv[2];

function wav(seconds) { // silent sound file
  const rate = 8000, n = Math.round(rate * seconds), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  return b;
}

const browser = await chromium.launch();
const errors = [], failed = [];
let count = 0;
const check = (name, ok, extra = '') => { count++; if (!ok) failed.push(`${name} ${JSON.stringify(extra)}`); };

async function open(width, height, { n = 3, mobile = width < 700, sound = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
  const requests = [];
  await context.route('https://cdn.islamic.network/**', route => {
    const u = route.request().url(); requests.push(u);
    if (sound.offline || (sound.missing && u.includes(sound.missing))) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: 'audio/wav', body: wav(sound.seconds || 0.6) });
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.goto(URL_ + '#page-' + n);
  await page.waitForFunction(n => document.querySelector('.leaf-foot')?.textContent == n, n);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  return { page, context, requests };
}
const asked = async (list, n = 1) => { for (let i = 0; i < 100 && list.length < n; i++) await new Promise(r => setTimeout(r, 50)); };
const text = (p, s) => p.locator(s).innerText();
const num = (p, s) => p.locator(s).count();
const shot = (p, name) => SHOTS ? p.screenshot({ path: `${SHOTS}/${name}.png` }) : null;
const layout = p => p.evaluate(() => ({
  over: document.documentElement.scrollWidth - innerWidth, tall: document.documentElement.scrollHeight - innerHeight,
  out: [...document.querySelectorAll('header *, footer *, #tabs *, #mini *, #memoBar *, #listen *, #today *')].filter(n => { const r = n.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(n => n.id || n.tagName).slice(0, 5),
  clipped: [...document.querySelectorAll('header button, #tabs button, #memoBar button, #listen button, #today button')].filter(b => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent),
}));
const sound = layoutResult => !layoutResult.over && layoutResult.tall <= 0 && !layoutResult.out.length && !layoutResult.clipped.length;

for (const [w, h] of [[360, 740], [390, 844], [1024, 700], [1440, 900]]) {
  const t = `${w}x${h}`;
  const { page: p, context, requests } = await open(w, h, { sound: { seconds: 1.2 } });
  let l = await layout(p); check(`${t} reading layout`, sound(l), l); await shot(p, `${t}-read`);

  // reading and tafsir
  await p.click('button[data-mode="split"]'); await p.waitForSelector('.card');
  await p.click('.card[data-v="2:7"] .ref'); await p.waitForSelector('#tafsir:not([hidden]) #tfBody p');
  await p.selectOption('#tfSel', 'tabari'); await p.waitForFunction(() => document.querySelector('#tfBody').dir === 'rtl');
  check(`${t} tafsir`, (await text(p, '#tfBody')).length > 500);
  await p.click('#tfClose');

  // listening section
  await p.click('button[data-screen="listen"]');
  l = await layout(p); check(`${t} listen layout`, sound(l), l);
  check(`${t} reciters`, await num(p, '#reciters button') >= 15 && await num(p, '#reciters [aria-checked="true"]') === 1);
  check(`${t} default range`, (await p.evaluate(() => [lS.value, lA.value, lB.value].join())) === '2,1,286');
  await shot(p, `${t}-listen`);
  await p.click('#reciters button[data-id="ar.husary"]');
  await p.fill('#lA', '8'); await p.fill('#lB', '10'); await p.click('#listenForm button[type=submit]');
  await p.waitForSelector('#mini:not([hidden])'); await p.waitForSelector('#nowVerse .g'); await asked(requests);
  check(`${t} first file`, requests[0]?.endsWith('/128/ar.husary/15.mp3'), requests[0]); // 2:8 is verse 15 of the book
  check(`${t} mini`, (await text(p, '#miniTitle')) === 'Al-Baqarah 2:8');
  l = await layout(p); check(`${t} playing layout`, sound(l), l);
  await shot(p, `${t}-playing`);
  await p.click('#miniPlay'); check(`${t} pause`, (await text(p, '#miniSub')).startsWith('En pause'));
  await p.waitForTimeout(1500); check(`${t} stays paused`, (await text(p, '#miniTitle')) === 'Al-Baqarah 2:8');
  await p.click('#miniPlay'); await p.waitForFunction(() => miniTitle.textContent.endsWith('2:9'), null, { timeout: 5000 });
  await p.click('#miniInfo'); await p.waitForSelector('.ln .g.playing', { state: 'attached' });
  check(`${t} highlight`, await p.evaluate(() => { const k = miniTitle.textContent.split(' ').pop(); return document.querySelectorAll(`.ln .g.playing[data-v="${k}"]`).length > 0; }));
  await shot(p, `${t}-follow`);
  await p.waitForFunction(() => mini.hidden, null, { timeout: 8000 });
  check(`${t} range ends`, await num(p, '.playing') === 0);
  check(`${t} no memory of other verses`, requests.every(u => /\/(15|16|17)\.mp3$/.test(u)), requests);
  await context.close();
}

{ // repeats, page following, next and previous
  const { page: p, context } = await open(390, 844, { n: 2 });
  await p.click('button[data-screen="listen"]');
  await p.selectOption('[data-pref="verseRepeat"]', '2'); await p.selectOption('[data-pref="rangeRepeat"]', '3'); await p.selectOption('[data-pref="gap"]', '1');
  await p.fill('#lA', '5'); await p.fill('#lB', '6'); // 2:5 is on page 2, 2:6 on page 3
  await p.evaluate(() => { window.seen = []; new MutationObserver(() => { const v = miniTitle.textContent + ' | ' + miniSub.textContent; if (!/Chargement|À vous|En pause/.test(v) && window.seen.at(-1) !== v) window.seen.push(v); }).observe(mini, { subtree: true, childList: true, characterData: true }); });
  await p.click('#listenForm button[type=submit]'); await p.click('button[data-screen="read"]');
  await p.waitForFunction(() => document.querySelector('.leaf-foot').textContent == 3, null, { timeout: 8000 });
  check('follows to next page', true);
  await p.waitForFunction(() => mini.hidden, null, { timeout: 25000 });
  const seen = await p.evaluate(() => window.seen.map(v => v.replace(/Al-Baqarah | \| Mishary Rashid Alafasy ·/g, '')));
  check('repeat order', seen.length === 12 && seen[0].startsWith('2:5') && seen[0].includes('verset 1/2') && seen[1].includes('verset 2/2') && seen[2].startsWith('2:6') && seen[11].includes('passage 3/3'), seen);
  await p.click('button[data-screen="listen"]'); await p.selectOption('[data-pref="rangeRepeat"]', '0'); await p.selectOption('[data-pref="gap"]', '0');
  await p.fill('#lA', '1'); await p.fill('#lB', '3'); await p.click('#listenForm button[type=submit]');
  check('previous disabled', await p.locator('#miniPrev').isDisabled());
  await p.click('#miniNext'); check('next', (await text(p, '#miniTitle')).endsWith('2:2'));
  await p.click('#miniStop'); check('stop', await p.locator('#mini').isHidden());
  await p.fill('#lA', '9'); await p.fill('#lB', '3'); await p.click('#listenForm button[type=submit]');
  check('invalid range', (await text(p, '#listenMsg')).startsWith('Choisissez') && await p.locator('#mini').isHidden());
  await p.reload(); await p.waitForSelector('.leaf', { state: 'attached' });
  await p.click('button[data-screen="listen"]');
  check('settings kept', await p.inputValue('[data-pref="verseRepeat"]') === '2');
  await context.close();
}

{ // listening from a verse, from the tafsir and during practice
  const { page: p, context, requests } = await open(390, 844, { sound: { seconds: 3 } });
  await p.click('.card[data-v="2:7"] button[data-listen]');
  await p.waitForFunction(() => miniTitle.textContent.endsWith('2:7'));
 await asked(requests);
  check('card button', await p.locator('#tafsir').isHidden() && requests[0]?.endsWith('/14.mp3'));
  await p.click('#miniStop');
  await p.click('.card[data-v="2:9"] .ref'); await p.click('#tfListen'); await p.waitForFunction(() => miniTitle.textContent.endsWith('2:9'));
  check('tafsir button', true); await p.click('#tfClose'); await p.click('#miniStop');
  await p.click('#memoBtn'); await p.click('#memoForm button[type=submit]'); await p.waitForSelector('#memoBar:not([hidden])');
  await p.click('[data-level="3"]'); await p.click('#memoListen');
  await p.waitForFunction(() => memoListen.textContent === 'Pause' && !mini.hidden);
  await p.waitForSelector('.ln .g.playing.hid');
  check('listen while hidden', (await text(p, '#miniTitle')).endsWith('2:6'));
  let l = await layout(p); check('practice with sound layout', sound(l), l); await shot(p, 'practice-sound');
  await p.click('#memoListen'); check('practice pause', (await text(p, '#miniSub')).startsWith('En pause') && (await text(p, '#memoListen')) === 'Écouter');
  await context.close();
}

{ // another quality when the first one is missing, and no network
  const { page: p, context, requests } = await open(390, 844, { sound: { missing: '/128/' } });
  await p.click('.card[data-v="2:6"] button[data-listen]');
  await p.waitForFunction(() => miniTitle.textContent.endsWith('2:7'), null, { timeout: 8000 });
  check('quality fallback', requests.some(u => u.includes('/64/ar.alafasy/13.mp3')), requests);
  await context.close();
  const off = await open(390, 844, { sound: { offline: true } });
  await off.page.click('.card[data-v="2:6"] button[data-listen]');
  await off.page.waitForFunction(() => miniSub.textContent.startsWith('Audio indisponible'), null, { timeout: 8000 });
  check('offline message', off.requests.length >= 6, off.requests.length);
  await off.context.close();
}

{ // memorisation
  const { page: p, context } = await open(390, 844);
  await p.click('#memoBtn'); await p.click('#memoForm button[type=submit]'); await p.waitForSelector('.g.dim', { state: 'attached' });
  check('practice hides tabs', await p.locator('#tabs').isHidden());
  const total = await num(p, '.ln .g:not(.dim) .wd');
  await p.click('[data-level="3"]'); check('all hidden', await num(p, '.g.hid') === total);
  await p.click('#memoWord'); check('one word', await num(p, '.g.hid') === total - 1);
  await p.click('[data-level="1"]'); const holes = await num(p, '.g.hid'); check('holes', holes > total * .2 && holes < total * .7, [holes, total]);
  await p.click('#memoRep'); await p.click('[data-rate="good"]'); await p.waitForSelector('#memoDlg[open]');
  check('rated', (await text(p, '#stDone')) === '5' && (await text(p, '#memoNote')).includes('demain'));
  await p.reload(); await p.waitForSelector('.leaf', { state: 'attached' }); await p.click('#memoBtn');
  check('progress kept', (await text(p, '#stDone')) === '5' && (await text(p, '#memoLater')).includes('1 répétitions'), await text(p, '#memoLater'));
  await context.close();
}

// nothing wider than its window inside an open dialog
const fits = (p, id) => p.evaluate(id => {
  const d = document.getElementById(id), r = d.getBoundingClientRect(), body = d.querySelector('.dbody');
  return r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 && body.scrollWidth <= body.clientWidth + 1;
}, id);
const book = JSON.parse(readFileSync('public/data/t/fr1.json', 'utf8'));
const core = JSON.parse(readFileSync('public/data/core.json', 'utf8'));

// answers every question; the first one wrongly when asked to
async function answer(p, host, { wrongFirst = false } = {}) {
  const seen = { kinds: new Set(), choices: [] };
  for (let i = 0; i < 10; i++) {
    await p.waitForSelector(`${host} .option:not(:disabled), ${host} .result`);
    if (await num(p, `${host} .result`)) return seen;
    seen.kinds.add(await num(p, `${host} .option .ar`) ? 'next' : 'meaning');
    seen.choices.push(await p.locator(`${host} .option`).evaluateAll(list => list.map(b => ({ ok: b.dataset.ok, text: b.querySelector('.tr')?.textContent || b.querySelector('.ar').textContent }))));
    await p.locator(`${host} .option[data-ok="${!(wrongFirst && i === 0)}"]`).first().click();
    if (i === 0) seen.said = await text(p, `${host} .said`);
    await p.locator(`${host} .primary:visible`).click();
  }
  return seen;
}

for (const [w, h] of [[360, 740], [390, 844], [1024, 700], [1440, 900]]) { // today: the daily path
  const t = `${w}x${h}`;
  const { page: p, context, requests } = await open(w, h, { sound: { seconds: 1.5 } });
  await p.click('button[data-screen="today"]');
  let l = await layout(p); check(`${t} today layout`, sound(l), l); await shot(p, `${t}-today`);
  check(`${t} first visit`, (await text(p, '#streak')).startsWith('0 jour') && (await text(p, '#pathRange')) === 'Al-Fatihah, versets 1 à 3');
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(200);
  check(`${t} keys leave the book alone`, await p.evaluate(() => document.querySelector('.leaf-foot').textContent) === '3');
  await p.click('#pathStart'); await p.waitForSelector('#pathBody .ar .g');
  check(`${t} step 1`, await num(p, '#pathBody .ar') === 3 && await num(p, '#pathBody .ph') === 3 && await fits(p, 'pathDlg'));
  await shot(p, `${t}-path1`);
  await p.click('#pathListen'); await p.waitForFunction(() => pathListen.textContent === 'Pause'); await asked(requests);
  check(`${t} path sound`, requests[0]?.endsWith('/1.mp3'), requests[0]);
  await p.click('#pathNext'); await p.waitForSelector('#pathBody .tr');
  check(`${t} step 2`, (await p.locator('#pathBody .tr').allTextContents()).join('|') === book.slice(0, 3).join('|'));
  check(`${t} sound stops after step 1`, await p.evaluate(() => miniSub.textContent.startsWith('En pause')));
  await p.click('#pathNext'); await p.waitForSelector('#pathBody .tafsir-text p');
  check(`${t} step 3`, await fits(p, 'pathDlg')); await shot(p, `${t}-path3`);
  await p.selectOption('#pathBody select', 'tabari'); await p.waitForSelector('#pathBody .tafsir-text[dir=rtl] p');
  check(`${t} other mufassir`, await fits(p, 'pathDlg'));
  await p.click('#pathNext'); await p.waitForSelector('#pathBody .option');
  check(`${t} quiz fits`, await fits(p, 'pathDlg')); await shot(p, `${t}-path4`);
  const q = await answer(p, '#pathBody', { wrongFirst: true });
  check(`${t} wrong answer said`, q.said.startsWith('Pas celui-ci'), q.said);
  check(`${t} score`, (await text(p, '#pathBody .result')) === 'Résultat : 2 sur 3.');
  const right = q.choices.map(c => c.find(o => o.ok === 'true').text).sort();
  check(`${t} right answers are the real translations`, right.join('|') === book.slice(0, 3).sort().join('|'), right);
  check(`${t} choices are real and different`, q.choices.every(c => c.length === 4 && new Set(c.map(o => o.text)).size === 4 && c.every(o => book.includes(o.text))), q.choices);
  await p.click('#pathNext'); await p.fill('#pathBody textarea', 'Commencer par la louange.'); await p.click('#pathNext');
  await p.waitForSelector('#pathDlg', { state: 'hidden' }); await p.waitForFunction(() => notes.textContent.includes('louange'));
  check(`${t} day counted`, (await text(p, '#streak')).startsWith('1 jour') && (await text(p, '#pathRange')) === 'Al-Fatihah, versets 4 à 6' && (await text(p, '#pathStart')) === 'Faire la suite');
  check(`${t} journal`, (await text(p, '#notes')).includes('Commencer par la louange.') && await p.locator('#mini').isHidden());
  // khatma
  await p.selectOption('#khatmaDays', '30'); await p.click('#khatmaStart');
  check(`${t} khatma goal`, (await text(p, '#khatmaDay')) === 'Aujourd’hui : pages 1 à 21.', await text(p, '#khatmaDay'));
  await p.click('#khatmaSave');
  check(`${t} khatma done`, (await text(p, '#khatmaDay')).startsWith('Objectif du jour atteint') && (await text(p, '#khatmaState')).startsWith('21 pages lues'));
  l = await layout(p); check(`${t} filled today layout`, sound(l), l); await shot(p, `${t}-today-filled`);
  await p.reload(); await p.waitForSelector('.leaf', { state: 'attached' }); await p.click('button[data-screen="today"]');
  check(`${t} journey kept`, (await text(p, '#streak')).startsWith('1 jour') && (await text(p, '#khatmaState')).startsWith('21 pages') && (await text(p, '#notes')).includes('louange'));
  await p.click('#khatmaRead'); await p.waitForFunction(() => document.querySelector('.leaf-foot')?.textContent === '22');
  check(`${t} khatma opens the next page`, await p.locator('#today').isHidden());
  await p.click('button[data-screen="today"]'); await p.click('#khatmaStop'); check(`${t} stop asks first`, await p.locator('#khatmaOn').isVisible());
  await p.click('#khatmaStop'); check(`${t} khatma stopped`, await p.locator('#khatmaNew').isVisible());
  check(`${t} reminder only in the apps`, await p.locator('#remindOn').isDisabled());
  await context.close();
}

{ // notes from the tafsir, search, test of a memorised passage
  const { page: p, context } = await open(390, 844);
  await p.click('.card[data-v="2:7"] .ref'); await p.click('#tfNote'); await p.fill('#noteText', 'À relire.'); await p.click('#noteDlg [data-close]');
  await p.click('#tfNote'); check('note reopened', await p.inputValue('#noteText') === 'À relire.'); await p.keyboard.press('Escape');
  await p.click('#tfClose'); await p.click('button[data-screen="today"]');
  check('note listed', (await text(p, '#notes')).includes('Al-Baqarah 2:7'));
  await p.locator('#notes button', { hasText: 'Modifier' }).click(); await p.fill('#noteText', ''); await p.click('#noteDlg [data-close]');
  await p.waitForFunction(() => notes.textContent.startsWith('Aucune note'));
  check('emptied note removed', true);

  await p.click('button[data-screen="read"]'); await p.click('#navBtn'); await p.click('[data-tab="search"]');
  check('search hint', (await text(p, '#navList')).includes('au moins 3 lettres'));
  await p.fill('#go', 'MISERICORDIEUX'); await p.waitForSelector('.found .item');
  const hits = await p.locator('.found .item small').allTextContents();
  const flat = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const expected = book.filter(v => flat(v).includes('misericordieux')).length;
  check('search ignores accents and case', hits.length === Math.min(100, expected) && hits.every(v => flat(v).includes('misericordieux')) && (await text(p, '.found p')).startsWith(`${expected} verset`), [hits.length, expected]);
  check('search fits', await fits(p, 'navDlg')); await shot(p, 'search');
  await p.locator('.found .item', { has: p.locator('i', { hasText: /^2:37$/ }) }).click();
  await p.waitForSelector('.card.sel[data-v="2:37"]');
  check('search result opens the verse', await p.locator('#navDlg').isHidden());
  await p.click('#navBtn'); await p.click('[data-tab="search"]'); await p.fill('#go', 'zzzzqqq'); await p.waitForFunction(() => navList.textContent.startsWith('Aucun verset'));
  await p.click('[data-tab="surahs"]'); await p.fill('#go', '3:5'); await p.press('#go', 'Enter'); await p.waitForSelector('.card.sel[data-v="3:5"]');
  check('go to verse still works', true);

  await p.click('#memoBtn'); await p.selectOption('#memoDlg select', '112'); await p.click('#memoForm button[type=submit]'); await p.waitForSelector('#memoBar:not([hidden])');
  await p.click('[data-rate="again"]'); await p.waitForSelector('#memoDlg[open]');
  await p.locator('.pass button', { hasText: 'Tester' }).first().click(); await p.waitForSelector('#quizBody .option');
  check('passage quiz fits', await fits(p, 'quizDlg')); await shot(p, 'quiz-passage');
  // no verse number in "which verse comes next", it would give the answer away
  const page604 = JSON.parse(readFileSync('public/data/p/' + Math.floor(603 / core.perChunk) + '.json', 'utf8')).find(x => x.n === 604);
  const words = [1, 2, 3, 4].map(a => page604.l.filter(l => l[0] === 't').flatMap(l => l[1]).filter(w => w[0] === 112 && w[1] === a)
    .map(([, , g, t]) => g.slice(0, wordCut(g, t))).join(''));
  const shown = await p.locator('#quizBody > .ar').textContent();
  check('next question has no verse number', words.includes(shown), shown);
  const q = await answer(p, '#quizBody');
  check('passage quiz', q.kinds.has('next') && q.kinds.has('meaning') && q.choices.length >= 4, [[...q.kinds], q.choices.length]);
  check('passage score', /^Résultat : (\d) sur \1\.$/.test(await text(p, '#quizBody .result')));
  await p.click('#quizDlg [data-close]'); await p.click('#memoDlg [data-close]'); await p.click('button[data-screen="today"]');
  check('review and quiz count the day', (await text(p, '#streak')).startsWith('1 jour'));
  await p.click('#dueOpen'); check('memo from today', await p.locator('#memoDlg').isVisible() && await p.locator('#today').isHidden());
  await context.close();
}

{ // very long and very short surahs, repeated verses
  const { page: p, context } = await open(390, 844);
  await p.click('button[data-screen="today"]'); await p.locator('.main-box summary').click();
  await p.selectOption('#pS', '55'); await p.fill('#pA', '13'); await p.locator('#pA').press('Tab'); await p.selectOption('#pN', '10');
  check('path moved', (await text(p, '#pathRange')) === 'Ar-Rahman, versets 13 à 22', await text(p, '#pathRange'));
  await p.click('#pathStart'); for (let i = 0; i < 3; i++) await p.click('#pathNext');
  await p.waitForSelector('#pathBody .option');
  const q = await answer(p, '#pathBody');
  check('repeated verse never offered twice', q.choices.every(c => new Set(c.map(o => o.text)).size === 4), q.choices);
  await p.click('#pathDlg [data-close]');
  check('closing keeps the day open', (await text(p, '#pathStart')) === 'Commencer' && (await text(p, '#pathRange')).includes('13'));
  await p.fill('#pA', '999'); await p.locator('#pA').press('Tab');
  check('verse kept inside the surah', (await text(p, '#pathRange')) === 'Ar-Rahman, verset 78');
  await context.close();
}

{ // backup and restore
  const { page: p, context } = await open(390, 844);
  await p.click('#markBtn'); await p.click('.card[data-v="2:7"] .ref'); await p.click('#tfNote'); await p.fill('#noteText', 'Sauvegarde-moi'); await p.click('#noteDlg [data-close]'); await p.click('#tfClose');
  await p.click('#setBtn'); await p.click('#backupMake');
  const saved = await p.inputValue('#backupText');
  check('backup text', JSON.parse(saved).journey.notes['2:7'].text === 'Sauvegarde-moi' && JSON.parse(saved).prefs.marks.includes(3));
  check('settings fit', await fits(p, 'setDlg')); await shot(p, 'backup');
  await p.fill('#backupText', 'n’importe quoi'); await p.click('#backupLoad'); await p.click('#backupLoad');
  await p.waitForFunction(() => backupMsg.textContent.includes('pas une sauvegarde'));
  check('bad text changes nothing', await p.evaluate(() => localStorage.getItem('CapacitorStorage.mushaf-journey-v1').includes('Sauvegarde-moi')));
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.leaf', { state: 'attached' });
  await p.click('#setBtn'); await p.fill('#backupText', saved); await p.click('#backupLoad');
  check('restore asks first', (await text(p, '#backupLoad')).startsWith('Confirmer'));
  await Promise.all([p.waitForEvent('load'), p.click('#backupLoad')]); await p.waitForSelector('.leaf', { state: 'attached' });
  await p.click('button[data-screen="today"]');
  check('restored', (await text(p, '#notes')).includes('Sauvegarde-moi') && await p.evaluate(() => JSON.parse(localStorage.getItem('CapacitorStorage.mushaf-prefs-v1')).marks.includes(3)));
  const hostile = { app: 'mushaf-tafsir', version: 1, prefs: { page: 99999, tr: 'nope', tf: 'nope', mode: 'x', marks: ['a', 7] }, hifz: { z: { s: 999 } }, journey: { days: [5], path: { s: 500 }, khatma: { days: -1 }, notes: { '999:1': { text: '<img src=x onerror=alert(1)>' }, '1:1': { text: '<img src=x>', date: '2026-01-01' } } } };
  await p.click('button[data-screen="read"]'); await p.click('#setBtn'); await p.fill('#backupText', JSON.stringify(hostile)); await p.click('#backupLoad');
  await Promise.all([p.waitForEvent('load'), p.click('#backupLoad')]); await p.waitForSelector('.leaf', { state: 'attached' });
  await p.click('button[data-screen="today"]');
  check('damaged backup is cleaned', (await text(p, '#notes')).includes('<img src=x>') && await num(p, '#notes img') === 0 && (await text(p, '#pathRange')).startsWith('Al-Fatihah'));
  await context.close();
}

console.log(`${count - failed.length}/${count} checks passed`);
for (const f of failed) console.log('FAIL', f);
if (errors.length) console.log('page errors:', errors.slice(0, 8));
await browser.close(); await server.close();
process.exit(failed.length || errors.length ? 1 : 0);
