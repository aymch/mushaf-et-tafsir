"""Download the pinned sources and build public/data. Run: python scripts/build_data.py

Needs Python 3.10+, git, and an internet connection. Standard library only.
Downloads are kept in .data-cache/ so that a second run works offline.
"""
import base64, csv, gzip, io, json, os, re, shutil, subprocess, tarfile, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / '.data-cache'
OUT = (ROOT / 'public' / 'data').as_posix()
SP = (CACHE / 'files').as_posix()
MUSHAF = (CACHE / 'mushaf-layout').as_posix()
TAFSIR = (CACHE / 'tafsir_api' / 'tafsir').as_posix()
PAGES_PER_CHUNK = 4
TAFSIR_CHUNK = 1_200_000  # uncompressed bytes

# sources, pinned so that every build gives the same result
MUSHAF_REPO = ('https://github.com/zonetecde/mushaf-layout', '421e9eaa991897ecd50d7abb79160651a45976d3')
TAFSIR_REPO = ('https://github.com/spa5k/tafsir_api', '311a038bf532fa84566ca1bb2cdbeb210da3d5ed')
EDITIONS = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/93e6f64925ae76273520d636fcaaf061129f2316/editions'
NPM = {  # folder name -> tarball
    'muslims-community-quran-1.1.0': 'https://registry.npmjs.org/@muslims-community/quran/-/quran-1.1.0.tgz',
    'quran-qcf4-1.1.0': 'https://registry.npmjs.org/quran-qcf4/-/quran-qcf4-1.1.0.tgz',
    'quran-json-3.1.2': 'https://registry.npmjs.org/quran-json/-/quran-json-3.1.2.tgz',
}

TRANSLATIONS = [
    ('en1', 'eng-ummmuhammad', 'English', 'Saheeh International', 'en'),
    ('en2', 'eng-muhammadtaqiudd', 'English', 'Hilali & Khan', 'en'),
    ('nl', 'nld-sofianssiregar', 'Nederlands', 'Sofian S. Siregar', 'nl'),
    ('es', 'spa-muhammadisagarc', 'Español', 'Isa García', 'es'),
    ('de', 'deu-asfbubenheimand', 'Deutsch', 'Bubenheim & Elyas', 'de'),
    ('it', 'ita-hamzarobertopic', 'Italiano', 'Hamza R. Piccardo', 'it'),
    ('pt', 'por-samirelhayek', 'Português', 'Samir El-Hayek', 'pt'),
    ('tr', 'tur-diyanetvakfi', 'Türkçe', 'Diyanet Vakfı', 'tr'),
    ('ru', 'rus-elmirkuliev', 'Русский', 'Эльмир Кулиев', 'ru'),
    ('sq', 'sqi-sherifahmeti', 'Shqip', 'Sherif Ahmeti', 'sq'),
    ('bs', 'bos-besimkorkut', 'Bosanski', 'Besim Korkut', 'bs'),
    ('id', 'ind-indonesianislam', 'Bahasa Indonesia', 'Kementerian Agama', 'id'),
    ('ur', 'urd-fatehmuhammadja', 'اردو', 'فتح محمد جالندھری', 'ur'),
    ('fa', 'fas-islamhousecompe', 'فارسی', 'IslamHouse', 'fa'),
]

# Official versioned QuranEnc CSV editions (kept verbatim, including footnotes).
# id, key, version, csv_url, language, label, lang_code, publisher, page_url
QURANENC_FR = [
    (
        'fr1', 'french_hameedullah', '1.0.5',
        'https://quranenc.com/downloads/csv/french_hameedullah_v1.0.5-csv.1.csv',
        'Français', 'Muhammad Hamidullah', 'fr', 'QuranEnc',
        'https://quranenc.com/en/browse/french_hameedullah',
    ),
    (
        'fr2', 'french_rashid', '1.0.6',
        'https://quranenc.com/downloads/csv/french_rashid_v1.0.6-csv.1.csv',
        'Français', 'Rashid Maach', 'fr', 'QuranEnc',
        'https://quranenc.com/en/browse/french_rashid',
    ),
    (
        'fr3', 'french_montada', '1.0.0',
        'https://quranenc.com/downloads/csv/french_montada_v1.0.0-csv.1.csv',
        'Français', 'Centre International Nûr (Dr. Nabîl Ridwân)', 'fr', 'QuranEnc',
        'https://quranenc.com/en/browse/french_montada',
    ),
]

