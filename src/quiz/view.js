// Shows questions one at a time inside a given element.
import { $, el } from '../dom.js';
import { core, surahName, getPage, getTr, getPh, pageVerses, verseIndex } from '../data.js';
import { t } from '../i18n.js';
import { arabicBlock } from '../ui/elements.js';
import { translation } from '../reader/study.js';
import { prefs } from '../state.js';
import { markActive } from '../today/store.js';
import { passageQuestions } from './questions.js';

export const quizTexts = async () => { const [tr, ph] = await Promise.all([getTr(), getPh()]); return { tr, ph }; };

async function arabic(s, a, numbered) {
  const p = core.vp[s - 1][a - 1], d = await getPage(p);
  return arabicBlock(pageVerses(d).find(v => v.s === s && v.a === a), p, { numbered });
}

export async function runQuiz(host, questions, onEnd = () => {}) {
  const run = host.quizRun = (host.quizRun || 0) + 1;
  const { tr } = await quizTexts();
  const info = core.tr.find(x => x.id === prefs.tr);
  let n = 0, score = 0;
  const ask = async () => {
    if (n === questions.length) {
      if (questions.length) markActive();
      host.replaceChildren(el('p', 'result', questions.length ? t('quizResult')(score, questions.length) : t('quizNone')));
      return onEnd(score, questions.length);
    }
    const q = questions[n], next = q.kind === 'next';
    const verse = await arabic(q.s, q.a, !next); // numbers would give away which verse comes next
    const options = await Promise.all(q.options.map(async o => {
      const b = el('button', 'option'); b.type = 'button'; b.dataset.ok = o.ok;
      b.append(next ? await arabic(o.s, o.a, false) : translation(tr[verseIndex(o.s, o.a)], info));
      return b;
    }));
    if (run !== host.quizRun) return;
    const said = el('p', 'said'), go = el('button', 'primary', n + 1 < questions.length ? t('quizNextBtn') : t('quizSeeResult'));
    said.setAttribute('aria-live', 'polite'); go.type = 'button'; go.hidden = true; go.onclick = () => { n++; ask().catch(fail); };
    for (const b of options) b.onclick = () => {
      const right = b.dataset.ok === 'true';
      if (right) score++; else b.classList.add('no');
      options.forEach(o => { o.disabled = true; if (o.dataset.ok === 'true') o.classList.add('ok'); });
      said.textContent = right ? t('quizCorrect') : t('quizWrong');
      go.hidden = false; go.scrollIntoView({ block: 'nearest' });
    };
    host.replaceChildren(
      el('p', 'hint', t('quizOf')(n + 1, questions.length, surahName(q.s))),
      el('h3', '', next ? t('quizQNext') : t('quizQMeaning')),
      verse, ...options, said, go);
  };
  const fail = e => { console.warn(e); host.replaceChildren(el('p', '', t('quizErr'))); };
  await ask().catch(fail);
}

export async function openQuiz(s, a, b) {
  $('quizDlg').showModal();
  $('quizTitle').textContent = `${t('quizTitlePrefix')} · ${surahName(s)} ${s}:${a}${b > a ? '–' + b : ''}`;
  const host = $('quizBody');
  const mine = host.quizRun = (host.quizRun || 0) + 1; // cancels a quiz still loading
  host.replaceChildren(el('p', '', t('quizLoading')));
  try {
    const texts = await quizTexts();
    if (mine === host.quizRun) await runQuiz(host, passageQuestions(s, a, b, texts));
  } catch (e) { console.warn(e); host.replaceChildren(el('p', '', t('quizErr'))); }
}
