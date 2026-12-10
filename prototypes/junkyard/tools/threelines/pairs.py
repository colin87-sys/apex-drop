# THREE LINES, PLAN 9.3: one sheet per feature, ours (left, the prototype still) beside the original (right, render_original.py), rows eye / side / top.
#   python3 -I tools/threelines/pairs.py <shots dir> <record id> ...   -> <shots dir>/<id>__pairs.png
import sys
from PIL import Image, ImageDraw
d = sys.argv[1]
for rid in sys.argv[2:]:
    sheet = Image.new('RGB', (1920, 1620), 'white'); dr = ImageDraw.Draw(sheet)
    for i, v in enumerate(['eye', 'side', 'top']):
        try:
            a = Image.open(f'{d}/{rid}_{v}.png').convert('RGB').resize((960, 540)); b = Image.open(f'{d}/{rid}_{v}__orig.png').convert('RGB')
        except FileNotFoundError:
            continue
        sheet.paste(a, (0, 540 * i)); sheet.paste(b, (960, 540 * i))
        dr.rectangle([0, 540 * i, 300, 540 * i + 22], fill='white'); dr.text((6, 540 * i + 5), f'{rid} {v}: OURS', fill='black')
        dr.rectangle([960, 540 * i, 1300, 540 * i + 22], fill='white'); dr.text((966, 540 * i + 5), f'{rid} {v}: ORIGINAL (pack data)', fill='black')
    sheet.save(f'{d}/{rid}__pairs.png')
    print(rid)
