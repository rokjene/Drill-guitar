import { useState, useEffect, useCallback, useRef } from "react";
import { detectChord, type ChordDetectionResult } from "@/utils/chordDetection";

export interface MicrophoneState {
  isRecording: boolean;
  isListening: boolean; // For passive audio level monitoring
  hasPermission: boolean;
  permissionDenied: boolean;
  audioLevel: number;
  error: string | null;
  detectedChord: ChordDetectionResult | null;
  availableDevices: MediaDeviceInfo[];
  selectedDeviceId: string | null;
}

export interface MicrophoneControls {
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  requestPermission: () => Promise<boolean>;
  enumerateDevices: () => Promise<void>;
  selectDevice: (deviceId: string) => void;
  startPassiveListening: () => Promise<void>;
  stopPassiveListening: () => void;
  setSensitivity: (value: number) => void;
  setLearningMode: (enabled: boolean) => void;
  getLearnedSamplesCount: () => number;
  isLearningMode: boolean;
}

export function useMicrophone(): MicrophoneState & MicrophoneControls {
  const [isRecording, setIsRecording] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [detectedChord, setDetectedChord] = useState<ChordDetectionResult | null>(null);
  const [availableDevices, setAvailableDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const passiveStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const passiveContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const passiveAnalyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const passiveAnimationFrameRef = useRef<number | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);
  const passiveDataArrayRef = useRef<Uint8Array | null>(null);
  const lastUpdateTimeRef = useRef<number>(0);
  const passiveLastUpdateTimeRef = useRef<number>(0);
  
  // Advanced guitar attack detection
  const previousRmsRef = useRef<number>(0);
  const rmsHistoryRef = useRef<number[]>([]);
  const lastAttackTimeRef = useRef<number>(0);
  const lastAttackDetectionTimeRef = useRef<number>(0);
  const frequencyBinsRef = useRef<Uint8Array | null>(null);
  const peakHistoryRef = useRef<number[]>([]);
  const silenceThresholdRef = useRef<number>(0.005);
  const lastSilenceTimeRef = useRef<number>(0);
  const sensitivityThresholdRef = useRef<number>(0.10); // Default 10%
  const [isLearningMode, setIsLearningMode] = useState(false);
  const guitarSamplesRef = useRef<Array<{bass: number, mid: number, high: number, spectralCentroid: number}>>([]);

  // Check for microphone permission on mount
  useEffect(() => {
    checkPermission();
  }, []);

  const checkPermission = async () => {
    try {
      const permissionStatus = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      setHasPermission(permissionStatus.state === 'granted');
      setPermissionDenied(permissionStatus.state === 'denied');
      
      permissionStatus.addEventListener('change', () => {
        setHasPermission(permissionStatus.state === 'granted');
        setPermissionDenied(permissionStatus.state === 'denied');
      });
    } catch (error) {
      console.warn('Permission API not supported');
    }
  };

  const enumerateDevices = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputDevices = devices.filter(device => device.kind === 'audioinput');
      setAvailableDevices(audioInputDevices);
      console.log('Available microphones:', audioInputDevices);
      
      // If no device selected and devices available, select the first one
      if (!selectedDeviceId && audioInputDevices.length > 0) {
        setSelectedDeviceId(audioInputDevices[0].deviceId);
      }
    } catch (error) {
      console.error('Error enumerating devices:', error);
      setError('Cannot list audio devices');
    }
  }, [selectedDeviceId]);

  const selectDevice = useCallback((deviceId: string) => {
    setSelectedDeviceId(prev => {
      if (prev === deviceId) return prev; // Ignore redundant selections
      console.log('Selected microphone device:', deviceId);
      return deviceId;
    });
  }, []);

  const setSensitivity = useCallback((value: number) => {
    sensitivityThresholdRef.current = value;
    console.log('Sensitivity threshold set to:', Math.round(value * 100) + '%');
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const audioConstraints: MediaStreamConstraints = {
        audio: selectedDeviceId ? {
          deviceId: { exact: selectedDeviceId },
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        } : {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(audioConstraints);
      
      // Stop the stream immediately, we just needed to request permission
      stream.getTracks().forEach(track => track.stop());
      
      setHasPermission(true);
      setPermissionDenied(false);
      setError(null);
      
      // After permission, list available devices
      await enumerateDevices();
      
      return true;
    } catch (error: any) {
      console.error('Error requesting microphone permission:', error);
      setHasPermission(false);
      setPermissionDenied(true);
      
      // More specific error messages
      if (error.name === 'NotFoundError') {
        setError('No microphone found. Please connect a microphone and try again.');
      } else if (error.name === 'NotAllowedError') {
        setError('Microphone access denied. Please allow microphone access in browser settings.');
      } else if (error.name === 'NotReadableError') {
        setError('Microphone is already in use by another application.');
      } else {
        setError(`Microphone error: ${error.message || 'Unknown error'}`);
      }
      return false;
    }
  }, [selectedDeviceId, enumerateDevices]);

  // Analyze frequency spectrum to detect guitar-like sounds vs whistling/voice
  const analyzeGuitarFrequencies = (frequencyData: Uint8Array): {isGuitar: boolean, bass: number, mid: number, high: number, spectralCentroid: number} => {
    if (!frequencyData || frequencyData.length === 0) return {isGuitar: false, bass: 0, mid: 0, high: 0, spectralCentroid: 0};
    
    const sampleRate = 44100; // Assuming 44.1kHz sample rate
    const nyquist = sampleRate / 2;
    const binSize = nyquist / frequencyData.length;
    
    // Guitar frequency ranges (approximate)
    const bassRange = { min: 60, max: 250 };    // Low E (82Hz) to about middle C
    const midRange = { min: 250, max: 1000 };   // Guitar harmonics and mid tones
    const highRange = { min: 1000, max: 4000 }; // Guitar harmonics and brightness
    const whistleRange = { min: 1000, max: 3000 }; // Typical whistling range
    
    // Convert frequency ranges to bin indices
    const getBinIndex = (freq: number) => Math.floor(freq / binSize);
    
    const bassStart = getBinIndex(bassRange.min);
    const bassEnd = getBinIndex(bassRange.max);
    const midStart = getBinIndex(midRange.min);
    const midEnd = getBinIndex(midRange.max);
    const highStart = getBinIndex(highRange.min);
    const highEnd = getBinIndex(highRange.max);
    const whistleStart = getBinIndex(whistleRange.min);
    const whistleEnd = getBinIndex(whistleRange.max);
    
    // Calculate average energy in each range
    let bassEnergy = 0, midEnergy = 0, highEnergy = 0, whistleEnergy = 0;
    let bassCount = 0, midCount = 0, highCount = 0, whistleCount = 0;
    
    for (let i = bassStart; i <= bassEnd && i < frequencyData.length; i++) {
      bassEnergy += frequencyData[i];
      bassCount++;
    }
    
    for (let i = midStart; i <= midEnd && i < frequencyData.length; i++) {
      midEnergy += frequencyData[i];
      midCount++;
    }
    
    for (let i = highStart; i <= highEnd && i < frequencyData.length; i++) {
      highEnergy += frequencyData[i];
      highCount++;
    }
    
    for (let i = whistleStart; i <= whistleEnd && i < frequencyData.length; i++) {
      whistleEnergy += frequencyData[i];
      whistleCount++;
    }
    
    // Calculate averages
    const avgBass = bassCount > 0 ? bassEnergy / bassCount : 0;
    const avgMid = midCount > 0 ? midEnergy / midCount : 0;
    const avgHigh = highCount > 0 ? highEnergy / highCount : 0;
    const avgWhistle = whistleCount > 0 ? whistleEnergy / whistleCount : 0;
    
    // Guitar detection heuristics:
    // 1. Guitars have significant bass content (fundamental frequencies)
    // 2. Balanced mid and high content for harmonics
    // 3. Whistling typically lacks bass and has concentrated high-frequency content
    
    const hasBass = avgBass > 15; // Lowered threshold for quieter guitars
    const hasBalancedMids = avgMid > 10; // Lowered threshold for sensitivity
    const whistleScore = avgWhistle / Math.max(avgBass + avgMid, 1); // Ratio of whistle energy to low/mid
    
    // Calculate spectral centroid (frequency center of mass) to distinguish tonal vs noisy sounds
    let weightedSum = 0;
    let magnitudeSum = 0;
    for (let i = 1; i < frequencyData.length; i++) {
      const frequency = i * binSize;
      const magnitude = frequencyData[i];
      weightedSum += frequency * magnitude;
      magnitudeSum += magnitude;
    }
    const spectralCentroid = magnitudeSum > 0 ? weightedSum / magnitudeSum : 0;
    
    // Smart whistle detection - catch non-guitar sounds but allow strong guitar bass
    const isLikelyWhistle = (
      (avgBass < 80 && (             // Only for weaker bass signals
        whistleScore > 0.5 ||         // High whistle ratio
        (avgWhistle > 15) ||          // Significant whistle energy
        (spectralCentroid > 1500)     // High frequency focus
      )) ||
      (avgWhistle > avgBass * 0.8)    // Whistle dominates over bass
    );
    
    const isLikelyVoice = (
      avgWhistle > 30 && 
      avgBass < 15 && 
      avgMid < 25 && 
      spectralCentroid > 600
    );
    
    // Authoritative guitar detection - strong bass overrides whistle detection
    const isGuitarLike = (
      hasBass && 
      hasBalancedMids && 
      (avgBass > 60 ||                 // Moderate bass = likely guitar (override whistle)
       (!isLikelyWhistle &&            // For weaker signals, check whistle detection
        !isLikelyVoice && 
        spectralCentroid < 3500 &&     // More lenient spectral centroid
        avgBass > avgWhistle * 1.1 &&  // Bass dominates whistle
        avgMid > 15))                  // Good mid harmonics
    );
    
    // Debug logging for learning mode
    if (isLearningMode && (avgBass > 5 || avgMid > 5)) { // Only log when there's meaningful signal in learning mode
      console.log('🎵 Learning mode - Frequency analysis:', {
        bass: avgBass.toFixed(1),
        mid: avgMid.toFixed(1), 
        high: avgHigh.toFixed(1),
        whistle: avgWhistle.toFixed(1),
        spectralCentroid: spectralCentroid.toFixed(1),
        hasBass,
        hasBalancedMids,
        isWhistle: isLikelyWhistle,
        isVoice: isLikelyVoice,
        isGuitar: isGuitarLike
      });
    }
    
    return {
      isGuitar: isGuitarLike,
      bass: avgBass,
      mid: avgMid,
      high: avgHigh,
      spectralCentroid: spectralCentroid
    };
  };

  const updateAudioLevel = useCallback(() => {
    if (!analyserRef.current || !dataArrayRef.current) return;

    const now = performance.now();
    // Higher frequency updates for better attack detection (30fps instead of 15fps)
    if (now - lastUpdateTimeRef.current < 33) { // ~30fps = 1000ms/30 ≈ 33ms
      // Continue animation loop regardless of isRecording state (check stream instead)
      if (mediaStreamRef.current && analyserRef.current) {
        animationFrameRef.current = requestAnimationFrame(updateAudioLevel);
      }
      return;
    }
    lastUpdateTimeRef.current = now;

    // Get both time-domain and frequency data
    analyserRef.current.getByteTimeDomainData(dataArrayRef.current);
    
    // Initialize frequency data array if needed
    if (!frequencyBinsRef.current) {
      frequencyBinsRef.current = new Uint8Array(analyserRef.current.frequencyBinCount);
    }
    analyserRef.current.getByteFrequencyData(frequencyBinsRef.current);
    
    // Calculate RMS (Root Mean Square) from time-domain data
    let sum = 0;
    for (let i = 0; i < dataArrayRef.current.length; i++) {
      const sample = (dataArrayRef.current[i] - 128) / 128; // Convert to [-1, 1]
      sum += sample * sample;
    }
    const rms = Math.sqrt(sum / dataArrayRef.current.length);
    
    // ALWAYS update audio level in UI regardless of sensitivity
    setAudioLevel(rms);
    
    // MINIMUM VOLUME GATE - Check sensitivity BEFORE doing any attack detection
    if (rms < sensitivityThresholdRef.current) {
      // Too quiet for chord detection - skip attack analysis but continue audio level updates
      // Continue animation loop if recording stream is active
      if (mediaStreamRef.current && analyserRef.current) {
        animationFrameRef.current = requestAnimationFrame(updateAudioLevel);
      }
      return; // Exit early, don't do attack detection
    }
    
    // Simplified attack detection with silence tracking
    const previousRms = previousRmsRef.current;
    const rmsIncrease = rms - previousRms;
    
    // Track silence periods - reset when quiet
    if (rms < 0.005) {
      lastSilenceTimeRef.current = now;
    }
    
    const timeSinceSilence = now - lastSilenceTimeRef.current;
    
    // Guitar frequency analysis: Check for guitar-like harmonics FIRST
    const guitarAnalysis = analyzeGuitarFrequencies(frequencyBinsRef.current);
    let isGuitarSound = guitarAnalysis.isGuitar;
    
    // In learning mode, collect guitar samples when user plays loud enough
    if (isLearningMode && rms > 0.05 && guitarAnalysis.isGuitar) {
      const sample = {
        bass: guitarAnalysis.bass,
        mid: guitarAnalysis.mid, 
        high: guitarAnalysis.high,
        spectralCentroid: guitarAnalysis.spectralCentroid
      };
      guitarSamplesRef.current.push(sample);
      
      // Keep only last 20 samples to avoid memory issues
      if (guitarSamplesRef.current.length > 20) {
        guitarSamplesRef.current.shift();
      }
      
      console.log(`🎸 Guitar sample collected! Total: ${guitarSamplesRef.current.length}`, sample);
      console.log(`📊 RMS Level: ${rms.toFixed(3)} (needed >0.05)`);
    }
    
    // Better attack detection: look for sudden jump in RMS level
    const recentAvgRms = rmsHistoryRef.current.length > 0 
      ? rmsHistoryRef.current.reduce((a, b) => a + b, 0) / rmsHistoryRef.current.length 
      : 0;
    
    // Check if enough time has passed since last attack detection
    const timeSinceLastDetection = now - lastAttackDetectionTimeRef.current;
    const minDetectionInterval = 300; // Minimum 300ms between detections

    // GUITAR SOUND: More lenient thresholds
    // NON-GUITAR SOUND: Extremely strict thresholds to block keyboard hits
    const isAttack = isGuitarSound ? (
      // Confirmed guitar sounds - allow through easily
      rms > 0.01 &&                      // Very low threshold for guitar
      rms > recentAvgRms * 1.5 &&        // Small jump needed for guitar
      timeSinceLastDetection > minDetectionInterval
    ) : (
      // Non-guitar sounds (keyboard hits, voice, environment) - BLOCK with extreme thresholds
      rms > 0.25 &&                      // VERY high threshold (25%) for non-guitar
      rms > recentAvgRms * 20 &&         // HUGE jump needed
      timeSinceLastDetection > minDetectionInterval
    );
    
    // Update RMS history for smoothing
    rmsHistoryRef.current.push(rms);
    if (rmsHistoryRef.current.length > 10) {
      rmsHistoryRef.current.shift(); // Keep only last 10 values
    }
    
    // Calculate average RMS over recent history for baseline
    const avgRms = rmsHistoryRef.current.reduce((a, b) => a + b, 0) / rmsHistoryRef.current.length;
    
    // Only detect chords on guitar attacks with minimum interval
    const timeSinceLastAttack = now - lastAttackTimeRef.current;
    const minAttackInterval = 300; // 300ms minimum between attacks for stability
    
    // Debug logging for attack detection - ALWAYS log when RMS is high
    if (rms > 0.01) { // Log all frames with significant audio
      console.log('🔍 Attack Analysis:', {
        isAttack,
        rms: rms.toFixed(3),
        rmsIncrease: rmsIncrease.toFixed(3),
        timeSinceSilence: timeSinceSilence.toFixed(0),
        isGuitarLike: isGuitarSound,
        guitarThreshold: isGuitarSound ? '1%' : '25%',
        sensitivity: sensitivityThresholdRef.current.toFixed(3)
      });
    }
    
    if (isAttack && isGuitarSound && timeSinceLastAttack > minAttackInterval && analyserRef.current) {
      console.log('🎸 Guitar attack detected! Triggering chord detection');
      lastAttackTimeRef.current = now;
      lastAttackDetectionTimeRef.current = now; // Update detection time
      
      try {
        const chordResult = detectChord(analyserRef.current, 0.1); // Lower threshold on confirmed guitar attacks
        console.log('🎵 Detected chord:', chordResult);
        setDetectedChord(chordResult);
      } catch (error) {
        console.warn('Chord detection error:', error);
      }
    } else if (!isGuitarSound && rms > 0.01) {
      // BLOCK ALL non-guitar sounds - no chord detection whatsoever
      if (Math.random() < 0.05) { // Log occasionally to confirm blocking
        console.log('🚫 Non-guitar sound BLOCKED (keyboard hit/voice)');
      }
      // Do not trigger chord detection for non-guitar sounds, but continue normal flow
    } else if (avgRms < 0.01) {
      // Clear detection when sound level drops significantly
      setDetectedChord(null);
    }
    
    previousRmsRef.current = rms;

    // Continue animation loop if recording stream is active
    if (mediaStreamRef.current && analyserRef.current) {
      animationFrameRef.current = requestAnimationFrame(updateAudioLevel);
    }
  }, []); // Empty dependency array for stable animation loop

  const updatePassiveAudioLevel = useCallback(() => {
    if (!passiveAnalyserRef.current || !passiveDataArrayRef.current) {
      return;
    }

    const now = performance.now();
    // Throttle updates to ~15fps for better performance
    if (now - passiveLastUpdateTimeRef.current < 67) { // FIXED: používa passiveLastUpdateTimeRef
      // Continue animation loop regardless of isListening state (check stream instead)
      if (passiveStreamRef.current && passiveAnalyserRef.current) {
        passiveAnimationFrameRef.current = requestAnimationFrame(updatePassiveAudioLevel);
      }
      return;
    }
    passiveLastUpdateTimeRef.current = now; // FIXED: používa passiveLastUpdateTimeRef

    // Use time-domain data for audio level computation (no chord detection)
    passiveAnalyserRef.current.getByteTimeDomainData(passiveDataArrayRef.current);
    
    // Calculate RMS (Root Mean Square) from time-domain data
    let sum = 0;
    let max = 0;
    for (let i = 0; i < passiveDataArrayRef.current.length; i++) {
      const sample = (passiveDataArrayRef.current[i] - 128) / 128; // Convert to [-1, 1]
      const absValue = Math.abs(sample);
      sum += sample * sample;
      max = Math.max(max, absValue);
    }
    const rms = Math.sqrt(sum / passiveDataArrayRef.current.length);
    
    // Optional debug logging (uncomment for troubleshooting)
    // if (Math.random() < 0.05) {
    //   console.log('Passive Audio - RMS:', rms.toFixed(4), 'Max:', max.toFixed(4), 'Sample data:', passiveDataArrayRef.current.slice(0, 5));
    // }
    
    setAudioLevel(rms);

    // Continue animation loop if stream is still active (regardless of isListening state)
    if (passiveStreamRef.current && passiveAnalyserRef.current) {
      passiveAnimationFrameRef.current = requestAnimationFrame(updatePassiveAudioLevel);
    }
  }, [isListening]);

  const startPassiveListening = useCallback(async () => {
    try {
      setError(null);
      
      if (!hasPermission) {
        const granted = await requestPermission();
        if (!granted) return;
      }

      if (isListening) return; // Already listening

      console.log('Starting passive listening for audio levels...');
      
      const audioConstraints: MediaStreamConstraints = {
        audio: selectedDeviceId ? {
          deviceId: { exact: selectedDeviceId },
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 44100
        } : {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 44100
        }
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(audioConstraints);
      
      const audioTrack = stream.getAudioTracks()[0];
      console.log('Passive microphone stream acquired:', {
        label: audioTrack.label,
        deviceId: audioTrack.getSettings().deviceId,
        sampleRate: audioTrack.getSettings().sampleRate
      });

      passiveStreamRef.current = stream;

      // Create audio context with Safari compatibility
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 44100
      });
      passiveContextRef.current = audioContext;

      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.8;
      
      source.connect(analyser);
      
      passiveAnalyserRef.current = analyser;
      passiveDataArrayRef.current = new Uint8Array(analyser.fftSize);

      console.log('Passive audio context setup complete:', {
        sampleRate: audioContext.sampleRate,
        state: audioContext.state,
        fftSize: analyser.fftSize
      });

      setIsListening(true);
      updatePassiveAudioLevel();
      
    } catch (error: any) {
      console.error('Error starting passive listening:', error);
      
      if (error.name === 'NotFoundError') {
        setError('Selected microphone not found. Please select a different microphone.');
      } else if (error.name === 'NotAllowedError') {
        setError('Microphone access denied. Please allow microphone access.');
      } else if (error.name === 'NotReadableError') {
        setError('Microphone is busy. Close other applications using the microphone.');
      } else {
        setError(`Failed to start passive listening: ${error.message || 'Unknown error'}`);
      }
      setIsListening(false);
    }
  }, [hasPermission, requestPermission, updatePassiveAudioLevel, selectedDeviceId, isListening]);

  const stopPassiveListening = useCallback(() => {
    if (passiveStreamRef.current) {
      passiveStreamRef.current.getTracks().forEach(track => track.stop());
      passiveStreamRef.current = null;
    }

    if (passiveContextRef.current) {
      passiveContextRef.current.close();
      passiveContextRef.current = null;
    }

    if (passiveAnimationFrameRef.current) {
      cancelAnimationFrame(passiveAnimationFrameRef.current);
      passiveAnimationFrameRef.current = null;
    }

    passiveAnalyserRef.current = null;
    passiveDataArrayRef.current = null;
    setIsListening(false);
    setAudioLevel(0);
    console.log('Passive listening stopped');
  }, []);

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      
      // Stop passive listening if it's running to prevent overlapping streams
      if (isListening) {
        console.log('Stopping passive listening before starting recording');
        stopPassiveListening();
        // Wait a bit for cleanup
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      if (!hasPermission) {
        const granted = await requestPermission();
        if (!granted) return;
      }

      console.log('Starting recording - requesting microphone access...');
      
      const audioConstraints: MediaStreamConstraints = {
        audio: selectedDeviceId ? {
          deviceId: { exact: selectedDeviceId },
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 44100
        } : {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 44100
        }
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(audioConstraints);
      
      const audioTrack = stream.getAudioTracks()[0];
      console.log('Microphone stream acquired:', {
        label: audioTrack.label,
        deviceId: audioTrack.getSettings().deviceId,
        sampleRate: audioTrack.getSettings().sampleRate
      });

      mediaStreamRef.current = stream;

      // Create audio context with Safari compatibility
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const audioContext = new AudioContextClass();
      
      // Resume audio context if needed (Chrome auto-suspend policy)
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
        console.log('Audio context resumed');
      }
      
      const analyser = audioContext.createAnalyser();
      const microphone = audioContext.createMediaStreamSource(stream);
      
      // Configure analyser for better performance and stability
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.3; // Less aggressive smoothing for better responsiveness
      microphone.connect(analyser);
      
      console.log('Audio context setup complete:', {
        sampleRate: audioContext.sampleRate,
        state: audioContext.state,
        fftSize: analyser.fftSize
      });

      // Pre-allocate data array for better performance
      dataArrayRef.current = new Uint8Array(analyser.fftSize);

      audioContextRef.current = audioContext;
      analyserRef.current = analyser;

      setIsRecording(true);
      console.log('✅ Recording started successfully!');
      updateAudioLevel();
      
    } catch (error: any) {
      console.error('Error starting recording:', error);
      
      // More specific error messages
      if (error.name === 'NotFoundError') {
        setError('Selected microphone not found. Please select a different microphone.');
      } else if (error.name === 'NotAllowedError') {
        setError('Microphone access denied. Please allow microphone access.');
      } else if (error.name === 'NotReadableError') {
        setError('Microphone is busy. Close other applications using the microphone.');
      } else {
        setError(`Failed to start microphone: ${error.message || 'Unknown error'}`);
      }
      setIsRecording(false);
    }
  }, [hasPermission, requestPermission, updateAudioLevel, selectedDeviceId, isListening, stopPassiveListening]);

  const stopRecording = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    analyserRef.current = null;
    dataArrayRef.current = null;
    setIsRecording(false);
    setDetectedChord(null);
    console.log('Recording stopped');
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopRecording();
      stopPassiveListening();
    };
  }, [stopRecording, stopPassiveListening]);

  const setLearningMode = useCallback((enabled: boolean) => {
    setIsLearningMode(enabled);
    if (!enabled) {
      // Clear samples when stopping learning
      guitarSamplesRef.current = [];
      console.log('🎸 Guitar learning stopped, samples cleared');
    } else {
      console.log('🎸 Guitar learning started');
    }
  }, []);

  const getLearnedSamplesCount = useCallback(() => {
    return guitarSamplesRef.current.length;
  }, []);

  return {
    isRecording,
    isListening,
    hasPermission,
    permissionDenied,
    audioLevel,
    error,
    detectedChord,
    availableDevices,
    selectedDeviceId,
    startRecording,
    stopRecording,
    requestPermission,
    enumerateDevices,
    selectDevice,
    startPassiveListening,
    stopPassiveListening,
    setSensitivity,
    setLearningMode,
    getLearnedSamplesCount,
    isLearningMode
  };
}