"""Nesty, the WordNest bird: a round 2D mascot drawn with Pillow (supersampled)."""
from PIL import Image, ImageDraw, ImageFilter

SS = 2  # supersampling
W, H = 600, 600  # output canvas

BODY = (56, 189, 248)       # sky blue (stands out on the indigo background)
BODY_DARK = (14, 132, 199)
BODY_LIGHT = (125, 211, 252)
BELLY = (255, 247, 230)
BEAK = (255, 166, 43)
BEAK_DARK = (232, 128, 20)
MOUTH = (150, 30, 60)
TONGUE = (240, 100, 120)
CHEEK = (255, 140, 170)
EYE_DARK = (24, 20, 60)
NEST = (176, 118, 66)
NEST_DARK = (128, 80, 40)
NEST_LIGHT = (214, 160, 100)
SHADOW = (20, 10, 80, 70)


def s(v):
    return int(round(v * SS))


def box(cx, cy, rx, ry):
    return [s(cx - rx), s(cy - ry), s(cx + rx), s(cy + ry)]


def wing_layer(color, dark, angle, flip=False):
    """A wing attached at its shoulder (60, 150) of a 300x300 layer, rotated around it."""
    size = s(300)
    layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse([s(30), s(118), s(175), s(186)], fill=dark)
    d.ellipse([s(30), s(114), s(170), s(178)], fill=color)
    for i, off in enumerate((-6, 12, 30)):
        d.ellipse([s(140), s(124 + off), s(200 - i * 10), s(150 + off)], fill=color)
    layer = layer.rotate(angle, resample=Image.BICUBIC, center=(s(60), s(150)))
    if flip:
        layer = layer.transpose(Image.FLIP_LEFT_RIGHT)
    return layer


def draw_nesty(mouth=0.0, blink=0.0, wave=0.0, bob=0.0, look=(0.0, 0.0), point=0.0):
    """mouth 0..1, blink 0..1 (1 = closed), wave 0..1 (left wing up), bob px,
    look (-1..1, -1..1) pupil direction, point 0..1 (right wing points right)."""
    img = Image.new('RGBA', (s(W), s(H)), (0, 0, 0, 0))
    cx, cy = 300, 300 + bob
    squash = 1 + 0.03 * mouth

    sh = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse(box(300, 548, 190, 26), fill=SHADOW)
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(s(8))))
    d = ImageDraw.Draw(img)

    d.ellipse(box(300, 470, 205, 60), fill=NEST_DARK)  # nest back rim

    # body, shine, belly
    d.ellipse(box(cx, cy + 8, 158, 158 * squash), fill=BODY_DARK)
    d.ellipse(box(cx, cy, 152, 152 * squash), fill=BODY)
    d.ellipse(box(cx - 62, cy - 88, 40, 26), fill=BODY_LIGHT)
    d.ellipse(box(cx - 70, cy - 94, 14, 9), fill=(224, 242, 254))
    d.ellipse(box(cx, cy + 70, 98, 80), fill=BELLY)

    for dx, h, r in ((-18, 40, 16), (4, 52, 18), (24, 38, 14)):  # head tuft
        d.ellipse(box(cx + dx, cy - 150 - h * 0.4, r, h * 0.55), fill=BODY)

    for ex in (-58, 58):  # eyes
        exx, eyy = cx + ex, cy - 38
        open_h = 40 * (1 - blink) + 3 * blink
        d.ellipse(box(exx, eyy, 34, open_h), fill=(255, 255, 255))
        if blink < 0.7:
            px, py = exx + 9 * look[0], eyy + 8 * look[1]
            ph = min(24, open_h * 0.62)
            d.ellipse(box(px, py, 21, ph), fill=EYE_DARK)
            d.ellipse(box(px - 7, py - ph * 0.4, 7, 7 * (ph / 24)), fill=(255, 255, 255))
            d.ellipse(box(px + 7, py + ph * 0.35, 3.5, 3.5 * (ph / 24)), fill=(255, 255, 255))
        else:
            d.arc(box(exx, eyy, 30, 10), 200, 340, fill=EYE_DARK, width=s(5))

    for ex in (-95, 95):  # cheeks
        ch = Image.new('RGBA', img.size, (0, 0, 0, 0))
        ImageDraw.Draw(ch).ellipse(box(cx + ex, cy + 10, 22, 13), fill=CHEEK + (150,))
        img.alpha_composite(ch.filter(ImageFilter.GaussianBlur(s(3))))
    d = ImageDraw.Draw(img)

    # beak (opens with the mouth)
    by = cy + 8
    gap = 34 * mouth
    if mouth > 0.05:
        d.ellipse(box(cx, by + 12 + gap / 2, 30, 8 + gap / 2), fill=MOUTH)
        d.ellipse(box(cx, by + 18 + gap * 0.75, 17, 4 + gap / 4), fill=TONGUE)
    d.polygon([(s(cx - 38), s(by)), (s(cx + 38), s(by)), (s(cx), s(by + 36))], fill=BEAK)
    d.rounded_rectangle([s(cx - 39), s(by - 10), s(cx + 39), s(by + 7)], radius=s(9), fill=BEAK)
    ly = by + 14 + gap
    d.polygon([(s(cx - 26), s(ly)), (s(cx + 26), s(ly)), (s(cx), s(ly + 22))], fill=BEAK_DARK)

    # wings in front, attached at the body's sides
    rw = wing_layer(BODY, BODY_DARK, -30 + 50 * point)
    img.alpha_composite(rw, (s(cx + 128 - 60), s(cy + 40 - 150)))
    lw = wing_layer(BODY, BODY_DARK, -30 + 75 * wave, flip=True)
    img.alpha_composite(lw, (s(cx - 128 - 240), s(cy + 40 - 150)))
    d = ImageDraw.Draw(img)

    # nest front (bowl + twigs)
    d.chord(box(300, 470, 215, 95), 0, 180, fill=NEST)
    d.rectangle([s(85), s(462), s(515), s(476)], fill=NEST)
    for i in range(7):
        y = 478 + i * 11
        span = 205 - i * 22
        d.arc(box(300 + (i % 2) * 14 - 7, y, span, 18), 10, 170, fill=NEST_DARK, width=s(4))
    for i in range(5):
        x = 140 + i * 80
        d.line([s(x - 30), s(468 + (i % 2) * 18), s(x + 40), s(500 + (i % 3) * 14)],
               fill=NEST_LIGHT, width=s(4))
    d.ellipse(box(300, 466, 212, 14), fill=NEST_LIGHT)

    return img.resize((W, H), Image.LANCZOS)


if __name__ == '__main__':
    poses = [draw_nesty(), draw_nesty(mouth=0.9, wave=1.0, bob=-6), draw_nesty(mouth=0.5, blink=1.0, point=1.0, look=(1, 0))]
    sheet = Image.new('RGBA', (W * 3, H), (90, 70, 230, 255))
    for i, p in enumerate(poses):
        sheet.alpha_composite(p, (i * W, 0))
    sheet.convert('RGB').save('nesty-preview.png')
