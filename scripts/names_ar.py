"""The Arabic edition of the book of build_names.py, read from its PDF.

The PDF has no usable text: its main font gives one code of its own to each drawing of a letter, and the verses are written with the
fonts of the King Fahd Complex, one per page of the mushaf, one code per word. So:
  - LETTERS says what each drawing of the font is (read on the drawings themselves);
  - a word of a verse is found by its rank in its page of the mushaf, and only its place is kept: the app shows its own text;
  - the calligraphies (« may Allah be pleased with him »…) are written in full, the same words;
  - lines are put together into paragraphs; what only stretches a line (kashidas) and page decorations are left out.
"""
import collections, re, unicodedata
import pymupdf

LETTERS = '''01 لله|02 بم|03 تم|04 ثم|05 لم|10 لمح|11 لمج|12 لج|13 لح|15 بر|16 تر|17 ير|18 سم|19 شم|1a له|1d بي|1e تي|1f ني|20  |21 !|22 "|23 »|24 «|28 )|29 (|2a ❖|2c ،|2d -|2e .
30 ٠|31 ١|32 ٢|33 ٣|34 ٤|35 ٥|36 ٦|37 ٧|38 ٨|39 ٩|3a :|3b ؛|3f ؟|41 ا|42 ا|43 أ|44 أ|45 آ|46 آ|47 إ|48 إ|49 ب|4a ب|4b ب|4c ب|4d ت|4e ت|4f ت|50 ت|51 ث|52 ث|53 ث|54 ث|55 ج|56 ج|57 ج|58 ج|59 ح|5a ح|5b ]|5c ح|5d [|5f ـ
60 ح|61 خ|62 خ|63 خ|64 خ|65 د|66 د|67 ذ|68 ذ|69 ر|6a ر|6b ز|6c ز|6d س|6e س|6f س|70 س|71 ش|72 ش|73 ش|74 ش|75 ص|76 ص|77 ص|78 ص|79 ض|7a ض|7c ض|7e ض|7f ط|80 بج|81 بح|82 بخ|83 تج|84 تح|85 تخ|86 لج|87 لح|88 لخ|89 مج|8a مح|8b مخ|8c نج|8d نح|8e نخ|8f يج
90 يح|91 يخ|92 بن|93 تن|94 ين|95 لى|96 بم|97 تم|98 نم|99 يم|9a جم|9b حم|9c خم|9d لم|9e مم|9f في|a1 ط|a2 ط|a3 ظ|a4 ظ|a5 ظ|a7 ع|a8 ع|a9 ع|aa ع|ab غ|ac غ|ad غ|ae غ|af ف|b0 ف|b1 ف|b2 ف|b3 ق|b4 ق|b5 ق|b6 ق|b7 ك|b8 ك|b9 ك|ba ك|bb ل|bc ل|bd ل|be ل|bf م
c0 م|c1 م|c2 م|c3 ن|c4 ن|c5 ن|c6 ن|c7 ه|c8 ه|c9 ه|ca ه|cb و|cc و|cd ي|ce ي|cf ي|d0 ي|d1 ة|d2 ة|d3 ى|d4 ى|d5 ء|d6 ئ|d7 ئ|d8 ئ|d9 ئ|da ؤ|db ؤ|dc لا|dd لا|de لأ|df لأ|e0 لآ|e1 لآ|e2 لإ|e3 لإ
e4 \u064e|e5 \u064f|e6 \u0652|e7 \u064b|e8 \u064c|e9 \u0651|ea \u0650|eb \u064d|ec \u0651\u064e|ed \u0651\u064f|ee \u0651\u064b|ef \u0651\u064c|f0 \u0651\u0650|f1 ط|f2 \u064e|f3 \u064f|f4 \u0652|f5 \u064b|f6 \u064c|f7 \u0651|f8 \u0650|f9 \u064d|fa \u0651\u064e|fb \u0651\u064f|fc \u0651\u064b|fd \u0651\u064c|fe \u0651\u0650|ff  '''
LETTERS = {chr(0xf200 + int(x[:2], 16)): x[3:] for line in LETTERS.split('\n') for x in line.split('|')}
# drawings joined to the letter that follows, and to the one before: there is no space between two of them
NEXT = {chr(0xf200 + int(x, 16)) for x in ('04 10 11 18 19 1a 49 4a 4d 4e 51 52 55 56 59 5a 5f 61 62 6d 6e 71 72 75 76 79 7a 7f f1 80 81 82 83 84 85 86 87 88 89 8a 8b 8c 8d 8e 8f'
    ' 90 91 96 97 98 99 9a 9b 9c 9d 9e a3 a4 a7 a8 ab ac af b0 b3 b4 b7 b8 bb bc bf c0 c3 c4 c7 c8 cd ce d6 d7').split()}