# id, source folder, language, short name, Arabic name, author line, description
# Not to be added without the written agreement of their publishers: Ibn Kathir abridged and Ma‘ariful Quran, in English.
# Al-Mukhtasar: credit line and version asked by the Tafsir Center (docs/DROITS.md). The French text is QuranEnc's V1.0.0.
TAFSIRS = [
    ('mukhtasar-fr', 'french-mokhtasar', 'fr', 'Al-Mukhtasar', 'المختصر', "Al-Mukhtasar fi Tafsir al-Qur'an al-Karim – Tafsir Center for Quranic Studies (V1.0.0)", 'Commentaire abrégé et accessible, verset par verset.'),
    ('tabari', 'ar-tafsir-al-tabari', 'ar', 'At-Tabari', 'جامع البيان', 'm. 310 H', 'Les avis des premières générations avec leurs chaînes, puis l’avis retenu par l’auteur. Notes de l’éditeur incluses.'),
    ('baghawi', 'ar-tafsir-al-baghawi', 'ar', 'Al-Baghawi', 'معالم التنزيل', 'm. 516 H', 'Tafsir par la transmission, de longueur moyenne.'),
    ('zamakhshari', 'al-kashshaf-al-zamakhshari', 'ar', 'Az-Zamakhshari', 'الكشاف', 'm. 538 H', 'Rhétorique et langue. L’auteur est mu‘tazilite ; des notes critiques accompagnent le texte.'),
    ('atiyya', 'al-muharrar-al-wajiz-ibn-atiyyah', 'ar', 'Ibn ‘Atiyya', 'المحرر الوجيز', 'm. 541 H', 'Langue, lectures et synthèse des avis, école andalouse.'),
    ('razi', 'tafsir-al-razi', 'ar', 'Fakhr ad-Din ar-Razi', 'مفاتيح الغيب', 'm. 606 H', 'Vaste commentaire théologique et argumentatif.'),
    ('qurtubi', 'ar-tafseer-al-qurtubi', 'ar', 'Al-Qurtubi', 'الجامع لأحكام القرآن', 'm. 671 H', 'Accent sur les règles juridiques, avec langue et lectures.'),
    ('juzayy', 'tafsir-ibn-juzay', 'ar', 'Ibn Juzayy', 'التسهيل', 'm. 741 H', 'Très concis. Certains versets n’ont pas d’entrée propre.'),
    ('kathir', 'ar-tafsir-ibn-kathir', 'ar', 'Ibn Kathir', 'تفسير القرآن العظيم', 'm. 774 H', 'Le Coran par le Coran, les hadiths et les récits des anciens.'),
    ('jalalayn', None, 'ar', 'Al-Jalalayn', 'تفسير الجلالين', 'al-Mahalli (m. 864 H) et as-Suyuti (m. 911 H)', 'Glose très brève, mot à mot.'),
    ('shawkani', 'fath-al-qadir-al-shawkani', 'ar', 'Ash-Shawkani', 'فتح القدير', 'm. 1250 H', 'Combine la transmission et l’analyse linguistique.'),
    ('saadi', 'ar-tafsir-as-saadi', 'ar', 'As-Sa‘di', 'تيسير الكريم الرحمن', 'm. 1376 H', 'Explication claire du sens et des enseignements.'),
    ('ashur', 'ar-tafseer-tahrir-al-tanwir', 'ar', 'Ibn ‘Ashur', 'التحرير والتنوير', 'm. 1393 H', 'Analyse linguistique et rhétorique, finalités du texte.'),
    ('muyassar', 'ar-tafsir-muyassar', 'ar', 'Al-Muyassar', 'التفسير الميسر', 'Complexe du Roi Fahd', 'Paraphrase simple en arabe contemporain.'),
    ('mukhtasar-en', 'en-tafsir-al-mukhtasar', 'en', 'Al-Mukhtasar', 'المختصر', "Al-Mukhtasar fi Tafsir al-Qur'an al-Karim – Tafsir Center for Quranic Studies", 'Short, accessible commentary.'),
    ('jalalayn-en', 'en-al-jalalayn', 'en', 'Al-Jalalayn', 'الجلالين', 'd. 864 H and 911 H', 'Very brief gloss, in English.'),
]


def download(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'mushaf-tafsir/0.1'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except OSError as e:
            if attempt == 3:
                raise SystemExit(f'Download failed: {url}\n{e}')
            time.sleep(2 ** attempt)


def save_file(url, path):
    path = Path(path)
    if not path.exists():
        data = download(url)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)


