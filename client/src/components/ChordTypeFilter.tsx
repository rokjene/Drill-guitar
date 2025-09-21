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
    const descriptions: Record<ChordType, { label: string; location: string }> = {
      "dur (6)": { label: "Major", location: "on 6th string" },
      "mol (6)": { label: "Minor", location: "on 6th string" }, 
      "dur (5)": { label: "Major", location: "on 5th string" },
      "mol (5)": { label: "Minor", location: "on 5th string" },
      "7dur (6)": { label: "7", location: "on 6th string" },
      "7mol (6)": { label: "m7", location: "on 6th string" },
      "7maj (6)": { label: "7maj", location: "on 6th string" },
      "7dur (5)": { label: "7", location: "on 5th string" },
      "7mol (5)": { label: "m7", location: "on 5th string" },
      "7maj (5)": { label: "7maj", location: "on 5th string" }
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
            
            const description = getChordDescription(chordType);
            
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
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-semibold">{description.label}</span>
                    <span className="text-sm text-muted-foreground">{description.location}</span>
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