BEFORE = {chr(0xf200 + int(x, 16)) for x in ('15 16 17 1d 1e 1f 42 44 46 48 4a 4b 4e 4f 52 53 56 57 5a 5c 5f 62 63 66 68 6a 6c 6e 6f 72 73 76 77 7a 7c f1 92 93 94 a1 a4 a5 a8 a9'
    ' ac ad b0 b1 b4 b5 b8 b9 bc bd c0 c1 c4 c5 c8 c9 cc ce cf d2 d3 d7 d8 db dd df e1 e3').split()}
SAID = {0x20: ' ', 0x62: 'عز وجل', 0x63: 'سبحانه وتعالى', 0x64: 'جل جلاله', 0x65: 'جل وعلا', 0x66: 'تبارك وتعالى', 0x67: 'صلى الله عليه وسلم',
        0x68: 'رضي الله عنه', 0x69: 'رضي الله عنها', 0x6a: 'رضي الله عنهم', 0x6b: 'رضي الله عنهما', 0x6d: 'عليه الصلاة والسلام',
        0x6e: 'عليه السلام', 0x70: 'عليهم السلام', 0x71: 'عليهما السلام', 0x72: 'رحمه الله', 0x73: 'رحمهم الله'}
MARKS = set('\u064b\u064c\u064d\u064e\u064f\u0650\u0651\u0652')
DRAWINGS = ('Zapf', 'Wing', 'ARIDI', 'ornam', 'Mcs-', 'DecoTypeThuluthII', 'AdvertisingBold')
# codes of a page of the mushaf in these fonts, in the order of the signs: words, pause marks, numbers of verses
RANK = {chr(c): i for i, c in enumerate([*range(0x21, 0x7f), 0x1b6, *(c for c in range(0xa1, 0x100) if c not in (0xad, 0xb7))])}
# these pages do not start with the same word in the older printing the fonts come from: signs to add (found with the numbers printed after
# the verses, then checked: width of each word against the same word in the fonts of the app, and the same quotation in French and in English)
SHIFT = {117: 1, 122: -23, 145: 11, 532: -10, 533: -7, 534: -10, 568: -6, 570: -8, 576: -4, 584: -7, 588: 9, 590: 10, 593: 19, 594: 11, 595: 11, 596: 23, 598: 35, 599: 28, 600: 24}
# the opening of the Quran, put together by the author with words printed in other surahs: shown where it is
OPENING = {(27, 30, 4, 30, 7): (1, 1, 0, 1, 3), (10, 10, 10, 10, 13): (1, 2, 0, 2, 3), (7, 43, 11, 45, 8): (1, 2, 0, 2, 3)}
# words cut by the drawing of a line, and vowels typed after a space or a comma, that belong to no letter
CUT = [('المتفر\u0651\u0650 د', 'المتفر\u0651\u0650د'), ('رسالة إ لى', 'رسالة إلى'), ('عز وجل َقال', 'عز وجل قال'), ('الماء؛ً', 'الماء؛')]
END, TABLE = 462, (468, 473)  # last page of the last name; the table of contents
GREEN, BLUES = 0x8000, (0xff, 0x80)


class Mushaf:
    """Every sign of the mushaf in its order: (surah, verse, rank of the word in the verse, '' for a word)"""
    def __init__(self, pages):  # {page: [(surah, verse, text)]}, from public/data/p
        self.signs, self.start, self.words, seen = [], {}, {}, collections.Counter()
        for n in sorted(pages):
            self.start[n] = len(self.signs)
            for s, a, text in pages[n]:
                i = seen[s, a]; seen[s, a] += 1
                self.words.setdefault((s, a), []).append(text)
                for part in text.split():
                    self.signs.append((s, a, i, '' if re.search('[\u0621-\u064a\u0671]', part) else part))

    def sign(self, page, code):
        return self.signs[self.start[page] + SHIFT.get(page, 0) + RANK[code]]


def frames(path):
    """The pages that open a chapter: its title is there in calligraphy, with its number"""
    with pymupdf.open(path) as book:
        return [i + 1 for i, page in enumerate(book) if 0 < i and {'DecoTypeThuluthII', 'AdvertisingBold'} <= {f[3].split('+')[-1] for f in page.get_fonts()}
                and sum('AdvertisingBold' in s['font'] and 57 < s['origin'][1] < 172 for b in page.get_text('dict')['blocks'] for l in b.get('lines', []) for s in l['spans'])]


def read(path, mushaf, first, last):
    """[(page, right edge, left edge, height, [(sign, colour, font)])], line by line, from page `first` to page `last`"""
    out = []
    with pymupdf.open(path) as book:
        for n in range(first - 1, last):
            out += lines(book[n], n + 1, mushaf)
    return out