def checkout(repo, folder, patterns):
    """Fetch only the needed folders of one commit."""
    url, sha = repo
    folder = Path(folder)
    done, state = folder / '.ready', ' '.join([sha, *patterns])
    if done.exists() and done.read_text() == state:
        return
    print('Fetching', url)
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)

    def git(*args):
        subprocess.run(['git', '-C', str(folder), '-c', 'core.autocrlf=false', *args], check=True)

    git('init', '-q')
    git('remote', 'add', 'origin', url)
    git('config', 'core.repositoryformatversion', '1')
    git('config', 'extensions.partialClone', 'origin')
    git('sparse-checkout', 'set', '--no-cone', *patterns)
    git('fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', sha)
    git('checkout', '-q', 'FETCH_HEAD')
    done.write_text(state)


def fetch_sources():
    for name, url in NPM.items():
        target = Path(SP) / 'npm' / name
        if not target.exists():
            with tarfile.open(fileobj=io.BytesIO(download(url)), mode='r:gz') as tar:
                for m in tar.getmembers():
                    if m.isfile() and m.name.endswith(('.json', '.woff2')) and '..' not in m.name:
                        out = target / m.name
                        out.parent.mkdir(parents=True, exist_ok=True)
                        out.write_bytes(tar.extractfile(m).read())
    names = ['ara-quran-la', 'ara-quran-la3', 'ara-jalaladdinalmah'] + [t[1] for t in TRANSLATIONS]
    print(f'Fetching {len(names)} text editions')
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(lambda n: save_file(f'{EDITIONS}/{n}.json', f'{SP}/ed/{n}.json'), names))
    for _, key, ver, url, *_ in QURANENC_FR:
        save_file(url, f'{CACHE}/quranenc/{key}_v{ver}.csv')
    checkout(MUSHAF_REPO, MUSHAF, ['/mushaf/QPC2/', '/fonts/Surahs.ttf'])
    checkout(TAFSIR_REPO, CACHE / 'tafsir_api', [f'/tafsir/{t[1]}/' for t in TAFSIRS if t[1]])


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))


def b64(path):
    with open(path, 'rb') as f:
        return base64.b64encode(f.read()).decode()


def edition(name):
    q = load(f'{SP}/ed/{name}.json')['quran']
    assert [(v['chapter'], v['verse']) for v in q] == ORDER, name
    return [v['text'].strip() for v in q]


fetch_sources()
shutil.rmtree(OUT, ignore_errors=True)

meta = load(f'{SP}/npm/muslims-community-quran-1.1.0/package/dist/quran.json')
names_fr = load(f'{SP}/npm/quran-json-3.1.2/package/dist/quran_fr.json')
ORDER = [(s['id'], a['id']) for s in meta['surahs'] for a in s['ayat']]
COUNT = [len(s['ayat']) for s in meta['surahs']]
assert len(ORDER) == 6236

# ---------- pages: King Fahd Complex font QCF4 (1441 H edition), one font for about 14 pages ----------
# Each word has its character in that font, its text, and its character in the coloured (tajweed) font of the same edition,
# which uses the characters of QPC V2. The two sources cut the verses into words the same way, but for a few words corrected
# below. The signs ۞ and ۩ are kept with their word.
QCF = f'{SP}/npm/quran-qcf4-1.1.0/package'
font_map = load(f'{QCF}/font-map.json')
page_font = [int(font_map[str(p)].rsplit('_', 1)[1]) for p in range(1, 605)]
layout = {}
for p in range(1, 605):
    for ln in load(f'{MUSHAF}/mushaf/QPC2/page-{p:03d}.json')['lines']:
        for w in ln.get('words', []):
            s, a, n = map(int, w['location'].split(':'))
            text, glyphs = w['word'].replace('\u200f', ''), w['qpcV2'].replace(' ', '')
            if re.fullmatch(r'[٠-٩ ]+', text):
                continue
            if re.search(r'[٠-٩]', text):
                text, glyphs = re.sub(r'\s*[٠-٩]+\s*$', '', text), glyphs[:-1]
            layout.setdefault((s, a), []).append([n, text, glyphs])
