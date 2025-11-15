import { useState, useEffect, useCallback, useRef } from "react";
import { Music } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import ChordDisplay from "@/components/ChordDisplay";
import PracticeControls from "@/components/PracticeControls";
import ChordTypeFilter from "@/components/ChordTypeFilter";
import ThemeToggle from "@/components/ThemeToggle";
import MicrophoneControls from "@/components/MicrophoneControls";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { 
  TONES, 
  CHORD_TYPES, 
  type Chord, 
  type ChordType, 
  getChordDiagram,
  createBarreChord,
  createCustomChord,
  createNoteSearch,
  parseCustomChords,
  DEFAULT_CUSTOM_CHORDS
} from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

export default function Home() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentChord, setCurrentChord] = useState<Chord | null>(null);
  const [intervalSeconds, setIntervalSeconds] = useState(5);
  const [selectedChordTypes, setSelectedChordTypes] = useState<ChordType[]>([]);
  const [chordsPlayed, setChordsPlayed] = useState<Chord[]>([]);
  const [chordTimestamps, setChordTimestamps] = useState<Date[]>([]);
  const [chordsPerMinute, setChordsPerMinute] = useState<number | null>(null);
  const [showChordDiagram, setShowChordDiagram] = useState(false);
  const [excludeHighFrets, setExcludeHighFrets] = useState(true);
  const [useMicrophoneMode, setUseMicrophoneMode] = useState(true);
  const [showNextButton, setShowNextButton] = useState(false);
  const [customEnabled, setCustomEnabled] = useState(true);
  const [customChords, setCustomChords] = useState(() => {
    // Load custom chords from localStorage on mount
    const saved = localStorage.getItem("guitarChordsCustomChords");
    return saved || DEFAULT_CUSTOM_CHORDS;
  });
  const [noteSearchMode, setNoteSearchMode] = useState(false);
  const lastChordAdvanceTimeRef = useRef(0);
  const nextButtonTimerRef = useRef<NodeJS.Timeout | null>(null);

  const { toast } = useToast();
  
  

  // Calculate chords per minute from rolling window of last 12 chords
  const calculateCPM = useCallback(() => {
    // Only show CPM in microphone mode and after at least 6 chords
    if (!useMicrophoneMode || chordTimestamps.length < 6) {
      setChordsPerMinute(null);
      return;
    }
    
    // Use last 12 timestamps (or fewer if less than 12 total)
    const relevantTimestamps = chordTimestamps.slice(-12);
    if (relevantTimestamps.length < 2) {
      setChordsPerMinute(null);
      return;
    }
    
    // Calculate time span from first to last timestamp in window
    const firstTime = relevantTimestamps[0];
    const lastTime = relevantTimestamps[relevantTimestamps.length - 1];
    const minutesElapsed = (lastTime.getTime() - firstTime.getTime()) / (1000 * 60);
    
    if (minutesElapsed > 0) {
      // Count chords between first and last (exclude first from count)
      const chordsCountedForRate = relevantTimestamps.length - 1;
      const cpm = Math.floor(chordsCountedForRate / minutesElapsed);
      setChordsPerMinute(cpm);
    }
  }, [chordTimestamps, useMicrophoneMode]);

  // Generate random chord from selected types (barre + custom + note search)
  const generateRandomChord = useCallback((): Chord => {
    // If note search mode is enabled, generate note+string combination
    if (noteSearchMode) {
      const randomNote = TONES[Math.floor(Math.random() * TONES.length)];
      const randomString = (Math.floor(Math.random() * 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
      return createNoteSearch(randomNote, randomString);
    }
    
    // Build pool of available chords
    const availableChords: Chord[] = [];
    
    // Add barre chords
    for (const chordType of selectedChordTypes) {
      for (const tone of TONES) {
        const chord = createBarreChord(tone, chordType);
        
        // If excludeHighFrets is enabled, check fret position
        if (excludeHighFrets) {
          const diagram = getChordDiagram(chord);
          if (diagram) {
            const maxFret = Math.max(...diagram.frets.filter(f => f > 0));
            const barreMax = diagram.barrePosition || 0;
            const highestFret = Math.max(maxFret, barreMax);
            
            // Only include if below 9th fret
            if (highestFret < 9) {
              availableChords.push(chord);
            }
          }
        } else {
          availableChords.push(chord);
        }
      }
    }
    
    // Add custom chords if enabled
    if (customEnabled) {
      const parsedCustomChords = parseCustomChords(customChords);
      for (const chordName of parsedCustomChords) {
        availableChords.push(createCustomChord(chordName));
      }
    }
    
    // Select random chord from pool
    if (availableChords.length === 0) {
      // Fallback: return a simple C major if no chords available
      return createBarreChord("C", "dur (6)");
    }
    
    const randomIndex = Math.floor(Math.random() * availableChords.length);
    return availableChords[randomIndex];
  }, [selectedChordTypes, excludeHighFrets, customEnabled, customChords, noteSearchMode]);


  // Function to advance to next chord (used by both timer and microphone mode)
  const advanceToNextChord = useCallback(() => {
    const now = Date.now();
    // Prevent rapid chord advancement (minimum 200ms between advances in microphone mode for stability)
    if (useMicrophoneMode && now - lastChordAdvanceTimeRef.current < 200) {
      return;
    }
    
    const newChord = generateRandomChord();
    setCurrentChord(newChord);
    const currentTime = new Date();
    setChordsPlayed(prev => [...prev, newChord]);
    setChordTimestamps(prev => {
      // Keep only last 12 timestamps for rolling window
      const newTimestamps = [...prev, currentTime];
      return newTimestamps.length > 12 ? newTimestamps.slice(-12) : newTimestamps;
    });
    lastChordAdvanceTimeRef.current = now;
    
    // Reset next button timer for microphone mode
    if (useMicrophoneMode) {
      setShowNextButton(false);
      if (nextButtonTimerRef.current) {
        clearTimeout(nextButtonTimerRef.current);
        nextButtonTimerRef.current = null;
      }
      
      // Start new 10-second timer for next button
      nextButtonTimerRef.current = setTimeout(() => {
        setShowNextButton(true);
      }, 10000);
    }
  }, [generateRandomChord, useMicrophoneMode]);

  // Update CPM whenever timestamps change
  useEffect(() => {
    calculateCPM();
  }, [chordTimestamps, calculateCPM]);

  // Initialize first chord when starting practice (for both modes)
  useEffect(() => {
    // Check if we have any chords available (barre, custom, or note search)
    const hasBarreChords = selectedChordTypes.length > 0;
    const hasCustomChords = customEnabled && parseCustomChords(customChords).length > 0;
    const hasAnyChords = hasBarreChords || hasCustomChords || noteSearchMode;
    
    if (isPlaying && hasAnyChords && !currentChord) {
      const firstChord = generateRandomChord();
      const firstTime = new Date();
      setCurrentChord(firstChord);
      setChordsPlayed([firstChord]);
      setChordTimestamps([firstTime]);
      
      // Start next button timer for first chord in microphone mode
      if (useMicrophoneMode) {
        setShowNextButton(false);
        if (nextButtonTimerRef.current) {
          clearTimeout(nextButtonTimerRef.current);
          nextButtonTimerRef.current = null;
        }
        
        nextButtonTimerRef.current = setTimeout(() => {
          setShowNextButton(true);
        }, 10000);
      }
    }
  }, [isPlaying, selectedChordTypes.length, customEnabled, customChords, noteSearchMode, currentChord, generateRandomChord, useMicrophoneMode]);

  // Timer for chord changes - samo v intervalnem načinu
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    // Check if we have any chords available
    const hasBarreChords = selectedChordTypes.length > 0;
    const hasCustomChords = customEnabled && parseCustomChords(customChords).length > 0;
    const hasAnyChords = hasBarreChords || hasCustomChords || noteSearchMode;
    
    if (isPlaying && hasAnyChords && !useMicrophoneMode && currentChord) {
      // Nastavi interval za nadaljnje menjave
      interval = setInterval(() => {
        advanceToNextChord();
      }, intervalSeconds * 1000);
    }
    
    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isPlaying, intervalSeconds, useMicrophoneMode, currentChord, selectedChordTypes.length, customEnabled, customChords, noteSearchMode, advanceToNextChord]);
  
  // Handle microphone mode enable/disable and timer cleanup
  useEffect(() => {
    if (useMicrophoneMode && isPlaying && currentChord) {
      // Start timer when switching to microphone mode with active chord
      setShowNextButton(false);
      if (nextButtonTimerRef.current) {
        clearTimeout(nextButtonTimerRef.current);
        nextButtonTimerRef.current = null;
      }
      
      nextButtonTimerRef.current = setTimeout(() => {
        setShowNextButton(true);
      }, 10000);
    } else if (!useMicrophoneMode) {
      // Clear timer when switching out of microphone mode
      if (nextButtonTimerRef.current) {
        clearTimeout(nextButtonTimerRef.current);
        nextButtonTimerRef.current = null;
      }
      setShowNextButton(false);
    }
  }, [useMicrophoneMode, isPlaying, currentChord]);

  // Clean up next button timer on unmount
  useEffect(() => {
    return () => {
      if (nextButtonTimerRef.current) {
        clearTimeout(nextButtonTimerRef.current);
      }
    };
  }, []);

  const handlePlay = () => {
    // Check if there are any chords selected
    const hasBarreChords = selectedChordTypes.length > 0;
    const hasCustomChords = customEnabled && parseCustomChords(customChords).length > 0;
    
    if (!hasBarreChords && !hasCustomChords && !noteSearchMode) {
      toast({
        title: "No chords selected",
        description: "Please select which chords you want to practice.",
        variant: "destructive"
      });
      return;
    }
    
    // Save custom chords to localStorage when starting practice
    if (customEnabled && customChords.trim()) {
      localStorage.setItem("guitarChordsCustomChords", customChords);
    }
    
    setIsPlaying(true);
  };

  const handlePause = () => {
    setIsPlaying(false);
    
    // Clear next button timer when pausing
    if (nextButtonTimerRef.current) {
      clearTimeout(nextButtonTimerRef.current);
      nextButtonTimerRef.current = null;
    }
    setShowNextButton(false);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentChord(null);
    setChordsPlayed([]);
    setChordTimestamps([]);
    setChordsPerMinute(null);
    
    // Clear next button timer
    if (nextButtonTimerRef.current) {
      clearTimeout(nextButtonTimerRef.current);
      nextButtonTimerRef.current = null;
    }
    setShowNextButton(false);
  };

  const handleToggleChordType = (chordType: ChordType) => {
    setSelectedChordTypes(prev => {
      if (prev.includes(chordType)) {
        return prev.filter(type => type !== chordType);
      } else {
        // When enabling a barre chord, disable note search mode
        setNoteSearchMode(false);
        return [...prev, chordType];
      }
    });
  };

  const handleToggleCustom = () => {
    setCustomEnabled(prev => {
      const newValue = !prev;
      // When enabling custom chords, disable note search mode
      if (newValue) {
        setNoteSearchMode(false);
      }
      return newValue;
    });
  };

  const handleToggleNoteSearch = () => {
    setNoteSearchMode(prev => {
      const newValue = !prev;
      // If enabling note search mode, disable all other options
      if (newValue) {
        setSelectedChordTypes([]);
        setCustomEnabled(false);
      }
      return newValue;
    });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 flex items-center justify-center">
              <img src="/app-icon.svg" alt="F chord" className="w-full h-full object-contain" />
            </div>
            <div>
              <h1 className="text-xl font-display font-bold" data-testid="text-app-title">
                Guitar Chords Drill App
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/tuner">
              <Button variant="outline" size="sm" data-testid="button-nav-tuner">
                <Music className="w-4 h-4 mr-2" />
                Tuner
              </Button>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content - Mobile-first layout */}
      <main className="container mx-auto px-4 py-4">
        {/* 1. Practice Controls - vedno prvi */}
        <div className="mb-8">
          <PracticeControls
            isPlaying={isPlaying}
            intervalSeconds={intervalSeconds}
            onPlay={handlePlay}
            onPause={handlePause}
            onReset={handleReset}
            onIntervalChange={setIntervalSeconds}
            showIntervalControls={!useMicrophoneMode}
          />
          
          {/* Ready to practice message pod Start Practice */}
          {!currentChord && (
            <div className="mt-6 text-center">
              <div className="text-2xl text-muted-foreground" data-testid="text-ready-message">
                Ready to practice!
              </div>
            </div>
          )}
        </div>

        {/* 2. Chord Display - takoj za practice controls */}
        <div className="mb-8 flex items-start justify-center gap-6">
          <ChordDisplay 
            chord={currentChord} 
            isPlaying={isPlaying} 
            showChordDiagram={showChordDiagram} 
            intervalSeconds={intervalSeconds}
            useMicrophoneMode={useMicrophoneMode}
            chordsPerMinute={chordsPerMinute}
            showNextButton={showNextButton}
            onNextChord={advanceToNextChord}
          />
        </div>

        {/* 3. Microphone Controls v microphone mode */}
        {useMicrophoneMode && (
          <div className="mb-8">
            <MicrophoneControls 
              disabled={!isPlaying}
              targetChord={currentChord}
              autoStart={isPlaying && useMicrophoneMode} // Auto-start only in microphone mode
              useMicrophoneMode={useMicrophoneMode}
              enableChordDetection={false}
              onAudioData={(audioLevel) => {
                // Audio level monitoring only for debugging
                if (audioLevel > 0.001) {
                  console.log('Audio level:', audioLevel);
                }
              }}
              onChordDetected={() => {
                // Advance when any chord is detected in microphone mode
                if (useMicrophoneMode) {
                  advanceToNextChord();
                }
              }}
              onChordMatched={() => {
                // Not used since chord detection is disabled
              }}
            />
          </div>
        )}

        {/* 4. Practice Mode and Display Settings Grid */}
        <div className="grid lg:grid-cols-2 gap-8 mb-8">
          {/* Practice Mode Column */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Practice Mode</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="interval-mode"
                    checked={!useMicrophoneMode}
                    onCheckedChange={(checked) => setUseMicrophoneMode(!checked)}
                    data-testid="checkbox-interval-mode"
                  />
                  <Label htmlFor="interval-mode" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Interval mode (automatic chord changes)
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="microphone-mode"
                    checked={useMicrophoneMode}
                    onCheckedChange={(checked) => setUseMicrophoneMode(checked === true)}
                    data-testid="checkbox-microphone-mode"
                  />
                  <Label htmlFor="microphone-mode" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Microphone mode (advance when any chord detected)
                  </Label>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Display Settings Column */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Display Settings</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="show-diagram"
                      checked={showChordDiagram}
                      onCheckedChange={(checked) => setShowChordDiagram(checked === true)}
                      data-testid="checkbox-show-diagram"
                    />
                    <Label htmlFor="show-diagram" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                      Show chord diagram
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="exclude-high-frets"
                      checked={excludeHighFrets}
                      onCheckedChange={(checked) => setExcludeHighFrets(checked === true)}
                      data-testid="checkbox-exclude-high-frets"
                    />
                    <Label htmlFor="exclude-high-frets" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                      Don't show Barre chords from 9th fret onwards
                    </Label>
                  </div>
                </div>
              </CardContent>
            </Card>

            <ChordTypeFilter
              selectedChordTypes={selectedChordTypes}
              onToggleChordType={handleToggleChordType}
              customEnabled={customEnabled}
              customChords={customChords}
              onToggleCustom={handleToggleCustom}
              onCustomChordsChange={setCustomChords}
              noteSearchMode={noteSearchMode}
              onToggleNoteSearch={handleToggleNoteSearch}
            />
          </div>
        </div>


        {/* Footer Instructions */}
        <div className="mt-12 text-center">
          <div className="max-w-2xl mx-auto p-6 bg-muted rounded-lg">
            <h3 className="font-semibold mb-2">How to Practice</h3>
            <p className="text-sm text-muted-foreground">
              Start the practice session and play each chord as it appears. 
              In interval mode, chords change automatically at set intervals. 
              In microphone mode, chords advance when the app detects any sound above the sensitivity threshold. 
              Adjust sensitivity to your Guitar volume and select which chord types to practice.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}