def sign(font, code, mushaf):
    if any(x in font for x in ('Mohanad', 'SKR-', 'AL-Mateen')):
        return LETTERS[code]
    if font.startswith('KFGQPCA'):
        return ' ' + SAID[ord(code) & 0xff] + ' ' if code.strip() and code != '\uf020' else ' '
    if font == 'CTraditionalArabic' and code == '\u0623':
        return ' ' + SAID[0x64] + ' '
    if font == 'QCF_BSML':
        return {')': '﴿', '(': '﴾'}.get(code, ' ')
    if font.startswith('QCF_P'):
        return mushaf.sign(int(font[5:8]), code) if code.strip() else ''
    if font.startswith('QCF2'):  # one verse, in the fonts of a later edition: 35:10, seven words
        return ((35, 10, min(ord(code) - 0xfcac, 6), 'ۚ' if code == '\ufcb3' else '') if code.strip() else '')
    if font.startswith(DRAWINGS):
        return ''
    if font == 'mylotus' and code == ']':
        return '['
    text = unicodedata.normalize('NFKC', code)
    text = {'(': ')', ')': '(', '[': ']', ']': '[', '«': '»', '»': '«', 'الله': 'لله'}.get(text, text)  # drawn from left to right; its ا is apart
    return ' ' if not text.strip() or '\ue000' <= text <= '\uf8ff' else text


def lines(page, n, mushaf):
    signs, spaces = [], []
    for block in page.get_text('rawdict', sort=False)['blocks']:
        for line in block.get('lines', []):
            for span in line['spans']:
                before = None  # from right to left, a mark comes after its letter
                for c in reversed(span['chars']):
                    (x0, _, x1, _), y = c['bbox'], c['origin'][1]
                    if not 57 < y < 488 or (span['size'] < 5 and 'Mohanad' not in span['font']):
                        continue  # above and below: the decoration of the page
                    s = sign(span['font'], c['c'], mushaf)
                    if s == ' ':
                        spaces.append((x0, x1, y))
                    elif s and isinstance(s, str) and set(s) <= MARKS and before:
                        before['s'] += s
                    elif s:
                        before = {'s': s, 'x0': x0, 'x1': x1, 'y': y, 'c': span['color'], 'f': span['font'], 'k': c['c']}
                        signs.append(before)
    signs.sort(key=lambda a: a['y'])
    rows = []
    for a in signs:
        if rows and a['y'] - rows[-1][-1]['y'] <= 6:
            rows[-1].append(a)
        else:
            rows.append([a])
    for i in range(len(rows) - 1, 0, -1):  # the call of a note, a little higher than its line
        if len(rows[i - 1]) <= 3 and rows[i][0]['y'] - rows[i - 1][0]['y'] <= 10:
            rows[i - 1:i + 1] = [rows[i] + rows[i - 1]]
    out = []
    for row in rows:
        row.sort(key=lambda a: (-a['x1'], -a['x0']))
        low, high = min(a['y'] for a in row) - 3, max(a['y'] for a in row) + 3
        near, line = [s for s in spaces if low <= s[2] <= high], []
        for before, a in zip([None, *row], row):
            if before:
                gap = before['x0'] - a['x1']
                space = gap > .3 and any(a['x1'] - .6 <= (s[0] + s[1]) / 2 <= before['x0'] + .6 for s in near)
                space = space and not (before['k'] in NEXT and a['k'] in BEFORE)
                if space or gap > 2.9:
                    line.append((' ', before['c'], before['f'], gap))
            line.append((a['s'], a['c'], a['f'], 0))
        out.append((n, row[0]['x1'], min(a['x0'] for a in row), row[0]['y'], line))
    return out


def flip(text):  # digits are drawn from left to right, the rest from right to left
    return re.sub('[٠-٩]+', lambda m: m[0][::-1], text)


def tidy(text):
    text = re.sub('(?<![\u0621-\u0652])ه(?![\u0621-\u0652])', 'هـ', text.replace('ـ', ''))  # the hijri era
    text = re.sub('([\u064b-\u0652])\\1+', r'\1', text)  # the same mark typed twice, one on the other
    text = re.sub('([\u064b-\u0650])\u0651', '\u0651\\1', text)  # the same two marks, always in the same order
    text = re.sub(r'\s+', ' ', flip(re.sub('﴿', ' ﴿', re.sub('﴾', '﴾ ', text))))
    text = re.sub(r' (?=[،؛:.!؟)\]»])', '', text)
    return re.sub(r'(?<=[(\[«]) ', '', text).strip()


