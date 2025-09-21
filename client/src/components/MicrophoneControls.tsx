import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, AlertTriangle, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useMicrophone } from "@/hooks/useMicrophone";
import type { Chord } from "@shared/schema";

interface MicrophoneControlsProps {
  onAudioData?: (audioLevel: number) => void;
  disabled?: boolean;
  targetChord?: Chord | null;
  onChordMatched?: () => void;
  onChordDetected?: () => void;
  autoStart?: boolean;
  useMicrophoneMode?: boolean;
  enableChordDetection?: boolean;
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
  // Sensitivity setting (1-50% range, default 10%)
  const [sensitivity, setSensitivity] = useState([10]);
  const [learnedSamples, setLearnedSamples] = useState(0);
  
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
    stopPassiveListening,
    setSensitivity: setMicrophoneSensitivity,
    setLearningMode,
    getLearnedSamplesCount,
    isLearningMode: hookLearningMode
  } = useMicrophone();

  // Track previous chord detection to detect any new chords
  const prevDetectedRef = useRef(false);

  // Update microphone sensitivity when slider changes
  useEffect(() => {
    if (setMicrophoneSensitivity) {
      setMicrophoneSensitivity(sensitivity[0] / 100); // Convert percentage to 0-1 range
    }
  }, [sensitivity, setMicrophoneSensitivity]);

  // Sync learned samples count from the hook
  useEffect(() => {
    if (getLearnedSamplesCount) {
      const interval = setInterval(() => {
        setLearnedSamples(getLearnedSamplesCount());
      }, 500); // Update every 500ms
      
      return () => clearInterval(interval);
    }
  }, [getLearnedSamplesCount]);

  // Pass audio data to parent component via useEffect to avoid side effects during render
  useEffect(() => {
    if (onAudioData && isRecording) {
      onAudioData(audioLevel);
    }
  }, [audioLevel, isRecording, onAudioData]);

  // Detect when any chord is detected and call callback
  useEffect(() => {
    if (disabled) return; // Don't advance when paused
    
    const hasDetectedChord = detectedChord && detectedChord.possibleChords.length > 0;
    
    // Trigger progression callback only on first detection (rising edge)
    if (hasDetectedChord && !prevDetectedRef.current && onChordDetected) {
      onChordDetected(); // Always advance when any chord is detected in microphone mode
    }
    
    prevDetectedRef.current = hasDetectedChord || false;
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

  // Reset detection state when recording starts/stops
  useEffect(() => {
    if (isRecording) {
      prevDetectedRef.current = false; // Reset detection state
    }
  }, [isRecording]);

  // Auto-request permission and start passive listening when microphone mode is selected
  useEffect(() => {
    if (useMicrophoneMode && !hasPermission && !permissionDenied) {
      console.log('Auto-requesting microphone permission for microphone mode...');
      requestPermission();
    } else if (useMicrophoneMode && hasPermission && !isListening && !isRecording && !autoStart && !disabled) {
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
        <CardTitle className="text-sm flex items-center gap-2">
          <Volume2 className="w-4 h-4" />
          Guitar Microphone
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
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
              Microphone access denied. Please enable microphone access in your browser settings.
            </AlertDescription>
          </Alert>
        )}

        {/* Permission Request */}
        {!hasPermission && !permissionDenied && (
          <div className="flex justify-center">
            <Button
              onClick={requestPermission}
              variant="default"
              size="sm"
              className="min-w-[150px]"
              data-testid="button-request-permission"
            >
              <Mic className="w-4 h-4" />
              Allow Microphone
            </Button>
          </div>
        )}

        {/* Device Selection - Show when has permission */}
        {hasPermission && availableDevices.length > 1 && (
          <div className="space-y-2">
            <label className="text-xs font-medium" data-testid="label-device-selection">
              Select microphone:
            </label>
            <Select
              value={selectedDeviceId || undefined}
              onValueChange={selectDevice}
              disabled={isRecording && !disabled}
            >
              <SelectTrigger data-testid="select-microphone-device">
                <SelectValue placeholder="Select microphone" />
              </SelectTrigger>
              <SelectContent>
                {availableDevices.map((device) => (
                  <SelectItem 
                    key={device.deviceId} 
                    value={device.deviceId}
                    data-testid={`option-device-${device.deviceId}`}
                  >
                    {device.label || `Microphone ${device.deviceId.slice(0, 8)}...`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Sensitivity Slider - Show when has permission */}
        {hasPermission && (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-medium" data-testid="label-sensitivity">
                Sensitivity:
              </span>
              <span 
                className="text-xs font-mono" 
                data-testid={`text-sensitivity-${sensitivity[0]}`}
              >
                {sensitivity[0]}%
              </span>
            </div>
            <Slider
              value={sensitivity}
              onValueChange={setSensitivity}
              max={50}
              min={1}
              step={1}
              className="w-full"
              data-testid="slider-sensitivity"
            />
            <div className="text-xs text-muted-foreground text-center">
              Higher values = less sensitive to quiet sounds
            </div>
          </div>
        )}

        {/* Guitar Learning Mode - Show when has permission */}
        {hasPermission && (
          <div className="space-y-2 p-3 bg-secondary/50 rounded-lg border">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium">
                🎸 Guitar Learning
              </span>
              {learnedSamples > 0 && (
                <span className="text-xs text-muted-foreground">
                  {learnedSamples} samples
                </span>
              )}
            </div>
            <button
              onClick={() => {
                if (setLearningMode) {
                  setLearningMode(!hookLearningMode);
                }
              }}
              className={`w-full px-3 py-2 text-xs rounded-md transition-colors ${
                hookLearningMode
                  ? 'bg-green-600 hover:bg-green-700 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
              data-testid="button-learn-guitar"
            >
              {hookLearningMode ? '⏹️ Stop Learning' : '🔍 Learn Your Guitar'}
            </button>
            <div className="text-xs text-muted-foreground text-center">
              {hookLearningMode 
                ? 'Play different chords/strings. System is learning your guitar sound.'
                : 'Train the system to recognize your specific guitar sound'
              }
            </div>
          </div>
        )}

        {/* Audio Level Indicator - Show when has permission */}
        {hasPermission && (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground" data-testid="text-audio-level-label">
                Audio Level:
              </span>
              <span 
                className="text-xs font-mono" 
                data-testid={`text-audio-level-${Math.round(audioLevel * 100)}`}
              >
                {Math.round(audioLevel * 100)}%
              </span>
            </div>
            <Progress 
              value={audioLevel * 100} 
              className="w-full h-1" 
              data-testid="progress-audio-level"
            />
            {!isRecording && (
              <div className="text-xs text-muted-foreground text-center">
                Press "Start Practice" to begin recording
              </div>
            )}
          </div>
        )}

        {/* Status Indicator */}
        <div className="text-center">
          <div className={`inline-flex items-center gap-2 px-2 py-1 rounded-full text-xs font-medium ${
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
                ? "Recording..." 
                : hasPermission 
                  ? "Ready" 
                  : "Permission Required"}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}