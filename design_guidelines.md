# Guitar Barre Chord Practice App - Design Guidelines

## Design Approach
**Reference-Based Approach** - Drawing inspiration from music education apps like Simply Piano and Yousician, combined with practice tool aesthetics from apps like Metronome Beats. The design emphasizes clarity, focus, and musical energy while maintaining simplicity for distraction-free practice.

## Core Design Elements

### Color Palette
**Primary Colors:**
- Deep Musical Purple: 270 40% 25% (dark mode primary)
- Warm Guitar Wood: 30 35% 85% (light mode primary)
- Practice Green: 140 60% 45% (active/playing state)

**Accent Colors:**
- Chord Orange: 25 85% 60% (chord type indicators)
- Neutral Grays: 220 15% 20% to 220 15% 95% (text and backgrounds)

**Background Treatments:**
Subtle musical-themed gradients from deep purple to charcoal in dark mode, cream to light wood tones in light mode. Consider gentle diagonal patterns reminiscent of guitar fretboards.

### Typography
- **Primary Font:** Inter (Google Fonts) - clean, readable for chord names
- **Display Font:** Poppins (Google Fonts) - bold headings and chord displays
- **Chord Display:** 3rem+ size for maximum readability during practice
- **UI Text:** 1rem base size with clear hierarchy

### Layout System
**Spacing Primitives:** Tailwind units of 4, 6, 8, and 12
- Base spacing: p-4, m-4 for standard elements
- Section spacing: py-8, my-12 for vertical rhythm
- Generous whitespace around chord display: p-12

### Component Library

**Core Components:**
- Large centered chord display card with rounded corners and subtle shadow
- Circular practice timer with visual countdown
- Toggle switches for chord type filtering (guitar pick styling)
- Start/pause button (large, prominent) with musical play/pause icons
- Statistics panel with practice metrics
- Settings panel for timer intervals and chord selection

**Navigation:**
Simple top bar with app title and settings icon - minimal to avoid practice distraction

**Forms:**
Clean toggles and sliders with musical accent colors, rounded inputs consistent with card styling

**Data Displays:**
Clean typography-focused panels for statistics, chord progression history

### Visual Treatment
- **Cards:** Subtle elevation with soft shadows, rounded corners (rounded-lg)
- **Interactive Elements:** Gentle scale transforms on interaction
- **Status Indicators:** Color-coded chord types (major=blue, minor=orange, 7th=purple)
- **Focus State:** Clear chord display dominates center screen during practice

### Animations
**Minimal and Purposeful:**
- Subtle fade transitions between chords (300ms)
- Gentle pulse effect on active practice timer
- Smooth toggle states for controls
- No distracting movements during practice sessions

## Key Design Principles
1. **Practice-First:** Large, clear chord display dominates the interface
2. **Distraction-Free:** Minimal UI elements during active practice
3. **Musical Identity:** Warm colors and guitar-inspired visual elements
4. **Accessibility:** High contrast ratios and clear typography for quick reading
5. **Progressive Enhancement:** Works without complex interactions, enhanced with smooth animations

The design should feel like a professional music education tool while maintaining the simplicity and focus of your original Python script.