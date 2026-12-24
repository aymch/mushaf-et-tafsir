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
    'quran-json-3.1.2': 'https://registry.npmjs.org/quran-json/-/quran-json-3.1.2.tgz',
}
TAJWEED_TEXT_URL = 'https://github.com/cpfair/quran-tajweed/files/7281388/quran-uthmani.txt'
TAJWEED_JSON_URL = 'https://raw.githubusercontent.com/cpfair/quran-tajweed/496f71cd191da00fa2a37ded79dbbddb033bb0ad/output/tajweed.hafs.uthmani-pause-sajdah.json'


TRANSLATIONS = [
    ('fr1', 'fra-muhammadhamidul', 'Français', 'Muhammad Hamidullah', 'fr'),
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
    ('kathir-en', 'en-tafisr-ibn-kathir', 'en', 'Ibn Kathir (abridged)', 'ابن كثير', 'd. 774 H', 'Abridged English edition.'),
    ('jalalayn-en', 'en-al-jalalayn', 'en', 'Al-Jalalayn', 'الجلالين', 'd. 864 H and 911 H', 'Very brief gloss, in English.'),
    ('maarif-en', 'en-tafsir-maarif-ul-quran', 'en', 'Ma‘ariful Quran', 'معارف القرآن', 'Mufti Muhammad Shafi (d. 1396 H)', 'Detailed commentary with legal notes.'),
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
    done = folder / '.ready'
    if done.exists() and done.read_text() == sha:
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
    done.write_text(sha)


def fetch_sources():
    for name, url in NPM.items():
        target = Path(SP) / 'npm' / name
        if not target.exists():
            with tarfile.open(fileobj=io.BytesIO(download(url)), mode='r:gz') as tar:
                for m in tar.getmembers():
                    if m.isfile() and m.name.endswith('.json') and '..' not in m.name:
                        out = target / m.name
                        out.parent.mkdir(parents=True, exist_ok=True)
                        out.write_bytes(tar.extractfile(m).read())
    names = ['ara-quran-la', 'ara-quran-la3', 'ara-jalaladdinalmah'] + [t[1] for t in TRANSLATIONS]
    print(f'Fetching {len(names)} text editions')
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(lambda n: save_file(f'{EDITIONS}/{n}.json', f'{SP}/ed/{n}.json'), names))
    for _, key, ver, url, *_ in QURANENC_FR:
        save_file(url, f'{CACHE}/quranenc/{key}_v{ver}.csv')
    save_file(TAJWEED_TEXT_URL, f'{CACHE}/tajweed/quran-uthmani.txt')
    save_file(TAJWEED_JSON_URL, f'{CACHE}/tajweed/tajweed.json')
    checkout(MUSHAF_REPO, MUSHAF, ['/mushaf/QPC1/', '/fonts/QPC1/', '/fonts/Surahs.ttf'])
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

# ---------- pages (layout + one QPC V1 font per page) ----------
verse_page = [[0] * n for n in COUNT]
chunk = []
page_first = []
for p in range(1, 605):
    d = load(f'{MUSHAF}/mushaf/QPC1/page-{p:03d}.json')
    lines = []
    first = None
    for ln in d['lines']:
        if ln['type'] == 'surah-header':
            lines.append(['h', int(ln['surah'])])
        elif ln['type'] == 'basmala':
            lines.append(['b', ln['qpcV1']])
        else:
            words = []
            for w in ln['words']:
                s, a, _ = map(int, w['location'].split(':'))
                prev = verse_page[s - 1][a - 1]
                assert prev in (0, p), ('verse split across pages', s, a)
                verse_page[s - 1][a - 1] = p
                first = first or [s, a]
                words.append([s, a, w['qpcV1'].replace(' ', ''), w['word']])
            lines.append(['t', words])
    page_first.append(first)
    chunk.append({'n': p, 'l': lines, 'f': b64(f'{MUSHAF}/fonts/QPC1/p{p:03d}.woff2')})
    if len(chunk) == PAGES_PER_CHUNK or p == 604:
        dump(f'{OUT}/p/{(p - 1) // PAGES_PER_CHUNK}.json', chunk)
        chunk = []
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
dump(f'{OUT}/ph.json', phon)

# ---------- tajweed (cpfair/quran-tajweed CC BY 4.0 + matching Tanzil Uthmani text) ----------
tj_lines = [ln for ln in (CACHE / 'tajweed/quran-uthmani.txt').read_text(encoding='utf-8').splitlines() if ln and not ln.startswith('#')]
tj_verses = [(int(s), int(a), t) for s, a, t in (ln.split('|', 2) for ln in tj_lines)]
assert [(s, a) for s, a, _ in tj_verses] == ORDER, 'tajweed text order'
tj_ann = load(CACHE / 'tajweed/tajweed.json')
assert [(x['surah'], x['ayah']) for x in tj_ann] == ORDER, 'tajweed annotation order'
tj_rules = sorted({an['rule'] for e in tj_ann for an in e['annotations']})
tj_ridx = {r: i for i, r in enumerate(tj_rules)}
tj_rows = []
for (_, _, t), e in zip(tj_verses, tj_ann):
    spans = [[an['start'], an['end'], tj_ridx[an['rule']]] for an in e['annotations']]
    assert all(0 <= st < en <= len(t) for st, en, _ in spans), 'tajweed bounds'
    tj_rows.append([t, spans])
tj_raw = json.dumps({'rules': tj_rules, 'v': tj_rows}, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
dump(f'{OUT}/tajweed.json', {'z': base64.b64encode(gzip.compress(tj_raw, 9, mtime=0)).decode()})
print(f'tajweed        verses={len(tj_rows)} rules={len(tj_rules)} raw={len(tj_raw)/1e6:.2f} MB')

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
        parts = re.split(r'(?m)^\[(\d+)\]\s*', fn)
        assert not parts[0].strip(), (key, s, a, 'unexpected leading footnote text')
        d = {parts[i]: parts[i + 1].strip() for i in range(1, len(parts), 2)}
        assert set(re.findall(r'\[(\d+)\]', t)) == set(d.keys()), (key, s, a, 'footnote mismatch')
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
tr_catalog[1:1] = qe_meta  # keep all French editions grouped first

dump(f'{OUT}/core.json', {
    'surahs': surahs,
    'vp': verse_page,
    'first': page_first,
    'juz': juz,
    'tr': tr_catalog,
    'tf': catalog,
    'perChunk': PAGES_PER_CHUNK,
    'bsml': b64(f'{MUSHAF}/fonts/QPC1/QPC1BSML.ttf'),
    'names': b64(f'{MUSHAF}/fonts/Surahs.ttf'),
})

total = count = 0
for root, _, files in os.walk(OUT):
    for f in files:
        total += os.path.getsize(os.path.join(root, f))
        count += 1
print(f'{count} files, {total / 1e6:.1f} MB')