# there, one character of the word 5 of 40:77 is given with the word 4
fix = sorted(layout[40, 77])
assert [len(w[2]) for w in fix[3:5]] == [2, 1]
fix[4][2], fix[3][2] = fix[3][2][1] + fix[4][2], fix[3][2][0]
# and these are given with the word before them: "بعد ما", "إل ياسين"
for key, n in (((2, 181), 3), ((8, 6), 4), ((13, 37), 8), ((37, 130), 3)):
    word = next(w for w in layout[key] if w[0] == n)
    one, two = word[1].split(' ', 1)
    assert len(word[2]) == 2, key
    layout[key].append([n + .5, two, word[2][1]])
    word[1:] = [one, word[2][0]]
ARABIC = str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩')

verse_page = [[0] * n for n in COUNT]
chunk, page_first, seen = [], [], set()
for p in range(1, 605):
    d = load(f'{QCF}/pages/{p:03d}.json')
    lines, first = [], None
    for ln in d['lines']:
        kinds = {w['type'] for w in ln['words']}
        if kinds & {'surah_header', 'bismillah'}:
            assert len(ln['words']) == 1, p
            w = ln['words'][0]
            lines.append(['h', w['sura']] if w['type'] == 'surah_header' else ['b', w['char']])
            continue
        lines.append(['t', [w for w in ln['words']]])
    # the words of each verse of the page, in the order of the page: [line, type, character]
    verses = {}
    for i, ln in enumerate(lines):
        if ln[0] == 't':
            for w in ln[1]:
                verses.setdefault(tuple(map(int, w['verse_key'].split(':'))), []).append((i, w['type'], w['text'], w['char']))
            ln[1] = []
    for (s, a), own in verses.items():
        assert (s, a) not in seen, ('verse split across pages', s, a)
        seen.add((s, a))
        verse_page[s - 1][a - 1] = p
        first = first or [s, a]
        assert own[-1][1] == 'end' and own[-1][0] == own[-2][0], (s, a)
        own, end = own[:-1], own[-1][3]
        words = sorted(layout[s, a])
        for n, (_, text, coloured) in enumerate(words):
            line, glyphs = own[0][0], []
            for kind, sign in (('quarter', '۞'), ('word', ''), ('word', '۩')):
                if sign in text:
                    i, found, plain, char = own.pop(0)
                    assert i == line and found == kind and (plain == '#1969') == (sign == '۩'), (s, a, text)
                    glyphs.append(char)
            if '۞' in text:
                coloured = coloured[0] + ' ' + coloured[1:]
            if '۩' in text:
                coloured = coloured[:-1] + ' ' + coloured[-1]
            if n == len(words) - 1:
                lines[line][1].append([s, a, ' '.join(glyphs) + end, f'{text} {a}'.translate(ARABIC), coloured])
            else:
                lines[line][1].append([s, a, ' '.join(glyphs), text, coloured])
        assert not own, ('words left', s, a, own)
    page_first.append(first)
    chunk.append({'n': p, 'l': lines})
    if len(chunk) == PAGES_PER_CHUNK or p == 604:
        dump(f'{OUT}/p/{(p - 1) // PAGES_PER_CHUNK}.json', chunk)
        chunk = []
os.makedirs(f'{OUT}/q', exist_ok=True)
for n in sorted(set(page_font)):
    shutil.copyfile(f'{QCF}/fonts-woff2/QCF4_Hafs_{n:02d}_W.woff2', f'{OUT}/q/{n}.woff2')
assert all(all(x) for x in verse_page), 'verse without page'

# ---------- juz boundaries ----------
juz, last = [], 0
for s in meta['surahs']:
    for a in s['ayat']:
        if a['juz'] != last:
            last = a['juz']
            juz.append([s['id'], a['id']])
assert len(juz) == 30

# ---------- transliteration ----------
# la3 keeps the hamza marks but a few of its verses are wrong, so each verse is
# only taken from it when its letters match the reference edition (la).
ref = edition('ara-quran-la')
la3 = edition('ara-quran-la3')
letters = lambda t: re.sub(r'[^a-z]', '', t.lower())
phon, fallback = [], 0
for a, b in zip(la3, ref):
    if letters(a) == letters(b):
        t = a
    else:
        t, fallback = b, fallback + 1
    phon.append(t.replace('AA', '‘').replace('/', '’'))
print('transliteration verses taken from reference edition:', fallback)

