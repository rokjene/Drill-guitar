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
export function formatChordDisplay(tone: Tone, chordType: ChordType): { main: string; string: string } {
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
export function getChordDiagram(tone: Tone, chordType: ChordType): ChordDiagram | null {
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

export interface Chord {
  tone: Tone;
  chordType: ChordType;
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