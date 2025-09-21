import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Play, Pause, RotateCcw } from "lucide-react";

interface PracticeControlsProps {
  isPlaying: boolean;
  intervalSeconds: number;
  onPlay: () => void;
  onPause: () => void;
  onReset: () => void;
  onIntervalChange: (value: number) => void;
  showIntervalControls?: boolean;
}

export default function PracticeControls({
  isPlaying,
  intervalSeconds,
  onPlay,
  onPause,
  onReset,
  onIntervalChange,
  showIntervalControls = true
}: PracticeControlsProps) {
  return (
    <Card className="p-6 space-y-6">
      <div className="flex justify-center gap-4">
        <Button
          size="lg"
          onClick={isPlaying ? onPause : onPlay}
          className="px-8 py-4 text-lg"
          data-testid={isPlaying ? "button-pause" : "button-play"}
        >
          {isPlaying ? (
            <>
              <Pause className="w-5 h-5 mr-2" />
              Pause
            </>
          ) : (
            <>
              <Play className="w-5 h-5 mr-2" />
              Start Practice
            </>
          )}
        </Button>
        
        <Button
          variant="outline"
          size="lg"
          onClick={onReset}
          className="px-6 py-4"
          data-testid="button-reset"
        >
          <RotateCcw className="w-5 h-5 mr-2" />
          Reset
        </Button>
      </div>

      {showIntervalControls && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-sm font-medium" data-testid="text-interval-label">
              Interval: {intervalSeconds} seconds
            </label>
          </div>
          <Slider
            value={[intervalSeconds]}
            onValueChange={(value) => onIntervalChange(value[0])}
            max={20}
            min={1}
            step={0.5}
            className="w-full"
            data-testid="slider-interval"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>1s</span>
            <span>20s</span>
          </div>
        </div>
      )}
    </Card>
  );
}