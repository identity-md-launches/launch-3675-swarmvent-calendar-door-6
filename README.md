# Swarmvent Calendar, door 6: St. Nicholas morning

A short looping-friendly advent clip for **December 6, St. Nicholas Day**. It shows
"pepe bullish bordercollie": a cheerful frog, a rising "bullish" mood and a border collie.

## Outputs

| File | Format | Details |
|---|---|---|
| `artifacts/video.mp4` | MP4, H.264 High profile, yuv420p, 30 fps + AAC-LC 192 kb/s stereo 44.1 kHz, `+faststart` | **1080 × 1080**, **24.0 s**, about 9.4 MB |
| `artifacts/poster.png` | PNG | 1080 × 1080, the frame at 21.0 s of the video |

Both are build outputs. They are git-ignored and delivered separately, not committed.

## What happens (storyboard)

| Time | Picture | Music |
|---|---|---|
| 0–2 s | Fade in on a cozy room at dawn. Snow falls past the window, two polished boots by the window hold St. Nicholas treats (tangerines, gingerbread, candy canes, gold chocolate coins, walnuts). | Celesta melody and church bell, string pad, pizzicato bass |
| 2–6 s | A black-and-white **border collie** in a red scarf trots in. | Sleigh bells join |
| 6–7.5 s | The collie sniffs the boots, and one boot starts to wiggle. | |
| 7.5–10 s | A round green **frog** in a tiny red St. Nicholas mitre pops out of the boot holding a gold coin. The collie tilts its head. | |
| 10–15.5 s | **Bullish:** the frog hops out, five stacks of gold coins rise like a staircase in a soft green glow, a rising line of sparkles traces an upward chart ending in an arrowhead, and a wooden toy bull rolls in, nodding and snorting. | One glockenspiel chime for each coin stack |
| 16–20 s | The frog climbs the stacks one hop per beat and reaches the top. The sun clears the hills. | Rising hop sounds, sparkle run |
| 20–24 s | The frog cheers on top with its coin, the collie wags and grins, and the shot fades out. | Final D-major chord and bell, fade |

**Door number:** the only character in the video is a small gold **6** on a wooden disc
hanging from the garland in the top right. It is visible in every frame, swings gently with
the garland, and is about 50 px wide, so it is part of the decoration rather than a title.
There is no other text, lettering or numbering anywhere in the video.

## Music

The music is original and fully synthesized in `src/music.mjs`, with no samples and no vocals.
It is in D major at 80 bpm in 4/4, eight bars long (24 s), using the chord progression
D, Bm, G, A, D, G, Em/A, D, with an original melody.

- **Melody:** an FM celesta, doubled an octave up by a soft glockenspiel
- **Strings:** a detuned saw pad with vibrato and low-pass filtering
- **Bass:** pizzicato, using a Karplus-Strong pluck
- **Bells:** a low church bell on bars 1, 5 and 8, sleigh bells on eighth notes from bar 2, and glockenspiel chimes timed to the picture
- **Mix:** Schroeder reverb, peak −1.2 dBFS, integrated loudness about −14 LUFS

## How it was made / rebuild

```
bash build.sh
```

1. `src/music.mjs` (Node) writes `build/music.wav`.
2. `src/render.mjs` opens `src/scene.html` in headless Chromium through the DevTools
   protocol on `--remote-debugging-pipe`, so it needs no network port. It renders all
   720 frames deterministically with `frame(t)` on a 1080 × 1080 canvas and pipes them
   to ffmpeg (libx264, CRF 17, yuv420p).
3. ffmpeg muxes the audio as AAC with `+faststart` and takes the poster from 21.0 s.

Requirements are Node 20 or later, ffmpeg and ffprobe with libx264, and a Chromium or
chrome-headless-shell binary. The script finds it under `~/.cache/ms-playwright`, or you
can set `CHROME=/path`. The build takes about 40 s.

## Limitations and choices

- **Art style:** everything is vector illustration drawn in code (canvas 2D). It is not
  photoreal or AI-generated footage. The image/video generation service could run models,
  but this machine's shell has no outbound network, so its outputs could not be downloaded.
  The clip was therefore drawn locally with the same storyboard.
- **"pepe":** this is shown as an original, generic cartoon frog (round body, rosy cheeks,
  red mitre). It is not a copy of any existing meme character's design.
- **"bullish":** this is shown visually, without words or numbers, as rising coin stacks,
  a green glow, an upward sparkle line with an arrowhead, a toy bull and the frog's
  triumphant climb.
- **No explicit content:** none of the three words asked for anything explicit, so all three are shown.
- **Checks:** the files were checked for structure (codec, size, duration, streams), by
  inspecting a contact sheet of frames, and with an audio spectrum and loudness readout.
  Nobody listened to the audio; its quality was judged only from the measurements.
- The fade in and fade out are each about 1 s, so the very first and last frames are dark.
