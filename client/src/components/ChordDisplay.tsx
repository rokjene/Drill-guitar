import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SkipForward } from "lucide-react";
import type { Chord } from "@shared/schema";
import { formatChordDisplay, getChordDiagram } from "@shared/schema";
import ChordDiagram from "./ChordDiagram";
import { useState, useEffect } from "react";

interface ChordDisplayProps {
  chord: Chord | null;
  isPlaying: boolean;
  showChordDiagram?: boolean;
  intervalSeconds?: number;
  useMicrophoneMode?: boolean;
  chordsPerMinute?: number | null;
  showNextButton?: boolean;
  onNextChord?: () => void;
}

export default function ChordDisplay({ chord, isPlaying, showChordDiagram = false, intervalSeconds = 5, useMicrophoneMode = false, chordsPerMinute = null, showNextButton = false, onNextChord }: ChordDisplayProps) {
  const [isBlurred, setIsBlurred] = useState(false);
  
  // Blur efekt - 5 sekund v microphone modu, 50% interval časa v interval modu
  useEffect(() => {
    if (!isPlaying || !chord) return;
    
    // Takoj zabljuraj diagram (uporabnik ne vidi kako se prima)
    setIsBlurred(true);
    
    // Določi čas odbluranja
    const blurDurationMs = useMicrophoneMode 
      ? 5000 // Fiksno 5 sekund v microphone modu
      : (intervalSeconds * 1000) / 2; // 50% interval časa v interval modu
    
    // Po določenem času odkrit diagram (lahko preveri)
    const blurTimer = setTimeout(() => {
      setIsBlurred(false);
    }, blurDurationMs);
    
    return () => clearTimeout(blurTimer);
  }, [chord, isPlaying, intervalSeconds, useMicrophoneMode]);
  const getChordTypeColor = (chordType: string) => {
    if (chordType.includes("dur")) return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
    if (chordType.includes("mol")) return "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200";
    if (chordType.includes("7")) return "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200";
    return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200";
  };

  // Izračunaj diagram za trenutni akord
  const diagram = chord ? getChordDiagram(chord) : null;

  // Ne prikaži komponente če ni akorda
  if (!chord) {
    return null;
  }

  return (
    <Card className="w-full max-w-md mx-auto p-12 text-center relative">
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="text-6xl font-display font-bold text-primary" data-testid="text-current-chord">
            {formatChordDisplay(chord).main}
          </div>
          {formatChordDisplay(chord).string && (
            <div className="text-lg text-muted-foreground" data-testid="text-string-number">
              {formatChordDisplay(chord).string}. string
            </div>
          )}
        </div>
        
        {/* Prikaži diagram akorda če je vklopljen in diagram obstaja */}
        {showChordDiagram && diagram && (
          <div className={`pt-4 transition-all duration-300 ${isBlurred ? 'blur-md' : 'blur-0'}`} data-testid="container-chord-diagram">
            <ChordDiagram diagram={diagram} chord={chord} />
          </div>
        )}
        
        {isPlaying && (
          <div className="w-4 h-4 bg-green-500 rounded-full mx-auto animate-pulse" data-testid="indicator-playing" />
        )}
        
        {/* CPM Counter - bottom left corner (microphone mode only) */}
        {useMicrophoneMode && chordsPerMinute !== null && (
          <div className="absolute bottom-4 left-4 text-xl font-bold text-green-600 dark:text-green-400" data-testid="text-cpm">
            {chordsPerMinute} chord/min
          </div>
        )}
        
        {/* Next Button - bottom right corner (microphone mode only) */}
        {useMicrophoneMode && isPlaying && showNextButton && onNextChord && (
          <div className="absolute bottom-4 right-4">
            <Button
              onClick={onNextChord}
              variant="outline"
              size="sm"
              className=""
              data-testid="button-next-chord"
            >
              <SkipForward className="w-4 h-4" />
              Next
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}