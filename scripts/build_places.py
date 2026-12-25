"""Names of the towns, to say where the user is without sending the position anywhere. Run: python scripts/build_places.py

Source: GeoNames, cities5000 (CC BY 4.0). Writes src/prayer/data/places.json: { country: ["name|latitude x 100|longitude x 100"] }.
"""
import io, json, os, urllib.request, zipfile
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'src/prayer/data/places.json'
data = urllib.request.urlopen('https://download.geonames.org/export/dump/cities5000.zip', timeout=120).read()
rows = []
for line in zipfile.ZipFile(io.BytesIO(data)).read('cities5000.txt').decode().split('\n'):
    r = line.split('\t')
    if len(r) > 8 and r[7] not in ('PPLH', 'PPLQ', 'PPLW', 'PPLCH'):  # former or abandoned places
        rows.append((r[8], r[1].replace('|', ' '), round(float(r[4]) * 100), round(float(r[5]) * 100)))
by = {}
for country, name, lat, lng in sorted(rows):
    by.setdefault(country, []).append(f'{name}|{lat}|{lng}')
os.makedirs(OUT.parent, exist_ok=True)
OUT.write_text(json.dumps(by, ensure_ascii=False, separators=(',', ':')).replace('],"', '],\n"') + '\n', encoding='utf-8', newline='\n')
print(len(rows), 'places')
