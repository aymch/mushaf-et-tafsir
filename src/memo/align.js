// Pure, DOM-free Quranic Uthmani/Imla'i word matching and utterance-anchored alignment.
// Anchoring each spoken utterance to its starting cursor prevents cumulative partial transcripts
// from re-matching earlier words or jumping ahead across repeated particles.

const COMMON_SHORT = new Set([
  'من', 'ما', 'لا', 'في', 'ان', 'لو', 'ام', 'بل', 'قد', 'هل',
  'هم', 'هو', 'هي', 'له', 'به', 'يا', 'او', 'ثم', 'عن', 'اذ',
  'ذا', 'كم', 'نا', 'ها', 'لي', 'لك', 'بي', 'بك',
]);

const WHISPER_NOISE_PHRASES = [
  'صدق الله العظيم',
  'اشتركو في القناه',
  'اشترك في القناه',
  'شكرا للمشاهده',
  'والسلام عليكم ورحمه الله',
];

// Normalize both Uthmani (QPC V1) and modern Imla'i ASR transcripts into a common Arabic form.
export function normalizeAr(s) {
  return String(s || '')
    // Uthmani small high yeh (إِبْرَٰهِـۧمَ) -> ي and small high noon (نُـۨجِى) -> ن
    .replace(/\u06E7/g, 'ي')
    .replace(/\u06E8/g, 'ن')
    // Strip tatweel, harakat, pause/waqf/sajdah/rub' ornaments (preserve \u0670 dagger alef for next rules)
    .replace(/[\u0610-\u061A\u0640\u064B-\u065F\u06D6-\u06ED\u200E\u200F]/g, '')
    // Uthmani ىٰ / يٰ -> ي (عَلَىٰ -> علي, مُوسَىٰ -> موسي)
    .replace(/[ىي]\u0670/g, 'ي')
    // Uthmani وٰ before ة or at word end (ٱلصَّلَوٰةَ -> الصلاه, ٱلزَّكَوٰةَ -> الزكاه, ٱلرِّبَوٰا۟ -> الربا)
    .replace(/و\u0670(?=ة)/g, 'ا')
    .replace(/و\u0670ا?(?=\s|$)/g, 'ا')
    // Remaining dagger alef \u0670 -> ا (مَـٰلِكِ -> مالك, مِيثَـٰقَ -> ميثاق, ٱلْكِتَـٰبَ -> الكتاب)
    .replace(/\u0670/g, 'ا')
    // Uthmani ءا -> ا (ءَامَنُوا۟ -> امنوا, وَبِٱلْـَٔاخِرَةِ -> وبالاخره)
    .replace(/ءا/g, 'ا')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/اا+/g, 'ا')
    // Strip silent plural alef after waw at word end (أُوتُوا۟ / يَفْعَلُوا۟)
    .replace(/وا(?=\s|$)/g, 'و')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Consonantal rasm skeleton: unifies medial dagger-alef omissions (هَـٰذَا/هذا, ذَٰلِكَ/ذلك, ٱلرَّحْمَـٰنِ/الرحمن),
// hamza seats (أُو۟لَـٰٓئِكَ/أولئك, شَىْءٍ/شيء), and doubled letters (ٱلَّيْلِ/الليل).
export function skeletonAr(s) {
  const n = normalizeAr(s);
  if (!n) return '';
  return n
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[اء]/g, '')
    .replace(/(.)\1+/g, '$1');
}

const stripPrefix = w => w.replace(/^[وف]?(ال)?/, '');

export function wordsMatch(spoken, target) {
  const a = normalizeAr(spoken), b = normalizeAr(target);
  if (!a || !b) return false;
  if (a === b) return true;

  const sa = skeletonAr(spoken), sb = skeletonAr(target);
  if (sa && sa === sb) {
    // Prevent 2-letter skeleton collisions when one word has a final alef (e.g. لَمْ vs لِمَا, مِنْ vs مِنَّا)
    if (sa.length >= 3 || (sa.length === 2 && a.endsWith('ا') === b.endsWith('ا'))) return true;
  }

  // Tolerate leading conjunction / definite article segmentation differences on substantive words
  const pa = stripPrefix(a), pb = stripPrefix(b);
  if (pa.length >= 3 && pa === pb) return true;
  const psa = stripPrefix(sa), psb = stripPrefix(sb);
  if (psa.length >= 3 && psa === psb) return true;
  return false;
}

