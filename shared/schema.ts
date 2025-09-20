import { z } from "zod";

// Guitar chord practice types
export const TONES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

export const CHORD_TYPES = [
  "dur (6)",   // barre dur na 6. struni
  "mol (6)",   // barre mol na 6. struni
  "7dur (6)",  // dominantni 7 na 6. struni
  "7mol (6)",  // mol7 na 6. struni
  "7maj (6)",  // maj7 na 6. struni
  "7dur (5)",  // dominantni 7 na 5. struni
  "7mol (5)",  // mol7 na 5. struni
  "7maj (5)"   // maj7 na 5. struni
] as const;

export type Tone = typeof TONES[number];
export type ChordType = typeof CHORD_TYPES[number];

export interface Chord {
  tone: Tone;
  chordType: ChordType;
}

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
  intervalSeconds: z.number().min(1).max(10),
  selectedChordTypes: z.array(z.enum(CHORD_TYPES)).min(1)
});

export type InsertPracticeSession = z.infer<typeof practiceSessionSchema>;