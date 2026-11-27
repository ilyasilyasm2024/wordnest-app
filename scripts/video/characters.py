"""The WordNest birds — Nesty, Wordy, Voky, Flashy and Chirpy — drawn with Pillow in one shared style.

    from characters import draw_bird
    img = draw_bird('wordy', mood='happy', mouth=0.4)   # 600x600 RGBA

Moods: neutral, happy, laugh, shocked, think, sleepy, sad.
"""
from PIL import Image, ImageDraw, ImageFilter

SS = 2
W, H = 600, 600

CHARACTERS = {
    # body, dark, light, accessories
    'nesty': dict(body=(56, 189, 248), dark=(14, 132, 199), light=(125, 211, 252), shine=(224, 242, 254)),
    'wordy': dict(body=(244, 114, 182), dark=(219, 39, 119), light=(249, 168, 212), shine=(253, 230, 241),
                  lashes=True, bow=(190, 24, 93), cheek=(255, 90, 140)),
    'voky': dict(body=(167, 139, 250), dark=(124, 58, 237), light=(196, 181, 253), shine=(237, 233, 254),
                 glasses=True),
    'flashy': dict(body=(250, 204, 21), dark=(202, 138, 4), light=(253, 224, 71), shine=(254, 249, 195),
                   bolt=True),
    'chirpy': dict(body=(74, 222, 128), dark=(22, 163, 74), light=(134, 239, 172), shine=(220, 252, 231),
                   nightcap=True, default_mood='sleepy'),
}

BELLY = (255, 247, 230)
BEAK = (255, 166, 43)
BEAK_DARK = (232, 128, 20)
MOUTH = (150, 30, 60)
TONGUE = (240, 100, 120)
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
    size = s(300)
    layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse([s(30), s(118), s(175), s(186)], fill=dark)
    d.ellipse([s(30), s(114), s(170), s(178)], fill=color)
    for i, off in enumerate((-6, 12, 30)):
        d.ellipse([s(140), s(124 + off), s(200 - i * 10), s(150 + off)], fill=color)
    layer = layer.rotate(angle, resample=Image.BICUBIC, center=(s(60), s(150)))
    return layer.transpose(Image.FLIP_LEFT_RIGHT) if flip else layer


def _eye(d, exx, eyy, mood, blink, look, c, side):
    """One eye, drawn for the mood. side: -1 left, +1 right."""
    w = 3 if mood in ('happy', 'laugh') else 0
    if mood in ('happy', 'laugh') or blink >= 0.7:
        # closed, smiling arcs  ^ ^
        d.arc(box(exx, eyy + 8, 26, 22), 200, 340, fill=EYE_DARK, width=s(7 if w else 5))
        if c.get('lashes'):
            for k in (-1, 0, 1):
                x0 = exx + side * (18 + k * 7)
                d.line([s(x0), s(eyy - 4), s(x0 + side * 8), s(eyy - 16)], fill=EYE_DARK, width=s(4))
        return
    big = mood == 'shocked'
    rx, ry = (38, 46) if big else (34, 40)
    if mood == 'sleepy':
        ry = 22
    if mood == 'sad':
        ry = 34
    ry = ry * (1 - blink) + 3 * blink
    d.ellipse(box(exx, eyy, rx, ry), fill=(255, 255, 255))
    lx, ly = look
    if mood == 'think':
        lx, ly = -0.6 * side * 0 - 0.5, -0.9
    pr = 12 if big else 21
    ph = min(pr * 1.15, ry * 0.62)
    px, py = exx + 9 * lx, eyy + 8 * ly + (8 if mood == 'sleepy' else 0)
    d.ellipse(box(px, py, pr, ph), fill=EYE_DARK)
    d.ellipse(box(px - pr * 0.33, py - ph * 0.4, pr * 0.33, pr * 0.33 * (ph / 24 + 0.2)), fill=(255, 255, 255))
    if mood == 'sleepy':  # heavy eyelid
        d.chord(box(exx, eyy, rx + 2, ry + 2), 180, 360, fill=c['body'])
        d.line([s(exx - rx), s(eyy), s(exx + rx), s(eyy)], fill=c['dark'], width=s(4))
    if c.get('lashes'):
        for k in (-1, 0, 1):
            x0 = exx + side * (20 + k * 9)
            y0 = eyy - ry * 0.85 + abs(k) * 6
            d.line([s(x0), s(y0), s(x0 + side * 9), s(y0 - 14)], fill=EYE_DARK, width=s(4))


