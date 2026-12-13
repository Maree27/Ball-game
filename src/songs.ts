// Original tunes written for Bouncy Buddy. Every beat is one tile.
// Melody tokens are note names; the tile's left/right position follows the pitch,
// so the path "draws" the melody and every landing plays the next note.

export type Instrument = 'bell' | 'marimba' | 'pluck' | 'flute';

export interface Theme {
  skyTop: string;
  skyBottom: string;
  tileColors: string[];
  sun: 'sun' | 'moon';
  particles: 'petals' | 'bubbles' | 'sparkles' | 'snow';
  hill: string;
  hill2: string;
  accent: string;
}

export interface Song {
  id: string;
  title: string;
  emoji: string;
  bpm: number;
  instrument: Instrument;
  melody: string[]; // one note per beat
  chords: string[]; // one chord per bar (4 beats)
  theme: Theme;
}

const bars = (s: string) =>
  s
    .split('|')
    .flatMap((b) => b.trim().split(/\s+/))
    .filter(Boolean);

export const SONGS: Song[] = [
  {
    id: 'meadow',
    title: 'Sunny Meadow',
    emoji: '🌼',
    bpm: 84,
    instrument: 'marimba',
    melody: bars(`
      C4 E4 G4 E4 | F4 A4 G4 E4 | D4 F4 E4 D4 | E4 G4 C5 G4 |
      A4 G4 F4 E4 | D4 E4 F4 G4 | E4 D4 C4 E4 | D4 G4 C4 C4 |
      E4 G4 A4 G4 | F4 A4 C5 A4 | G4 E4 F4 D4 | E4 C4 D4 G4 |
      C5 B4 A4 G4 | F4 E4 D4 E4 | G4 F4 E4 D4 | C4 E4 G4 C5
    `),
    chords: bars('C F G C | F G C G | C F G C | F G G C'),
    theme: {
      skyTop: '#6cc8ff',
      skyBottom: '#d9f4ff',
      tileColors: ['#ff8fb1', '#ffd166', '#7bdff2', '#b8f28b', '#c3a6ff'],
      sun: 'sun',
      particles: 'petals',
      hill: '#8fdc7a',
      hill2: '#6cc96a',
      accent: '#ff7aa8',
    },
  },
  {
    id: 'candy',
    title: 'Candy Clouds',
    emoji: '🍭',
    bpm: 90,
    instrument: 'bell',
    melody: bars(`
      G4 B4 D5 B4 | C5 E5 D5 B4 | A4 C5 B4 G4 | A4 D4 G4 G4 |
      E4 G4 B4 G4 | A4 C5 B4 A4 | G4 F#4 E4 F#4 | G4 A4 B4 D5 |
      E5 D5 C5 B4 | A4 B4 C5 A4 | B4 G4 A4 F#4 | G4 B4 A4 D4 |
      G4 A4 B4 C5 | D5 B4 G4 B4 | C5 A4 F#4 A4 | G4 D4 G4 G4
    `),
    chords: bars('G C D G | Em C D G | C Am D G | G G D G'),
    theme: {
      skyTop: '#ff9ed8',
      skyBottom: '#ffe8f6',
      tileColors: ['#ffffff', '#ffd1ec', '#c9f0ff', '#fff3a8', '#d7c6ff'],
      sun: 'sun',
      particles: 'sparkles',
      hill: '#ffc2e2',
      hill2: '#f7a8d4',
      accent: '#ff5fb3',
    },
  },
  {
    id: 'ocean',
    title: 'Bubble Bay',
    emoji: '🐠',
    bpm: 92,
    instrument: 'pluck',
    melody: bars(`
      F4 A4 C5 A4 | Bb4 D5 C5 A4 | G4 Bb4 A4 F4 | G4 C5 A4 C5 |
      D5 C5 Bb4 A4 | G4 A4 Bb4 G4 | A4 F4 G4 E4 | F4 A4 C5 C5 |
      A4 C5 D5 C5 | Bb4 A4 G4 Bb4 | A4 G4 F4 A4 | G4 E4 G4 C5 |
      F5 E5 D5 C5 | Bb4 A4 G4 A4 | C5 Bb4 A4 G4 | F4 A4 C5 F4
    `),
    chords: bars('F Bb C F | Dm Gm C F | F Bb F C | Bb F C F'),
    theme: {
      skyTop: '#2fb7d9',
      skyBottom: '#b5f2ff',
      tileColors: ['#ffe066', '#ff9f80', '#80ffdb', '#ffffff', '#ffb3c6'],
      sun: 'sun',
      particles: 'bubbles',
      hill: '#3fc9c2',
      hill2: '#2aa9b0',
      accent: '#ffb300',
    },
  },
  {
    id: 'night',
    title: 'Sleepy Stars',
    emoji: '🌙',
    bpm: 80,
    instrument: 'flute',
    melody: bars(`
      D4 F#4 A4 F#4 | G4 B4 A4 F#4 | E4 G4 F#4 D4 | E4 A4 D4 A4 |
      B4 A4 G4 F#4 | E4 F#4 G4 A4 | F#4 E4 D4 F#4 | E4 A4 D4 D4 |
      F#4 A4 B4 A4 | G4 B4 D5 B4 | A4 F#4 G4 E4 | F#4 D4 E4 A4 |
      D5 C#5 B4 A4 | G4 F#4 E4 F#4 | A4 G4 F#4 E4 | D4 F#4 A4 D5
    `),
    chords: bars('D G A D | G A D A | D G A D | G A A D'),
    theme: {
      skyTop: '#2b2d7c',
      skyBottom: '#8b7fe0',
      tileColors: ['#fff6a3', '#a3e7ff', '#ffc7f2', '#c2ffb8', '#ffd9a3'],
      sun: 'moon',
      particles: 'snow',
      hill: '#4b4aa8',
      hill2: '#3a3990',
      accent: '#ffe15c',
    },
  },
];

const NOTE_INDEX: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
};

export function noteToMidi(n: string): number {
  const m = /^([A-G](?:#|b)?)(\d)$/.exec(n);
  if (!m) throw new Error('bad note ' + n);
  return 12 * (parseInt(m[2], 10) + 1) + NOTE_INDEX[m[1]];
}

export const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** Root note + chord tones (midi, around octave 3) for a chord name like "Em" or "F#". */
export function chordNotes(name: string): number[] {
  const m = /^([A-G](?:#|b)?)(m?)$/.exec(name);
  if (!m) throw new Error('bad chord ' + name);
  const root = 48 + NOTE_INDEX[m[1]];
  const third = m[2] === 'm' ? 3 : 4;
  return [root, root + third, root + 7];
}