function editDistance(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp = new Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[n];
}

const simStr = (a, b) => (!a || !b) ? 0 : 1 - editDistance(a, b) / Math.max(a.length, b.length);

export function wordSimilarity(spoken, target) {
  const a = normalizeAr(spoken), b = normalizeAr(target);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const sa = skeletonAr(spoken), sb = skeletonAr(target);
  const skSim = (sa.length >= 2 && sb.length >= 2) ? simStr(sa, sb) * 0.95 : 0;
  return Math.max(simStr(a, b), skSim);
}

// Squash Whisper tiny repetition loops and strip non-Arabic / boilerplate hallucinations.
export function cleanWhisperTokens(rawWords) {
  const out = [];
  let streakWord = '', streak = 0;
  for (const raw of rawWords || []) {
    const n = normalizeAr(raw);
    if (!n) continue;
    if (n === streakWord) {
      streak++;
      if (streak >= 3) continue; // squash 3+ identical word loops
    } else {
      streakWord = n;
      streak = 1;
    }
    out.push(String(raw).trim());
  }
  const joinedNorm = out.map(normalizeAr).join(' ');
  if (WHISPER_NOISE_PHRASES.some(p => joinedNorm === p)) return [];
  return out;
}

// compared without « wa », « fa », « al », which many unrelated words share
const soundsLike = (spoken, target) => wordSimilarity(stripPrefix(normalizeAr(spoken)), stripPrefix(normalizeAr(target))) >= 0.5;

const isDistinctive = ar => {
  const n = normalizeAr(ar), sk = skeletonAr(ar);
  return sk.length >= 3 && !COMMON_SHORT.has(n);
};

