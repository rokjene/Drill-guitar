import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Music, Power, PowerOff, ArrowLeft } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { PitchDetector, GUITAR_STRINGS, findClosestString } from "@/lib/pitchDetector";

export default function Tuner() {
  const [isActive, setIsActive] = useState(false);
  const [currentFrequency, setCurrentFrequency] = useState<number | null>(null);
  const [detectedString, setDetectedString] = useState<{ name: string; note: string } | null>(null);
  const [centsOff, setCentsOff] = useState<number>(0);
  const [inTune, setInTune] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const pitchDetectorRef = useRef<PitchDetector | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastDetectedNoteRef = useRef<string | null>(null);
  const noteStabilityCountRef = useRef<number>(0);
  const STABILITY_THRESHOLD = 6; // Require 6 consecutive detections of same note

  const detectPitchLoop = () => {
    if (!pitchDetectorRef.current || !isActive) return;

    const frequency = pitchDetectorRef.current.detectPitch();
    
    if (frequency && frequency > 0) {
      const result = findClosestString(frequency);
      
      // Check if this is the same note as before
      if (lastDetectedNoteRef.current === result.string.note) {
        // Same note - increment stability counter
        noteStabilityCountRef.current++;
        
        // Update display only if note is stable enough
        if (noteStabilityCountRef.current >= STABILITY_THRESHOLD) {
          setCurrentFrequency(frequency);
          setDetectedString(result.string);
          setCentsOff(result.centsOff);
          setInTune(result.inTune);
        }
      } else {
        // Different note detected - reset stability counter
        lastDetectedNoteRef.current = result.string.note;
        noteStabilityCountRef.current = 1;
      }
    }
    // Don't reset detected note when no signal - keep showing last detected note

    animationFrameRef.current = requestAnimationFrame(detectPitchLoop);
  };

  const startTuner = async () => {
    try {
      setError(null);
      pitchDetectorRef.current = new PitchDetector();
      await pitchDetectorRef.current.initialize();
      setIsActive(true);
    } catch (err) {
      setError("Failed to access microphone. Please allow microphone access.");
      console.error(err);
    }
  };

  const stopTuner = () => {
    setIsActive(false);
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (pitchDetectorRef.current) {
      pitchDetectorRef.current.stop();
      pitchDetectorRef.current = null;
    }
    setCurrentFrequency(null);
    setDetectedString(null);
    setCentsOff(0);
    setInTune(false);
    lastDetectedNoteRef.current = null;
    noteStabilityCountRef.current = 0;
  };

  useEffect(() => {
    if (isActive) {
      detectPitchLoop();
    }
    
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isActive]);

  useEffect(() => {
    return () => {
      stopTuner();
    };
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Link href="/">
              <Button variant="ghost" size="sm" data-testid="button-back">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Practice
              </Button>
            </Link>
          </div>
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-primary rounded-lg">
              <Music className="w-6 h-6 text-primary-foreground" />
            </div>
            <h1 className="text-xl font-display font-bold" data-testid="text-tuner-title">
              Guitar Tuner
            </h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <div className="container mx-auto max-w-2xl p-4">

        {/* Main Tuner Display */}
        <Card className="p-8 mb-8">
          <div className="space-y-8">
            {/* Start/Stop Button */}
            <div className="flex justify-center">
              <Button
                onClick={isActive ? stopTuner : startTuner}
                size="lg"
                variant={isActive ? "destructive" : "default"}
                className="min-w-40"
                data-testid="button-toggle-tuner"
              >
                {isActive ? (
                  <>
                    <PowerOff className="w-5 h-5 mr-2" />
                    Stop Tuner
                  </>
                ) : (
                  <>
                    <Power className="w-5 h-5 mr-2" />
                    Start Tuner
                  </>
                )}
              </Button>
            </div>

            {/* Error Message */}
            {error && (
              <div className="text-center text-destructive" data-testid="text-error">
                {error}
              </div>
            )}

            {/* Tuner Display */}
            {isActive && (
              <div className="space-y-6">
                {/* Detected String */}
                {detectedString ? (
                  <div className="text-center space-y-2">
                    <div className="text-6xl font-bold text-primary" data-testid="text-detected-note">
                      {detectedString.name}
                    </div>
                    <div className="text-lg text-muted-foreground" data-testid="text-detected-string">
                      {detectedString.note}
                    </div>
                    {currentFrequency && (
                      <div className="text-sm text-muted-foreground" data-testid="text-frequency">
                        {currentFrequency.toFixed(2)} Hz
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center text-2xl text-muted-foreground" data-testid="text-waiting">
                    Play a string...
                  </div>
                )}

                {/* Tuning Indicator */}
                {detectedString && (
                  <div className="space-y-4">
                    {/* Visual Meter */}
                    <div className="relative h-16 bg-muted rounded-lg overflow-hidden">
                      {/* Center line */}
                      <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-foreground/20" />
                      
                      {/* Needle */}
                      <div 
                        className="absolute top-0 bottom-0 w-1 transition-all duration-100"
                        style={{
                          left: `calc(50% + ${Math.max(-50, Math.min(50, centsOff))}%)`,
                          backgroundColor: inTune ? '#22c55e' : centsOff < 0 ? '#f59e0b' : '#ef4444'
                        }}
                        data-testid="indicator-needle"
                      />
                    </div>

                    {/* Cents Display */}
                    <div className="text-center space-y-1">
                      <div 
                        className="text-xl font-semibold"
                        style={{ color: inTune ? '#22c55e' : (centsOff < 0 ? '#f59e0b' : '#ef4444') }}
                        data-testid="text-cents-off"
                      >
                        {centsOff > 0 ? '+' : ''}{centsOff} cents
                      </div>
                      {inTune ? (
                        <div className="text-sm text-green-600 dark:text-green-400" data-testid="text-in-tune">
                          ✓ In Tune
                        </div>
                      ) : (
                        <div className="text-sm text-muted-foreground" data-testid="text-tuning-direction">
                          {centsOff < 0 ? 'Tune up ↑' : 'Tune down ↓'}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* String Reference */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Standard Tuning Reference</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {GUITAR_STRINGS.map((string, index) => (
              <div 
                key={index} 
                className={`p-4 rounded-lg border-2 transition-all ${
                  detectedString?.note === string.note 
                    ? 'border-primary bg-primary/10' 
                    : 'border-border'
                }`}
                data-testid={`reference-string-${index}`}
              >
                <div className="text-center space-y-1">
                  <div className="text-xs text-muted-foreground">
                    String {6 - index}
                  </div>
                  <div className="text-2xl font-bold">
                    {string.name}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {string.note}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {string.frequency.toFixed(2)} Hz
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Instructions */}
        <div className="mt-8 text-center">
          <div className="max-w-xl mx-auto p-6 bg-muted rounded-lg">
            <h3 className="font-semibold mb-2">How to Use</h3>
            <p className="text-sm text-muted-foreground">
              Click "Start Tuner" and allow microphone access. Play one string at a time. 
              The tuner will detect the note and show if it's in tune. Adjust your tuning pegs 
              until the indicator shows "In Tune" in green.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
