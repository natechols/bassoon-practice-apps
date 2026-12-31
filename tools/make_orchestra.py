#!/usr/bin/env python3
"""Build the orchestra and piano samples in ../orchestra.

Usage: make_orchestra.py path/to/recordings [instrument ...]

With names of instruments, only those are made. Any that aren't in the recordings stay as they are too.

Get the recordings, VSCO 2 Community Edition (CC0), from https://github.com/sgossner/VSCO-2-CE
and, for the harpsichord, the Versilian Community Sample Library (CC0) from https://github.com/sgossner/VCSL
Needs numpy, and ffmpeg on the PATH. Takes under a minute.

All the notes of an instrument go one after another into a single MP3 file, and samples.js lists
where each one is. Notes are trimmed so that they speak LEAD seconds after their start, tuned to
equal temperament at A=440, and brought to the same loudness.
"""
import json
import re
import subprocess
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "orchestra"
PITCH = dict(zip("C C# D D# E F F# G G# A A# B".split(), range(12)))
LEAD = 0.05            # seconds from the start of a sample to its attack
GAP = 0.15             # silence between samples
LOUD, PEAK = 0.1, 0.16  # level of a held note, and of the attack of a short one

# instrument: [(kind, layer, folder, the parts of the file names after the note, lowest and highest note)]
# kind is "long" for held notes, "short" for spiccato, "keys" for the harpsichord, "hit" for drums, "struck" for the piano and "plucked" for the harp; layer is "p" or "f".
# The plucked notes of all the strings are together, and there kind is the section.
INSTRUMENTS = {
    "violins": [("long", "p", "Strings/Violin Section/susVib", ["v1"], 55, 86),
                ("long", "f", "Strings/Violin Section/susVib", ["v2"], 55, 86),
                ("short", "p", "Strings/Violin Section/Spic", ["v1_rr1", "v1_rr2"], 55, 86),
                ("short", "f", "Strings/Violin Section/Spic", ["v2_rr1", "v2_rr2"], 55, 86)],
    "violas": [("long", "p", "Strings/Viola Section/susvib", ["v1_1"], 48, 76),
               ("long", "f", "Strings/Viola Section/susvib", ["v2_1"], 48, 76),
               ("short", "p", "Strings/Viola Section/spic", ["v1_rr1", "v1_rr2"], 48, 76),
               ("short", "f", "Strings/Viola Section/spic", ["v2_rr1", "v2_rr2"], 48, 76)],
    "cellos": [("long", "p", "Strings/Cello Section/susvib", ["v1_1"], 36, 67),
               ("long", "f", "Strings/Cello Section/susvib", ["v3_1"], 36, 67),
               ("short", "p", "Strings/Cello Section/spic", ["v1_RR1", "v1_RR2"], 36, 67),
               ("short", "f", "Strings/Cello Section/spic", ["v2_RR1", "v2_RR2"], 36, 67)],
    "basses": [("long", "f", "Strings/Solo Contrabass/SusVib", ["v3_rr1"], 30, 56),
               ("short", "f", "Strings/Solo Contrabass/Spic", ["v1_rr1", "v1_rr2"], 28, 56)],
    "oboes": [("long", "p", "Woodwinds/Oboe/Sus", ["v1_Main"], 62, 86),
              ("long", "f", "Woodwinds/Oboe/Sus", ["v3_Main"], 62, 86)],
    # The recorded horn has no notes between C4 and D5, and only one loudness from D5 up.
    "horns": [("long", "f", "Brass/F Horn/sus", ["v3_1"], 50, 60),
              ("long", "f", "Brass/F Horn/sus", ["v1_1"], 74, 77)],
    "flutes": [("long", "p", "Woodwinds/Flute/susNV", ["v1_1"], 60, 96),
               ("long", "f", "Woodwinds/Flute/susNV", ["v3_1", "v2_1"], 60, 96)],
    "bassoons": [("long", "p", "Woodwinds/Bassoon/sus", ["v1_1"], 34, 72),
                 ("long", "f", "Woodwinds/Bassoon/sus", ["v2_1"], 34, 72)],
    "trumpets": [("long", "p", "Brass/Trumpet/sus", ["v1_rr1"], 53, 84),
                 ("long", "f", "Brass/Trumpet/sus", ["v3_rr1"], 53, 84)],
    "timpani": [("hit", "p", "Percussion/Timpani", ["v3_rr1", "v3_rr2"], 41, 55),
                ("hit", "f", "Percussion/Timpani", ["v4_rr1", "v4_rr2"], 41, 55)],
    "pizz": [("violins", "p", "Strings/Violin Section/Pizz", ["v1_rr1", "v1_rr2"], 55, 74),
             ("violas", "p", "Strings/Viola Section/pizz", ["v1_rr1", "v1_rr2"], 48, 69),
             ("cellos", "p", "Strings/Cello Section/pizzT", ["v1_RR1", "v1_RR2"], 36, 60),
             ("basses", "p", "Strings/Solo Contrabass/Pizz", ["v1_rr1", "v1_rr2"], 28, 48)],
    "piano": [("struck", "p", "Keys/Upright Piano", ["dyn2"], 25, 97),
              ("struck", "f", "Keys/Upright Piano", ["dyn3"], 25, 97)],
    "harp": [("plucked", "p", "Strings/Harp", ["mf"], 48, 81)],
    # Strokes with the snares on. A snare drum has no pitch, so its note is only a name.
    "snare": [("hit", "p", "Percussion", ["HitSN_v5_rr1", "HitSN_v5_rr2"], 38, 38),
              ("hit", "f", "Percussion", ["HitSN_v7_rr1", "HitSN_v7_rr2"], 38, 38)],
    "harpsichord": [("keys", "f", "Chordophones/Zithers/Harpsichord, Italian/Sustains/stop1", ["1"], 35, 76)],
}
# The five drums as recorded: the frequency of each one's main tone, and the note it is tuned to here.
DRUMS = {1: (89.7, 41), 2: (122.0, 47), 3: (142.6, 49), 4: (169.0, 52), 5: (191.3, 55)}


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
                         stdout=subprocess.PIPE, check=True).stdout
    return np.frombuffer(raw, "f4").astype(float)


