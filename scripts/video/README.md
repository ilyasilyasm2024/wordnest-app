# Explainer videos (Nesty)

Narrated 1920×1080 videos of the app with Nesty, the WordNest bird. Built locally with free tools:
Pillow (Nesty + texts, drawn per frame), numpy (mouth sync and a synthesized soft music track),
Chrome headless (background, phone frame), ffmpeg (assembly) and a text-to-speech engine.

| Config            | Voice                       | License of the voice                                                                 |
| ----------------- | --------------------------- | ------------------------------------------------------------------------------------ |
| `configs/en.json` | Piper `en_US-ljspeech-high` | public domain                                                                        |
| `configs/fr.json` | Piper `fr_FR-siwis-medium`  | CC BY 4.0 — credit "SIWIS French Speech Synthesis Database" in the video description |
| `configs/de.json` | Piper `de_DE-thorsten-high` | CC0                                                                                  |
| `configs/ar.json` | espeak-ng (`-v ar`)         | GPL engine; the generated audio is free to use (robotic)                             |

## Steps

1. Python venv: `pip install pillow numpy piper-tts` (Arabic: also `arabic-reshaper python-bidi`, only used if
   Pillow has no raqm). Piper voices go in `voices/` (from huggingface.co/rhasspy/piper-voices).
   espeak-ng: install it, or unpack the Ubuntu `.deb` packages and point `ESPEAK_BIN` to a wrapper script.
2. Record the app tour on the emulator (1080×1920, `adb shell screenrecord`) with demo decks, then make it
   constant frame rate: `ffmpeg -i raw.mp4 -vf fps=30 tour.mp4`.
3. Set the `segs` of the config (seconds in the recording for each section).
4. `python synth.py configs/<lang>.json` then `python build.py tour.mp4 out.mp4 configs/<lang>.json`.

`"rtl": true` (Arabic) mirrors the layout: the phone on the left, Nesty on the right pointing at it,
right-aligned texts. Arabic needs an Arabic font (`fontBold` / `fontRegular`) and no Latin characters
in its texts (the Arabic Noto font has none).
