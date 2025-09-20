import PracticeControls from '../PracticeControls';

export default function PracticeControlsExample() {
  return (
    <PracticeControls
      isPlaying={false}
      intervalSeconds={3}
      onPlay={() => console.log('Play clicked')}
      onPause={() => console.log('Pause clicked')}
      onReset={() => console.log('Reset clicked')}
      onIntervalChange={(value) => console.log('Interval changed to:', value)}
    />
  );
}