def _brows(d, cx, cy, mood):
    if mood == 'shocked':
        for ex in (-58, 58):
            d.arc(box(cx + ex, cy - 98, 26, 12), 200, 340, fill=EYE_DARK, width=s(6))
    elif mood == 'sad':
        d.line([s(cx - 84), s(cy - 82), s(cx - 36), s(cy - 96)], fill=EYE_DARK, width=s(6))
        d.line([s(cx + 84), s(cy - 82), s(cx + 36), s(cy - 96)], fill=EYE_DARK, width=s(6))
    elif mood == 'think':
        d.line([s(cx - 82), s(cy - 90), s(cx - 36), s(cy - 86)], fill=EYE_DARK, width=s(6))
        d.arc(box(cx + 58, cy - 92, 26, 12), 200, 340, fill=EYE_DARK, width=s(6))


def draw_bird(name='nesty', mood=None, mouth=0.0, blink=0.0, wave=0.0, bob=0.0, look=(0.0, 0.0),
              point=0.0, nest=True):
    c = CHARACTERS[name]
    mood = mood or c.get('default_mood', 'neutral')
    if mood == 'laugh':
        mouth = max(mouth, 0.85)
    if mood == 'shocked':
        mouth = max(mouth, 0.6)
    img = Image.new('RGBA', (s(W), s(H)), (0, 0, 0, 0))
    cx, cy = 300, 300 + bob + (0 if nest else -20)
    squash = 1 + 0.03 * mouth

    if nest:  # standing on a branch (no nest): no ground shadow
        sh = Image.new('RGBA', img.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).ellipse(box(300, 548, 190, 26), fill=SHADOW)
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(s(8))))
    d = ImageDraw.Draw(img)
    if nest:
        d.ellipse(box(300, 470, 205, 60), fill=NEST_DARK)

    # head tuft (Flashy: a lightning bolt)
    if c.get('bolt'):
        d.polygon([(s(cx + 4), s(cy - 214)), (s(cx - 30), s(cy - 150)), (s(cx - 2), s(cy - 150)),
                   (s(cx - 16), s(cy - 100)), (s(cx + 34), s(cy - 168)), (s(cx + 6), s(cy - 168))], fill=(249, 115, 22))
    elif not c.get('nightcap'):
        for dx, h, r in ((-18, 40, 16), (4, 52, 18), (24, 38, 14)):
            d.ellipse(box(cx + dx, cy - 150 - h * 0.4, r, h * 0.55), fill=c['body'])

    # body
    d.ellipse(box(cx, cy + 8, 158, 158 * squash), fill=c['dark'])
    d.ellipse(box(cx, cy, 152, 152 * squash), fill=c['body'])
    d.ellipse(box(cx - 62, cy - 88, 40, 26), fill=c['light'])
    d.ellipse(box(cx - 70, cy - 94, 14, 9), fill=c['shine'])
    d.ellipse(box(cx, cy + 70, 98, 80), fill=BELLY)

    # nightcap (Chirpy)
    if c.get('nightcap'):
        cap = (59, 130, 246)
        d.chord(box(cx, cy - 92, 120, 70), 180, 360, fill=cap)
        d.polygon([(s(cx - 112), s(cy - 100)), (s(cx + 100), s(cy - 110)), (s(cx + 170), s(cy - 40))], fill=cap)
        d.rounded_rectangle([s(cx - 124), s(cy - 104), s(cx + 112), s(cy - 80)], radius=s(12), fill=(255, 255, 255))
        d.ellipse(box(cx + 176, cy - 34, 22, 22), fill=(255, 255, 255))

    # eyes, brows, glasses
    for side, ex in ((-1, -58), (1, 58)):
        _eye(d, cx + ex, cy - 38, mood, blink, look, c, side)
    _brows(d, cx, cy, mood)
    if c.get('glasses'):
        for ex in (-58, 58):
            d.ellipse(box(cx + ex, cy - 38, 46, 46), outline=(30, 27, 75), width=s(7))
        d.line([s(cx - 12), s(cy - 44), s(cx + 12), s(cy - 44)], fill=(30, 27, 75), width=s(7))

    # cheeks
    cheek = c.get('cheek', (255, 140, 170))
    for ex in (-95, 95):
        ch = Image.new('RGBA', img.size, (0, 0, 0, 0))
        ImageDraw.Draw(ch).ellipse(box(cx + ex, cy + 10, 24, 14), fill=cheek + (170,))
        img.alpha_composite(ch.filter(ImageFilter.GaussianBlur(s(3))))
    d = ImageDraw.Draw(img)

    # bow (Wordy)
    if c.get('bow'):
        bx, byy = cx + 88, cy - 128
        bow = c['bow']
        d.polygon([(s(bx), s(byy)), (s(bx - 50), s(byy - 34)), (s(bx - 54), s(byy + 30))], fill=bow)
        d.polygon([(s(bx), s(byy)), (s(bx + 50), s(byy - 34)), (s(bx + 54), s(byy + 30))], fill=bow)
        d.ellipse(box(bx, byy, 15, 15), fill=(236, 72, 153))
        for dx, dy in ((-34, -6), (34, -6), (-30, 14), (30, 14)):
            d.ellipse(box(bx + dx, byy + dy, 5, 5), fill=(255, 255, 255))

    # beak
    by = cy + 8
    gap = 34 * mouth
    if mouth > 0.05:
        d.ellipse(box(cx, by + 12 + gap / 2, 30, 8 + gap / 2), fill=MOUTH)
        d.ellipse(box(cx, by + 18 + gap * 0.75, 17, 4 + gap / 4), fill=TONGUE)
    d.polygon([(s(cx - 38), s(by)), (s(cx + 38), s(by)), (s(cx), s(by + 36))], fill=BEAK)
    d.rounded_rectangle([s(cx - 39), s(by - 10), s(cx + 39), s(by + 7)], radius=s(9), fill=BEAK)
    ly = by + 14 + gap
    d.polygon([(s(cx - 26), s(ly)), (s(cx + 26), s(ly)), (s(cx), s(ly + 22))], fill=BEAK_DARK)

    # wings (think: the left wing at the chin)
    rw = wing_layer(c['body'], c['dark'], -30 + 50 * point)
    img.alpha_composite(rw, (s(cx + 128 - 60), s(cy + 40 - 150)))
    left = 55 if mood == 'think' else (-30 + 75 * wave)
    if mood == 'shocked':
        left = 40
    lw = wing_layer(c['body'], c['dark'], left, flip=True)
    img.alpha_composite(lw, (s(cx - 128 - 240), s(cy + 40 - 150)))
    d = ImageDraw.Draw(img)

    if mood == 'sleepy':  # little "z z"
        for k, (zx, zy, zs) in enumerate(((cx + 150, cy - 170, 18), (cx + 185, cy - 210, 24))):
            d.line([s(zx), s(zy), s(zx + zs), s(zy), s(zx), s(zy + zs), s(zx + zs), s(zy + zs)], fill=(255, 255, 255), width=s(5))

    if nest:
        d.chord(box(300, 470, 215, 95), 0, 180, fill=NEST)
        d.rectangle([s(85), s(462), s(515), s(476)], fill=NEST)
        for i in range(7):
            y = 478 + i * 11
            d.arc(box(300 + (i % 2) * 14 - 7, y, 205 - i * 22, 18), 10, 170, fill=NEST_DARK, width=s(4))
        for i in range(5):
            x = 140 + i * 80
            d.line([s(x - 30), s(468 + (i % 2) * 18), s(x + 40), s(500 + (i % 3) * 14)], fill=NEST_LIGHT, width=s(4))
        d.ellipse(box(300, 466, 212, 14), fill=NEST_LIGHT)

    return img.resize((W, H), Image.LANCZOS)


if __name__ == '__main__':
    import sys
    bg = (90, 70, 230, 255)
    cast = Image.new('RGBA', (W * 5, H), bg)
    for i, n in enumerate(['nesty', 'wordy', 'voky', 'flashy', 'chirpy']):
        cast.alpha_composite(draw_bird(n), (i * W, 0))
    cast.convert('RGB').save(sys.argv[1] if len(sys.argv) > 1 else 'cast.png')
    moods = ['neutral', 'happy', 'laugh', 'shocked', 'think', 'sad']
    sheet = Image.new('RGBA', (W * len(moods), H), bg)
    for i, m in enumerate(moods):
        sheet.alpha_composite(draw_bird('wordy', mood=m), (i * W, 0))
    sheet.convert('RGB').save(sys.argv[2] if len(sys.argv) > 2 else 'wordy-moods.png')
