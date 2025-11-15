import { z } from "zod";

// Guitar chord practice types
export const TONES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

export const CHORD_TYPES = [
  "dur (6)",   // barre dur na 6. struni
  "mol (6)",   // barre mol na 6. struni
  "dur (5)",   // barre dur na 5. struni
  "mol (5)",   // barre mol na 5. struni
  "7dur (6)",  // dominantni 7 na 6. struni
  "7mol (6)",  // mol7 na 6. struni
  "7maj (6)",  // maj7 na 6. struni
  "7dur (5)",  // dominantni 7 na 5. struni
  "7mol (5)",  // mol7 na 5. struni
  "7maj (5)"   // maj7 na 5. struni
] as const;

// Funkcija za formatiranje akordu v kratko obliko
export function formatChordDisplay(chord: Chord): { main: string; string?: string } {
  if (chord.type === 'custom') {
    return { main: chord.name };
  }
  
  if (chord.type === 'noteSearch') {
    return { main: chord.note, string: `string ${chord.stringNumber}` };
  }
  
  const { tone, chordType } = chord;
  const stringNumber = chordType.includes("(5)") ? "5" : "6";
  
  let main = tone;
  
  if (chordType.includes("7dur")) {
    main += "7";
  } else if (chordType.includes("7mol")) {
    main += "7m";
  } else if (chordType.includes("7maj")) {
    main += "maj7";
  } else if (chordType.includes("mol")) {
    main += "m";
  }
  
  return { main, string: stringNumber };
}

// Funkcija za izračun prijema akorda glede na ton
export function getChordDiagram(chord: Chord): ChordDiagram | null {
  // Custom chords and note search don't have diagrams (return null)
  if (chord.type === 'custom' || chord.type === 'noteSearch') {
    return null;
  }
  
  const { tone, chordType } = chord;
  const pattern = CHORD_PATTERNS[chordType];
  if (!pattern) return null;
  
  // Izračunaj offset glede na ton
  const toneIndex = TONES.indexOf(tone);
  const baseTone = chordType.includes("(5)") ? "A" : "E"; // 5. string = A, 6. string = E
  const baseIndex = TONES.indexOf(baseTone as Tone);
  const offset = (toneIndex - baseIndex + 12) % 12;
  
  // Izračunaj transpozicijon barre pozicijo
  const transposedBarrePosition = pattern.barrePosition !== undefined ? pattern.barrePosition + offset : undefined;
  
  // Transposej vzorec - 0 v pattern pomeni "na istem fretu kot barre"
  const transposedFrets = pattern.frets.map(fret => {
    if (fret === -1) return fret; // ne igramo strune
    if (fret === 0 && transposedBarrePosition !== undefined) {
      // 0 v pattern pomeni "barre fret", ne odprta string
      return transposedBarrePosition;
    }
    if (fret === 0) return fret; // resnično odprta string (samo če ni barre)
    return fret + offset;
  });
  
  return {
    frets: transposedFrets,
    fingers: pattern.fingers,
    barrePosition: transposedBarrePosition
  };
}

export type Tone = typeof TONES[number];
export type ChordType = typeof CHORD_TYPES[number];

// Union type for barre, custom chords, and note search
export type Chord = 
  | { type: 'barre'; tone: Tone; chordType: ChordType }
  | { type: 'custom'; name: string }
  | { type: 'noteSearch'; note: Tone; stringNumber: 1 | 2 | 3 | 4 | 5 | 6 };

// Helper to parse custom chord input string
export function parseCustomChords(input: string): string[] {
  // Split by comma or semicolon, remove ALL whitespace, filter empty
  return input
    .split(/[,;]/)
    .map(s => s.replace(/\s+/g, '')) // Remove all whitespace
    .filter(s => s.length > 0);
}

