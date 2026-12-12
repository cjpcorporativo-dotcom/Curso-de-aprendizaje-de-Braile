"""Genera los íconos de la app (celda braille de alto contraste) para móvil, PWA y escritorio."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
NAVY = (11, 61, 145, 255)
YELLOW = (255, 214, 10, 255)
WHITE = (255, 255, 255, 255)
LIT = {1, 2, 4}  # puntos 1-2-4 encendidos: marca visual de la app


def cell(size, bg, on, off_outline, scale=0.62, rounded=True, transparent=False):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0) if transparent else bg)
    d = ImageDraw.Draw(img)
    if rounded and not transparent:
        img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=bg)
    box = size * scale
    r = box * 0.13
    cols = [size / 2 - box * 0.2, size / 2 + box * 0.2]
    rows = [size / 2 - box * 0.36, size / 2, size / 2 + box * 0.36]
    for dot, (cx, cy) in {1: (cols[0], rows[0]), 2: (cols[0], rows[1]), 3: (cols[0], rows[2]),
                          4: (cols[1], rows[0]), 5: (cols[1], rows[1]), 6: (cols[1], rows[2])}.items():
        bbox = [cx - r, cy - r, cx + r, cy + r]
        if dot in LIT:
            d.ellipse(bbox, fill=on)
        else:
            d.ellipse(bbox, outline=off_outline, width=max(2, int(r * 0.28)))
    return img


def save(img, rel, size=None):
    out = ROOT / rel
    out.parent.mkdir(parents=True, exist_ok=True)
    (img.resize((size, size), Image.LANCZOS) if size else img).save(out)


base = cell(1024, NAVY, YELLOW, WHITE)
save(base, "assets/images/icon.png")
save(base, "assets/images/favicon.png", 48)
save(base, "public/icons/icon-192.png", 192)
save(base, "public/icons/icon-512.png", 512)
save(base, "public/icons/apple-touch-icon.png", 180)
# Maskable / adaptativo: fondo completo, contenido dentro de la zona segura (80%).
mask = cell(1024, NAVY, YELLOW, WHITE, scale=0.5, rounded=False)
save(mask, "public/icons/maskable-512.png", 512)
save(cell(1024, NAVY, YELLOW, WHITE, scale=0.45, transparent=True), "assets/images/android-icon-foreground.png")
save(Image.new("RGBA", (1024, 1024), NAVY), "assets/images/android-icon-background.png")
save(cell(1024, NAVY, WHITE, WHITE, scale=0.45, transparent=True), "assets/images/android-icon-monochrome.png")
save(cell(1024, NAVY, YELLOW, WHITE, scale=0.9, transparent=True), "assets/images/splash-icon.png", 512)
print("Íconos generados")