// Align a full utterance (cumulative partial or final) starting from `startCursor` against `base*` snapshots.
export function alignUtterance({
  words,
  startCursor = 0,
  baseStatus = {},
  baseHeard = {},
  baseOver = {},
  candidates = [],
  isFinal = false,
  source = 'live',
  known = {},        // whisper: current marks; a word once heard right stays right
  judge = isFinal,   // whisper: the phrase is over, so a wrong word may be marked
  continued = false, // whisper: the sound starts in the middle of a word, or after words not understood
}) {
  const whisper = source === 'whisper';
  const vStatus = { ...baseStatus };
  const vHeard = { ...baseHeard };
  const over = { ...baseOver };
  let cursor = Math.max(0, Math.min(startCursor, words.length));

  const pool = (Array.isArray(candidates) ? candidates : [])
    .map(c => (Array.isArray(c) ? c : []).filter(w => normalizeAr(w).length > 0))
    .filter(c => c.length > 0);

  if (!pool.length || cursor >= words.length) {
    return { cursor, vStatus, vHeard, over, matchedCount: 0, lastIndex: -1 };
  }

  const primary = source === 'whisper' ? cleanWhisperTokens(pool[0]) : pool[0];
  if (!primary.length) {
    return { cursor, vStatus, vHeard, over, matchedCount: 0, lastIndex: -1 };
  }

  const altsAt = idx => {
    const list = [];
    if (primary[idx]) list.push(primary[idx]);
    for (let k = 1; k < pool.length; k++) {
      if (pool[k][idx] && !list.includes(pool[k][idx])) list.push(pool[k][idx]);
    }
    return list;
  };

  const joinCompound = (a, b) => {
    const na = normalizeAr(a), nb = normalizeAr(b);
    if (na.endsWith('ن') && (nb.startsWith('ل') || nb.startsWith('م'))) return na.slice(0, -1) + nb;
    return a + b;
  };

  const matchOne = (sIdx, tIdx) => tIdx < words.length && altsAt(sIdx).some(sp => wordsMatch(sp, words[tIdx].ar));
  const matchTwoSpoken = (sIdx, tIdx) =>
    sIdx + 1 < primary.length && tIdx < words.length && (
      wordsMatch(primary[sIdx] + primary[sIdx + 1], words[tIdx].ar) ||
      wordsMatch(joinCompound(primary[sIdx], primary[sIdx + 1]), words[tIdx].ar)
    );
  const matchTwoTarget = (sIdx, tIdx) =>
    tIdx + 1 < words.length && altsAt(sIdx).some(sp =>
      wordsMatch(sp, words[tIdx].ar + words[tIdx + 1].ar) ||
      wordsMatch(sp, joinCompound(words[tIdx].ar, words[tIdx + 1].ar))
    );

  // If the reciter backs up 1–2 already-matched words after a breath, absorb them silently.
  let si = 0;
  if (cursor >= 2 && primary.length >= 2 && !matchOne(0, cursor) && !matchTwoSpoken(0, cursor)) {
    if (matchOne(0, cursor - 2) && matchOne(1, cursor - 1)) si = 2;
  }
  if (si === 0 && cursor >= 1 && !matchOne(0, cursor) && !matchTwoSpoken(0, cursor)) {
    if (matchOne(0, cursor - 1)) si = 1;
  }

  // For Whisper chunks, discard obvious hallucinations when zero words relate to the upcoming passage window.
  if (source === 'whisper') {
    const win = words.slice(cursor, cursor + 6);
    const anyRelated = primary.some(sp =>
      win.some(tw => wordsMatch(sp, tw.ar) || wordSimilarity(sp, tw.ar) >= 0.48)
    );
    if (!anyRelated) {
      return { cursor, vStatus, vHeard, over, matchedCount: 0, lastIndex: -1, unclear: true };
    }
  }

  let matchedCount = 0;
  let lastIndex = -1;
  let unmatched = [];

  const markOk = idx => {
    const w = words[idx];
    vStatus[w.id] = 'ok';
    delete vHeard[w.id];
    over[w.id] = false;
    lastIndex = idx;
  };

  const markBypassed = (idx, tokens) => {
    const missed = words[idx];
    if (vStatus[missed.id] === 'ok') return;
    if (whisper && known[missed.id] === 'ok') return markOk(idx);
    // The small model mishears: a word that sounds alike, half a word, or a phrase still under way
    // prove nothing. The word is uncovered without a verdict.
    if (whisper && (!judge || (continued && !matchedCount) || tokens.some(tok => soundsLike(tok, missed.ar)))) {
      vStatus[missed.id] = 'near';
      delete vHeard[missed.id];
      over[missed.id] = false;
      lastIndex = idx;
      return;
    }
    if (tokens.length > 0) {
      let bestIdx = 0, bestSim = -1;
      for (let i = 0; i < tokens.length; i++) {
        const sim = wordSimilarity(tokens[i], missed.ar);
        if (sim > bestSim) { bestSim = sim; bestIdx = i; }
      }
      const [chosen] = tokens.splice(bestIdx, 1);
      vStatus[missed.id] = 'mis';
      vHeard[missed.id] = chosen;
    } else {
      vStatus[missed.id] = 'err';
      delete vHeard[missed.id];
    }
    over[missed.id] = false;
    lastIndex = idx;
  };

  while (si < primary.length && cursor < words.length) {
    // 1. Direct match at expected word
    if (matchOne(si, cursor)) {
      markOk(cursor);
      unmatched = [];
      matchedCount++;
      cursor++;
      si++;
      continue;
    }
    // 2. Two spoken tokens forming one compound Uthmani word (e.g. "يا" + "أيها" -> "يَـٰٓأَيُّهَا")
    if (matchTwoSpoken(si, cursor)) {
      markOk(cursor);
      unmatched = [];
      matchedCount++;
      cursor++;
      si += 2;
      continue;
    }
    // 3. One spoken token covering two Uthmani tokens (e.g. "ألا" -> "أَن" + "لَّا")
    if (matchTwoTarget(si, cursor)) {
      markOk(cursor);
      markOk(cursor + 1);
      unmatched = [];
      matchedCount += 2;
      cursor += 2;
      si++;
      continue;
    }

    // 4. Offset +1 lookahead (1 word skipped or mispronounced) — guarded against short-particle false jumps
    if (cursor + 1 < words.length && (matchOne(si, cursor + 1) || matchTwoSpoken(si, cursor + 1))) {
      const twoSp = !matchOne(si, cursor + 1) && matchTwoSpoken(si, cursor + 1);
      const nextSi = si + (twoSp ? 2 : 1);
      const confirmedByNext = nextSi < primary.length && (matchOne(nextSi, cursor + 2) || matchTwoSpoken(nextSi, cursor + 2));
      const settled = isFinal || unmatched.length >= 1 || nextSi < primary.length;
      if (confirmedByNext || (settled && isDistinctive(words[cursor + 1].ar))) {
        markBypassed(cursor, unmatched);
        markOk(cursor + 1);
        unmatched = [];
        matchedCount++;
        cursor += 2;
        si = nextSi;
        continue;
      }
    }

    // 5. Offset +2 lookahead (2 words skipped/mispronounced) — requires strict 2-word consecutive confirmation
    if (cursor + 2 < words.length && matchOne(si, cursor + 2)) {
      const confirmedByNext = si + 1 < primary.length && (matchOne(si + 1, cursor + 3) || matchTwoSpoken(si + 1, cursor + 3));
      const confirmedAtPageEnd = isFinal && cursor + 2 === words.length - 1 && isDistinctive(words[cursor + 2].ar) && skeletonAr(words[cursor + 2].ar).length >= 4;
      if (confirmedByNext || confirmedAtPageEnd) {
        const poolTokens = unmatched.slice(-2);
        markBypassed(cursor, poolTokens);
        markBypassed(cursor + 1, poolTokens);
        markOk(cursor + 2);
        unmatched = [];
        matchedCount++;
        cursor += 3;
        si++;
        continue;
      }
    }

    // 6. Unmatched spoken token: ignore harmless repeat of the word just matched or 1-letter connector fragments
    const tok = primary[si];
    if (cursor > 0 && wordsMatch(tok, words[cursor - 1].ar)) {
      si++;
      continue;
    }
    // the model, or the reciter, going over the last words again
    if (whisper && words.slice(Math.max(0, cursor - 8), cursor).some(w => wordsMatch(tok, w.ar))) {
      si++;
      continue;
    }
    if (normalizeAr(tok).length >= 2) {
      unmatched.push(tok);
      if (unmatched.length > 3) unmatched.shift();
    }
    si++;
  }

  // On finalized utterance, only flag the current expected word ORANGE if the spoken token plausibly attempted it
  if (isFinal && unmatched.length > 0 && cursor < words.length) {
    const expected = words[cursor];
    if (vStatus[expected.id] !== 'ok') {
      let bestTok = unmatched[0], bestSim = -1;
      for (const tok of unmatched) {
        const sim = wordSimilarity(tok, expected.ar);
        if (sim > bestSim) { bestSim = sim; bestTok = tok; }
      }
      const minSim = matchedCount > 0 ? 0.18 : (source === 'whisper' ? 0.48 : 0.42);
      if (whisper && (known[expected.id] === 'ok' || soundsLike(bestTok, expected.ar))) {
        markBypassed(cursor, [bestTok]);
        cursor++;
      } else if (bestSim >= minSim && normalizeAr(bestTok).length >= 2) {
        vStatus[expected.id] = 'mis';
        vHeard[expected.id] = bestTok;
        over[expected.id] = false;
        lastIndex = cursor;
        cursor++;
      }
    }
  }

  return { cursor, vStatus, vHeard, over, matchedCount, lastIndex, unclear: whisper && cursor < words.length && unmatched.length > 0 };
}
