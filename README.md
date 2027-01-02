# bassoon-practice-apps

Interactive practice applets for bassoon, with adjustable accompaniment.

- `scales/`: one-octave scales in every key, climbing by semitone
- `herzberg/`: Norman Herzberg's full-range scale patterns in eight articulations
- `milde/`: Milde's 25 Studies in Scales and Chords, Op. 24
- `metronome/`: a metronome that speeds up at regular intervals
- `mozart/`: a play-along for Mozart's Bassoon Concerto, K. 191: the first movement up to bar 97
- `weber/`: a play-along for the whole of Weber's Bassoon Concerto, Op. 75
- `vivaldi/`: a play-along for the whole of Vivaldi's Bassoon Concerto in D minor, RV 481
- `ozi/`: a play-along for Ozi's Six Duets for Two Bassoons, as either player
- `dieter/`: a play-along for Dieter's Six Duettinos for Two Bassoons, Op. 1, as either player
- `lidarti/`: a play-along for Lidarti's Six Duos, Op. 5, in the version for two bassoons, as either player
- `delcambre/`: a play-along for Delcambre's Six Duos Concertants for Two Bassoons, Op. 3, as either player
- `weissenborn/`: a play-along for Weissenborn's Capriccio, Op. 14, with piano
- `bolero/`: a play-along for the bassoon solo of Ravel's *Boléro*

Each shows the notes on screen, plays them and highlights the current one. The metronome shows and
clicks the beats of a bar.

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
Dynamics and hairpins are left out. Two notes follow Kovar's IMC edition instead: the last note of
study 4, and the last sixteenth note of study 12 bar 46.

These bars differ from both editions, where a sign seems to be missing or wrong: study 11 bar 7,
study 12 bars 11 and 12, study 14 bar 24, study 16 bars 17 and 25, study 20 bar 11 and study 22
bar 30. The change is described above the music, from the study's `note` in `milde/studies.js`.

`musicxml/milde-op24-musicxml.zip` holds the same 25 studies as MusicXML, for notation
programs such as MuseScore.

## Progressive metronome

`metronome/` is a metronome for practising at a steadily increasing pace.

- Starts at 60 beats a minute, or any tempo from 20 to 200.
- Goes up by 0 to 20 bpm after every 0 to 100 repeats of the pattern, which is one bar unless a longer
  one is typed. It starts out at 0 bpm, and a 0 in either place keeps the tempo steady.
- Choosing another rhythm sets the repeats to 16 for one beat (1/4, which it starts in), 8 for two (2/4 or
  6/8) and 4 for more. They can then be changed.
- Stops going up at the highest tempo, 200 unless you change it.
- The first beat of each bar has a higher click. There are buttons for 1/4, 2/4, 3/4, 4/4 and 6/8, and a
  menu of other time signatures. In 6/8, 9/8 and 12/8 the beat is a dotted quarter note.
- Other rhythms can be typed, the way time signatures are printed. `3/4 + 6/8` repeats a bar of each,
  with the eighth note held constant, and `3+3+2/8` is one bar with its eighth notes in those groups.
  The `+` between bars can be left out.
- Each group of eighth or sixteenth notes is one beat. In 5/8, 7/8 or 8/8 without groups, every eighth
  note is. In `3+2/4` the quarter notes are still the beats, and the second group starts with a click
  between the other two in pitch.
- Where beats differ in length, the tempo counts quarter notes.
- The Drone button opens the settings of an optional drone, which sounds while the metronome runs. It is a
  pure tone, or a held note of an orchestral instrument: flute, oboe, bassoon, horn, trumpet, violins,
  violas, cellos or double bass. Only the octaves that the instrument can play are offered. The note is
  written at the pitch it sounds, on a staff below the beats, and A can be tuned from 415 to 466.
- Changes made while it plays are taken up at once, and start the count of repeats again. A new
  starting tempo also becomes the current one.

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

## Ozi duets play-along

`ozi/` plays all twelve movements of Étienne Ozi's Six Duets for Two Bassoons. *You play* chooses the
first or second bassoon, and the other one accompanies. It works like the other play-alongs.

