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
  const sensitivityThresholdRef = useRef<number>(0.005); // Default 0.5% - much more sensitive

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
    console.log('Sensitivity threshold set to:', (value * 100).toFixed(1) + '%');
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

  // Simple whistle detection using frequency analysis
  const detectWhistling = (frequencyData: Uint8Array): boolean => {
    if (!frequencyData || frequencyData.length === 0) return false;
    
    const sampleRate = audioContextRef.current?.sampleRate || 48000;
    const nyquist = sampleRate / 2;
    const binSize = nyquist / frequencyData.length;
    
    // Whistle frequency range (1000-3000 Hz)
    const whistleStart = Math.floor(1000 / binSize);
    const whistleEnd = Math.floor(3000 / binSize);
    
    // Bass range for comparison (60-250 Hz)
    const bassStart = Math.floor(60 / binSize);
    const bassEnd = Math.floor(250 / binSize);
    
    // Calculate average energy in whistle and bass ranges
    let whistleEnergy = 0, bassEnergy = 0;
    let whistleCount = 0, bassCount = 0;
    
    for (let i = whistleStart; i <= whistleEnd && i < frequencyData.length; i++) {
      whistleEnergy += frequencyData[i];
      whistleCount++;
    }
    
    for (let i = bassStart; i <= bassEnd && i < frequencyData.length; i++) {
      bassEnergy += frequencyData[i];
      bassCount++;
    }
    
    const avgWhistle = whistleCount > 0 ? whistleEnergy / whistleCount : 0;
    const avgBass = bassCount > 0 ? bassEnergy / bassCount : 0;
    
    // Detect whistling: high-frequency content with little bass
    const isWhistling = avgWhistle > 30 && avgBass < 20 && avgWhistle > avgBass * 2;
    
    return isWhistling;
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
    
    // Simple whistle detection to block non-musical sounds
    const isWhistling = detectWhistling(frequencyBinsRef.current);
    
    // Better attack detection: look for sudden jump in RMS level
    const recentAvgRms = rmsHistoryRef.current.length > 0 
      ? rmsHistoryRef.current.reduce((a, b) => a + b, 0) / rmsHistoryRef.current.length 
      : 0;
    
    // Check if enough time has passed since last attack detection
    const timeSinceLastDetection = now - lastAttackDetectionTimeRef.current;
    const minDetectionInterval = 300; // Minimum 300ms between detections

    // Simple attack detection: if whistling detected, block. Otherwise use sensitivity.
    const isAttack = !isWhistling && (
      rms > sensitivityThresholdRef.current &&  // Use sensitivity threshold
      rms > recentAvgRms * 1.5 &&               // Require some increase over average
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
    
    // Debug logging for attack detection - occasionally log when RMS is high
    if (rms > 0.01 && Math.random() < 0.1) { // Log 10% of frames with significant audio
      console.log('🔍 Attack Analysis:', {
        isAttack,
        rms: rms.toFixed(3),
        rmsIncrease: rmsIncrease.toFixed(3),
        timeSinceSilence: timeSinceSilence.toFixed(0),
        isWhistling,
        sensitivity: sensitivityThresholdRef.current.toFixed(3)
      });
    }
    
    if (isAttack && timeSinceLastAttack > minAttackInterval && analyserRef.current) {
      console.log('🎸 Attack detected! Triggering chord detection');
      lastAttackTimeRef.current = now;
      lastAttackDetectionTimeRef.current = now; // Update detection time
      
      try {
        const chordResult = detectChord(analyserRef.current, 0.1);
        console.log('🎵 Detected chord:', chordResult);
        setDetectedChord(chordResult);
      } catch (error) {
        console.warn('Chord detection error:', error);
      }
    } else if (isWhistling) {
      // BLOCK whistling sounds - no chord detection
      if (Math.random() < 0.05) { // Log occasionally to confirm blocking
        console.log('🚫 Whistling sound BLOCKED');
      }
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
    setSensitivity
  };
}