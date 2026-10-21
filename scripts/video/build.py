"""Builds a narrated WordNest explainer video (1920x1080) from an app recording and a config.

    python build.py <app-tour.mp4> <out.mp4> configs/<lang>.json

The recording must be constant frame rate (ffmpeg -vf fps=30) and 1080x1920.
Config: lines (narration), titles + segs (seconds in the recording) per section, texts for the
intro/outro, "wav" (from synth.py), optional "rtl": true (Arabic: mirrored layout, shaped text)
and "fontBold"/"fontRegular".
"""
import json
import math
import os
import random
import subprocess
import sys
import tempfile
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from nesty import draw_nesty

FPS = 30
W, H = 1920, 1080
RAW, OUT = sys.argv[1], sys.argv[2]
CFG = json.load(open(sys.argv[3], encoding='utf-8'))
RTL = CFG.get('rtl', False)
WAV = CFG['wav']
FONT_B = CFG.get('fontBold', '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf')
FONT_R = CFG.get('fontRegular', '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf')
HERE = os.path.dirname(os.path.abspath(__file__))
TMP = tempfile.mkdtemp(prefix='wordnest-video-')

from PIL import features

if RTL and not features.check('raqm'):
    # Without raqm Pillow draws glyphs left to right: join the letters and reverse them ourselves.
    import arabic_reshaper
    from bidi.algorithm import get_display

    def shape(text):
        return get_display(arabic_reshaper.reshape(text))
else:
    # With raqm (bundled in Pillow wheels) shaping and direction are handled by Pillow.
    def shape(text):
        return text

lines = dict(CFG['lines'])
SECTIONS = [(k, CFG['titles'].get(k), tuple(CFG['segs'][k]) if k in CFG['segs'] else None)
            for k, _ in CFG['lines']]


def wav_read(path):
    with wave.open(path) as w:
        rate = w.getframerate()
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return rate, data


def chrome_png(name, html, size, transparent=False):
    path = os.path.join(TMP, name)
    open(path + '.html', 'w', encoding='utf-8').write(html)
    cmd = ['google-chrome', '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
           f'--window-size={size[0]},{size[1]}', f'--screenshot={path}.png', f'file://{path}.html']
    if transparent:
        cmd.insert(5, '--default-background-color=00000000')
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return path + '.png'


# ——— static layers: background, phone frame, rounded mask ———
BG = chrome_png('bg', '<html><body style="margin:0;width:1920px;height:1080px;overflow:hidden;position:relative;'
                'background:linear-gradient(135deg,#4F46E5 0%,#6D4FF0 55%,#8B5CF6 100%)">'
                '<div style="position:absolute;border-radius:50%;background:rgba(255,255,255,.08);width:700px;height:700px;right:-200px;top:-260px"></div>'
                '<div style="position:absolute;border-radius:50%;background:rgba(255,255,255,.08);width:420px;height:420px;left:-140px;bottom:-160px"></div>'
                '<div style="position:absolute;border-radius:50%;background:rgba(255,255,255,.08);width:260px;height:260px;left:880px;top:60px"></div>'
                '</body></html>', (W, H))
FRAME = chrome_png('frame', '<html><body style="margin:0;background:transparent"><div style="width:560px;height:964px;'
                   'border-radius:58px;background:#0f0f1a"></div></body></html>', (560, 964), transparent=True)
MASK = chrome_png('mask', '<html><body style="margin:0;background:#000"><div style="width:524px;height:928px;'
                  'border-radius:42px;background:#fff"></div></body></html>', (524, 928))

# ——— timeline ———
timeline, t = [], 0.0
for key, title, seg in SECTIONS:
    rate, voice = wav_read(f'{WAV}/{key}.wav')
    dur = len(voice) / rate
    lead = 0.6 if key == 'intro' else 0.3
    tail = 1.9 if key == 'outro' else (0.6 if key == 'intro' else 0.5)
    timeline.append(dict(key=key, title=title, seg=seg, start=t, voice_at=t + lead, voice_dur=dur, end=t + lead + dur + tail))
    t += lead + dur + tail
