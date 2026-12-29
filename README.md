# bassoon-practice-apps

Interactive practice applets for bassoon, with adjustable accompaniment.

- `scales/`: one-octave scales in every key, climbing by semitone
- `herzberg/`: Norman Herzberg's full-range scale patterns in eight articulations
- `milde/`: Milde's 25 Studies in Scales and Chords, Op. 24
- `mozart/`: a play-along for Mozart's Bassoon Concerto, K. 191: the first movement up to bar 97
- `weber/`: a play-along for the whole of Weber's Bassoon Concerto, Op. 75
- `vivaldi/`: a play-along for the whole of Vivaldi's Bassoon Concerto in D minor, RV 481

Each shows the notes on screen, plays them and highlights the current one.

Written by Claude Opus 5.6, but I take sole responsibility for any errors or omissions.  This work is in the public domain except for the sound samples, the fonts and the Vivaldi score, as noted below.

## Run it

There is no build step. Serve the folder and open it in a browser:

    python3 -m http.server 8000

Then go to <http://localhost:8000>, which links to each app. Opening a page directly from disk
won't work, because browsers block a page on disk from loading scripts and sound files. The pages
also need an internet connection to load [VexFlow](https://www.vexflow.com) 5.0.0, which draws the
notation.

In every app, the button with four corners fills the screen and keeps it from going to sleep, until
you press it again or leave full screen. An iPad needs iPadOS 16.4 or later to stay awake. iPhones
can't show a page full screen, so there the button is a sun and only keeps the screen on. Browsers
allow this only on `https` pages and on `localhost`, so it won't keep an iPad awake when the iPad
opens the apps from a computer by its `http` address.

## Scale practice

Plays each scale in 16 beats, so that scales run on in steady time.

- Two patterns: up to the ninth and back down to the second (1–9–1), or up to the octave and
  back from it (1–8, 8–1), where the top note is always tongued again.
- All slurred, or articulated in groups of 2, 4 or 8: the Herzberg articulations of those sizes,
  and slurs of 8.
- Scales start on low B♭ and climb by semitone until the top note reaches the highest note you
  choose, from C3 to high F. They can also repeat, or stay on one scale.
- Major, melodic and harmonic minor, Dorian, Phrygian, Lydian, Mixolydian, Aeolian and Locrian.
- You hear the written note, an octave below or above, or the scale's root held as a reference
  pitch. With the reference pitch, the number under each note is how many cents to raise or lower
  it from equal temperament to be in tune with that pitch.
- Tempo from 20 to 200 BPM, and reference pitch from A=415 to 466.
- Key signature or explicit accidentals; tenor clef for high scales, or bass clef throughout.
- An optional preview of the next scale.
- Settings are remembered in the browser.

## Herzberg scale patterns

Each of the eight articulations starts one step higher in the scale than the last. The scale runs
up to a top note, down to a bottom note and back to the start, turning where it must so that the
starting note comes back on the beat. The top note is the highest one that fits, up to a limit you
choose.

- Play along with the written notes, or an octave away, or play against the keynote held as a
  reference pitch.
- With the reference pitch, the number under each note is how many cents to raise or lower it from
  equal temperament to be in tune with that pitch, for example −14 for a major third.
- Major, melodic minor and harmonic minor; each loop once, twice or 4 times; one pattern, all
  eight, or on round the circle of fifths.

The patterns and the tuning chart come from the "Herzberg Daily Routine" handout. It gives C and
B major in full, and the other keys are worked out by the same rule.

## Milde scale studies

`milde/` is an interactive edition of Ludwig Milde's 25 Studies in Scales and
Chords for bassoon, Op. 24. Run locally, it is at <http://localhost:8000/milde/>. It shows and
plays each study, with a choice of tempo and of bars to repeat.

The notes were scanned from the Hofmeister edition (plate 7381) and corrected against it.
Dynamics and hairpins are left out. These bars differ from the print, which seems to have a
misprint or a missing sign there: study 4 bar 47, study 11 bar 7, study 14 bar 24, study 16
bars 17 and 25, study 20 bar 11 and study 22 bar 30.

`musicxml/milde-op24-musicxml.zip` holds the same 25 studies as MusicXML, for notation
programs such as MuseScore.

## Mozart concerto play-along

`mozart/` plays the exposition of the first movement of the Bassoon Concerto in B♭, K. 191
(bars 1 to 97), with an orchestra of oboes, horns and strings.

- It starts at bar 32, so that three bars of orchestra lead into the solo. Any other bars can be
  chosen, and repeated.
- Shows the bassoon part, the full score, or the orchestra alone. The full score is drawn by
  [Verovio](https://www.verovio.org) 6.5.0, which loads from the internet the first time it is shown.
- Plays the orchestra alone, or the orchestra with the bassoon.
- Starts at 116 quarter notes a minute and A=440; both can be changed.

The notes are those of `exposition.xml`, MusicXML converted from the Mutopia Project's edition
(2006/02/25-686, after Breitkopf & Härtel), with two corrections in the violins: the grace note of
bar 39 is an eighth, like the bassoon's, not a sixteenth, and the third note of bar 83 is E flat, not
E natural. A single small note is played on the beat at its written length, up to
half of the note it leads to. Trills start on the upper note. The ossia in bar 70 is shown only in
the full score, and isn't played.

## Weber concerto play-along

`weber/` plays all three movements of the Bassoon Concerto in F, Op. 75 (596 bars), with the full
orchestra: flutes, oboes, bassoons, horns, trumpets, timpani and strings. It works like the Mozart
play-along, with a menu to choose the movement. The bars and the tempo are remembered for each one.

- The first movement starts at bar 39, two bars before the solo, and the Adagio at bar 1, four bars
  before it. The solo opens the Rondo, so four clicks come first there.
- It starts at 116 quarter notes a minute in the outer movements and 46 eighth notes in the Adagio.
  The score gives no numbers, so these are only suggestions.
- The orchestra waits at fermatas and through the cadenza in bars 60 and 61 of the Adagio, which
  plays at one and a half times the tempo. It slows for the *poco ritenuto* in bars 122 to 124 of
  the Rondo.

The notes were transcribed from the
[Breitkopf & Härtel score on IMSLP](https://imslp.org/wiki/Special:ReverseLookup/799584) (Orchester-Bibliothek
4867) and compared with a separate machine reading of the same pages; where the two differed, the
print was checked again. The horns' bass clef passage in bars 149 to 152 of the
Rondo is meant an octave higher than it looks, as was usual then, and is written that way here.
Hairpins are shown only in the full score.

`musicxml/weber-op75-musicxml.zip` holds the three movements as MusicXML, the same files that the
app uses.

## Vivaldi concerto play-along

`vivaldi/` plays all three movements of the Bassoon Concerto in D minor, RV 481 (244 bars), with
strings (violins, violas, cellos and basses) and a harpsichord. It works like the Weber play-along.

- Each movement starts two bars before the solo: at bar 14, bar 8 and bar 17. The Larghetto begins
  with an upbeat, which is bar 0.
- It starts at 104, 44 and 138 quarter notes a minute. The score gives no numbers, so these are only
  suggestions.
- Settings has a volume for the harpsichord, which can be turned down to nothing.

The edition has no harpsichord part. Claude worked out the one here from the bass and the harmony: the
left hand plays the cello part, and the right hand plain three-note chords, mostly where the bass plays
and not where everyone is in unison. A player would do more with it.

The score is by Rutger Hofman, © 2016, licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). It was converted to MusicXML from his LilyPond
files [on IMSLP](https://imslp.org/wiki/Bassoon_Concerto_in_D_minor,_RV_481_(Vivaldi,_Antonio)) (408181). The files in
`vivaldi/` ending in `.xml` and `musicxml/vivaldi-rv481-musicxml.zip` are adapted from that score and are under the
same license. These things were changed:

- In bar 88 of the last movement, the bassoon's B natural is B flat, as in the violins and violas of that bar.
- In bar 58 of the first movement, a forte in brackets was added to the violins and cellos, which
  otherwise have no mark after their *pp* in bar 53.
- The words SOLO and TUTTI were added, and some courtesy accidentals. Bowings were left out.
- The bassoon's notes in the tuttis are small, because they mostly double the bass and are optional. The note that
  each solo ends on, which is also the first note of the tutti, is full size.
- The harpsichord part (Cembalo) was added.

## Files

- `index.html`: links to the apps
- `scales/`, `herzberg/`, `milde/`, `mozart/`, `weber/`, `vivaldi/`: one folder per app, with its page, the styles only it
  uses and its `app.js`. `herzberg/patterns.js` works out the patterns, and
  `milde/studies.js` holds the notes of the studies as text.
  `mozart/`, `weber/` and `vivaldi/` hold their scores as MusicXML.
- `common/`: code and styles shared by the apps
  - `style.css`: the look of every page; `score.css`: layout for pages built around a long piece
  - `fonts/`: the font of the number displays, and a stand-in for Times New Roman
  - `theory.js`: notes, keys, scales, articulations and the tuning chart
  - `ui.js`: remembered settings, controls and full screen
  - `sound.js`: the bassoon and the metronome; `transport.js`: starting, stopping and keeping time
  - `engrave.js`: helpers for drawing music with VexFlow
  - `score.js`: draws a piece of any length from text, in a format described there; `player.js`:
    plays it in step
  - `playalong.js`: the page of a play-along with orchestra, for `mozart/`, `weber/` and `vivaldi/`;
    `musicxml.js` reads the score, `orchestra.js` plays it and `fullscore.js` shows it
- `straight/`: one bassoon sample per note, named by MIDI number (22 to 89), tuned to equal
  temperament at A=440
- `orchestra/`: the notes of each orchestral instrument in one MP3 file, and `samples.js`, which
  says where each note is
- `musicxml/`: the Milde studies and the Weber and Vivaldi concertos as MusicXML files
- `tools/make_samples.py`: rebuilds `straight/` from the original soundfont;
  `tools/make_orchestra.py` does the same for `orchestra/`

To add an app, make a folder with an `index.html` that loads `../common/style.css`, VexFlow and its
own `app.js` as a module. An app that shows written-out music can hand its notes to `score.js` and
`player.js`, as `herzberg/app.js` does. A play-along with orchestra needs only a MusicXML score and a
short `app.js` like the one in `weber/`.

## Sample credits

The files in `straight/` are adapted from the bassoon in the Musyng Kite soundfont, as
packaged in [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts), and are
licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). They have
been trimmed, retuned, levelled and smoothed to a straight tone. Notes above G5 are shifted
up from G5.

The files in `orchestra/` are adapted from
[VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios, which is
in the public domain (CC0). The harpsichord, an Italian one, is from the same maker's
[Versilian Community Sample Library](https://github.com/sgossner/VCSL), also CC0. They have been
trimmed, tuned and levelled.

## Font credits

Text is set in Times New Roman where the device has it, and otherwise in
[Tinos](https://fonts.google.com/specimen/Tinos), which has the same widths. The numbers on the
control panel are in [DSEG](https://github.com/keshikan/DSEG). Both are under the SIL Open Font
License; the licenses are beside the fonts in `common/fonts/`.
