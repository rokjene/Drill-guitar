import ChordDisplay from '../ChordDisplay';

export default function ChordDisplayExample() {
  return (
    <div className="space-y-8">
      <ChordDisplay 
        chord={{ tone: "F", chordType: "7mol (6)" }} 
        isPlaying={true} 
      />
    </div>
  );
}