"""Renders a vertical (1080x1920) "Nesty & Wordy" episode from a script file.

    python episode.py episodes/ep01-de-en.json out.mp4 --voices <dir-with-piper-voices> --pictures <dir>

Script: voices per character (Piper models; "pitch" > 1 makes a voice higher and faster), shots with
speaker, text, moods, optional hook, card {en, de, img}, say_en (word read by the "en" voice), sfx
(dun, whoosh), wave/point/enter, and a final shot with "end": true.
Pictures: <img>.png files (400x400) for the cards.
"""
import argparse
import hashlib
import json
import math
import os
import random
import subprocess
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from characters import draw_bird

ap = argparse.ArgumentParser()
ap.add_argument('script')
ap.add_argument('out')
ap.add_argument('--voices', required=True)
ap.add_argument('--pictures', required=True)
ap.add_argument('--cache', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'cache'))
args = ap.parse_args()

EP = json.load(open(args.script, encoding='utf-8'))
HERE = os.path.dirname(os.path.abspath(__file__))
FPS, W, H, SR = 30, 1080, 1920, 22050
FB = '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf'
FR = '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf'
os.makedirs(args.cache, exist_ok=True)

# ——— voices ———
_loaded = {}


def synth(who, text):
    """Speech for `text` by voice `who`, as float32 at SR (cached on disk)."""
    v = EP['voices'][who]
    key = hashlib.sha1(json.dumps([v, text]).encode()).hexdigest()[:16]
    path = os.path.join(args.cache, f'{key}.wav')
    if not os.path.exists(path):
        from piper import PiperVoice
        from piper.config import SynthesisConfig
        if v['model'] not in _loaded:
            _loaded[v['model']] = PiperVoice.load(os.path.join(args.voices, v['model']))
        with wave.open(path, 'wb') as w:
            _loaded[v['model']].synthesize_wav(text, w, syn_config=SynthesisConfig(length_scale=v.get('length', 1.0)))
    if v.get('cartoon'):  # higher, cartoon-like voice at the same speed
        cpath = path.replace('.wav', f"-c{v['cartoon']}.wav")
        if not os.path.exists(cpath):
            with wave.open(path) as w0:
                r0 = w0.getframerate()
            c = v['cartoon']
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-af',
                            f'asetrate={int(r0 * c)},aresample={r0},atempo={1 / c:.4f}', cpath], check=True)
        path = cpath
    with wave.open(path) as w:
        rate = w.getframerate()
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    step = rate / SR * v.get('pitch', 1.0)          # resample (pitch > 1: higher and faster)
    return np.interp(np.arange(0, len(data) - 1, step), np.arange(len(data)), data).astype(np.float32)


# ——— timeline ———
shots, t = [], 0.4
for sh in EP['shots']:
    line = synth(sh['speaker'], sh['text'])
    sh = dict(sh, start=t, line=line, line_at=t + (0.25 if sh.get('sfx') == 'dun' else 0.1))
    end = sh['line_at'] + len(line) / SR
    if sh.get('say_en'):
        sh['en_audio'] = synth('en', sh['say_en'])
        sh['en_at'] = end + 0.25
        end = sh['en_at'] + len(sh['en_audio']) / SR
    sh['stop'] = end + (1.6 if sh.get('end') else 0.35)
    t = sh['stop']
    shots.append(sh)
TOTAL = t + 0.3
N = int(math.ceil(TOTAL * FPS))
print(f'{len(shots)} shots, {TOTAL:.1f}s', flush=True)

# ——— audio: voices, card pops, sfx, soft music ———
n = int(TOTAL * SR) + SR
voice_tracks = {}
mix = np.zeros(n, np.float32)


def place(track, audio, at, gain=1.0):
    i = int(at * SR)
    track[i:i + len(audio)] += gain * audio[:max(0, len(track) - i)]


