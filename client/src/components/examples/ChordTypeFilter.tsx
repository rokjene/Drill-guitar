import ChordTypeFilter from '../ChordTypeFilter';
import { CHORD_TYPES } from '@shared/schema';

export default function ChordTypeFilterExample() {
  return (
    <ChordTypeFilter
      selectedChordTypes={[CHORD_TYPES[0], CHORD_TYPES[2], CHORD_TYPES[4]]}
      onToggleChordType={(chordType) => console.log('Toggled chord type:', chordType)}
    />
  );
}