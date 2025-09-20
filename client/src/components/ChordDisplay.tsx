import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Chord } from "@shared/schema";

interface ChordDisplayProps {
  chord: Chord | null;
  isPlaying: boolean;
}

export default function ChordDisplay({ chord, isPlaying }: ChordDisplayProps) {
  const getChordTypeColor = (chordType: string) => {
    if (chordType.includes("dur")) return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
    if (chordType.includes("mol")) return "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200";
    if (chordType.includes("7")) return "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200";
    return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200";
  };

  return (
    <Card className="w-full max-w-md mx-auto p-12 text-center">
      <div className="space-y-6">
        {chord ? (
          <>
            <div className="text-6xl font-display font-bold text-primary" data-testid="text-current-tone">
              {chord.tone}
            </div>
            <Badge 
              className={`text-lg px-4 py-2 ${getChordTypeColor(chord.chordType)}`}
              data-testid="badge-chord-type"
            >
              {chord.chordType}
            </Badge>
            {isPlaying && (
              <div className="w-4 h-4 bg-green-500 rounded-full mx-auto animate-pulse" data-testid="indicator-playing" />
            )}
          </>
        ) : (
          <div className="text-2xl text-muted-foreground" data-testid="text-ready-message">
            Ready to practice!
          </div>
        )}
      </div>
    </Card>
  );
}