def rms(x, seconds):
    """Loudness over time, averaged over a sliding window."""
    n = int(seconds * RATE)
    total = np.cumsum(np.pad(x ** 2, (n // 2 + 1, n - n // 2)))
    count = np.cumsum(np.pad(np.ones(len(x)), (n // 2 + 1, n - n // 2)))
    return np.sqrt((total[n:] - total[:-n]) / (count[n:] - count[:-n]))[:len(x)]


def tuning(x, midi):
    """How many cents x is from the pitch it should have, from the strength of its harmonics."""
    n = 1 << 18
    spectrum, f0 = abs(np.fft.rfft(x * np.hanning(len(x)), n)), 440 * 2 ** ((midi - 69) / 12)
    cents, h = np.arange(-40, 41), np.arange(1, 9)
    h = h[f0 * h < 9000]
    bins = np.rint(f0 * 2 ** (cents[:, None] / 1200) * h * n / RATE).astype(int)
    return cents[spectrum[bins].sum(1).argmax()]


def retune(x, cents):
    fine = np.fft.irfft(np.fft.rfft(x), len(x) * 8) * 8
    return np.interp(np.arange(0, len(x) - 1, 2 ** (-cents / 1200)) * 8, np.arange(len(fine)), fine)


def prepare(job):
    path, midi, kind = job
    x = load(path)
    if path.name.startswith("Snare"):
        return prepare_snare(x)
    if kind == "hit":
        return prepare_drum(x, path, midi)
    if kind in ("struck", "plucked"):
        return prepare_piano(x, midi)
    if kind == "keys":
        return prepare_string(x, midi)
    level, short = rms(x, 0.02), kind != "long"
    loud = level[:int(0.6 * RATE)].max() if short else np.median(level[len(x) // 5:len(x) // 2])
    attack = int(np.argmax(level > loud * 0.5))
    length = (0.9 if midi < 48 else 0.7) if short else 3.3
    x = np.pad(x, (RATE, RATE))[attack + RATE - int(LEAD * RATE):][:int((length + 0.1) * RATE)]
    body = x[int((LEAD + (0 if short else 0.3)) * RATE):][:int((0.35 if short else 2.5) * RATE)]
    x = retune(x, tuning(body, midi))[:int(length * RATE)]
    if short:
        x = x / rms(x, 0.02).max() * PEAK
    else:
        # Even out the slow swell of the recording, but not the attack.
        x = x / np.maximum(rms(x, 0.3), 1e-5) * LOUD
        x = x * np.minimum(1, LOUD * 2.2 / rms(x, 0.02).max())
    fade_in, fade_out = int(0.03 * RATE), int((0.25 if short else 0.02) * RATE)
    x[:fade_in] *= np.sin(np.linspace(0, np.pi / 2, fade_in)) ** 2
    x[-fade_out:] *= np.cos(np.linspace(0, np.pi / 2, fade_out)) ** 2
    return x


def prepare_drum(x, path, midi):
    """A drum stroke, left to ring."""
    pitch = DRUMS[int(path.name[len("Timpani")])][0]
    attack = int(np.argmax(rms(x, 0.005) > rms(x, 0.005).max() * 0.3))
    x = np.pad(x, (RATE, 0))[attack + RATE - int(LEAD * RATE):][:int(2.7 * RATE)]
    x = retune(x, 1200 * np.log2(pitch / (440 * 2 ** ((midi - 69) / 12))))[:int(2.5 * RATE)]
    # Drums differ in how much of the blow is noise, so level the ringing tone.
    ring = x[int((LEAD + 0.1) * RATE):int((LEAD + 0.7) * RATE)]
    x = x / np.sqrt(np.mean(ring ** 2)) * LOUD
    x = np.tanh(x / 0.6) * 0.6
    fade = int(0.6 * RATE)
    x[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
    return x


def prepare_snare(x):
    """A stroke on the snare drum."""
    level = rms(x, 0.003)
    attack = int(np.argmax(level > level.max() * 0.3))
    x = np.pad(x, (RATE, RATE))[attack + RATE - int(LEAD * RATE):][:int(0.8 * RATE)]
    x = x / rms(x, 0.05).max() * PEAK
    fade_in, fade_out = int(0.03 * RATE), int(0.3 * RATE)
    x[:fade_in] *= np.sin(np.linspace(0, np.pi / 2, fade_in)) ** 2
    x[-fade_out:] *= np.cos(np.linspace(0, np.pi / 2, fade_out)) ** 2
    return x


def prepare_piano(x, midi):
    """A piano or harp note, left to die away."""
    level = rms(x, 0.005)
    attack = int(np.argmax(level > level.max() * 0.3))
    x = np.pad(x, (RATE, 0))[attack + RATE - int(LEAD * RATE):][:int(4.1 * RATE)]
    x = retune(x, tuning(x[int((LEAD + 0.05) * RATE):][:RATE], midi))[:int((4 if midi < 72 else 2.5) * RATE)]
    x = x / rms(x, 0.15).max() * PEAK
    fade_in, fade_out = int(0.03 * RATE), int(0.8 * RATE)
    x[:fade_in] *= np.sin(np.linspace(0, np.pi / 2, fade_in)) ** 2
    x[-fade_out:] *= np.cos(np.linspace(0, np.pi / 2, fade_out)) ** 2
    return x


def prepare_string(x, midi):
    """A plucked harpsichord string, left to die away."""
    attack = int(np.argmax(rms(x, 0.005) > rms(x, 0.005).max() * 0.3))
    x = np.pad(x, (RATE, RATE))[attack + RATE - int(LEAD * RATE):][:int(3.1 * RATE)]
    x = retune(x, tuning(x[int((LEAD + 0.05) * RATE):][:int(1.2 * RATE)], midi))[:int(3 * RATE)]
    x = x / np.sqrt(np.mean(x[int(LEAD * RATE):][:int(0.5 * RATE)] ** 2)) * LOUD
    x = np.tanh(x / 0.6) * 0.6
    fade_in, fade_out = int(0.03 * RATE), int(0.5 * RATE)
    x[:fade_in] *= np.sin(np.linspace(0, np.pi / 2, fade_in)) ** 2
    x[-fade_out:] *= np.cos(np.linspace(0, np.pi / 2, fade_out)) ** 2
    return x


def listed():
    """What samples.js says now."""
    text = (OUT / "samples.js").read_text().split("SAMPLES = ")[1].rstrip().rstrip(";")
    return json.loads(re.sub(r",(\s*[\]}])", r"\1", re.sub(r"^  (\w+):", r'  "\1":', text, flags=re.M)))


def main():
    if len(sys.argv) < 2 or set(sys.argv[2:]) - set(INSTRUMENTS):
        sys.exit(__doc__)
    source, only = Path(sys.argv[1]), sys.argv[2:]
    listing = listed() if (OUT / "samples.js").exists() else {}
    OUT.mkdir(exist_ok=True)
    with Pool() as pool:
        for name, sets in INSTRUMENTS.items():
            if only and name not in only:
                continue
            found = []
            for kind, layer, folder, takes, low, high in sets:
                for path in sorted((source / folder).glob("*.wav")):
                    if name == "snare":
                        if path.stem.removeprefix("Snare2-").removesuffix("_Sum") in takes:
                            found.append((low, kind, layer, path))
                        continue
                    if kind == "hit":
                        drum, take = re.match(r"Timpani(\d)_Hit_(.+)_Sum", path.name).groups()
                        if take in takes or (drum == "1" and layer == "f" and take.startswith("v3")):  # drum 1 has no v4
                            found.append((DRUMS[int(drum)][1], kind, layer, path))
                        continue
                    if kind == "struck":
                        take, key = re.match(r"Player_(dyn\d)_rr1_(\d+)", path.name).groups()
                        midi = 21 + 2 * int(key)                   # the files number every other key
                        if take in takes and low <= midi <= high:
                            found.append((midi, kind, layer, path))
                        continue
                    m = re.search(r"_([A-G]#?)(\d)_(.+)\.wav$", path.name)
                    midi = 12 * (int(m[2]) + (1 if name == "harp" else 2)) + PITCH[m[1]]  # middle C is C4 for the harp, and C3 for the rest
                    if m[3] in takes and low <= midi <= high:
                        found.append((midi, kind, layer, path))
            if not found:
                continue
            found.sort(key=lambda f: (f[1], f[2], f[0], f[3].name))
            notes = pool.map(prepare, [(path, midi, kind) for midi, kind, _, path in found])
            silence, at, out, rows = np.zeros(int(GAP * RATE)), GAP, [np.zeros(int(GAP * RATE))], []
            for (midi, kind, layer, _), x in zip(found, notes):
                rows.append([kind, layer, midi, round(at, 4), round(len(x) / RATE, 4)])
                out += [x, silence]
                at += (len(x) + len(silence)) / RATE
            listing[name] = rows
            pcm = np.concatenate(out).astype("f4").tobytes()
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                            "-b:a", "80k", str(OUT / f"{name}.mp3")], input=pcm, check=True)
            print(name, len(rows), f"{at:.0f}s")
    lines = [f"  {name}: [\n" + "".join(f"    {json.dumps(r)},\n" for r in rows) + "  ],\n" for name, rows in listing.items()]
    (OUT / "samples.js").write_text(
        "// Where each note is in the MP3 files here. Written by tools/make_orchestra.py.\n"
        "// Each row: kind (long, short, keys, hit, struck or plucked, or the section for plucked notes), layer (p or f), MIDI number, start and length in seconds.\n"
        f"export const LEAD = {LEAD}; // how far into each note its attack comes, in seconds\n"
        "export const SAMPLES = {\n" + "".join(lines) + "};\n")


if __name__ == "__main__":
    main()
