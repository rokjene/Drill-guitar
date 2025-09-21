import { useState, useEffect, useCallback, useRef } from "react";
import { Guitar, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import ChordDisplay from "@/components/ChordDisplay";
import PracticeControls from "@/components/PracticeControls";
import ChordTypeFilter from "@/components/ChordTypeFilter";
import PracticeStats from "@/components/PracticeStats";
import ThemeToggle from "@/components/ThemeToggle";
import MicrophoneControls from "@/components/MicrophoneControls";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { TONES, CHORD_TYPES, type Chord, type ChordType, type PracticeSession, getChordDiagram } from "@shared/schema";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function Home() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentChord, setCurrentChord] = useState<Chord | null>(null);
  const [intervalSeconds, setIntervalSeconds] = useState(5);
  const [selectedChordTypes, setSelectedChordTypes] = useState<ChordType[]>([...CHORD_TYPES]);
  const [sessionStart, setSessionStart] = useState<Date | null>(null);
  const [sessionDuration, setSessionDuration] = useState(0);
  const [chordsPlayed, setChordsPlayed] = useState<Chord[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [showChordDiagram, setShowChordDiagram] = useState(false);
  const [excludeHighFrets, setExcludeHighFrets] = useState(true);
  const [useMicrophoneMode, setUseMicrophoneMode] = useState(false);
  const [enableChordDetection, setEnableChordDetection] = useState(false);
  const [showNextButton, setShowNextButton] = useState(false);
  const lastChordAdvanceTimeRef = useRef(0);
  const nextButtonTimerRef = useRef<NodeJS.Timeout | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  

  // API funkcije
  const createSessionMutation = useMutation({
    mutationFn: async (sessionData: { intervalSeconds: number; selectedChordTypes: ChordType[] }) => {
      const response = await fetch('/api/practice-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sessionData)
      });
      if (!response.ok) throw new Error('Failed to create session');
      return response.json() as Promise<PracticeSession>;
    },
    onSuccess: (session) => {
      setCurrentSessionId(session.id);
      queryClient.invalidateQueries({ queryKey: ['practice-sessions'] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create practice session",
        variant: "destructive"
      });
    }
  });

  const addChordMutation = useMutation({
    mutationFn: async ({ sessionId, chord }: { sessionId: string; chord: Chord }) => {
      const response = await fetch(`/api/practice-sessions/${sessionId}/chords`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(chord)
      });
      if (!response.ok) throw new Error('Failed to add chord');
      return response.json();
    },
    onError: () => {
      console.error('Failed to save chord to backend');
    }
  });

  const endSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const response = await fetch(`/api/practice-sessions/${sessionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endTime: new Date() })
      });
      if (!response.ok) throw new Error('Failed to end session');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['practice-sessions'] });
    }
  });

  // Generate random chord from selected types
  const generateRandomChord = useCallback((): Chord => {
    let attempts = 0;
    const maxAttempts = 100; // Prevent infinite loop
    
    while (attempts < maxAttempts) {
      const randomTone = TONES[Math.floor(Math.random() * TONES.length)];
      const randomChordType = selectedChordTypes[Math.floor(Math.random() * selectedChordTypes.length)];
      const chord = { tone: randomTone, chordType: randomChordType };
      
      // If excludeHighFrets is disabled, return any chord
      if (!excludeHighFrets) {
        return chord;
      }
      
      // Check if chord is beyond 9th fret
      const diagram = getChordDiagram(chord.tone, chord.chordType);
      if (diagram) {
        const maxFret = Math.max(...diagram.frets.filter(f => f > 0));
        const barreMax = diagram.barrePosition || 0;
        const highestFret = Math.max(maxFret, barreMax);
        
        // If chord is below 9th fret, return it
        if (highestFret < 9) {
          return chord;
        }
      }
      
      attempts++;
    }
    
    // Fallback: return any chord if we can't find a suitable one
    const randomTone = TONES[Math.floor(Math.random() * TONES.length)];
    const randomChordType = selectedChordTypes[Math.floor(Math.random() * selectedChordTypes.length)];
    return { tone: randomTone, chordType: randomChordType };
  }, [selectedChordTypes, excludeHighFrets]);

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

  // Function to advance to next chord (used by both timer and microphone mode)
  const advanceToNextChord = useCallback(() => {
    const now = Date.now();
    // Prevent rapid chord advancement (minimum 2 seconds between advances in microphone mode)
    if (useMicrophoneMode && now - lastChordAdvanceTimeRef.current < 2000) {
      return;
    }
    
    const newChord = generateRandomChord();
    setCurrentChord(newChord);
    setChordsPlayed(prev => [...prev, newChord]);
    lastChordAdvanceTimeRef.current = now;
    
    if (currentSessionId) {
      addChordMutation.mutate({ sessionId: currentSessionId, chord: newChord });
    }
    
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
  }, [generateRandomChord, currentSessionId, addChordMutation, useMicrophoneMode]);

  // Initialize first chord when starting practice (for both modes)
  useEffect(() => {
    if (isPlaying && selectedChordTypes.length > 0 && !currentChord) {
      const firstChord = generateRandomChord();
      setCurrentChord(firstChord);
      setChordsPlayed([firstChord]);
      
      if (currentSessionId) {
        addChordMutation.mutate({ sessionId: currentSessionId, chord: firstChord });
      }
      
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
  }, [isPlaying, selectedChordTypes.length, currentChord, generateRandomChord, currentSessionId, addChordMutation, useMicrophoneMode]);

  // Timer for chord changes - samo v intervalnem načinu
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (isPlaying && selectedChordTypes.length > 0 && !useMicrophoneMode && currentChord) {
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
  }, [isPlaying, intervalSeconds, useMicrophoneMode, currentChord, advanceToNextChord]);
  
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
    setIsPlaying(true);
    if (!sessionStart) {
      setSessionStart(new Date());
      // Ustvari novo sejo na backend
      createSessionMutation.mutate({
        intervalSeconds,
        selectedChordTypes
      });
    }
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
    setSessionStart(null);
    setSessionDuration(0);
    setChordsPlayed([]);
    
    // Clear next button timer
    if (nextButtonTimerRef.current) {
      clearTimeout(nextButtonTimerRef.current);
      nextButtonTimerRef.current = null;
    }
    setShowNextButton(false);
    
    // Končaj trenutno sejo na backend
    if (currentSessionId) {
      endSessionMutation.mutate(currentSessionId);
      setCurrentSessionId(null);
    }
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
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content - Move chord display higher on screen */}
      <main className="container mx-auto px-4 py-4">
        {/* Top Section - Practice Controls */}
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
          
          {/* Microphone Controls under Start Practice - samo ko ni microphone mode */}
          {!useMicrophoneMode && (
            <div className="mt-6">
              <MicrophoneControls 
                disabled={!isPlaying}
                targetChord={currentChord}
                autoStart={isPlaying && useMicrophoneMode} // Auto-start only in microphone mode
                useMicrophoneMode={useMicrophoneMode}
                enableChordDetection={enableChordDetection}
                onAudioData={(audioLevel) => {
                  // Audio level monitoring only for debugging
                  if (audioLevel > 0.001) {
                    console.log('Audio level:', audioLevel);
                  }
                }}
                onChordDetected={() => {
                  // Advance when any chord is detected - only when chord accuracy is OFF
                  if (useMicrophoneMode && !enableChordDetection) {
                    advanceToNextChord();
                  }
                }}
                onChordMatched={() => {
                  // Advance when target chord is matched - only when chord accuracy is ON
                  if (useMicrophoneMode && enableChordDetection) {
                    advanceToNextChord();
                  }
                }}
              />
            </div>
          )}
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Column - Settings */}
          <div className="space-y-6">
            {/* Practice Mode Selection */}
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
                  {useMicrophoneMode && (
                    <div className="flex items-center space-x-2 ml-4">
                      <Checkbox
                        id="chord-detection"
                        checked={enableChordDetection}
                        onCheckedChange={(checked) => setEnableChordDetection(checked === true)}
                        data-testid="checkbox-chord-detection"
                      />
                      <Label htmlFor="chord-detection" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                        Check chord accuracy
                      </Label>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
            
            {/* Diagram Settings */}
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
                      Don't show chords from 9th fret onwards
                    </Label>
                  </div>
                </div>
              </CardContent>
            </Card>

            <ChordTypeFilter
              selectedChordTypes={selectedChordTypes}
              onToggleChordType={handleToggleChordType}
            />
          </div>

          {/* Center Column - Chord Display with Next Button - Positioned Higher */}
          <div className="flex items-center justify-center gap-6 -mt-4">
            <ChordDisplay 
              chord={currentChord} 
              isPlaying={isPlaying} 
              showChordDiagram={showChordDiagram} 
              intervalSeconds={intervalSeconds}
              useMicrophoneMode={useMicrophoneMode}
            />
            
            {/* Next Button - appears after 10 seconds in microphone mode */}
            {useMicrophoneMode && isPlaying && showNextButton && (
              <div className="flex flex-col items-center">
                <Button
                  onClick={advanceToNextChord}
                  variant="outline"
                  size="default"
                  className="min-w-[100px] gap-2"
                  data-testid="button-next-chord"
                >
                  <SkipForward className="w-4 h-4" />
                  Next
                </Button>
              </div>
            )}
          </div>

          {/* Right Column - Microphone Controls (when active) + Statistics */}
          <div className="space-y-6">
            {/* Microphone Controls - na desni strani v microphone mode */}
            {useMicrophoneMode && (
              <MicrophoneControls 
                disabled={!isPlaying}
                targetChord={currentChord}
                autoStart={isPlaying && useMicrophoneMode} // Auto-start only in microphone mode
                useMicrophoneMode={useMicrophoneMode}
                enableChordDetection={enableChordDetection}
                onAudioData={(audioLevel) => {
                  // Audio level monitoring only for debugging
                  if (audioLevel > 0.001) {
                    console.log('Audio level:', audioLevel);
                  }
                }}
                onChordDetected={() => {
                  // Advance when any chord is detected - only when chord accuracy is OFF
                  if (useMicrophoneMode && !enableChordDetection) {
                    advanceToNextChord();
                  }
                }}
                onChordMatched={() => {
                  // Advance when target chord is matched - only when chord accuracy is ON
                  if (useMicrophoneMode && enableChordDetection) {
                    advanceToNextChord();
                  }
                }}
              />
            )}
            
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