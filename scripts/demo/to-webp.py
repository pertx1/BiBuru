"""Pasa las capturas de /tmp/conoce (o $IN) a public/conoce/*.webp (más ligeras). Uso: python3 scripts/demo/to-webp.py"""
import glob, os
from PIL import Image
os.makedirs("public/conoce", exist_ok=True)
for f in sorted(glob.glob(os.environ.get("IN", "/tmp/conoce") + "/*.png")):
    im = Image.open(f).convert("RGB")
    if im.width > 1600:  # escritorio a 2x: 2560 → 1600 de ancho basta
        im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
    out = "public/conoce/" + os.path.basename(f)[:-4] + ".webp"
    im.save(out, "WEBP", quality=82, method=6)
    print(out, os.path.getsize(out) // 1024, "KB")
