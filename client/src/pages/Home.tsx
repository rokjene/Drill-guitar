import { useState, useEffect, useCallback } from "react";
import { Guitar } from "lucide-react";
import ChordDisplay from "@/components/ChordDisplay";
import PracticeControls from "@/components/PracticeControls";
import ChordTypeFilter from "@/components/ChordTypeFilter";
import PracticeStats from "@/components/PracticeStats";
import ThemeToggle from "@/components/ThemeToggle";
import { TONES, CHORD_TYPES, type Chord, type ChordType } from "@shared/schema";

export default function Home() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentChord, setCurrentChord] = useState<Chord | null>(null);
  const [intervalSeconds, setIntervalSeconds] = useState(3);
  const [selectedChordTypes, setSelectedChordTypes] = useState<ChordType[]>([...CHORD_TYPES]);
  const [sessionStart, setSessionStart] = useState<Date | null>(null);
  const [sessionDuration, setSessionDuration] = useState(0);
  const [chordsPlayed, setChordsPlayed] = useState<Chord[]>([]);

  // Generate random chord from selected types
  const generateRandomChord = useCallback((): Chord => {
    const randomTone = TONES[Math.floor(Math.random() * TONES.length)];
    const randomChordType = selectedChordTypes[Math.floor(Math.random() * selectedChordTypes.length)];
    return { tone: randomTone, chordType: randomChordType };
  }, [selectedChordTypes]);

  // Timer for session duration
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && sessionStart) {
      interval = setInterval(() => {
        setSessionDuration(Math.floor((Date.now() - sessionStart.getTime()) / 1000));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isPlaying, sessionStart]);

  // Timer for chord changes
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && selectedChordTypes.length > 0) {
      // Generate first chord immediately
      if (!currentChord) {
        const newChord = generateRandomChord();
        setCurrentChord(newChord);
        setChordsPlayed(prev => [...prev, newChord]);
      }
      
      interval = setInterval(() => {
        const newChord = generateRandomChord();
        setCurrentChord(newChord);
        setChordsPlayed(prev => [...prev, newChord]);
      }, intervalSeconds * 1000);
    }
    return () => clearInterval(interval);
  }, [isPlaying, intervalSeconds, selectedChordTypes, generateRandomChord, currentChord]);

  const handlePlay = () => {
    setIsPlaying(true);
    if (!sessionStart) {
      setSessionStart(new Date());
    }
  };

  const handlePause = () => {
    setIsPlaying(false);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentChord(null);
    setSessionStart(null);
    setSessionDuration(0);
    setChordsPlayed([]);
  };

  const handleToggleChordType = (chordType: ChordType) => {
    setSelectedChordTypes(prev => {
      if (prev.includes(chordType)) {
        // Don't allow removing the last chord type
        if (prev.length === 1) return prev;
        return prev.filter(type => type !== chordType);
      } else {
        return [...prev, chordType];
      }
    });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-primary rounded-lg">
              <Guitar className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-display font-bold" data-testid="text-app-title">
                Guitar Barre Chord Practice
              </h1>
              <p className="text-sm text-muted-foreground">
                Vadba barre akordov
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Column - Controls and Settings */}
          <div className="space-y-6">
            <PracticeControls
              isPlaying={isPlaying}
              intervalSeconds={intervalSeconds}
              onPlay={handlePlay}
              onPause={handlePause}
              onReset={handleReset}
              onIntervalChange={setIntervalSeconds}
            />
            
            <ChordTypeFilter
              selectedChordTypes={selectedChordTypes}
              onToggleChordType={handleToggleChordType}
            />
          </div>

          {/* Center Column - Chord Display */}
          <div className="flex items-center justify-center">
            <ChordDisplay chord={currentChord} isPlaying={isPlaying} />
          </div>

          {/* Right Column - Statistics */}
          <div>
            <PracticeStats
              sessionDuration={sessionDuration}
              chordsPlayed={chordsPlayed}
              currentStreak={0}
            />
          </div>
        </div>

        {/* Footer Instructions */}
        <div className="mt-12 text-center">
          <div className="max-w-2xl mx-auto p-6 bg-muted rounded-lg">
            <h3 className="font-semibold mb-2">How to Practice</h3>
            <p className="text-sm text-muted-foreground">
              Start the practice session and play each chord as it appears. 
              Adjust the interval time to match your skill level. 
              Select which chord types you want to practice in the filter.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}