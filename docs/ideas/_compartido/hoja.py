# Hoja de contactos: todas las NNN-*.jpg de una carpeta en una cuadrícula de 10 columnas con su número.
import sys, os, glob
from PIL import Image, ImageDraw
d = sys.argv[1]
fs = sorted(f for f in glob.glob(os.path.join(d, "[0-9]*.jpg")))
if not fs: sys.exit()
im0 = Image.open(fs[0]); tw = 260; th = int(im0.height * tw / im0.width); cols = 10; rows = (len(fs) + cols - 1) // cols
sheet = Image.new("RGB", (cols * (tw + 8) + 8, rows * (th + 30) + 8), (12, 22, 64)); dr = ImageDraw.Draw(sheet)
for i, f in enumerate(fs):
    x = 8 + (i % cols) * (tw + 8); y = 8 + (i // cols) * (th + 30)
    sheet.paste(Image.open(f).convert("RGB").resize((tw, th)), (x, y)); dr.text((x + 4, y + th + 6), os.path.basename(f)[:40], fill=(220, 230, 255))
sheet.save(os.path.join(d, "hoja.jpg"), quality=80)
