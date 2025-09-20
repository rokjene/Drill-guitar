import PracticeStats from '../PracticeStats';

export default function PracticeStatsExample() {
  const mockChords = [
    { tone: "A" as const, chordType: "dur (6)" as const },
    { tone: "E" as const, chordType: "7dur (6)" as const },
    { tone: "D" as const, chordType: "mol (6)" as const },
    { tone: "G" as const, chordType: "7maj (5)" as const },
    { tone: "C" as const, chordType: "dur (6)" as const }
  ];

  return (
    <PracticeStats
      sessionDuration={125}
      chordsPlayed={mockChords}
      currentStreak={3}
    />
  );
}