TOTAL = t
T1, T2 = timeline[1]['start'], timeline[-1]['start']
print(f'total {TOTAL:.2f}s, tour {T1:.2f}–{T2:.2f}', flush=True)

# ——— narration track ———
VR = 22050
narr = np.zeros(int(TOTAL * VR) + VR, dtype=np.float32)
for sec in timeline:
    rate, voice = wav_read(f"{WAV}/{sec['key']}.wav")
    if rate != VR:
        voice = np.interp(np.arange(0, len(voice), rate / VR), np.arange(len(voice)), voice).astype(np.float32)
    i = int(sec['voice_at'] * VR)
    narr[i:i + len(voice)] += voice[:len(narr) - i]

n_frames = int(math.ceil(TOTAL * FPS))
hop = VR // FPS
env = np.array([math.sqrt(float(np.mean(narr[f * hop:(f + 1) * hop] ** 2))) for f in range(n_frames)])
env = np.clip(env / (np.percentile(env[env > 0.005], 90) + 1e-6), 0, 1)
smooth = np.zeros_like(env)
for f in range(n_frames):
    prev = smooth[f - 1] if f else 0
    smooth[f] = prev + (env[f] - prev) * (0.75 if env[f] > prev else 0.45)

# ——— soft synthesized music, ducked under the voice ———
MR = 44100
n = int(TOTAL * MR) + MR
tt = np.arange(n) / MR
music = np.zeros(n, dtype=np.float32)
chords = [[261.63, 329.63, 392.00, 493.88], [220.00, 261.63, 329.63, 392.00],
          [174.61, 220.00, 261.63, 329.63], [196.00, 246.94, 293.66, 392.00]]
bar = 2.4
for b in range(int(TOTAL / bar) + 1):
    notes = chords[b % 4]
    s0, s1 = int(b * bar * MR), min(n, int((b + 1) * bar * MR))
    if s0 >= s1:
        continue
    seg_t = tt[s0:s1] - b * bar
    att = np.minimum(1, seg_t / 0.6) * np.minimum(1, (bar - seg_t) / 0.6 + 0.2)
    for fq in notes:
        music[s0:s1] += 0.05 * att * (np.sin(2 * np.pi * fq * seg_t) + 0.3 * np.sin(2 * np.pi * fq * 2 * seg_t))
    for k in range(8):
        a0 = s0 + int(k * bar / 8 * MR)
        a1 = min(s1, n, a0 + int(0.9 * MR))
        if a0 >= a1:
            continue
        at = tt[a0:a1] - tt[a0]
        fq = notes[[0, 1, 2, 3, 2, 1, 2, 3][k]] * 2
        music[a0:a1] += 0.06 * np.exp(-at * 4) * np.sin(2 * np.pi * fq * at) * (1 - np.exp(-at * 200))
