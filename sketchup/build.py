#!/usr/bin/env python3
"""Собирает dom-geometry.json и textures/ из index.html (нужен Google Chrome и интернет для three.js).
Запуск: python3 sketchup/build.py"""
import base64, json, os, re, subprocess, tempfile, shutil
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
snip = open(os.path.join(HERE, 'export-snippet.js'), encoding='utf-8').read()
anchor = "setMode(location.hash === '#sverhu'"
assert html.count(anchor) == 1, 'не найдено место вставки в index.html'
html = html.replace(anchor, snip + '\n' + anchor)
tmp = tempfile.mkdtemp()
shutil.copy(os.path.join(ROOT, 'house-data.js'), tmp)
open(os.path.join(tmp, 'index.html'), 'w', encoding='utf-8').write(html)
chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
dom = subprocess.run([chrome, '--headless=new', '--virtual-time-budget=15000', '--dump-dom', 'file://' + tmp + '/index.html#export'],
                     capture_output=True, text=True, timeout=180).stdout
m = re.search(r'<script type="application/json" id="EXPORT">(.*?)</script>', dom, re.S)
assert m, 'выгрузка не сработала (нет данных на странице)'
data = json.loads(m.group(1))
os.makedirs(os.path.join(HERE, 'textures'), exist_ok=True)
for k, url in data.pop('texs').items():
    open(os.path.join(HERE, 'textures', k + '.png'), 'wb').write(base64.b64decode(url.split(',', 1)[1]))
json.dump(data, open(os.path.join(HERE, 'dom-geometry.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
polys = sum(len(v) for g in data['groups'] for v in g['p'].values())
print(f"групп: {len(data['groups'])}, материалов: {len(data['mats'])}, полигонов: {polys}, размер: {os.path.getsize(os.path.join(HERE, 'dom-geometry.json'))//1024} КБ")
from collections import Counter; print(Counter(g['t'] for g in data['groups']))
