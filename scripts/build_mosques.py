"""Mosques kept in the app, for those that OpenStreetMap does not have. Run: python scripts/build_mosques.py [raw.json] (about 9 minutes, several GB read)
raw.json, if given, keeps what was read, or is used again if it exists.

Needs: pip install duckdb. Source: Overture Maps, "places" theme (CDLA-Permissive-2.0; Foursquare records: Apache-2.0),
read from its public copy, without an account. Writes src/prayer/data/mosques/<lat>_<lng>.json, one file per square of 5
degrees: ["name|latitude x 10000|longitude x 10000|address"]. Only the fields shown are kept; names and addresses are not changed.
"""
import json, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import duckdb

RELEASE = '2026-12-16.0'  # Overture keeps the last two: see https://stac.overturemaps.org/catalog.json
STORE = 'https://overturemapswestus2.blob.core.windows.net/release'
OUT = Path(__file__).resolve().parent.parent / 'src/prayer/data/mosques'
TILE = 5

# In neither source. Each with where its address comes from.
EXTRA = [
    # Address: directories of mosques, read on 27 December 2026 (mosquee-proche.com, omradiscount.fr), and the seat of the association,
    # "rue Delacroix" (SIRENE 513 625 012). Place: middle of the Cours Delacroix, without a number.
    ('Mosquée Bilal', 48.7750, 2.5264, 'Cours Delacroix, 94370 Sucy-en-Brie'),
]

# other places of worship and associations are kept only if their name says "mosque"
MOSQUE = r'mosqu|mosk[eé]|mosch|masjid|masjed|mesjid|mescid|camii|mezquit|m[ue]s[aou]ll?a\b|مسجد|مصلى|جامع|(cult|cultur)\w* (des )?(musulm|islam)|cent(re|er|ro) (culturel |cultural )?islami|islami(c|que|sches) cent|islamisches zentrum'
NOT = r'fun[eèé]r|boucher|halal|school|[eé]cole|\bschule|butcher|restaurant|hotel|h[oô]tel|parking|pharma|relief|cemet|cimeti|\blake\b|museum'
OTHER = ('religious_organization', 'place_of_worship', 'religious_landmark')


def read(url):
    c = duckdb.connect()
    c.execute("INSTALL httpfs; LOAD httpfs; SET threads=4; SET memory_limit='1500MB'")
    found = c.execute(f"""select names.primary, bbox.ymin, bbox.xmin, addresses[1].freeform, addresses[1].postcode, addresses[1].locality, confidence, taxonomy.primary
        from read_parquet('{url}', hive_partitioning=false)
        where names.primary is not null and confidence >= 0.5 and coalesce(operating_status, 'open') = 'open'
          and (taxonomy.primary = 'muslim_place_of_worship' or (taxonomy.primary in {OTHER} and regexp_matches(names.primary, ?, 'i')))""", [MOSQUE]).fetchall()
    print(len(found), url[-60:], flush=True)
    return found


def main():
    raw = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    rows = json.loads(raw.read_text(encoding='utf-8')) if raw and raw.exists() else fetch()
    if raw and not raw.exists():
        raw.write_text(json.dumps(rows, ensure_ascii=False), encoding='utf-8')
    build(rows)


def fetch():
    listing = urllib.request.urlopen(f'{STORE}?restype=container&comp=list&prefix={RELEASE}/theme=places/type=place/').read().decode()
    urls = [f'{STORE}/{n}' for n in re.findall(r'<Name>([^<]+\.parquet)</Name>', listing)]
    assert urls, 'release not found: change RELEASE'
    with ThreadPoolExecutor(3) as pool:
        return [r for part in pool.map(read, urls) for r in part]


def build(rows):
    clean = lambda s: re.sub(r'\s+', ' ', (s or '').replace('|', ' ')).strip()
    tiles, seen = {}, set()
    for name, lat, lng, street, pc, town, sure, kind in sorted(rows, key=lambda r: (-r[6], r[0], r[1], r[2])):
        name = clean(name)
        key = (round(lat * 1000), round(lng * 1000), name.lower())
        if not name or key in seen or re.search(NOT, name, re.I):
            continue
        seen.add(key)
        address = ', '.join(x for x in (clean(street), clean(f"{pc or ''} {town or ''}")) if x)
        tiles.setdefault((int(lat // TILE), int(lng // TILE)), []).append((name, lat, lng, address))
    for m in EXTRA:
        tiles.setdefault((int(m[1] // TILE), int(m[2] // TILE)), []).append(m)
    for old in OUT.glob('*.json'):
        old.unlink()
    OUT.mkdir(parents=True, exist_ok=True)
    for (y, x), list_ in sorted(tiles.items()):
        lines = sorted(f'{n}|{round(a * 1e4)}|{round(b * 1e4)}|{ad}' for n, a, b, ad in list_)
        (OUT / f'{y}_{x}.json').write_text(json.dumps(lines, ensure_ascii=False, separators=(',', ':')).replace('","', '",\n"') + '\n', encoding='utf-8', newline='\n')
    print(sum(map(len, tiles.values())), 'mosques,', len(tiles), 'files')


main()
