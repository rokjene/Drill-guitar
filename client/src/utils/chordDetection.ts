// Frequency constants for guitar tuning (E A D G B E)
const GUITAR_FREQUENCIES = {
  // Standard tuning frequencies for each string and fret
  E2: 82.41,   // Low E string, 2nd octave
  F2: 87.31,   // F on low E string, 1st fret
  Fs2: 92.50,  // F# on low E string, 2nd fret
  G2: 98.00,   // G on low E string, 3rd fret
  Gs2: 103.83, // G# on low E string, 4th fret
  A2: 110.00,  // A string open, 2nd octave
  As2: 116.54, // A# on A string, 1st fret
  B2: 123.47,  // B on A string, 2nd fret
  C3: 130.81,  // C on A string, 3rd fret
  Cs3: 138.59, // C# on A string, 4th fret
  D3: 146.83,  // D string open, 3rd octave
  Ds3: 155.56, // D# on D string, 1st fret
  E3: 164.81,  // E on D string, 2nd fret
  F3: 174.61,  // F on D string, 3rd fret
  Fs3: 185.00, // F# on D string, 4th fret
  G3: 196.00,  // G string open, 3rd octave
  Gs3: 207.65, // G# on G string, 1st fret
  A3: 220.00,  // A on G string, 2nd fret
  As3: 233.08, // A# on G string, 3rd fret
  B3: 246.94,  // B string open, 3rd octave
  C4: 261.63,  // C on B string, 1st fret
  Cs4: 277.18, // C# on B string, 2nd fret
  D4: 293.66,  // D on B string, 3rd fret
  Ds4: 311.13, // D# on B string, 4th fret
  E4: 329.63,  // High E string open, 4th octave
  F4: 349.23,  // F on high E string, 1st fret
  Fs4: 369.99, // F# on high E string, 2nd fret
  G4: 392.00,  // G on high E string, 3rd fret
  Gs4: 415.30, // G# on high E string, 4th fret
  A4: 440.00,  // A on high E string, 5th fret (concert pitch)
};

// Note names for display
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export interface DetectedNote {
  frequency: number;
  note: string;
  octave: number;
  confidence: number;
}

export interface ChordDetectionResult {
  detectedNotes: DetectedNote[];
  possibleChords: string[];
  confidence: number;
  rootNote: string | null;
}

/**
 * Convert frequency to note name and octave
 */
function frequencyToNote(frequency: number): { note: string; octave: number } {
  const A4 = 440.0;
  const semitoneRatio = Math.pow(2, 1/12);
  
  // Calculate how many semitones above A4
  const semitonesFromA4 = Math.round(12 * Math.log2(frequency / A4));
  
  // A4 is note index 9 (A) in octave 4
  const noteIndex = (9 + semitonesFromA4) % 12;
  const octave = 4 + Math.floor((9 + semitonesFromA4) / 12);
  
  return {
    note: NOTE_NAMES[noteIndex < 0 ? noteIndex + 12 : noteIndex],
    octave: octave
  };
}

/**
 * Detect peaks in frequency spectrum
 */
function findFrequencyPeaks(
  frequencyData: Uint8Array, 
  sampleRate: number, 
  minAmplitude: number = 20  // Lowered from 50 to 20 for better sensitivity
): DetectedNote[] {
  const detectedNotes: DetectedNote[] = [];
  const binCount = frequencyData.length;
  const frequencyStep = sampleRate / (2 * binCount);
  
  // Find local maxima above threshold
  for (let i = 2; i < binCount - 2; i++) {
    const amplitude = frequencyData[i];
    
    // Check if this is a local maximum above threshold
    if (amplitude > minAmplitude && 
        amplitude > frequencyData[i - 1] && 
        amplitude > frequencyData[i + 1] &&
        amplitude > frequencyData[i - 2] && 
        amplitude > frequencyData[i + 2]) {
      
      const frequency = i * frequencyStep;
      
      // Filter for guitar frequency range (approximately 80Hz to 800Hz)
      if (frequency >= 75 && frequency <= 1000) {
        const noteInfo = frequencyToNote(frequency);
        const confidence = amplitude / 255; // Normalize to 0-1
        
        detectedNotes.push({
          frequency,
          note: noteInfo.note,
          octave: noteInfo.octave,
          confidence
        });
      }
    }
  }
  
  // Sort by confidence (amplitude)
  return detectedNotes.sort((a, b) => b.confidence - a.confidence);
}

/**
 * Analyze chord from detected notes
 */
