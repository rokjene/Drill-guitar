import ChordDisplay from '../ChordDisplay';

export default function ChordDisplayExample() {
  return (
    <div className="space-y-8">
      <ChordDisplay 
        chord={{ tone: "A", chordType: "7dur (6)" }} 
        isPlaying={true} 
      />
    </div>
  );
}