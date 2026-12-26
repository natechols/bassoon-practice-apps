# bassoon-practice-apps

Interactive practice applets for bassoon.

The scale pattern webapp plays each scale slurred, in 16 beats, so that scales run on in steady time. The notes are shown on screen and the current one is highlighted.

Written by Claude Opus 5.6.  This work is in the public domain except for the sound samples as noted below.

## Run it

There is no build step. Serve the folder and open it in a browser:

    python3 -m http.server 8000

Then go to <http://localhost:8000>. Opening `index.html` directly from disk won't work,
because browsers block a page on disk from loading the sound files. The page also needs an
internet connection to load [VexFlow](https://www.vexflow.com) 5.0.0, which draws the
notation, and a web font.

## What it does

- Two patterns: up to the ninth and back down to the second in one long slur (1–9–1), or up
  to the octave and back from it in two slurs (1–8, 8–1).
- Scales start on low B♭ and climb by semitone until the top note reaches the highest note you
  choose, from C3 to high F. They can also repeat, or stay on one scale.
- Major, melodic and harmonic minor, Dorian, Phrygian, Lydian, Mixolydian, Aeolian and Locrian.
- You hear the written note, the scale's root held, or an octave below or above.
- Tempo from 20 to 200 BPM, and reference pitch from A=415 to 466.
- Key signature or explicit accidentals; tenor clef for high scales, or bass clef throughout.
- An optional preview of the next scale.
- Settings are remembered in the browser.

## Milde scale studies

`milde/` is a second page, an interactive edition of Ludwig Milde's 25 Studies in Scales and
Chords for bassoon, Op. 24. Run locally, it is at <http://localhost:8000/milde/>. It shows and
plays each study, with a choice of tempo and of bars to repeat.

The notes were scanned from the Hofmeister edition (plate 7381) and corrected against it.
Dynamics and hairpins are left out. These bars differ from the print, which seems to have a
misprint or a missing sign there: study 4 bar 47, study 11 bar 7, study 14 bar 24, study 16
bars 17 and 25, study 20 bar 11 and study 22 bar 30.

`musicxml/milde-op24-musicxml.zip` holds the same 25 studies as MusicXML, for notation
programs such as MuseScore.

## Files

- `index.html`: the page and its styles
- `app.js`: scales and spelling, notation, sound, transport and controls
- `straight/`: one bassoon sample per note, named by MIDI number (22 to 89), used by both pages
- `milde/`: the Milde page; `studies.js` holds the notes as text, in a format described in its
  `app.js`
- `musicxml/`: the Milde studies as MusicXML files
- `tools/make_samples.py`: rebuilds `straight/` from the original soundfont

## Sample credits

The files in `straight/` are adapted from the bassoon in the Musyng Kite soundfont, as
packaged in [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts), and are
licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). They have
been trimmed, retuned, levelled and smoothed to a straight tone. Notes above G5 are shifted
up from G5.