function analyzeChord(detectedNotes: DetectedNote[]): ChordDetectionResult {
  if (detectedNotes.length === 0) {
    return {
      detectedNotes: [],
      possibleChords: [],
      confidence: 0,
      rootNote: null
    };
  }
  
  // Group notes by name (ignore octave for chord analysis)
  const noteGroups = new Map<string, DetectedNote[]>();
  detectedNotes.forEach(note => {
    if (!noteGroups.has(note.note)) {
      noteGroups.set(note.note, []);
    }
    noteGroups.get(note.note)!.push(note);
  });
  
  // Get unique notes with highest confidence for each
  const uniqueNotes = Array.from(noteGroups.entries()).map(([noteName, notes]) => ({
    note: noteName,
    confidence: Math.max(...notes.map(n => n.confidence)),
    frequency: notes.reduce((sum, n) => sum + n.frequency, 0) / notes.length
  }));
  
  // Simple chord recognition (basic triads)
  const noteNames = uniqueNotes.map(n => n.note);
  const possibleChords: string[] = [];
  
  // Major chord patterns (root, major third, perfect fifth)
  const majorChords = {
    'C': ['C', 'E', 'G'],
    'C#': ['C#', 'F', 'G#'],
    'D': ['D', 'F#', 'A'],
    'D#': ['D#', 'G', 'A#'],
    'E': ['E', 'G#', 'B'],
    'F': ['F', 'A', 'C'],
    'F#': ['F#', 'A#', 'C#'],
    'G': ['G', 'B', 'D'],
    'G#': ['G#', 'C', 'D#'],
    'A': ['A', 'C#', 'E'],
    'A#': ['A#', 'D', 'F'],
    'B': ['B', 'D#', 'F#']
  };
  
  // Minor chord patterns (root, minor third, perfect fifth)
  const minorChords = {
    'Cm': ['C', 'D#', 'G'],
    'C#m': ['C#', 'E', 'G#'],
    'Dm': ['D', 'F', 'A'],
    'D#m': ['D#', 'F#', 'A#'],
    'Em': ['E', 'G', 'B'],
    'Fm': ['F', 'G#', 'C'],
    'F#m': ['F#', 'A', 'C#'],
    'Gm': ['G', 'A#', 'D'],
    'G#m': ['G#', 'B', 'D#'],
    'Am': ['A', 'C', 'E'],
    'A#m': ['A#', 'C#', 'F'],
    'Bm': ['B', 'D', 'F#']
  };

  // Major 7th chord patterns (root, major third, perfect fifth, major seventh)
  const major7Chords = {
    'Cmaj7': ['C', 'E', 'G', 'B'],
    'C#maj7': ['C#', 'F', 'G#', 'C'],
    'Dmaj7': ['D', 'F#', 'A', 'C#'],
    'D#maj7': ['D#', 'G', 'A#', 'D'],
    'Emaj7': ['E', 'G#', 'B', 'D#'],
    'Fmaj7': ['F', 'A', 'C', 'E'],
    'F#maj7': ['F#', 'A#', 'C#', 'F'],
    'Gmaj7': ['G', 'B', 'D', 'F#'],
    'G#maj7': ['G#', 'C', 'D#', 'G'],
    'Amaj7': ['A', 'C#', 'E', 'G#'],
    'A#maj7': ['A#', 'D', 'F', 'A'],
    'Bmaj7': ['B', 'D#', 'F#', 'A#']
  };

  // Minor 7th chord patterns (root, minor third, perfect fifth, minor seventh)
  const minor7Chords = {
    'Cm7': ['C', 'D#', 'G', 'A#'],
    'C#m7': ['C#', 'E', 'G#', 'B'],
    'Dm7': ['D', 'F', 'A', 'C'],
    'D#m7': ['D#', 'F#', 'A#', 'C#'],
    'Em7': ['E', 'G', 'B', 'D'],
    'Fm7': ['F', 'G#', 'C', 'D#'],
    'F#m7': ['F#', 'A', 'C#', 'E'],
    'Gm7': ['G', 'A#', 'D', 'F'],
    'G#m7': ['G#', 'B', 'D#', 'F#'],
    'Am7': ['A', 'C', 'E', 'G'],
    'A#m7': ['A#', 'C#', 'F', 'G#'],
    'Bm7': ['B', 'D', 'F#', 'A']
  };

  // Dominant 7th chord patterns (root, major third, perfect fifth, minor seventh)
  const dominant7Chords = {
    'C7': ['C', 'E', 'G', 'A#'],
    'C#7': ['C#', 'F', 'G#', 'B'],
    'D7': ['D', 'F#', 'A', 'C'],
    'D#7': ['D#', 'G', 'A#', 'C#'],
    'E7': ['E', 'G#', 'B', 'D'],
    'F7': ['F', 'A', 'C', 'D#'],
    'F#7': ['F#', 'A#', 'C#', 'E'],
    'G7': ['G', 'B', 'D', 'F'],
    'G#7': ['G#', 'C', 'D#', 'F#'],
    'A7': ['A', 'C#', 'E', 'G'],
    'A#7': ['A#', 'D', 'F', 'G#'],
    'B7': ['B', 'D#', 'F#', 'A']
  };
  
  // Check for chord matches
  const allChords = { ...majorChords, ...minorChords, ...major7Chords, ...minor7Chords, ...dominant7Chords };
  
  for (const [chordName, chordNotes] of Object.entries(allChords)) {
    const matchedNotes = chordNotes.filter(note => noteNames.includes(note));
    // For 7th chords, require at least 3 notes to match (more complex chords need more notes)
    const isSeventhChord = chordName.includes('7') || chordName.includes('maj7');
    const requiredMatches = isSeventhChord ? 3 : 2;
    
    if (matchedNotes.length >= requiredMatches) {
      possibleChords.push(chordName);
    }
  }
  
  // Calculate overall confidence
  const avgConfidence = uniqueNotes.reduce((sum, note) => sum + note.confidence, 0) / uniqueNotes.length;
  
  // Determine root note (most confident note or bass note)
  const rootNote = uniqueNotes.length > 0 ? 
    uniqueNotes.reduce((prev, current) => 
      current.confidence > prev.confidence ? current : prev
    ).note : null;
  
  return {
    detectedNotes: detectedNotes.slice(0, 6), // Limit to top 6 notes
    possibleChords,
    confidence: avgConfidence,
    rootNote
  };
}

