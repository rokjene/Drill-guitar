import { useEffect } from "react";
import { Mic, MicOff, AlertTriangle, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useMicrophone } from "@/hooks/useMicrophone";

interface MicrophoneControlsProps {
  onAudioData?: (audioLevel: number) => void;
  disabled?: boolean;
}

export default function MicrophoneControls({ onAudioData, disabled = false }: MicrophoneControlsProps) {
  const {
    isRecording,
    hasPermission,
    permissionDenied,
    audioLevel,
    error,
    startRecording,
    stopRecording,
    requestPermission
  } = useMicrophone();

  // Pass audio data to parent component via useEffect to avoid side effects during render
  useEffect(() => {
    if (onAudioData && isRecording) {
      onAudioData(audioLevel);
    }
  }, [audioLevel, isRecording, onAudioData]);

  const handleToggleRecording = async () => {
    if (isRecording) {
      stopRecording();
    } else {
      await startRecording();
    }
  };

  const getRecordingButtonText = () => {
    if (isRecording) return "Ustavi snemanje";
    if (!hasPermission && !permissionDenied) return "Dovoli mikrofon";
    return "Začni snemanje";
  };

  const getRecordingButtonIcon = () => {
    if (isRecording) return <MicOff className="w-4 h-4" />;
    return <Mic className="w-4 h-4" />;
  };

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

        {/* Recording Button */}
        <div className="flex justify-center">
          <Button
            onClick={!hasPermission && !isRecording ? requestPermission : handleToggleRecording}
            disabled={(disabled && !isRecording) || (permissionDenied && !isRecording)}
            variant={isRecording ? "destructive" : "default"}
            size="lg"
            className="min-w-[200px]"
            data-testid={`button-${isRecording ? 'stop' : 'start'}-recording`}
          >
            {getRecordingButtonIcon()}
            {getRecordingButtonText()}
          </Button>
        </div>

        {/* Audio Level Indicator */}
        {isRecording && (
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
        {!isRecording && hasPermission && (
          <div className="text-sm text-muted-foreground text-center">
            Pritisni "Začni snemanje" in igraj kitaro. Aplikacija bo prepoznala akorde.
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