# The source writes the same letter for sounds that differ: h for ح and ه, s for ص and س, d for ض and د, t for ط and ت, th for ث, ذ and ظ.
# Each of these letters is matched with the Arabic letter it stands for, in the verse of the mushaf, and written its own way (asked by the author).
# Nothing else changes. The original at Tanzil underlines the same letters, with a few omissions: it was used to check the result.
SOUNDS = {'sh': 'ش', 'kh': 'خ', 'gh': 'غ', 'th': 'ثذظ', 'h': 'حهة', 's': 'سص', 'd': 'دض', 't': 'تطة', 'b': 'ب', 'j': 'ج', 'r': 'ر', 'z': 'ز',
          'f': 'ف', 'q': 'ق', 'k': 'ك', 'l': 'ل', 'm': 'م', 'n': 'ن', 'w': 'و', 'y': 'يى', '‘': 'ع'}
OWN = {'ح': 'ḥ', 'ص': 'ṣ', 'ض': 'ḍ', 'ط': 'ṭ', 'ظ': 'ẓ', 'ذ': 'dh'}
SILENT = set('اٱأإآءئؤىويـ')  # they may only carry or lengthen a vowel

def match(latin, arabic):
    """[(letters, place in latin, Arabic letter or None)], the closest match of the two writings, and what it costs."""
    arabic = re.sub('ص([\u064B-\u0652]*\u06DC)', r'س\1', arabic)  # 2:245 and 7:69: a small س above says how Hafs reads it
    text, marks = latin.lower(), re.sub(r'[^\u0621-\u063A\u0641-\u064A\u0671]', '', arabic)
    n, m, far = len(text), len(marks), 10 ** 9
    # state: (letters read, Arabic letters read) -> cost, way back; a doubled letter stands for the same Arabic letter
    best = [[(far, None)] * (m + 1) for _ in range(n + 1)]
    best[0][0] = (0, None)
    def go(i, j, cost, back):
        if cost < best[i][j][0]: best[i][j] = (cost, back)
    for i in range(n + 1):
        low = min(cost for cost, _ in best[i])
        for j in range(m + 1):
            cost = best[i][j][0]
            if cost == far or cost > low + 12: continue  # too far from the best one to win
            if j < m: go(i, j + 1, cost + (0.01 if marks[j] in SILENT else 3), (i, j, None))
            if i == n: continue
            if text[i] not in SOUNDS: go(i + 1, j, cost, (i, j, None))
            for size in (1, 2):
                unit = text[i:i + size]
                if len(unit) < size or unit not in SOUNDS: continue
                if j < m and marks[j] in SOUNDS[unit]: go(i + size, j + 1, cost, (i, j, marks[j]))
                if j and marks[j - 1] in SOUNDS[unit] and text[:i].endswith(unit): go(i + size, j, cost + 0.1, (i, j, marks[j - 1]))
                go(i + size, j, cost + (0.5 if unit == 'n' else 3 * size), (i, j, None))
    units, i, j = [], n, m
    while best[i][j][1]:
        a, b, letter = best[i][j][1]
        if a < i: units.append((latin[a:i], a, letter))
        i, j = a, b
    return units[::-1], best[n][m][0]

def sounds(latin, arabic):
    units, cost = match(latin, arabic)
    own = lambda unit, letter: unit if letter not in OWN else OWN[letter].capitalize() if unit[0].isupper() else OWN[letter]
    return ''.join(own(unit, letter) for unit, _, letter in units)

written = [' '.join(text for _, text, _ in sorted(layout[key])) for key in ORDER]
assert len(written) == len(phon) == 6236
phon = [sounds(latin, arabic) for latin, arabic in zip(phon, written)]
dump(f'{OUT}/ph.json', phon)

# ---------- translations ----------
for code, name, *_ in TRANSLATIONS:
    texts = [re.sub(r'\s*\[\d+\]', '', t) for t in edition(name)]
    assert all(texts), name
    dump(f'{OUT}/t/{code}.json', texts)