/**
 * Main chord detection function
 */
export function detectChord(
  analyser: AnalyserNode,
  minConfidence: number = 0.05  // Lowered from 0.1 to 0.05 for better sensitivity
): ChordDetectionResult {
  // Get frequency domain data
  const frequencyData = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(frequencyData);
  
  // Find peaks in the frequency spectrum
  const detectedNotes = findFrequencyPeaks(
    frequencyData, 
    analyser.context.sampleRate, 
    20 // Lowered threshold for better sensitivity
  );
  
  // Filter by minimum confidence
  const confidentNotes = detectedNotes.filter(note => note.confidence >= minConfidence);
  
  // Analyze for chord patterns
  return analyzeChord(confidentNotes);
}

/**
 * Compare detected chord with target chord
 */
/**
 * Map chord type to comparison name
 */
function getChordComparisonName(tone: string, chordType: string): string {
  // Handle the actual chord types from schema
  if (chordType.includes('dur')) {
    if (chordType.includes('7')) {
      return `${tone}7`; // Seventh chord
    }
    return tone; // Major chord
  } else if (chordType.includes('mol')) {
    if (chordType.includes('7')) {
      return `${tone}m7`; // Minor seventh
    }
    return `${tone}m`; // Minor chord
  } else if (chordType.includes('7maj')) {
    return `${tone}maj7`; // Major seventh
  }
  
  // Fallback for any other types
  return tone;
}

/**
 * Format chord display name
 */
function formatChordDisplayName(tone: string, chordType: string): string {
  switch (chordType) {
    case 'maj':
    case 'major':
      return tone;
    case 'm':
    case 'min':
    case 'minor':
      return `${tone}m`;
    case '7':
      return `${tone}7`;
    case 'maj7':
    case 'M7':
      return `${tone}maj7`;
    case 'm7':
    case 'min7':
      return `${tone}m7`;
    case 'dim':
      return `${tone}dim`;
    case 'aug':
      return `${tone}aug`;
    default:
      return `${tone}${chordType}`;
  }
}

export function compareChords(
  detectedChord: ChordDetectionResult,
  targetChord: { tone: string; chordType: string }
): {
  isMatch: boolean;
  similarity: number;
  feedback: string;
} {
  if (detectedChord.possibleChords.length === 0) {
    return {
      isMatch: false,
      similarity: 0,
      feedback: "Ni zaznanega akorda. Igraj glasneje ali nastavi kitaro."
    };
  }
  
  // Create target chord name for comparison using proper mapping
  const targetChordName = getChordComparisonName(targetChord.tone, targetChord.chordType);
  const displayChordName = formatChordDisplayName(targetChord.tone, targetChord.chordType);
  
  // Check for exact match
  const isExactMatch = detectedChord.possibleChords.includes(targetChordName);
  
  if (isExactMatch) {
    return {
      isMatch: true,
      similarity: detectedChord.confidence,
      feedback: `Odlično! Zaznan akord ${targetChordName}.`
    };
  }
  
  // Check if this is a complex chord type that our detector doesn't support
  const isSupportedChord = targetChord.chordType.includes('dur') || 
                          targetChord.chordType.includes('mol') ||
                          targetChord.chordType.includes('7');
  const isComplexChord = !isSupportedChord;
  const hasMatchingRoot = detectedChord.rootNote === targetChord.tone;
  
  if (isComplexChord && hasMatchingRoot) {
    return {
      isMatch: false,
      similarity: detectedChord.confidence * 0.3,
      feedback: `Zaznan ${detectedChord.possibleChords[0] || 'osnovni akord'}. Ciljni akord ${displayChordName} je napredna vrsta - detektor podpira osnovne in seventh akorde.`
    };
  }
  
  if (isComplexChord) {
    return {
      isMatch: false,
      similarity: 0,
      feedback: `Ciljni akord ${displayChordName} je napredna vrsta. Detektor trenutno podpira osnovne (major/minor) in seventh akorde.`
    };
  }
  
  // Check for partial matches (same root note for basic chords)
  if (hasMatchingRoot) {
    return {
      isMatch: false,
      similarity: detectedChord.confidence * 0.5,
      feedback: `Pravilna osnovna nota (${targetChord.tone}), vendar ni pravilnega akorda.`
    };
  }
  
  return {
    isMatch: false,
    similarity: 0,
    feedback: `Zaznan akord: ${detectedChord.possibleChords[0] || 'neznano'}. Ciljni akord: ${displayChordName}.`
  };
}