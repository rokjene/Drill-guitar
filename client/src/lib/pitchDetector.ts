// Pitch detection using autocorrelation algorithm
export class PitchDetector {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private microphone: MediaStreamAudioSourceNode | null = null;
  private mediaStream: MediaStream | null = null;
  private bufferLength: number = 0;
  private buffer: Float32Array | null = null;

  async initialize(): Promise<void> {
    try {
      this.audioContext = new AudioContext();
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 4096;
      this.bufferLength = this.analyser.fftSize;
      this.buffer = new Float32Array(this.bufferLength);

      this.mediaStream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        } 
      });
      
      this.microphone = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.microphone.connect(this.analyser);
    } catch (error) {
      console.error('Failed to initialize pitch detector:', error);
      throw error;
    }
  }

  detectPitch(): number | null {
    if (!this.analyser || !this.buffer) return null;

    this.analyser.getFloatTimeDomainData(this.buffer);

    // Autocorrelation algorithm
    const autocorrelation = this.autoCorrelate(this.buffer, this.audioContext!.sampleRate);
    
    return autocorrelation > 0 ? autocorrelation : null;
  }

  private autoCorrelate(buffer: Float32Array, sampleRate: number): number {
    // Find the RMS (root mean square) to detect if there's enough signal
    let rms = 0;
    for (let i = 0; i < buffer.length; i++) {
      rms += buffer[i] * buffer[i];
    }
    rms = Math.sqrt(rms / buffer.length);
    
    // If signal is too weak, return -1
    if (rms < 0.01) return -1;

    // Autocorrelation
    let maxCorrelation = 0;
    let maxOffset = -1;
    const minOffset = Math.floor(sampleRate / 1000); // ~1000 Hz max
    const maxOffsetValue = Math.floor(sampleRate / 50); // ~50 Hz min

    for (let offset = minOffset; offset < maxOffsetValue; offset++) {
      let correlation = 0;

      for (let i = 0; i < buffer.length - offset; i++) {
        correlation += Math.abs(buffer[i] - buffer[i + offset]);
      }

      correlation = 1 - correlation / (buffer.length - offset);

      if (correlation > maxCorrelation) {
        maxCorrelation = correlation;
        maxOffset = offset;
      }
    }

    // Require strong correlation
    if (maxCorrelation < 0.8) return -1;

    return sampleRate / maxOffset;
  }

  stop(): void {
    if (this.microphone) {
      this.microphone.disconnect();
      this.microphone = null;
    }
    
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }
    
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    
    this.analyser = null;
    this.buffer = null;
  }
}

// Standard guitar tuning frequencies (Hz)
export const GUITAR_STRINGS = [
  { name: 'E', note: 'E2', frequency: 82.41 },
  { name: 'A', note: 'A2', frequency: 110.00 },
  { name: 'D', note: 'D3', frequency: 146.83 },
  { name: 'G', note: 'G3', frequency: 196.00 },
  { name: 'B', note: 'B3', frequency: 246.94 },
  { name: 'E', note: 'E4', frequency: 329.63 }
];

// Helper to find closest string and how far off it is
export function findClosestString(frequency: number) {
  let closestString = GUITAR_STRINGS[0];
  let minDifference = Math.abs(frequency - closestString.frequency);

  for (const string of GUITAR_STRINGS) {
    const difference = Math.abs(frequency - string.frequency);
    if (difference < minDifference) {
      minDifference = difference;
      closestString = string;
    }
  }

  // Calculate cents off (100 cents = 1 semitone)
  const centsOff = 1200 * Math.log2(frequency / closestString.frequency);

  return {
    string: closestString,
    centsOff: Math.round(centsOff),
    inTune: Math.abs(centsOff) < 5 // Within 5 cents is considered in tune
  };
}
