"""The chapters that explain the names of Allah, copied from a book: src/library/data/book.fr.json, book.en.json and book.ar.json.

  « Allah, que Sa Grandeur soit Magnifiée, Le Compagnon des aimants », ‘Abdullah ibn Mushabbib al-Qahtani, published by IslamHouse.com.
  Rights: docs/DROITS.md.

The text is the one of the book, letter for letter: nothing is added, removed, corrected or generated. The only treatments are:
  - lines put together into paragraphs, page numbers and the numbers printed between two chapters left out;
  - the verses in Arabic, which a PDF gives with their letters mixed up, are not copied: each quotation is looked for in the text of the app
    (public/data), and what is kept is its place: surah, first word, last word;
  - MISPRINTS and LEFTOVERS below, one by one: a verse in Arabic that is not the one translated just under it, and Arabic letters
    or signs forgotten in the middle of a sentence.
The Arabic edition, whose PDF has no readable text, is read by names_ar.py.
Chapters about names that are not in the list of the app are left out (src/library/book.js tells which chapter goes with each name), and WAITING.

Needs: python3 -m venv x && x/bin/pip --isolated install --index-url https://pypi.org/simple pymupdf rapidfuzz
Run: x/bin/python scripts/build_names.py <folder for the PDF files>, after npm run data.
"""
import collections, glob, hashlib, json, os, re, sys, urllib.request
from concurrent.futures import ProcessPoolExecutor
import pymupdf
from rapidfuzz.distance import Levenshtein
import names_ar

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SITE = 'https://d1.islamhouse.com/data/'
BOOKS = {
    'fr': (SITE + 'fr/ih_books/single/fr-allah-que-sa-grandeur-soit-magnifiee-le-compagnon-des-aimants.pdf', '6223e49722006a537d54e1f9d3fbb8603475d508e4bf97c464107f53a2fb34a8'),
    'en': (SITE + 'en/ih_books/single/en-2830513-allah-almighty-is-the-close-companions.pdf', 'b689d5d1a922867b9f28ce15be8cdfb958a06c8f8144a5d026a38c5f2de6e82b'),
    'ar': (SITE + 'ar/ih_books/single-03/ar-anis-almuhabiyn.pdf', 'df9db1789780d2b6091b35763cf5e10901b3d549da7920f37996a249719ba972'),
}
# chapters are numbered as they come, the four introductions included: the same numbers in both languages up to 82
CHAPTERS = {'fr': 89, 'en': 85}
SKIPPED = {0, 1, 2, 3, 64, 65, 67, 75, 80, 83}
LAST = {'fr': 85, 'en': 82}
# French only, As-Sayyid: a sentence calls Allah « Le Tyran » where the English one speaks of His vanquishing power. IslamHouse was told and agrees (1 January 2027): left out until the file is corrected.
WAITING = {('fr', 79)}
# A quotation is (language, chapter, block). Its place: surah, verse, first word, verse, last word (from 0).
# Read on the page: too short, or too mixed up, to be sure by the letters alone.
READ = {
    ('fr', 63, 59): (10, 71, 0, 71, 32),
    ('fr', 63, 62): (3, 160, 0, 160, 17),
    ('en', 79, 39): (3, 39, 15, 39, 15),
}
# Another verse was printed than the one translated and named just under it: the verse translated is shown.
MISPRINTS = {
    ('fr', 7, 31): (21, 84, 0, 84, 6),
    ('fr', 8, 83): (7, 56, 9, 56, 14),
    ('en', 8, 78): (7, 56, 9, 56, 14),
    ('en', 8, 94): (19, 85, 0, 85, 5),
    ('en', 10, 46): (13, 28, 0, 28, 10),
    ('fr', 68, 13): (29, 69, 0, 69, 8),
    ('en', 68, 13): (29, 69, 0, 69, 8),
    ('fr', 84, 26): (16, 32, 5, 32, 11),
}
LEFTOVERS = [
    ('monothéisme ظ "', 'monothéisme "'),
    ('(16) َكَّل ) Oh', '(16) Oh'),
    ('(88) إ Excepté', '(88) Excepté'),
    ('(27) إ Certes', '(27) Certes'),
    ('(56) مَا Je', '(56) Je'),
    ('[األنبياء:88]. [Les', '[Les'),
    ('le Prophète </d>ي<d> lui', 'le Prophète lui'),
    ('[ِSurat', '[Surat'),
    ('، {', '{'),
    ('- ؛ afin', '- ; afin'),
]