tt = np.arange(n) / SR
for i, sh in enumerate(shots):
    tr = voice_tracks.setdefault(sh['speaker'], np.zeros(n, np.float32))
    place(tr, sh['line'], sh['line_at'])
    if 'en_audio' in sh:
        place(mix, sh['en_audio'], sh['en_at'], 1.0)
    prev_card = shots[i - 1].get('card') if i else None
    if sh.get('card') and sh['card'] != prev_card:   # a "pop" when a new card appears
        k = np.arange(int(0.12 * SR)) / SR
        place(mix, 0.25 * np.sin(2 * np.pi * (500 + 3000 * k) * k) * np.exp(-k * 30), sh['start'])
    if sh.get('sfx') == 'dun':
        for j, f0 in enumerate((110, 92)):
            k = np.arange(int(0.35 * SR)) / SR
            place(mix, 0.35 * np.sin(2 * np.pi * f0 * k) * np.exp(-k * 6), sh['start'] + j * 0.12)
    if sh.get('sfx') == 'whoosh':
        k = np.arange(int(0.4 * SR)) / SR
        noise = np.random.default_rng(1).standard_normal(len(k)).astype(np.float32)
        noise = np.convolve(noise, np.ones(30) / 30, mode='same')
        place(mix, 0.5 * noise * np.sin(np.pi * k / 0.4), sh['start'])
for tr in voice_tracks.values():
    mix += tr

music = np.zeros(n, np.float32)
chords = [[261.63, 329.63, 392.0], [293.66, 349.23, 440.0], [246.94, 329.63, 392.0], [261.63, 329.63, 392.0]]
beat = 0.3
for b in range(int(TOTAL / beat) + 1):           # bouncy plucks, a little playful
    notes = chords[(b // 8) % 4]
    k = np.arange(int(0.28 * SR)) / SR
    f0 = notes[[0, 2, 1, 2][b % 4]] * 2
    place(music, 0.05 * np.sin(2 * np.pi * f0 * k) * np.exp(-k * 9), b * beat)
    if b % 2 == 0:
        place(music, 0.05 * np.sin(2 * np.pi * notes[0] / 2 * k) * np.exp(-k * 5), b * beat)
speech = sum(voice_tracks.values())
env = np.convolve(np.abs(speech), np.ones(int(0.2 * SR)) / (0.2 * SR), mode='same')
music *= (1 - 0.6 * np.clip(env * 12, 0, 1)) * np.minimum(1, np.minimum(tt / 1.0, (TOTAL - tt) / 1.5).clip(0))
mix = mix + music
mix = mix / max(1e-6, np.abs(mix).max()) * 0.9
AUDIO = os.path.join(args.cache, 'episode-audio.wav')
with wave.open(AUDIO, 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())

# mouth movement per character, per frame
hop = SR // FPS
mouth = {}
for who, tr in voice_tracks.items():
    e = np.array([math.sqrt(float(np.mean(tr[f * hop:(f + 1) * hop] ** 2))) for f in range(N)])
    e = np.clip(e / (np.percentile(e[e > 0.005], 90) + 1e-6), 0, 1) if (e > 0.005).any() else e
    sm = np.zeros_like(e)
    for f in range(N):
        p = sm[f - 1] if f else 0
        sm[f] = p + (e[f] - p) * (0.75 if e[f] > p else 0.45)
    mouth[who] = sm

# ——— drawing ———
def font(p, s):
    return ImageFont.truetype(p, s)


F_HOOK, F_BADGE, F_NAME, F_SUB = font(FB, 72), font(FB, 34), font(FB, 40), font(FR, 46)
F_EN, F_DE, F_BRAND, F_LINE, F_PILL = font(FB, 120), font(FR, 54), font(FB, 110), font(FR, 50), font(FB, 48)
COLORS = {'nesty': (56, 189, 248), 'wordy': (244, 114, 182), 'flashy': (250, 204, 21), 'voky': (167, 139, 250), 'chirpy': (74, 222, 128)}

g = np.linspace(0, 1, H)[:, None]
grad = (np.array([79, 70, 229]) * (1 - g) + np.array([139, 92, 246]) * g)[:, None, :].repeat(W, 1)
BG = Image.fromarray(grad.astype(np.uint8)).convert('RGBA')
d0 = ImageDraw.Draw(BG)
for cx, cy, r in ((980, 160, 300), (60, 1700, 260), (540, 1050, 520)):
    blob = Image.new('RGBA', BG.size, (0, 0, 0, 0))
    ImageDraw.Draw(blob).ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255, 18))
    BG.alpha_composite(blob)
# the branch the birds stand on
d0.rounded_rectangle([-40, 1440, W + 40, 1478], radius=19, fill=(120, 72, 36))
d0.rounded_rectangle([-40, 1440, W + 40, 1452], radius=6, fill=(160, 104, 56))
for x in (150, 520, 900):
    d0.ellipse([x - 40, 1420, x + 40, 1450], fill=(74, 222, 128))