- Shows your part, both parts, or the other part. Plays the other bassoon alone, or both.
- Follows the repeats, first and second endings, D.C., D.S. and Fine. *Play the written repeats* turns
  them all off. After a D.C. or D.S. nothing is repeated again.
- Counts a bar before every start, plus the beats before an upbeat; this can be turned off.
- The score gives no numbers for the tempos, so those it starts with are only suggestions.

The notes are from the edition by Patrick Paulson (March 2026), which is in the public domain and
[on IMSLP](https://imslp.org/wiki/6_Bassoon_Duets_(Ozi,_%C3%89tienne)). They were read by program from the shapes in its PDF, and the lengths of the
bars, the bar numbers and the accidentals were checked. Paulson's notes at the end of the edition
say where the original is unclear.

- Some bars of the first movement of Duet VI don't add up as printed, or show overlapping notes.
  In bars 88, 94 and 102 of the first part an eighth is taken as a sixteenth, and in bars 94 and
  102 so is the rest after it. In bar 101 the second part begins with the sixteenths E D C B.
- In the first movement of Duet I, the first ending at bar 146 has no repeat sign. It is taken to go
  back to bar 74.
- In the Menuet of Duet IV, three fermatas are printed over the barlines after bars 24, 32 and 80. Here
  they are on the last beat before the barline, which lasts twice as long each time it is played.
- Two slanted strokes are a break in the print. They are shown, but the playing doesn't wait there.
- In the first movement of Duet VI, pairs of thirty-second notes are played as written, not quicker
  as the footnote in the edition asks.

`musicxml/ozi-duets-musicxml.zip` holds the twelve movements as MusicXML, the same files that the
app uses.

## Dieter duettinos play-along

`dieter/` plays all eighteen movements of Christian Ludwig Dieter's Six petits duos pour deux bassons,
Op. 1. It works like the Ozi play-along, as either player, with the repeats, D.C. and Fine.

- The score gives no numbers for the tempos, so those it starts with are only suggestions.
- A fermata lasts twice as long as written. One at a Fine is held only when the piece ends there, after the D.C.
- Where a repeat sign stands in the middle of a bar, each half counts as a bar here. In the Canzonetta of II,
  the Gavotte of IV, the first and last movements of V and the last of VI, the bars after it are therefore
  numbered one higher than in an edition that counts the two halves as one.

The notes were transcribed from the parts printed by Nägeli in Zurich, scanned by the Zentralbibliothek
Zürich and [on e-rara](https://doi.org/10.3931/e-rara-22596), in the public domain. They were compared with
a separate machine reading of the same pages; where the two differed, the print was checked again. In these
places the print seems wrong, or the parts disagree:

- IV, Andante, last bar: the first bassoon's C has no sharp in the print. It is C sharp here.
- V, Allegro, bar 6: the first bassoon's second B has no flat in the print, after a B natural. It is B flat here.
- V, Allegro, last bar: the first bassoon's B flat is dotted in the print, and the second's note isn't. Neither is here.
- IV, Gavotte: only the first bassoon has a repeat sign at the fermata. Both repeat here.
- *Fine* was added at the fermatas, where the print has only the D.C.

`musicxml/dieter-op1-musicxml.zip` holds the eighteen movements as MusicXML, the same files that the
app uses.

## Lidarti duos play-along

`lidarti/` plays all eighteen movements of Christian Joseph Lidarti's Sei Duo per due Flauti o due Fagotti,
Op. 5, six sonatas of three movements each. It works like the Dieter play-along, as either player, with the repeats.

The print has a single text, to be read in treble clef by flutes or in bass clef by bassoons, with a key
signature for each. The notes here were read in treble clef and then moved down a major sixth and an octave,
from C to E flat for example, so every note stands on the same line or space as in the print, and only the
key signature and the accidentals change.

- The score gives no numbers for the tempos, so those it starts with are only suggestions.
- A fermata lasts twice as long as written.
- A small note before a single note is played on the beat with its written length, but takes at most half of the note after it.
- Where a repeat sign stands in the middle of a bar, each half counts as a bar here. In the Allegro of I, the
  Amoroso of II and the Allegro maestoso of III, the bars after it are therefore numbered higher than in an
  edition that counts the two halves as one: by one in I and II, and by two in III, which also has two endings here.

The notes were transcribed from the parts printed by Durieu in Paris, scanned by the Bibliothèque nationale de
France and [on IMSLP](https://imslp.org/wiki/6_Duos,_Op.5_(Lidarti,_Christian_Joseph)), in the public domain.
They were compared with a separate machine reading of the same pages and then staff by staff with the print. In
these places the print seems wrong or is unclear. The bars are numbered as in the app, and the notes named as
the bassoon reads them:

- I, Allegro, bars 51 and 62: the second bassoon's A has no natural sign in the print. It is A natural here.
- II, Amoroso, bar 23: the second bassoon's last note is faded. It is read as a quarter note.
- III, Allegro maestoso, bars 18, 24 and 67: the A flat just before isn't marked again in the print, nor is
  the E flat in bar 58. They stay flat here.
- III, Allegro maestoso, bars 34 and 35: at the repeat sign, the end of the first half and the upbeat of the
  second make a bar that is a sixteenth note too long. Here there is a first ending with the rests as printed,
  and a second ending that is a sixteenth note shorter.
- III, Andante, bar 61: the second bassoon's first note, G, clashes with the first bassoon's A. It is left as
  printed; F may have been meant.
- V, Larghetto, bar 42: the second bassoon's F has no sharp in the print, only the small note after it. It is F
  sharp here, as in the first bassoon's part.

`musicxml/lidarti-op5-musicxml.zip` holds the eighteen movements as MusicXML, the same files that the
app uses.

## Delcambre duos play-along

`delcambre/` plays all twelve movements of Thomas Delcambre's Six duos concertants for two bassoons, Op. 3, six
duos of two movements each. It works like the Lidarti play-along, as either player, with the repeats.

- The score gives no numbers for the tempos, so those it starts with are only suggestions.
- The clefs are those of the print, bass and tenor.
- In the rondos of I, II, IV and VI the theme comes back before the music goes on, marked *D.S. al Fine* at bar 74,
  82, 48 and 77. It is played from the sign to the Fine without repeats, and then the next section follows. The
  rondos of I and VI also end that way. This happens only when all the bars from the sign on are among the chosen ones.
- A fermata lasts twice as long as written.
- Where a repeat sign or a double bar stands in the middle of a bar, each half counts as a bar here, so the bars after
  it are numbered higher than in an edition that counts the two halves as one.

The notes were transcribed from the parts printed by Porthaux in Paris (plate 101),
[on IMSLP](https://imslp.org/wiki/6_Bassoon_Duets,_Op.3_(Delcambre,_Thomas)), in the public domain. They were compared with a separate
machine reading of the same pages and then staff by staff with the print. In these places the print seems wrong
or is unclear, or the parts disagree. The bars are numbered as in the app:

- I, Rondo, bars 49, 51, 60 and 62: the last low C is read as C sharp. The print marks only the upper C.
- I, Rondo, bar 105: in the second bassoon the natural is printed before the B. It is read as C natural, B flat.
- II, first movement: it is Allegro in the first bassoon's part and Allegretto in the second's. It is called Allegro here.
- II, first movement, bar 108: the two parts have the fermata on different beats. It is left as printed.
- II, Rondo, bar 99: a repeat opens here and never closes. Nothing is repeated from it.
- IV, first movement, bar 52: the second bassoon's rhythm doesn't add up in the print. It is made to match bar 10.
- IV, first movement, bars 34 and 41: the B naturals were added.
- V, first movement: only the second bassoon has a repeat sign at the end. It is left out.

`musicxml/delcambre-op3-musicxml.zip` holds the twelve movements as MusicXML, the same files that the app uses. In
notation programs the return of the theme in the middle of a rondo is skipped, because it is given in words only.

## Weissenborn Capriccio play-along

`weissenborn/` plays the whole Capriccio for bassoon and piano, Op. 14 (563 bars). It works like the Mozart
play-along, with a piano in place of the orchestra.

- It starts at 184 quarter notes a minute. The score says only *Allegro assai*, so this is a suggestion.
  The *Poco lento* plays at 0.7 of the tempo, and the *poco a poco ritenuto* leads down to it.
- The three repeated sections are played twice, with their first and second endings. A setting turns
  the repeats off. A section is repeated only when all of it is among the chosen bars.
- In bars 291 to 417 the bassoon is mostly in 2/4 against the piano's 3/4. The bars are equally long, and the
  metronome clicks the piano's three beats.

The notes were transcribed from the Cundy-Bettoney edition (plate 6064), and compared with a
separate machine reading of the same pages; where the two differed, the print was checked again.
The piece is [on IMSLP](https://imslp.org/wiki/Capriccio,_Op.14_(Weissenborn,_Julius)). Hairpins and the piano's pedal marks
are shown only in the full score. `weissenborn/capriccio.xml` can also be opened in notation programs such as MuseScore.

## Boléro play-along

`bolero/` plays bars 39 to 57 of Ravel's *Boléro*, where the first bassoon has the solo, with flute, snare drum,
harp and plucked violas and cellos. It works like the Mozart play-along.

- It starts two bars before the solo and ends after the first beat of bar 57.
- Settings has a volume for the snare drum, which doesn't depend on the volume of the rest of the orchestra.
- When all of it repeats, bar 57 leads straight into the second beat of bar 39, so the rhythm never breaks.
  When a later bar comes first, the rest of bar 57 is silent.
- It starts at 72 quarter notes a minute. The score says only *Tempo di Bolero moderato assai*, so this is a suggestion.

The score was typeset by Nicolas Sceaux ([Éditions Nicolas Sceaux](http://nicolas.sceaux.free.fr), 2016), and is
marked [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The notes were transcribed from its PDF to
MusicXML, and compared by program with the positions of the notes there. These things are different:

- The clarinet's last note, on the first beat of bar 39, is left out. It ends the solo before this one.
- The *p* of the accompaniment stands at the start of bar 39. In the score most of the parts reach it a note or a beat later.

The harp plays harmonics, which sound an octave higher than written. `bolero/bolero.xml` can also be opened in
notation programs such as MuseScore.

## Files

- `index.html`: links to the apps
- `scales/`, `herzberg/`, `milde/`, `metronome/`, `mozart/`, `weber/`, `vivaldi/`, `ozi/`, `dieter/`, `lidarti/`, `delcambre/`, `weissenborn/`, `bolero/`: one folder per app, with its page, the styles only it
  uses and its `app.js`. `herzberg/patterns.js` works out the patterns, `metronome/pattern.js` reads typed rhythms,
  `metronome/drone.js` plays the drone, and
  `milde/studies.js` holds the notes of the studies as text.
  `mozart/`, `weber/`, `vivaldi/`, `ozi/`, `dieter/`, `lidarti/`, `delcambre/`, `weissenborn/` and `bolero/` hold their scores as MusicXML.
- `common/`: code and styles shared by the apps
  - `style.css`: the look of every page; `score.css`: layout for pages built around a long piece
  - `fonts/`: the font of the number displays, and a stand-in for Times New Roman
  - `theory.js`: notes, keys, scales, articulations and the tuning chart
  - `ui.js`: remembered settings, controls and full screen
  - `sound.js`: the bassoon and the metronome; `transport.js`: starting, stopping and keeping time
  - `engrave.js`: helpers for drawing music with VexFlow
  - `score.js`: draws a piece of any length from text, in a format described there; `player.js`:
    plays it in step
  - `playalong.js`: the page of a play-along with orchestra or piano, for `mozart/`, `weber/`, `vivaldi/`, `ozi/`, `dieter/`, `lidarti/`, `delcambre/`, `weissenborn/` and `bolero/`;
    `musicxml.js` reads the score, `orchestra.js` plays it and `fullscore.js` shows it
- `straight/`: one bassoon sample per note, named by MIDI number (22 to 89), tuned to equal
  temperament at A=440
- `orchestra/`: the notes of each orchestral instrument, and of a piano, in one MP3 file each, and `samples.js`, which
  says where each note is
- `musicxml/`: the Milde studies, the Weber and Vivaldi concertos and the Ozi, Dieter, Lidarti and Delcambre duets as MusicXML files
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
