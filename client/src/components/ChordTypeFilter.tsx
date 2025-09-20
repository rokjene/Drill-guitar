import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CHORD_TYPES, type ChordType } from "@shared/schema";

interface ChordTypeFilterProps {
  selectedChordTypes: ChordType[];
  onToggleChordType: (chordType: ChordType) => void;
}

export default function ChordTypeFilter({ selectedChordTypes, onToggleChordType }: ChordTypeFilterProps) {
  const getChordDescription = (chordType: ChordType) => {
    const descriptions: Record<ChordType, string> = {
      "dur (6)": "Barre major 6th string",
      "mol (6)": "Barre minor 6th string", 
      "dur (5)": "Barre major 5th string",
      "mol (5)": "Barre minor 5th string",
      "7dur (6)": "Dominant 7th 6th string",
      "7mol (6)": "Minor 7th 6th string",
      "7maj (6)": "Major 7th 6th string",
      "7dur (5)": "Dominant 7th 5th string",
      "7mol (5)": "Minor 7th 5th string",
      "7maj (5)": "Major 7th 5th string"
    };
    return descriptions[chordType];
  };

  const isAllSelected = selectedChordTypes.length === CHORD_TYPES.length;
  const isNoneSelected = selectedChordTypes.length === 0;

  const toggleAll = () => {
    if (isAllSelected) {
      // Deselect all except the first one (we need at least one)
      CHORD_TYPES.slice(1).forEach(chordType => {
        if (selectedChordTypes.includes(chordType)) {
          onToggleChordType(chordType);
        }
      });
    } else {
      // Select all
      CHORD_TYPES.forEach(chordType => {
        if (!selectedChordTypes.includes(chordType)) {
          onToggleChordType(chordType);
        }
      });
    }
  };

  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-lg" data-testid="text-filter-title">
            Chord Types
          </h3>
          <button
            onClick={toggleAll}
            className="text-sm text-primary hover:underline"
            data-testid="button-toggle-all"
          >
            {isAllSelected ? "Deselect All" : "Select All"}
          </button>
        </div>
        
        <div className="space-y-3">
          {CHORD_TYPES.map((chordType) => {
            const isSelected = selectedChordTypes.includes(chordType);
            const isDisabled = isSelected && selectedChordTypes.length === 1; // Can't deselect the last one
            
            return (
              <div key={chordType} className="flex items-center space-x-3">
                <Switch
                  id={chordType}
                  checked={isSelected}
                  onCheckedChange={() => !isDisabled && onToggleChordType(chordType)}
                  disabled={isDisabled}
                  data-testid={`switch-chord-${chordType.replace(/[^a-zA-Z0-9]/g, '-')}`}
                />
                <Label htmlFor={chordType} className="flex-1 cursor-pointer">
                  <div className="font-medium">{chordType}</div>
                  <div className="text-sm text-muted-foreground">
                    {getChordDescription(chordType)}
                  </div>
                </Label>
              </div>
            );
          })}
        </div>
        
        <div className="text-sm text-muted-foreground">
          <span data-testid="text-selected-count">
            {selectedChordTypes.length} of {CHORD_TYPES.length} chord types selected
          </span>
        </div>
      </div>
    </Card>
  );
}