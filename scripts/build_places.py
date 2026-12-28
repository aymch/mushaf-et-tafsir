"""Names of the towns: to say where the user is, and to find the town they write, without sending anything anywhere. Run: python scripts/build_places.py

Source: GeoNames (CC BY 4.0): places of 5000 people and more, 500 and more in the countries of SMALL; French, Arabic and English names.
Writes src/prayer/data/places.json: { country: ["name|latitude x 100|longitude x 100|region|other names;…"] }, the largest first.
The region is only there when several towns of the country have the same name.
"""
import collections, io, json, os, sys, urllib.request, zipfile
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'src/prayer/data/places.json'
SMALL = {'FR', 'BE', 'CH', 'LU', 'NL', 'DE', 'GB', 'CA', 'MA', 'DZ', 'TN'}
OLD = ('PPLH', 'PPLQ', 'PPLW', 'PPLCH')  # former or abandoned places
CACHE = Path(sys.argv[1]) if len(sys.argv) > 1 else None  # a folder where the files are already


def get(name):
    if CACHE and (CACHE / name).exists():
        return (CACHE / name).read_bytes()
    return urllib.request.urlopen('https://download.geonames.org/export/dump/' + name, timeout=600).read()


def lines(name, inside=None):
    data = get(name)
    f = zipfile.ZipFile(io.BytesIO(data)).open(inside) if inside else io.BytesIO(data)
    for line in io.TextIOWrapper(f, 'utf-8', newline='\n'):
        yield line.rstrip('\r\n').split('\t')


clean = lambda s: s.replace('|', ' ').replace(';', ' ').strip()
rows = {}
for file in ('cities5000', 'cities500'):
    for r in lines(file + '.zip', file + '.txt'):
        if len(r) < 15 or r[7] in OLD or r[0] in rows:
            continue
        if file == 'cities500' and (r[8] not in SMALL or r[7] == 'PPLX'):  # PPLX: a part of a town
            continue
        rows[r[0]] = dict(cc=r[8], name=clean(r[1]), lat=round(float(r[4]) * 100), lng=round(float(r[5]) * 100), one=r[10], two=r[11], people=int(r[14] or 0), other={})

for r in lines('alternateNamesV2.zip', 'alternateNamesV2.txt'):
    flags = (r + [''] * 4)[4:8]
    if r[2] in ('fr', 'ar', 'en') and r[1] in rows and flags[2] != '1' and flags[3] != '1':  # neither slang nor of the past
        kept, score = rows[r[1]]['other'], (flags[0] == '1') * 2 + (flags[1] != '1')
        if r[2] not in kept or score > kept[r[2]][0]:
            kept[r[2]] = (score, clean(r[3]))

first = {r[0]: clean(r[1]) for r in lines('admin1CodesASCII.txt')}
second = {r[0]: clean(r[1]) for r in lines('admin2Codes.txt')}
same = collections.Counter((x['cc'], x['name'].lower()) for x in rows.values())
by = collections.defaultdict(list)
for x in sorted(rows.values(), key=lambda x: (x['cc'], -x['people'], x['name'], x['lat'], x['lng'])):
    region = ''
    if same[x['cc'], x['name'].lower()] > 1:
        one = f"{x['cc']}.{x['one']}"
        region = (second.get(f"{one}.{x['two']}") if x['cc'] in ('FR', 'BE', 'GB') else None) or first.get(one, '')
    other = ';'.join(dict.fromkeys(n for _, n in (x['other'][k] for k in ('fr', 'ar', 'en') if k in x['other']) if n and n.lower() != x['name'].lower()))
    by[x['cc']].append(f"{x['name']}|{x['lat']}|{x['lng']}|{region}|{other}".rstrip('|'))
os.makedirs(OUT.parent, exist_ok=True)
OUT.write_text(json.dumps(by, ensure_ascii=False, separators=(',', ':')).replace('],"', '],\n"') + '\n', encoding='utf-8', newline='\n')
print(len(rows), 'places')