// Default custom chords (no duplicates!)
export const DEFAULT_CUSTOM_CHORDS = "E7, G7, A7, Asus4, Asus2, Dsus2, D7, C7, Esus4, Gsus2, Gsus4, Cmaj7, Am7, Em7, Bm7, Csus4/Fsus2, Dsus4";

// Helper to create barre chord
export function createBarreChord(tone: Tone, chordType: ChordType): Chord {
  return { type: 'barre', tone, chordType };
}

// Helper to create custom chord
export function createCustomChord(name: string): Chord {
  return { type: 'custom', name };
}

// Helper to create note search item
export function createNoteSearch(note: Tone, stringNumber: 1 | 2 | 3 | 4 | 5 | 6): Chord {
  return { type: 'noteSearch', note, stringNumber };
}

// Chord diagram types
export interface ChordDiagram {
  frets: number[]; // 6 elementos, en por cada cuerda (de 6ta a 1ra), 0=al aire, -1=no tocar, >0=traste
  fingers: (number | null)[]; // 6 elementos, indica qué dedo usar (1-4), null=no tocar o al aire
  barrePosition?: number; // Si hay barre, en qué traste
}

// Patrones de barre acordes (relativos al traste del barre)
export const CHORD_PATTERNS: Record<string, ChordDiagram> = {
  // Patrones basados en 6ta cuerda
  "dur (6)": {
    frets: [0, 2, 2, 1, 0, 0], // barre + forma E mayor
    fingers: [1, 3, 4, 2, 1, 1],
    barrePosition: 0
  },
  "mol (6)": {
    frets: [0, 2, 2, 0, 0, 0], // barre + forma Em
    fingers: [1, 3, 4, 1, 1, 1],
    barrePosition: 0
  },
  "7dur (6)": {
    frets: [0, 2, 0, 1, 0, 0], // barre + forma E7
    fingers: [1, 3, 1, 2, 1, 1],
    barrePosition: 0
  },
  "7mol (6)": {
    frets: [0, 2, 0, 0, 3, 0], // barre + forma Em7
    fingers: [1, 2, 1, 1, 4, 1],
    barrePosition: 0
  },
  "7maj (6)": {
    frets: [0, 2, 1, 1, 0, 0], // barre + forma Emaj7
    fingers: [1, 3, 2, 2, 1, 1],
    barrePosition: 0
  },
  
  // Patrones basados en 5ta cuerda
  "dur (5)": {
    frets: [-1, 0, 2, 2, 2, 0], // barre + forma A mayor
    fingers: [null, 1, 3, 4, 2, 1],
    barrePosition: 0
  },
  "mol (5)": {
    frets: [-1, 0, 2, 2, 1, 0], // barre + forma Am
    fingers: [null, 1, 3, 4, 2, 1],
    barrePosition: 0
  },
  "7dur (5)": {
    frets: [-1, 0, 2, 0, 2, 0], // A7 forma
    fingers: [null, 1, 3, 1, 2, 1],
    barrePosition: 0
  },
  "7mol (5)": {
    frets: [-1, 0, 2, 0, 3, 0], // Am7 forma  
    fingers: [null, 1, 2, 1, 4, 1],
    barrePosition: 0
  },
  "7maj (5)": {
    frets: [-1, 0, 2, 1, 2, 0], // Amaj7 forma
    fingers: [null, 1, 3, 2, 2, 1],
    barrePosition: 0
  }
};

export interface PracticeSession {
  id: string;
  startTime: Date;
  endTime?: Date;
  chordsPlayed: Chord[];
  intervalSeconds: number;
  selectedChordTypes: ChordType[];
}

// Zod schemas for validation
export const chordSchema = z.object({
  tone: z.enum(TONES),
  chordType: z.enum(CHORD_TYPES)
});

export const practiceSessionSchema = z.object({
  intervalSeconds: z.number().min(1).max(20),
  selectedChordTypes: z.array(z.enum(CHORD_TYPES)).min(1)
});

export type InsertPracticeSession = z.infer<typeof practiceSessionSchema>;