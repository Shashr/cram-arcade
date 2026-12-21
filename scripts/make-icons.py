# Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
# Draws the app icons and Android splash screens: the red marquee sign with its row of
# bulbs and a yellow "S" in the logo font. Run from the project folder:
#   python3 scripts/make-icons.py
# It rewrites icons/*.png and assets/*.png (the file names are kept, so nothing else
# needs to change). Needs Pillow.
from PIL import Image, ImageDraw, ImageFont

INK = (28, 18, 64)       # the dark outline and shadow
ROOM = (42, 26, 99)      # the indigo background
RED = (181, 18, 43)
YELLOW = (255, 201, 60)
BULB = (255, 243, 176)
FONT = "fonts/bungee-400.woff"
SS = 4                   # draw big, then shrink, for smooth edges


def sign(width):
    """The sign on a clear background, `width` pixels wide including its shadow."""
    w = width * SS
    u = w / 440.0                       # the sign was designed on a 440-unit grid
    h = int(round(412 * u))
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    box_w, box_h, r, edge, drop = 428 * u, 400 * u, 34 * u, 7 * u, 10 * u
    d.rounded_rectangle((drop, drop, drop + box_w, drop + box_h), r, fill=INK)        # shadow
    d.rounded_rectangle((0, 0, box_w, box_h), r, fill=INK)                            # outline
    d.rounded_rectangle((edge, edge, box_w - edge, box_h - edge), r - edge, fill=RED)

    # Bulbs, evenly spaced round the edge.
    inset, dot = 20 * u, 6.2 * u
    across, down = 11, 10
    left, right, top, bottom = inset, box_w - inset, inset, box_h - inset
    spots = []
    for i in range(across):
        x = left + (right - left) * i / (across - 1)
        spots += [(x, top), (x, bottom)]
    for i in range(1, down - 1):
        y = top + (bottom - top) * i / (down - 1)
        spots += [(left, y), (right, y)]
    for x, y in spots:
        d.ellipse((x - dot, y - dot, x + dot, y + dot), fill=BULB)

    # The letter, centred, with the same hard shadow as the wordmark.
    font = ImageFont.truetype(FONT, int(round(312 * u)))
    l, t, r2, b = d.textbbox((0, 0), "S", font=font)
    x = (box_w - (r2 - l)) / 2 - l
    y = (box_h - (b - t)) / 2 - t
    d.text((x + 11 * u, y + 11 * u), "S", font=font, fill=INK)
    d.text((x, y), "S", font=font, fill=YELLOW)
    return img.resize((width, int(round(h / SS))), Image.LANCZOS)


def on_room(size, share, clear=False):
    """A square picture with the sign in the middle, taking `share` of the width."""
    s = sign(int(round(size * share)))
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0) if clear else ROOM + (255,))
    out.alpha_composite(s, ((size - s.width) // 2, (size - s.height) // 2))
    return out if clear else out.convert("RGB")


on_room(512, 0.80).save("icons/icon-512.png")
on_room(192, 0.80).save("icons/icon-192.png")
on_room(180, 0.80).save("icons/apple-touch-icon.png")
on_room(32, 0.96).save("icons/favicon-32.png")
on_room(512, 0.54).save("icons/maskable-512.png")            # phones crop this to a circle
on_room(1024, 0.80).save("assets/icon-only.png")
on_room(1024, 0.46, clear=True).save("assets/icon-foreground.png")
Image.new("RGB", (1024, 1024), ROOM).save("assets/icon-background.png")
for name in ("splash", "splash-dark"):
    on_room(2732, 0.24).save(f"assets/{name}.png")
def notification(size):
    """The small white notification icon: an outlined sign with the letter."""
    w = size * SS
    img = Image.new("RGBA", (w, w), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad, line = w * 0.07, w * 0.085
    d.rounded_rectangle((pad, pad, w - pad, w - pad), w * 0.17, outline=(255, 255, 255, 255), width=int(round(line)))
    font = ImageFont.truetype(FONT, int(round(w * 0.62)))
    l, t, r, btm = d.textbbox((0, 0), "S", font=font)
    d.text(((w - (r - l)) / 2 - l, (w - (btm - t)) / 2 - t), "S", font=font, fill=(255, 255, 255, 255))
    return img.resize((size, size), Image.LANCZOS)


for folder, size in (("mdpi", 24), ("hdpi", 36), ("xhdpi", 48), ("xxhdpi", 72), ("xxxhdpi", 96)):
    notification(size).save(f"assets/notification/drawable-{folder}/ic_stat_cram.png")
print("Icons, splash screens and the notification icon written.")
