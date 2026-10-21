"""Narration: one WAV per line of a config, with Piper (neural voice) or espeak-ng.

    python synth.py configs/en.json

Config keys: "wav" (output folder), "lines" ([key, text] pairs) and either
"voice" (a Piper .onnx model) or "espeak" ({"bin": path, "voice": "ar", "speed": 145}).
"""
import json
import os
import subprocess
import sys
import wave

cfg = json.load(open(sys.argv[1], encoding='utf-8'))
os.makedirs(cfg['wav'], exist_ok=True)

if 'espeak' in cfg:
    es = cfg['espeak']
    for key, text in cfg['lines']:
        out = os.path.join(cfg['wav'], f'{key}.wav')
        subprocess.run([os.environ.get('ESPEAK_BIN', es.get('bin', 'espeak-ng')), '-v', es.get('voice', 'ar'), '-s', str(es.get('speed', 145)),
                        '-p', str(es.get('pitch', 50)), '-w', out, text], check=True)
else:
    from piper import PiperVoice
    from piper.config import SynthesisConfig
    voice = PiperVoice.load(cfg['voice'])
    sc = SynthesisConfig(length_scale=cfg.get('lengthScale', 1.0))
    for key, text in cfg['lines']:
        with wave.open(os.path.join(cfg['wav'], f'{key}.wav'), 'wb') as w:
            voice.synthesize_wav(text, w, syn_config=sc)

for key, _ in cfg['lines']:
    with wave.open(os.path.join(cfg['wav'], f'{key}.wav')) as w:
        print(key, round(w.getnframes() / w.getframerate(), 2))
