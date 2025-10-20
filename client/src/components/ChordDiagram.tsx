import { ChordDiagram as ChordDiagramType, Chord } from "@shared/schema";

interface ChordDiagramProps {
  diagram: ChordDiagramType;
  chord: Chord;
  className?: string;
}

export default function ChordDiagram({ diagram, chord, className = "" }: ChordDiagramProps) {
  const { frets, fingers, barrePosition } = diagram;
  
  // Check if this is a 5th string chord (only barre chords have this info)
  const isFifthStringChord = chord.type === 'barre' && chord.chordType.includes("(5)");
  
  // Izračunaj višino grifa - upoštej tudi barre pozicijo
  const positiveFrets = frets.filter(f => f > 0);
  
  // Zaščita za prazen positiveFrets array
  let maxFret, minPositiveFret;
  if (positiveFrets.length > 0) {
    maxFret = Math.max(...positiveFrets);
    minPositiveFret = Math.min(...positiveFrets);
  } else if (barrePosition !== undefined && barrePosition > 0) {
    // Če ni pozitivnih fret-ov, ampak je barre, uporabi barre pozicijo
    maxFret = minPositiveFret = barrePosition;
  } else {
    // Privzeto za odprte akorde
    maxFret = minPositiveFret = 1;
  }
  
  // Vključi barre pozicijo v izračun
  const minFret = barrePosition !== undefined && barrePosition > 0 
    ? Math.min(minPositiveFret, barrePosition)
    : minPositiveFret;
  const maxDisplayFret = barrePosition !== undefined && barrePosition > 0
    ? Math.max(maxFret, barrePosition)
    : maxFret;
    
  const displayFrets = Math.max(4, maxDisplayFret - minFret + 1);
  const startFret = minFret > 1 ? minFret : 1;
  
  // Velikosti
  const stringSpacing = 20;
  const fretSpacing = 25;
  const width = 6 * stringSpacing;
  const height = displayFrets * fretSpacing + 40;
  
  return (
    <div className={`inline-block ${className}`} data-testid="chord-diagram">
      <svg 
        width={width + 40} 
        height={height + 60}
        className="select-none"
        viewBox={`0 0 ${width + 40} ${height + 60}`}
      >
        {/* Ozadje */}
        <rect width="100%" height="100%" fill="transparent" />
        
        {/* Strune (vertikalne črte) */}
        {Array.from({ length: 6 }, (_, i) => (
          <line
            key={`string-${i}`}
            x1={20 + i * stringSpacing}
            y1={20}
            x2={20 + i * stringSpacing}
            y2={20 + displayFrets * fretSpacing}
            stroke="currentColor"
            strokeWidth="1"
            className="text-foreground"
          />
        ))}
        
        {/* Prečke (horizontalne črte) */}
        {Array.from({ length: displayFrets + 1 }, (_, i) => (
          <line
            key={`fret-${i}`}
            x1={20}
            y1={20 + i * fretSpacing}
            x2={20 + 5 * stringSpacing}
            y2={20 + i * fretSpacing}
            stroke="currentColor"
            strokeWidth={i === 0 ? "3" : "1"}
            className="text-foreground"
          />
        ))}
        
        {/* Oznaka prečke */}
        {startFret > 1 && (
          <text
            x={10}
            y={20 + fretSpacing / 2}
            textAnchor="middle"
            className="text-xs fill-current text-muted-foreground"
          >
            {startFret}
          </text>
        )}
        
        {/* Barre črtice (če obstajajo) */}
        {barrePosition !== undefined && barrePosition >= startFret && barrePosition < startFret + displayFrets && (
          <rect
            x={isFifthStringChord ? 20 + stringSpacing : 20}
            y={20 + (barrePosition - startFret + 0.5) * fretSpacing - 3}
            width={isFifthStringChord ? 4 * stringSpacing : 5 * stringSpacing}
            height={6}
            rx={3}
            fill="currentColor"
            className="text-foreground opacity-70"
          />
        )}
        
        {/* Pozicije prstov */}
        {frets.map((fret, stringIndex) => {
          if (fret === -1) {
            // X za strune, ki se ne igrajo
            return (
              <g key={`finger-${stringIndex}`}>
                <line
                  x1={20 + stringIndex * stringSpacing - 4}
                  y1={8}
                  x2={20 + stringIndex * stringSpacing + 4}
                  y2={16}
                  stroke="currentColor"
                  strokeWidth="2"
                  className="text-destructive"
                />
                <line
                  x1={20 + stringIndex * stringSpacing + 4}
                  y1={8}
                  x2={20 + stringIndex * stringSpacing - 4}
                  y2={16}
                  stroke="currentColor"
                  strokeWidth="2"
                  className="text-destructive"
                />
              </g>
            );
          } else if (fret === 0) {
            // Odprta string (O)
            return (
              <circle
                key={`finger-${stringIndex}`}
                cx={20 + stringIndex * stringSpacing}
                cy={12}
                r={6}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-foreground"
              />
            );
          } else if (fret >= startFret && fret < startFret + displayFrets) {
            const fretPosition = fret - startFret;
            const fingerNumber = fingers[stringIndex];
            
            // Če je na barre poziciji, prikaži finger number z belo barvo na temni barre črtici
            if (barrePosition !== undefined && fret === barrePosition) {
              return fingerNumber ? (
                <text
                  key={`finger-${stringIndex}`}
                  x={20 + stringIndex * stringSpacing}
                  y={20 + (fretPosition + 0.5) * fretSpacing + 1}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="text-xs font-bold"
                  fill="white"
                  style={{ fontSize: '12px', fontWeight: 'bold' }}
                >
                  {fingerNumber}
                </text>
              ) : null;
            }
            
            return (
              <g key={`finger-${stringIndex}`}>
                <circle
                  cx={20 + stringIndex * stringSpacing}
                  cy={20 + (fretPosition + 0.5) * fretSpacing}
                  r={8}
                  fill="currentColor"
                  className="text-foreground"
                />
                {fingerNumber && (
                  <text
                    x={20 + stringIndex * stringSpacing}
                    y={20 + (fretPosition + 0.5) * fretSpacing + 1}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="text-xs font-bold fill-current text-background"
                  >
                    {fingerNumber}
                  </text>
                )}
              </g>
            );
          }
          return null;
        })}
        
        {/* Imena strun */}
        {["E", "A", "D", "G", "B", "E"].map((note, i) => (
          <text
            key={`note-${i}`}
            x={20 + i * stringSpacing}
            y={height + 50}
            textAnchor="middle"
            className="text-xs fill-current text-muted-foreground"
          >
            {note}
          </text>
        ))}
      </svg>
    </div>
  );
}