INK = {0x374c80: 'title', 0xc0504d: 'h', 0x1e5e9f: 'v', 0x7f7f7f: 'd'}  # the colours of the book: titles, subtitles, verses, hadiths
ARABIC = re.compile('[\u0621-\u064a\u0671\ufb50-\ufdf9\ufe70-\ufeff]')
LATIN = re.compile('[A-Za-zÀ-ÿĀ-žḀ-ỿ]')
NUMBER = re.compile(r'\s*\d+(\s*-\s*\d+)*\s*')
Count = collections.Counter


def read(path):
    """[{ t: title, b: blocks }], a block being ['h', text], ['p', text with <v> and <d>] or ['a', letters of a verse, page]"""
    chapters, verse, last = [], None, 0

    def close():
        nonlocal verse
        if verse:
            chapters[-1]['b'].append(['a', *verse])
        verse = None

    for page in pymupdf.open(path):
        for block in page.get_text('dict', sort=False)['blocks']:
            for line in block.get('lines', []):
                text, x, y = ''.join(s['text'] for s in line['spans']), round(line['bbox'][0]), line['bbox'][1]
                spans = [[INK.get(s['color'], ''), s['text']] for s in line['spans'] if s['text']]
                if not text.strip() or (NUMBER.fullmatch(text) and (y > 555 or 180 < x < 215) and not spans[0][0]):
                    continue
                inks = Count()
                for ink, t in spans:
                    inks[ink] += len(t.strip())
                ink = inks.most_common(1)[0][0]
                if ink == 'title' and max(s['size'] for s in line['spans']) < 20:
                    close()
                    if chapters and not chapters[-1]['b']:
                        chapters[-1]['t'] += text  # a title on two lines
                    else:
                        chapters.append({'t': text, 'b': []})
                    continue
                if not chapters:
                    continue
                if ink == 'v' and not LATIN.search(text) and (verse or ARABIC.search(text)):
                    if verse and re.search(r'\[[^\]]*\d[^\]]*\]\s*$', verse[0]) and ARABIC.search(text):
                        close()  # another verse right after one that is finished
                    verse = [(verse[0] if verse else '') + text, page.number + 1]
                    continue
                close()
                blocks, kind = chapters[-1]['b'], 'h' if ink == 'h' else 'p'
                if blocks and blocks[-1][0] == kind and (abs(y - last) < 3 or x < 33):  # a paragraph starts a little further in
                    blocks[-1][1] += spans
                else:
                    blocks.append([kind, spans])
                last = y
    close()
    return chapters


def written(kind, spans):
    out, before = '', ''
    for ink, text in spans:
        if kind == 'p' and not re.sub('[\ufdfa\ufdfb]', '', text).strip():
            ink = before  # a space or ﷺ, whatever its colour
        elif kind != 'p' or ink not in 'vd':
            ink = ''
        if ink != before:
            out += (f'</{before}>' if before else '') + (f'<{ink}>' if ink else '')
            before = ink
        out += text
    return re.sub(r'\s+', ' ', out + (f'</{before}>' if before else '')).strip()


# ---------- the verses, found again in the text of the app ----------
DATA = os.path.join(ROOT, 'public', 'data')
WORDS, NAMES = {}, []


def quran():
    if WORDS:
        return
    for i in range(len(glob.glob(f'{DATA}/p/*.json'))):
        for page in json.load(open(f'{DATA}/p/{i}.json')):
            for line in page['l']:
                if line[0] == 't':
                    for s, a, _, text, *_ in line[1]:
                        WORDS.setdefault((s, a), []).append(bare(text))
    NAMES.extend(Count(letters(x[0])) for x in json.load(open(f'{DATA}/core.json'))['surahs'])


def bare(text):  # without ه, which the PDF also gives for a shadda
    text = re.sub('[ٱأإآ]', 'ا', text).replace('ى', 'ي').replace('ئ', 'ي').replace('ؤ', 'و')
    return re.sub('[^ابتثجحخدذرزسشصضطظعغفقكلمنوي]', '', text)


def letters(text):
    return re.sub('[أإآٱ]', 'ا', re.sub('[^ء-ي]', '', text))


def far(a, b):
    return sum((a - b).values()) + sum((b - a).values())


def nearest(surah, first, last, body):
    words = [(a, i, w) for a in range(max(1, first), last + 1) for i, w in enumerate(WORDS.get((surah, a), []))]
    here, best = Count(body), (9, 9)
    for i in range(len(words)):
        size, count = 0, Count()
        for j in range(i, len(words)):
            size += len(words[j][2]); count.update(words[j][2])
            if size < len(body) * .8:
                continue
            if size > len(body) * 1.25 + 3:
                break
            wrong = far(here, count) / len(body)
            if wrong < best[0] + .05:
                score = wrong + .2 * Levenshtein.distance(body, ''.join(w for *_, w in words[i:j + 1])) / len(body)
                if score < best[1]:
                    best = (wrong, score, surah, *words[i][:2], *words[j][:2])
    return best