LOGO = Image.open(os.path.join(HERE, '..', '..', 'assets', 'images', 'icon.png')).convert('RGBA').resize((260, 260))
pics = {}


def pic(name):
    if name not in pics:
        im = Image.open(os.path.join(args.pictures, f'{name}.png')).convert('RGBA').resize((300, 300))
        pics[name] = im
    return pics[name]


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def wrap(d, text, f, width):
    out, line = [], ''
    for wd in text.split():
        trial = f'{line} {wd}'.strip()
        if d.textlength(trial, font=f) > width and line:
            out.append(line)
            line = wd
        else:
            line = trial
    return out + [line]


def shot_at(time):
    for sh in shots:
        if time < sh['stop']:
            return sh
    return shots[-1]


SPOTS = {'nesty': 290, 'wordy': 790, 'flashy': 540}
random.seed(3)
blinks = {w: sorted(random.uniform(0, TOTAL) for _ in range(int(TOTAL / 3))) for w in COLORS}
flashy_in = next((sh['start'] for sh in shots if sh.get('enter') == 'flashy'), None)
end_at = next(sh['start'] for sh in shots if sh.get('end'))

proc = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
                         '-framerate', str(FPS), '-i', '-', '-i', AUDIO, '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
                         '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', args.out],
                        stdin=subprocess.PIPE)

