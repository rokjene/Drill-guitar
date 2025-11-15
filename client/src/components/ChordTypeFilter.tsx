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
  noteSearchMode: boolean;
  onToggleNoteSearch: () => void;
}

export default function ChordTypeFilter({ 
  selectedChordTypes, 
  onToggleChordType,
  customEnabled,
  customChords,
  onToggleCustom,
  onCustomChordsChange,
  noteSearchMode,
  onToggleNoteSearch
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
            disabled={noteSearchMode}
            className={`text-sm text-primary hover:underline ${noteSearchMode ? 'opacity-50 cursor-not-allowed' : ''}`}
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
              disabled={noteSearchMode}
              data-testid="switch-custom-chords"
            />
            <Label htmlFor="custom-chords" className={`cursor-pointer font-semibold text-lg ${noteSearchMode ? 'opacity-50' : ''}`}>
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
            const description = getChordDescription(chordType);
            
            return (
              <div key={chordType} className="flex items-center space-x-3">
                <Switch
                  id={chordType}
                  checked={isSelected}
                  onCheckedChange={() => onToggleChordType(chordType)}
                  disabled={noteSearchMode}
                  data-testid={`switch-chord-${chordType.replace(/[^a-zA-Z0-9]/g, '-')}`}
                />
                <Label htmlFor={chordType} className={`flex-1 cursor-pointer ${noteSearchMode ? 'opacity-50' : ''}`}>
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-semibold">{description.label}</span>
                    <span className="text-sm text-muted-foreground">{description.location}</span>
                  </div>
                </Label>
              </div>
            );
          })}
        </div>
        
        {/* Note Search Mode Section - at the end */}
        <div className="pt-4 border-t-2 border-border">
          <div className="flex items-center space-x-3">
            <Switch
              id="note-search-mode"
              checked={noteSearchMode}
              onCheckedChange={onToggleNoteSearch}
              data-testid="switch-note-search"
            />
            <Label htmlFor="note-search-mode" className="cursor-pointer font-semibold text-lg">
              Iskanje tonov
            </Label>
          </div>
          <p className="text-sm text-muted-foreground mt-2">
            Naključna kombinacija tona in strune (A-G# na 1.-6. struni)
          </p>
        </div>
        
        <div className="text-sm text-muted-foreground">
          <span data-testid="text-selected-count">
            {noteSearchMode 
              ? "Note search mode: 72 combinations (12 notes × 6 strings)" 
              : `${selectedChordTypes.length} barre chord types${customEnabled ? " + Custom chords" : ""} selected`
            }
          </span>
        </div>
      </div>
    </Card>
  );
}