def place(text):
    """(share of wrong letters, surah, verse, word, verse, word), the reference as printed"""
    text = re.sub('[()\u200e\u200f]', '', text)
    end = re.search(r'﴾\s*[:.]*\s*\[([^\[\]]*)', text) or re.search(r'\[([^\[\]]*)', text)
    numbers = [int(n) for n in re.findall('[0-9]+', text)]
    if not end or not numbers:
        return None, text
    head, rest = end[1], text[end.end():]
    name = Count(letters(head.split('﴾')[0].replace('سورت', '')))
    body = bare(text[:end.start()] + (head.split('﴾')[1] if '﴾' in head else '') + (rest if re.search('[﴾﴿]', rest) else ''))
    if not body:
        return None, text
    away = [far(name, n) for n in NAMES]
    surahs = [i + 1 for i, n in enumerate(away) if n <= max(1, min(away))]  # الشرح and الحشر have the same letters
    first, last = numbers[0], numbers[-1]
    if not first <= last <= first + 12:
        last = first + (len(numbers) > 1)
    best = min(nearest(s, first, last, body) for s in surahs)
    if best[0] > .12:  # the number printed may be the one of the verse before or after
        best = min(best, *(nearest(s, first - 2, last + 2, body) for s in surahs))
    return (best[0], *best[2:]), (numbers, text)


def mushaf():
    pages = {}
    for i in range(len(glob.glob(f'{DATA}/p/*.json'))):
        for page in json.load(open(f'{DATA}/p/{i}.json')):
            pages[page['n']] = [(s, a, text) for line in page['l'] if line[0] == 't' for s, a, _, text, *_ in line[1]]
    return names_ar.Mushaf(pages)


def keep(lang, chapters):
    with open(f'{ROOT}/src/library/data/book.{lang}.json', 'w', encoding='utf-8') as f:
        json.dump(chapters, f, ensure_ascii=False, separators=(',', ':'))


def build(lang, folder):
    url, sha = BOOKS[lang]
    path = os.path.join(folder, lang + '.pdf')
    if not os.path.exists(path):
        urllib.request.urlretrieve(url, path)
    if hashlib.sha256(open(path, 'rb').read()).hexdigest() != sha:
        raise SystemExit(f'{url}: another edition, to be compared before it is used')
    if lang == 'ar':  # the first name is chapter 4 in the other editions, after four introductions
        out, found = names_ar.build(path, mushaf(), 4, SKIPPED)
        keep(lang, out)
        return lang, len(out), sum(x.count('<a>') for c in out.values() for b in c['b'] for x in b), [f'{found} of the {len(names_ar.CUT)} words cut by a line']
    quran()
    chapters, used = read(path), set()
    assert len(chapters) == CHAPTERS[lang], len(chapters)
    out, notes = {}, []
    for i, c in enumerate(chapters):
        if i in SKIPPED or i > LAST[lang] or (lang, i) in WAITING:
            continue
        blocks = []
        for j, (kind, content, *page) in enumerate(c['b']):
            if kind != 'a':
                text = written(kind, content)
                for old, new in LEFTOVERS:
                    if old in text:
                        text = text.replace(old, new); used.add(old)
                blocks.append([kind, text]); continue
            by_hand = READ.get((lang, i, j)) or MISPRINTS.get((lang, i, j))
            if by_hand:
                blocks.append(['a', *by_hand]); continue
            found, printed = place(content)
            if not found or found[0] > .1:
                raise SystemExit(f'{lang}, page {page[0]}: not recognised {found} {content!r}')
            if (found[2], found[4]) != (printed[0][0], printed[0][-1]):
                notes.append(f'{lang}, page {page[0]}: {found[1]}:{found[2]}-{found[4]}, read {printed[0]} on the page (numbers cut by the end of a line are turned round)')
            blocks.append(['a', *found[1:]])
        out[i] = {'t': re.sub(r'\s+', ' ', c['t']).strip(), 'b': blocks}
    notes.append(f'{len(used)} of the {len(LEFTOVERS)} leftovers')
    keep(lang, out)
    return lang, len(out), sum(b[0] == 'a' for c in out.values() for b in c['b']), notes


if __name__ == '__main__':
    with ProcessPoolExecutor() as pool:
        for lang, n, verses, notes in pool.map(build, BOOKS, [sys.argv[1]] * len(BOOKS)):
            print(lang, n, 'chapters,', verses, 'verses found in the text of the app', *notes, sep='\n  ')
