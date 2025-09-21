import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, MicOff, AlertTriangle, Volume2, CheckCircle, Target, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMicrophone } from "@/hooks/useMicrophone";
import type { DetectedNote } from "@/utils/chordDetection";
import { compareChords } from "@/utils/chordDetection";
import type { Chord } from "@shared/schema";

interface MicrophoneControlsProps {
  onAudioData?: (audioLevel: number) => void;
  disabled?: boolean;
  targetChord?: Chord | null;
  onChordMatched?: () => void; // When target chord is correctly played
  onChordDetected?: () => void; // When any chord is detected
  autoStart?: boolean; // Auto-start recording when practice begins
  useMicrophoneMode?: boolean; // Whether microphone mode is active
  enableChordDetection?: boolean; // Whether chord detection should be performed
}

export default function MicrophoneControls({ 
  onAudioData, 
  disabled = false, 
  targetChord, 
  onChordMatched, 
  onChordDetected,
  autoStart = false, 
  useMicrophoneMode = false,
  enableChordDetection = false
}: MicrophoneControlsProps) {
  const {
    isRecording,
    isListening,
    hasPermission,
    permissionDenied,
    audioLevel,
    error,
    detectedChord,
    availableDevices,
    selectedDeviceId,
    startRecording,
    stopRecording,
    requestPermission,
    enumerateDevices,
    selectDevice,
    startPassiveListening,
    stopPassiveListening
  } = useMicrophone();

  // Track previous match state to detect new matches
  const prevMatchRef = useRef(false);
  // Track previous chord detection to detect any new chords
  const prevDetectedRef = useRef(false);
  // Track previous top chord to detect chord changes
  const prevTopChordRef = useRef<string | null>(null);
  // Debounce timer for chord detection updates
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  // Track last detection time to enforce 0.5s minimum interval
  const lastDetectionTimeRef = useRef<number>(0);
  
  // Persistent state for last detected chord (stays visible until next detection)
  const [lastDetectedChord, setLastDetectedChord] = useState<typeof detectedChord>(null);

  // Calculate chord comparison (only when chord detection is enabled)
  const comparison = useMemo(() => {
    if (!enableChordDetection || !lastDetectedChord || !targetChord) return null;
    return compareChords(lastDetectedChord, targetChord);
  }, [enableChordDetection, lastDetectedChord, targetChord]);

  // Pass audio data to parent component via useEffect to avoid side effects during render
  useEffect(() => {
    if (onAudioData && isRecording) {
      onAudioData(audioLevel);
    }
  }, [audioLevel, isRecording, onAudioData]);

  // Detect when a chord is successfully matched and call callback (only when chord detection is enabled and not disabled)
  useEffect(() => {
    if (disabled || !enableChordDetection) return; // Only trigger exact matches when chord detection is enabled
    
    if (comparison && comparison.isMatch && !prevMatchRef.current && onChordMatched) {
      onChordMatched();
    }
    prevMatchRef.current = comparison?.isMatch || false;
  }, [comparison, onChordMatched, disabled, enableChordDetection]);

  // Detect when any chord is detected and call callback (always in microphone mode, regardless of chord detection setting)
  useEffect(() => {
    if (disabled) return; // Don't advance when paused
    
    const hasDetectedChord = detectedChord && detectedChord.possibleChords.length > 0;
    const currentTopChord = detectedChord?.possibleChords?.[0] || null;
    const currentTime = Date.now();
    
    // Clear any existing debounce timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    
    // Check if we should process this detection (0.5s minimum interval)
    const timeSinceLastDetection = currentTime - lastDetectionTimeRef.current;
    const shouldProcessImmediately = timeSinceLastDetection >= 500; // 0.5 seconds
    
    const processDetection = () => {
      // Trigger progression callback only on first detection (rising edge)
      if (hasDetectedChord && !prevDetectedRef.current && onChordDetected) {
        onChordDetected(); // Always advance when any chord is detected in microphone mode
      }
      
      // Update persistent detected chord display when top chord changes (not just rising edge)
      if (currentTopChord !== prevTopChordRef.current && detectedChord) {
        setLastDetectedChord(detectedChord);
        lastDetectionTimeRef.current = Date.now(); // Update last detection time
      }
      
      prevDetectedRef.current = hasDetectedChord || false;
      prevTopChordRef.current = currentTopChord;
    };
    
    if (shouldProcessImmediately) {
      processDetection();
    } else {
      // Debounce the detection to enforce 0.5s minimum interval
      const delay = 500 - timeSinceLastDetection;
      debounceTimerRef.current = setTimeout(processDetection, delay);
    }
    
    // Cleanup function
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [detectedChord, onChordDetected, disabled]);

  // Load devices on mount if permission is granted
  useEffect(() => {
    if (hasPermission) {
      enumerateDevices();
    }
  }, [hasPermission, enumerateDevices]);

  // Auto-start recording when practice begins and microphone mode is active
  useEffect(() => {
    if (autoStart && !disabled && !isRecording && hasPermission) {
      console.log('Auto-starting microphone recording...');
      startRecording();
    } else if (disabled && isRecording) {
      console.log('Stopping recording - practice paused/reset');
      stopRecording();
    }
  }, [autoStart, disabled, isRecording, hasPermission, startRecording, stopRecording]);

  // Clear persistent detection display when recording starts (new session)
  useEffect(() => {
    if (isRecording) {
      setLastDetectedChord(null);
      prevTopChordRef.current = null;
      lastDetectionTimeRef.current = 0; // Reset detection timer
    } else {
      // Clear any pending debounce timer when recording stops
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    }
  }, [isRecording]);

  // Auto-request permission and start passive listening when microphone mode is selected (BUT NOT during recording)
  useEffect(() => {
    if (useMicrophoneMode && !hasPermission && !permissionDenied) {
      console.log('Auto-requesting microphone permission for microphone mode...');
      requestPermission();
    } else if (useMicrophoneMode && hasPermission && !isListening && !isRecording && !autoStart && !disabled) {
      // Only start passive listening when NOT in practice mode (autoStart=false AND disabled=false means we're ready but not practicing)
      console.log('Starting passive listening for audio levels...');
      startPassiveListening();
    }
  }, [useMicrophoneMode, hasPermission, permissionDenied, isListening, isRecording, autoStart, disabled, requestPermission, startPassiveListening]);

  // Stop passive listening when microphone mode is disabled
  useEffect(() => {
    if (!useMicrophoneMode && isListening) {
      console.log('Stopping passive listening - microphone mode disabled');
      stopPassiveListening();
    }
  }, [useMicrophoneMode, isListening, stopPassiveListening]);

  // Stop passive listening when device changes (auto-start effect will restart it)
  useEffect(() => {
    if (!selectedDeviceId) return;
    if (isRecording) return;
    if (!isListening) return;
    console.log('Device changed during pause - stopping passive listening');
    stopPassiveListening(); // Auto-start effect will restart it
  }, [selectedDeviceId]);

  return (
    <Card className="w-full" data-testid="card-microphone-controls">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Volume2 className="w-5 h-5" />
          Mikrofon za kitaro
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Error Alert */}
        {error && (
          <Alert variant="destructive" data-testid="alert-microphone-error">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Permission Denied Alert */}
        {permissionDenied && !error && (
          <Alert variant="destructive" data-testid="alert-permission-denied">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Dostop do mikrofona je zavrnjen. Prosimo omogočite dostop v nastavitvah brskalnika.
            </AlertDescription>
          </Alert>
        )}

        {/* Permission Request */}
        {!hasPermission && !permissionDenied && (
          <div className="flex justify-center">
            <Button
              onClick={requestPermission}
              variant="default"
              size="lg"
              className="min-w-[200px]"
              data-testid="button-request-permission"
            >
              <Mic className="w-4 h-4" />
              Dovoli mikrofon
            </Button>
          </div>
        )}

        {/* Device Selection - Show when has permission */}
        {hasPermission && availableDevices.length > 1 && (
          <div className="space-y-2">
            <label className="text-sm font-medium" data-testid="label-device-selection">
              Izberi mikrofon:
            </label>
            <Select
              value={selectedDeviceId || undefined}
              onValueChange={selectDevice}
              disabled={isRecording && !disabled} // Allow changes when paused
            >
              <SelectTrigger data-testid="select-microphone-device">
                <SelectValue placeholder="Izberi mikrofon" />
              </SelectTrigger>
              <SelectContent>
                {availableDevices.map((device) => (
                  <SelectItem 
                    key={device.deviceId} 
                    value={device.deviceId}
                    data-testid={`option-device-${device.deviceId}`}
                  >
                    {device.label || `Mikrofon ${device.deviceId.slice(0, 8)}...`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Audio Level Indicator - Show when has permission */}
        {hasPermission && (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground" data-testid="text-audio-level-label">
                Glasnost:
              </span>
              <span 
                className="text-sm font-mono" 
                data-testid={`text-audio-level-${Math.round(audioLevel * 100)}`}
              >
                {Math.round(audioLevel * 100)}%
              </span>
            </div>
            <Progress 
              value={audioLevel * 100} 
              className="w-full" 
              data-testid="progress-audio-level"
            />
            {!isRecording && (
              <div className="text-xs text-muted-foreground text-center">
                Pritisni "Start Practice" za začetek vadbe z mikrofonom
              </div>
            )}
          </div>
        )}

        {/* Status Indicator */}
        <div className="text-center">
          <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
            isRecording 
              ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
              : hasPermission 
                ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                : "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400"
          }`}>
            <div className={`w-2 h-2 rounded-full ${
              isRecording 
                ? "bg-red-600 animate-pulse" 
                : hasPermission 
                  ? "bg-green-600" 
                  : "bg-gray-400"
            }`} />
            <span data-testid="text-microphone-status">
              {isRecording 
                ? "Snemam..." 
                : hasPermission 
                  ? "Pripravljen" 
                  : "Potrebuje dovoljenje"}
            </span>
          </div>
        </div>

        {/* Instructions */}
        {hasPermission && disabled && (
          <div className="text-sm text-muted-foreground text-center">
            Pritisni "Start Practice" in igraj kitaro. Aplikacija bo prepoznala akorde.
          </div>
        )}
        
        {/* Debug info for troubleshooting */}
        {availableDevices.length > 0 && (
          <div className="text-xs text-muted-foreground text-center space-y-1">
            <div>Zaznanih {availableDevices.length} mikrofonov</div>
            {selectedDeviceId && (
              <div>
                Izbran: {availableDevices.find(d => d.deviceId === selectedDeviceId)?.label || 'Unknown'}
              </div>
            )}
            <div>Status: 
              {isRecording && ' Snema'} 
              {isListening && !isRecording && ' Posluša'} 
              {!isListening && !isRecording && ' Neaktiven'}
            </div>
            {hasPermission && (
              <div>
                Audio Level Test: {audioLevel > 0.001 ? '✅ Zaznava zvok' : '❌ Ni zvoka'}
              </div>
            )}
          </div>
        )}

        {/* Troubleshooting Guide */}
        {hasPermission && audioLevel < 0.001 && isListening && (
          <div className="text-xs text-yellow-600 dark:text-yellow-400 text-center p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded">
            <div className="font-medium">Ni zvoka zaznano:</div>
            <div>1. Preveri da mikrofon ni utišan</div>
            <div>2. Poskusi govoriti ali tapkati ob mikrofon</div>
            <div>3. Preveri mikrofon v Windows nastavitvah</div>
            <div>4. Poskusi izbrati drugi mikrofon zgoraj</div>
            <div>5. Poskusi brezžične slušalke z mikrofonom</div>
          </div>
        )}

        {/* Chord Detection Results and Feedback - Fixed Height Container to Prevent Layout Shift */}
        <div className="min-h-[140px]">
          {isRecording && (
            <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
              <div className="text-sm font-medium text-center">Zaznan akord:</div>
              
              {lastDetectedChord && lastDetectedChord.possibleChords.length > 0 ? (
                <div className="text-center">
                  <div className="text-lg font-bold" data-testid={`text-detected-chord-${lastDetectedChord.possibleChords[0]}`}>
                    {lastDetectedChord.possibleChords[0]}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Zaupanje: {Math.round(lastDetectedChord.confidence * 100)}%
                  </div>
                  {lastDetectedChord.possibleChords.length > 1 && (
                    <div className="text-xs text-muted-foreground mt-1">
                      Možni akordinji: {lastDetectedChord.possibleChords.slice(1, 3).join(', ')}
                    </div>
                  )}
                  {lastDetectedChord.detectedNotes.length > 0 && (
                    <div className="text-xs text-muted-foreground text-center mt-2">
                      Note: {lastDetectedChord.detectedNotes.slice(0, 4).map((note: DetectedNote) => 
                        `${note.note}${note.octave}`
                      ).join(', ')}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center text-sm text-muted-foreground">
                  Iščem akord...
                </div>
              )}
            </div>
          )}
        </div>

        {/* Success Reward - Green Light */}
        {comparison?.isMatch && (
          <div className="flex justify-center py-2">
            <div className="relative">
              <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center animate-pulse shadow-lg shadow-green-500/50">
                <CheckCircle className="w-8 h-8 text-white" />
              </div>
              <div className="absolute inset-0 w-16 h-16 bg-green-400 rounded-full animate-ping opacity-30"></div>
            </div>
          </div>
        )}

        {/* Chord Comparison Feedback */}
        {isRecording && targetChord && lastDetectedChord && (
          <div className="space-y-2">
            {comparison && (
                <div className={`p-3 rounded-lg text-center ${
                  comparison.isMatch 
                    ? "bg-green-100 dark:bg-green-900/30 border border-green-200 dark:border-green-800"
                    : "bg-orange-100 dark:bg-orange-900/30 border border-orange-200 dark:border-orange-800"
                }`}>
                  <div className={`text-sm font-medium flex items-center justify-center gap-2 ${
                    comparison.isMatch 
                      ? "text-green-800 dark:text-green-200"
                      : "text-orange-800 dark:text-orange-200"
                  }`}>
                    {comparison.isMatch ? (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        Pravilen akord!
                      </>
                    ) : (
                      <>
                        <Target className="w-4 h-4" />
                        Poskusi znova
                      </>
                    )}
                  </div>
                  <div className={`text-xs mt-1 ${
                    comparison.isMatch 
                      ? "text-green-700 dark:text-green-300"
                      : "text-orange-700 dark:text-orange-300"
                  }`} data-testid="text-chord-feedback">
                    {comparison.feedback}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Ciljni akord: {(() => {
                      // Handle the actual chord types from schema
                      if (targetChord.chordType.includes('dur')) {
                        return targetChord.tone; // Major chord
                      } else if (targetChord.chordType.includes('mol')) {
                        return `${targetChord.tone}m`; // Minor chord
                      } else if (targetChord.chordType.includes('7')) {
                        return `${targetChord.tone}7`; // Seventh chord
                      }
                      return `${targetChord.tone}${targetChord.chordType}`;
                    })()}
                  </div>
                </div>
            )}
          </div>
        )}

        {isRecording && (
          <div className="text-sm text-muted-foreground text-center">
            Igraj prikazani akord. Aplikacija posluša tvojo kitaro...
          </div>
        )}
      </CardContent>
    </Card>
  );
}