music *= np.minimum(1, np.minimum(tt / 1.5, (TOTAL - tt) / 2.0).clip(0))
voice_env = np.interp(tt, np.arange(len(narr)) / VR, np.abs(narr))
k = int(0.25 * MR)
voice_env = np.convolve(voice_env, np.ones(k) / k, mode='same')
music *= 1 - 0.55 * np.clip(voice_env * 12, 0, 1)
mix = 0.9 * np.interp(tt, np.arange(len(narr)) / VR, narr) + 0.55 * music
mix = mix / max(1e-6, np.max(np.abs(mix))) * 0.89
AUDIO = os.path.join(TMP, 'audio.wav')
with wave.open(AUDIO, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(MR)
    w.writeframes((np.stack([mix, mix], axis=1) * 32767).astype(np.int16).tobytes())

# ——— phone track: each recording segment stretched to its section ———
PHONE = os.path.join(TMP, 'phone.mp4')
parts, inputs = [], []
for i, sec in enumerate(timeline[1:-1]):
    a, b = sec['seg']
    d = sec['end'] - sec['start']
    inputs += ['-ss', str(a), '-t', str(b - a), '-i', RAW]
    parts.append(f'[{i}:v]setpts=(PTS-STARTPTS)*{d / (b - a):.5f},fps={FPS},scale=524:928,setsar=1,'
                 f'tpad=stop_mode=clone:stop_duration=2,trim=duration={d:.4f}[p{i}]')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *inputs, '-filter_complex',
                ';'.join(parts) + ';' + ''.join(f'[p{i}]' for i in range(len(parts))) + f'concat=n={len(parts)}:v=1:a=0[v]',
                '-map', '[v]', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', PHONE], check=True)

# ——— overlay (Nesty + texts) piped into the final ffmpeg ———
f_title = ImageFont.truetype(FONT_B, 80)
f_brand = ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf', 120)
f_tag = ImageFont.truetype(FONT_R, 46)
f_sub = ImageFont.truetype(FONT_R, 38)
f_pill = ImageFont.truetype(FONT_B, 46)


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def wrap(draw, text, font, width):
    out, line = [], ''
    for word in text.split():
        trial = f'{line} {word}'.strip()
        if draw.textlength(shape(trial), font=font) > width and line:
            out.append(line)
            line = word
        else:
            line = trial
    out.append(line)
    return out


def section_at(time):
    for sec in timeline:
        if sec['start'] <= time < sec['end']:
            return sec
    return timeline[-1]


random.seed(7)
blinks, bt = [], 1.2
while bt < TOTAL:
    blinks.append(bt)
    bt += random.uniform(2.4, 4.2)

PX = 136 if RTL else 1260                     # phone x once it has slid in
SLIDE = -900 if RTL else 900                  # slides in from the left (rtl) or the right
x_expr = (f"if(lt(t,{T1}+0.6),{PX}+(1-((t-{T1})/0.6))*{SLIDE},"
          f"if(gt(t,{T2}-0.6),{PX}+((t-({T2}-0.6))/0.6)*{SLIDE},{PX}))")
cmd = ['ffmpeg', '-y', '-loglevel', 'error',
       '-loop', '1', '-framerate', str(FPS), '-i', BG,
       '-loop', '1', '-framerate', str(FPS), '-i', FRAME,
       '-itsoffset', str(T1), '-i', PHONE,
       '-loop', '1', '-framerate', str(FPS), '-i', MASK,
       '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{W}x{H}', '-framerate', str(FPS), '-i', '-',
       '-i', AUDIO,
       '-filter_complex',
       f"[3:v]format=gray[m];[2:v]format=rgba[pv];[pv][m]alphamerge[ph];"
       f"[0:v][1:v]overlay=x='{x_expr}-18':y=58:enable='between(t,{T1},{T2})'[a];"
       f"[a][ph]overlay=x='{x_expr}':y=76:enable='between(t,{T1},{T2})'[b];"
       f"[b][4:v]overlay=0:0:shortest=1,format=yuv420p[v]",
       '-map', '[v]', '-map', '5:a', '-t', f'{TOTAL:.3f}',
       '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
       '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', OUT]
proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

TOUR_X = 1590 if RTL else 330                 # Nesty's place during the tour
TEXT_RIGHT = 1810                             # right edge of the texts (rtl)


def text_at(d, x_left, y, text, font, fill):
    """Draws `text` starting at x_left (ltr) or ending at TEXT_RIGHT (rtl)."""
    s = shape(text)
    x = TEXT_RIGHT - d.textlength(s, font=font) if RTL else x_left
    d.text((x, y), s, font=font, fill=fill)


def centered(d, y, text, font, fill):
    s = shape(text)
    d.text((960 - d.textlength(s, font=font) / 2, y), s, font=font, fill=fill)


for f in range(n_frames):
    time = f / FPS
    sec = section_at(time)
    frame = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(frame)

    to_tour = ease((time - (T1 - 0.4)) / 0.8) - ease((time - (T2 - 0.4)) / 0.8)
    cx = 960 + (TOUR_X - 960) * to_tour
    cy = 650 + 40 * to_tour
    scale = 1.0 - 0.14 * to_tour

    blink = 0.0
    for b0 in blinks:
        if 0 <= time - b0 < 0.16:
            blink = 1 - abs((time - b0) / 0.08 - 1)
    talking = smooth[f]
    in_intro, in_outro = time < T1, time >= T2
    wave_amt = 0.0
    if in_intro and time < 3.2:
        wave_amt = 0.55 + 0.45 * math.sin(time * 9)
    if in_outro:
        wave_amt = 0.55 + 0.45 * math.sin(time * 9) if time - T2 < 2.5 else 0.2
    point = to_tour * (0.85 + 0.15 * math.sin(time * 3))
    bob = 7 * math.sin(time * 2 * math.pi * 0.7) - 6 * talking
    look = (0.9 * to_tour + 0.15 * math.sin(time * 0.9), -0.15 + 0.1 * math.sin(time * 0.7))
    bird = draw_nesty(mouth=talking, blink=blink, wave=wave_amt, bob=bob, look=look, point=point)
    if RTL:
        bird = bird.transpose(Image.FLIP_LEFT_RIGHT)  # points and looks to the left, at the phone
    size = int(600 * scale)
    bird = bird.resize((size, size), Image.BICUBIC)
    frame.alpha_composite(bird, (int(cx - size / 2), int(cy - size / 2)))

    if in_intro or in_outro:
        local = time - (0 if in_intro else T2)
        a = int(255 * ease(local / 0.5))
        tw = d.textlength('WordNest', font=f_brand)
        d.text((960 - tw / 2, 70), 'WordNest', font=f_brand, fill=(255, 255, 255, a))
        centered(d, 225, CFG['tagline'] if in_intro else CFG['outroTagline'], f_tag, (255, 255, 255, int(a * 0.9)))
        if in_outro:
            pa = int(255 * ease((local - 0.6) / 0.5))
            label = shape(CFG['pill'])
            pw = d.textlength(label, font=f_pill)
            d.rounded_rectangle([960 - pw / 2 - 50, 958, 960 + pw / 2 + 50, 1046], radius=44, fill=(255, 255, 255, pa))
            top, bottom = d.textbbox((0, 0), label, font=f_pill)[1::2]
            d.text((960 - pw / 2, 1002 - (top + bottom) / 2), label, font=f_pill, fill=(79, 70, 229, pa))
    else:
        local = time - sec['start']
        a = int(255 * ease(local / 0.4))
        dx = int(30 * (1 - ease(local / 0.4))) * (1 if RTL else -1)
        title = shape(sec['title'])
        x = (TEXT_RIGHT - d.textlength(title, font=f_title) + dx) if RTL else 110 + dx
        d.text((x, 90), title, font=f_title, fill=(255, 255, 255, a))

    if sec['voice_at'] - 0.1 <= time <= sec['voice_at'] + sec['voice_dur'] + 0.3:
        text = lines[sec['key']]
        if in_intro:
            rows = wrap(d, text, f_sub, 1300)
            y = 1040 - 50 * len(rows)
            for row in rows:
                s = shape(row)
                rw = d.textlength(s, font=f_sub)
                d.rounded_rectangle([960 - rw / 2 - 22, y - 4, 960 + rw / 2 + 22, y + 50], radius=14, fill=(20, 12, 70, 120))
                d.text((960 - rw / 2, y), s, font=f_sub, fill=(255, 255, 255, 240))
                y += 56
        elif not in_outro:
            y = 210
            for row in wrap(d, text, f_sub, 900):
                text_at(d, 112, y, row, f_sub, (255, 255, 255, 225))
                y += 54

    proc.stdin.write(frame.tobytes())
    if f % 300 == 0:
        print(f'frame {f}/{n_frames}', flush=True)

proc.stdin.close()
proc.wait()
print('done', OUT, proc.returncode)
