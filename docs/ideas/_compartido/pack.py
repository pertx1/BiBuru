# Uso: python3 pack.py <carpeta> <salida.jpg> "<título>" — una imagen con todas las NNN-*.jpg numeradas 1..N.
import sys, os, re
from PIL import Image, ImageDraw, ImageFont
d, out, title = sys.argv[1:4]
F = lambda s: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", s)
fs = sorted(f for f in os.listdir(d) if re.match(r"^\d{3}-.*\.jpg$", f))
TW, TH, GAP, HEAD, LAB = 300, 650, 16, 90, 70
cols = 6 if len(fs) > 10 else min(len(fs), 5); rows = (len(fs) + cols - 1) // cols
im = Image.new("RGB", (GAP + cols * (TW + GAP), HEAD + rows * (TH + LAB + GAP) + GAP), (8, 16, 52)); dr = ImageDraw.Draw(im)
dr.text((GAP, 24), title, fill=(255, 196, 61), font=F(40))
for i, f in enumerate(fs):
    x = GAP + (i % cols) * (TW + GAP); y = HEAD + (i // cols) * (TH + LAB + GAP)
    t = Image.open(os.path.join(d, f)).convert("RGB"); t = t.resize((TW, int(t.height * TW / t.width))).crop((0, 0, TW, TH)); im.paste(t, (x, y))
    dr.text((x, y + TH + 6), str(i + 1), fill=(92, 160, 255), font=F(54)); dr.text((x + 90, y + TH + 30), f[4:-4][:22], fill=(170, 185, 230), font=F(15))
im.save(out, quality=82); print(out, len(fs))
