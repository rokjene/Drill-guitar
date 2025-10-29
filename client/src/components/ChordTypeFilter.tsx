import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { CHORD_TYPES, type ChordType, parseCustomChords } from "@shared/schema";

interface ChordTypeFilterProps {
  selectedChordTypes: ChordType[];
  onToggleChordType: (chordType: ChordType) => void;
  customEnabled: boolean;
  customChords: string;
  onToggleCustom: () => void;
  onCustomChordsChange: (value: string) => void;
}

export default function ChordTypeFilter({ 
  selectedChordTypes, 
  onToggleChordType,
  customEnabled,
  customChords,
  onToggleCustom,
  onCustomChordsChange
}: ChordTypeFilterProps) {
  const getChordDescription = (chordType: ChordType) => {
    const descriptions: Record<ChordType, { label: string; location: string }> = {
      "dur (6)": { label: "Major", location: "Barre on 6th string" },
      "mol (6)": { label: "Minor", location: "Barre on 6th string" }, 
      "dur (5)": { label: "Major", location: "Barre on 5th string" },
      "mol (5)": { label: "Minor", location: "Barre on 5th string" },
      "7dur (6)": { label: "7", location: "Barre on 6th string" },
      "7mol (6)": { label: "m7", location: "Barre on 6th string" },
      "7maj (6)": { label: "7maj", location: "Barre on 6th string" },
      "7dur (5)": { label: "7", location: "Barre on 5th string" },
      "7mol (5)": { label: "m7", location: "Barre on 5th string" },
      "7maj (5)": { label: "7maj", location: "Barre on 5th string" }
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
        
        {/* Custom Chords Section - moved to top */}
        <div className="pb-4 border-b-2 border-border">
          <div className="flex items-center space-x-3 mb-3">
            <Switch
              id="custom-chords"
              checked={customEnabled}
              onCheckedChange={onToggleCustom}
              data-testid="switch-custom-chords"
            />
            <Label htmlFor="custom-chords" className="cursor-pointer font-semibold text-lg">
              Custom Chords
            </Label>
          </div>
          
          {customEnabled && (
            <div className="space-y-2">
              <Label htmlFor="custom-chords-input" className="text-sm text-muted-foreground">
                Enter chord names separated by commas or semicolons:
              </Label>
              <Input
                id="custom-chords-input"
                value={customChords}
                onChange={(e) => onCustomChordsChange(e.target.value)}
                placeholder="E7, G7, A7, Asus4, Dsus2..."
                className="font-mono text-sm"
                data-testid="input-custom-chords"
              />
            </div>
          )}
        </div>
        
        <div className="space-y-3">
          {CHORD_TYPES.map((chordType) => {
            const isSelected = selectedChordTypes.includes(chordType);
            
            // Check if there are actual custom chords available
            const hasCustomChords = customEnabled && parseCustomChords(customChords).length > 0;
            
            // Can't deselect the last barre chord unless we have custom chords
            const isDisabled = isSelected && selectedChordTypes.length === 1 && !hasCustomChords;
            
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
                  <div className="flex items-center gap-3">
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
            {selectedChordTypes.length} barre chord types{customEnabled ? " + Custom chords" : ""} selected
          </span>
        </div>
      </div>
    </Card>
  );
}