def contents(rows):
    """[(title, page)] of the chapters, from the table at the end of the book"""
    out = []
    for *_, row in rows:
        m = re.fullmatch(r'[٠-٩، ]+\)(.+?) ([٠-٩]+)', tidy(''.join(s if isinstance(s, str) else '' for s, *_ in row)))
        if m:
            out.append((m[1].strip(), int(m[2])))
    return out


def chapters(rows, titles):
    """[{ t: title, b: blocks }], a block being ['h', text], ['b', half of a line of poetry, other half] or ['p', text], with <d> for a hadith
    and <a>surah,verse,first word,verse,last word</a> for words of the Quran"""
    out, starts, last, note = [], {page: title for title, page in titles}, None, []
    for page, right, left, y, row in rows:
        if page in starts and (not out or out[-1]['page'] != page):
            if note:
                out[-1]['b'] += note; note = []
            out.append({'t': starts[page], 'page': page, 'b': []}); last = None
        if page in starts and y < 172:
            continue  # the frame of the title
        if sum('Lotus' in f for s, c, f, _ in row) > len(row) * .7:  # a note under the page: at the end of its chapter
            line = [x for x in row if x[0] != '=']
            if note and right > 330:
                note[-1][1] += [(' ', *row[0][1:3], 0)] + line
            else:
                note.append(['p', line])
            continue
        inks = collections.Counter('h' if 'SKR-' in f else 'b' if c in BLUES else 'p' for s, c, f, _ in row if s != ' ')
        kind, blocks = inks.most_common(1)[0][0], out[-1]['b']
        if kind == 'b':
            cut = max(range(len(row)), key=lambda i: row[i][3])
            halves = [row[:cut], row[cut + 1:]] if row[cut][3] > 9 else [row]
            for half in halves:
                if last == 'b' and len(blocks[-1]) == 2:
                    blocks[-1].append(half)
                else:
                    blocks.append(['b', half])
                last = 'b'
        elif last == kind == 'h' or last == kind == 'p' and right > 330:  # a paragraph starts a little further in
            blocks[-1][1] += [(' ', *row[0][1:3], 0)] + row
        else:
            blocks.append([kind, row])
        last = kind
    return out


def written(row, mushaf, colours=True):
    out, ink, run = '', '', []

    def close():
        nonlocal out, run
        words = [s for s in run if not s[3]]
        if words:
            (s, a, i, _), (_, b, j, _) = words[0], words[-1]
            place = OPENING.get((s, a, i, b, j))
            if not place:
                for (s1, a1, i1, _), after in zip(words, words[1:]):
                    assert after[:3] in ((s1, a1, i1 + 1), (s1, a1 + 1, 0)) and (after[1] == a1 or i1 + 1 == len(mushaf.words[s1, a1])), (words[0], after)
            out += '<a>' + ','.join(map(str, place or (s, a, i, b, j))) + '</a>'
        run = []

    for s, c, f, _ in row:
        if isinstance(s, tuple):
            if ink:
                out += f'</{ink}>'; ink = ''
            run.append(s); continue
        if run and s != ' ':
            close()
        if s == ' ':
            if not run:
                out += s
            continue
        if s in '«»[]﴿﴾':
            now = ''
        elif 'Mohanad' in f and re.search('[\u0621-\u064a]', s):
            now = 'd' if colours and c == GREEN else ''
        else:
            now = ink  # a sign has no colour of its own
        if now != ink:
            out += (f'</{ink}>' if ink else '') + (f'<{now}>' if now else ''); ink = now
        out += s
    close()
    out = tidy(out + (f'</{ink}>' if ink else ''))
    out = re.sub(r'(\s*)</d>', r'</d>\1', re.sub(r'<d>(\s*)', r'\1<d>', out))
    return out.replace('﴿ <', '﴿<').replace('»[', '» [')


def build(path, mushaf, first_number, skipped):
    """{chapter number: { t: title, b: blocks }}, with the numbers of the other editions, and the leftovers that were found"""
    pages, used, out = frames(path), set(), {}
    table = [title for title, _ in contents(read(path, mushaf, *TABLE))]
    assert len(pages) == len(table) == 79, (len(pages), len(table))
    rows = read(path, mushaf, pages[0], END)
    for n, chapter in enumerate(chapters(rows, list(zip(table, pages))), first_number):
        if n in skipped:
            continue
        blocks = []
        for kind, *parts in chapter['b']:
            texts = []
            for part in parts:
                text = written(part, mushaf, kind == 'p')
                for old, new in CUT:
                    if old in text:
                        text = text.replace(old, new); used.add(old)
                texts.append(text)
            assert kind != 'b' or len(texts) == 2, (chapter['page'], texts)
            blocks.append([kind, *texts])
        out[n] = {'t': chapter['t'] + ' جل جلاله', 'b': blocks}  # as in the frame at the top of the chapter
    return out, len(used)