for f in range(N):
    time = f / FPS
    sh = shot_at(time)
    frame = BG.copy()
    d = ImageDraw.Draw(frame)
    local = time - sh['start']

    if time < end_at:
        d.rounded_rectangle([40, 70, 40 + d.textlength(EP['badge'], font=F_BADGE) + 44, 130], radius=30, fill=(255, 255, 255, 235))
        d.text((62, 76), EP['badge'], font=F_BADGE, fill=(79, 70, 229))

        # hook text (first shot) or card
        if sh.get('hook'):
            a = ease(local / 0.3)
            for k, row in enumerate(wrap(d, sh['hook'], F_HOOK, 940)):
                tw = d.textlength(row, font=F_HOOK)
                d.text((540 - tw / 2, 330 + k * 90), row, font=F_HOOK, fill=(255, 255, 255, int(255 * a)))
        card = sh.get('card')
        if card:
            first = shots.index(sh) == 0 or shots[shots.index(sh) - 1].get('card') != card
            pop = ease(local / 0.25) if first else 1
            cw, ch_ = int(860 * (0.85 + 0.15 * pop)), int(760 * (0.85 + 0.15 * pop))
            x0, y0 = 540 - cw // 2, 610 - ch_ // 2
            shadow = Image.new('RGBA', frame.size, (0, 0, 0, 0))
            ImageDraw.Draw(shadow).rounded_rectangle([x0 + 10, y0 + 24, x0 + cw + 10, y0 + ch_ + 24], radius=48, fill=(20, 10, 80, 90))
            frame.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(18)))
            d = ImageDraw.Draw(frame)
            d.rounded_rectangle([x0, y0, x0 + cw, y0 + ch_], radius=48, fill=(255, 255, 255))
            im = pic(card['img'])
            frame.alpha_composite(im, (540 - 150, y0 + 50))
            d = ImageDraw.Draw(frame)
            tw = d.textlength(card['en'], font=F_EN)
            d.text((540 - tw / 2, y0 + 380), card['en'], font=F_EN, fill=(79, 70, 229))
            tw = d.textlength(card['de'], font=F_DE)
            d.text((540 - tw / 2, y0 + 540), card['de'], font=F_DE, fill=(100, 116, 139))
            if sh.get('say_en') and sh['en_at'] <= time <= sh['en_at'] + len(sh['en_audio']) / SR:
                sx, sy = x0 + cw - 120, y0 + 40          # little speaker: the word is being read aloud
                d.ellipse([sx, sy, sx + 80, sy + 80], fill=(238, 242, 255))
                d.rectangle([sx + 20, sy + 30, sx + 32, sy + 50], fill=(79, 70, 229))
                d.polygon([(sx + 32, sy + 30), (sx + 48, sy + 18), (sx + 48, sy + 62), (sx + 32, sy + 50)], fill=(79, 70, 229))
                d.arc([sx + 44, sy + 26, sx + 64, sy + 54], -60, 60, fill=(79, 70, 229), width=4)

        # birds on the branch
        cast = list(EP['cast']) + (['flashy'] if flashy_in is not None and time >= flashy_in else [])
        for who in cast:
            mood = sh.get('moods', {}).get(who) or 'neutral'
            talk = mouth.get(who, np.zeros(N))[f]
            blink = 0.0
            for b0 in blinks[who]:
                if 0 <= time - b0 < 0.16:
                    blink = 1 - abs((time - b0) / 0.08 - 1)
            wave_amt = (0.55 + 0.45 * math.sin(time * 10)) if sh.get('wave') == who else 0.0
            point = 1.0 if sh.get('point') == who else 0.0
            bob = 6 * math.sin(time * 4.4 + hash(who) % 7) - 10 * talk
            look_x = 0.7 if who == 'nesty' else -0.7
            if card and who != sh['speaker']:
                look_x, look_y = 0.0, -0.9   # watching the card
            else:
                look_y = -0.1
            size = 470
            x = SPOTS[who]
            y = 1318
            if who == 'flashy':
                k = ease((time - flashy_in) / 0.35)
                x = int(W + 300 - (W + 300 - SPOTS['flashy']) * k)
                size, y = 400, 1342
            bird = draw_bird(who, mood=mood, mouth=talk, blink=blink, wave=wave_amt, point=point, bob=bob,
                             look=(look_x, look_y), nest=False)
            if who == 'wordy':
                bird = bird.transpose(Image.FLIP_LEFT_RIGHT)   # faces Nesty
            bird = bird.resize((size, size), Image.BICUBIC)
            frame.alpha_composite(bird, (x - size // 2, y - size // 2))

        # subtitle with the speaker's name
        if sh['line_at'] - 0.05 <= time <= sh['line_at'] + len(sh['line']) / SR + 0.3:
            d = ImageDraw.Draw(frame)
            rows = wrap(d, sh['text'], F_SUB, 900)
            top = 1530
            box_h = 80 + 60 * len(rows)
            d.rounded_rectangle([60, top, W - 60, top + box_h], radius=36, fill=(20, 12, 70, 150))
            d.text((100, top + 20), EP['names'][sh['speaker']], font=F_NAME, fill=COLORS[sh['speaker']])
            for k, row in enumerate(rows):
                d.text((100, top + 78 + k * 60), row, font=F_SUB, fill=(255, 255, 255))
    else:
        # end screen
        a = ease((time - end_at) / 0.4)
        frame.alpha_composite(LOGO, (540 - 130, 280))
        d = ImageDraw.Draw(frame)
        tw = d.textlength('WordNest', font=F_BRAND)
        d.text((540 - tw / 2, 580), 'WordNest', font=F_BRAND, fill=(255, 255, 255, int(255 * a)))
        et = sh['endText']
        tw = d.textlength(et['line'], font=F_LINE)
        d.text((540 - tw / 2, 730), et['line'], font=F_LINE, fill=(255, 255, 255, int(230 * a)))
        bird = draw_bird('nesty', mood='happy', mouth=mouth['nesty'][f], wave=0.55 + 0.45 * math.sin(time * 10),
                         bob=6 * math.sin(time * 4.4), nest=True).resize((520, 520), Image.BICUBIC)
        frame.alpha_composite(bird, (540 - 260, 900))
        d = ImageDraw.Draw(frame)
        if et.get('badge'):  # official "Get it on Google Play" badge, unchanged
            badge = Image.open(os.path.join(args.pictures, et['badge'])).convert('RGBA')
            badge = badge.resize((680, int(680 * badge.height / badge.width)), Image.LANCZOS)
            frame.alpha_composite(badge, (540 - 340, 1420))
            d = ImageDraw.Draw(frame)
            cta_y = 1420 + badge.height + 10
        else:
            pw = d.textlength(et['pill'], font=F_PILL)
            d.rounded_rectangle([540 - pw / 2 - 50, 1480, 540 + pw / 2 + 50, 1580], radius=50, fill=(255, 255, 255))
            top, bottom = d.textbbox((0, 0), et['pill'], font=F_PILL)[1::2]
            d.text((540 - pw / 2, 1530 - (top + bottom) / 2), et['pill'], font=F_PILL, fill=(79, 70, 229))
            cta_y = 1630
        tw = d.textlength(et['cta'], font=F_LINE)
        d.text((540 - tw / 2, cta_y), et['cta'], font=F_LINE, fill=(255, 255, 255))

    proc.stdin.write(frame.convert('RGB').tobytes())
    if f % 300 == 0:
        print(f'frame {f}/{N}', flush=True)

proc.stdin.close()
proc.wait()
print('done', args.out, proc.returncode)