qe_meta = []
for code, key, ver, _, la, by, lg, publisher, page_url in QURANENC_FR:
    path = CACHE / 'quranenc' / f'{key}_v{ver}.csv'
    rows = []
    with open(path, encoding='utf-8-sig', newline='') as f:
        for r in csv.reader(f):
            if len(r) == 5 and r[1].isdigit() and r[2].isdigit():
                rows.append((int(r[1]), int(r[2]), r[3].strip(), r[4].replace('\r', '').strip()))
    assert [(s, a) for s, a, _, _ in rows] == ORDER, key
    texts = [t for _, _, t, _ in rows]
    assert all(texts), key
    notes = {}
    for s, a, t, fn in rows:
        if not fn:
            continue
        marks = re.findall(r'\[(\d+)\]', t)
        fn = re.sub(r'\s*<br\s*/?>\s*', '\n', fn)  # a line break written as a tag
        parts = re.split(r'(?m)^\[(\d+)\]\s*', fn)
        if len(parts) // 2 < len(marks):  # two notes on the same line (2:253 in Hamidullah)
            parts = re.split(r'(?:^|\s)\[(\d+)\]\s*', fn)
        assert not parts[0].strip(), (key, s, a, 'unexpected leading footnote text')
        d = {parts[i]: parts[i + 1].strip() for i in range(1, len(parts), 2)}
        assert set(marks) == set(d.keys()), (key, s, a, 'footnote mismatch')
        notes[f'{s}:{a}'] = d
    dump(f'{OUT}/t/{code}.json', texts)
    dump(f'{OUT}/t/{code}.notes.json', notes)
    print(f'{code:14s} {key} v{ver} notes_verses={len(notes)} total_notes={sum(len(v) for v in notes.values())}')
    qe_meta.append({'id': code, 'lang': lg, 'language': la, 'by': by, 'notes': True, 'version': ver, 'source': publisher, 'url': page_url})

# ---------- tafsirs ----------


def clean(text):
    text = text.replace('\r', '')
    text = re.sub(r'^\s*صفحة [٠-٩0-9]+\s*$', '', text, flags=re.M)  # printed page marks
    text = re.sub(r'\(p-[٠-٩0-9]+\)', '', text)
    return re.sub(r'\n{3,}', '\n\n', text).strip()


def entries(folder):
    """[surah, first verse, last verse, text], identical neighbours merged."""
    out = []
    if folder is None:  # Jalalayn (Arabic), complete Tanzil edition
        rows = [(s, a, t) for (s, a), t in zip(ORDER, edition('ara-jalaladdinalmah'))]
    else:
        rows = []
        for s in range(1, 115):
            j = load(f'{TAFSIR}/{folder}/{s}.json')
            j = j['ayahs'] if isinstance(j, dict) else j
            rows += [(s, x['ayah'], x['text']) for x in sorted(j, key=lambda x: x['ayah'])]
    for s, a, t in rows:
        t = clean(t or '')
        if not t or a > COUNT[s - 1]:
            continue
        if out and out[-1][0] == s and out[-1][2] == a - 1 and out[-1][3] == t:
            out[-1][2] = a
        else:
            out.append([s, a, a, t])
    return out


catalog = []
for tid, folder, lang, name, name_ar, author, desc in TAFSIRS:
    ents = entries(folder)
    starts, buf, size, n = [], [], 0, 0

    def flush():
        global buf, size, n
        raw = json.dumps(buf, ensure_ascii=False, separators=(',', ':')).encode()
        dump(f'{OUT}/f/{tid}/{n}.json', {'z': base64.b64encode(gzip.compress(raw, 9, mtime=0)).decode()})
        starts.append(buf[0][0] * 1000 + buf[0][1])
        buf, size, n = [], 0, n + 1

    for e in ents:
        buf.append(e)
        size += len(e[3].encode())
        if size >= TAFSIR_CHUNK:
            flush()
    if buf:
        flush()
    covered = sum(e[2] - e[1] + 1 for e in ents)
    print(f'{tid:14s} entries={len(ents):5d} verses={covered} chunks={n}')
    catalog.append({'id': tid, 'lang': lang, 'name': name, 'ar': name_ar, 'by': author, 'desc': desc, 'starts': starts})

surahs = []
for s, f in zip(meta['surahs'], names_fr):
    assert s['id'] == f['id']
    surahs.append([s['name'], f['transliteration'], f['translation'], len(s['ayat']), s['revelationType'][:3] == 'Mec'])

tr_catalog = [{'id': c, 'lang': lg, 'language': la, 'by': by} for c, _, la, by, lg in TRANSLATIONS]
tr_catalog[0:0] = qe_meta  # the French editions first

dump(f'{OUT}/core.json', {
    'surahs': surahs,
    'vp': verse_page,
    'first': page_first,
    'juz': juz,
    'tr': tr_catalog,
    'tf': catalog,
    'perChunk': PAGES_PER_CHUNK,
    'pf': page_font,
    'names': b64(f'{MUSHAF}/fonts/Surahs.ttf'),
})

total = count = 0
for root, _, files in os.walk(OUT):
    for f in files:
        total += os.path.getsize(os.path.join(root, f))
        count += 1
print(f'{count} files, {total / 1e6:.1f} MB')
