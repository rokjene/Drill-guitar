import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Music, Target } from "lucide-react";
import type { Chord } from "@shared/schema";
import { formatChordDisplay } from "@shared/schema";

interface PracticeStatsProps {
  sessionDuration: number; // in seconds
  chordsPlayed: Chord[];
  currentStreak: number;
}

export default function PracticeStats({ sessionDuration, chordsPlayed, currentStreak }: PracticeStatsProps) {
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  };

  const getUniqueChords = () => {
    const unique = new Set(chordsPlayed.map(chord => `${chord.tone} ${chord.chordType}`));
    return unique.size;
  };

  return (
    <Card className="p-6">
      <h3 className="font-semibold text-lg mb-4" data-testid="text-stats-title">
        Practice Statistics
      </h3>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
            <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Session Time</div>
            <div className="font-semibold" data-testid="text-session-duration">
              {formatDuration(sessionDuration)}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <div className="p-2 bg-green-100 dark:bg-green-900 rounded-lg">
            <Music className="w-5 h-5 text-green-600 dark:text-green-400" />
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Chords Played</div>
            <div className="font-semibold" data-testid="text-chords-played">
              {chordsPlayed.length}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <div className="p-2 bg-purple-100 dark:bg-purple-900 rounded-lg">
            <Target className="w-5 h-5 text-purple-600 dark:text-purple-400" />
          </div>
          <div>
            <div className="text-sm text-muted-foreground">Unique Chords</div>
            <div className="font-semibold" data-testid="text-unique-chords">
              {getUniqueChords()}
            </div>
          </div>
        </div>
      </div>

      {chordsPlayed.length > 0 && (
        <div className="mt-6">
          <h4 className="font-medium text-sm mb-3">Recent Chords</h4>
          <div className="flex flex-wrap gap-2">
            {chordsPlayed.slice(-10).map((chord, index) => {
              const formatted = formatChordDisplay(chord.tone, chord.chordType);
              return (
                <Badge 
                  key={index} 
                  variant="outline" 
                  className="text-xs"
                  data-testid={`badge-recent-chord-${index}`}
                >
                  {formatted.main} <span className="text-xs text-muted-foreground">({formatted.string})</span>
                </Badge>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}