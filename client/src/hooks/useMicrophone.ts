import { useState, useEffect, useCallback, useRef } from "react";
import { detectChord, type ChordDetectionResult } from "@/utils/chordDetection";

export interface MicrophoneState {
  isRecording: boolean;
  hasPermission: boolean;
  permissionDenied: boolean;
  audioLevel: number;
  error: string | null;
  detectedChord: ChordDetectionResult | null;
}

export interface MicrophoneControls {
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  requestPermission: () => Promise<boolean>;
}

export function useMicrophone(): MicrophoneState & MicrophoneControls {
  const [isRecording, setIsRecording] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [detectedChord, setDetectedChord] = useState<ChordDetectionResult | null>(null);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);
  const lastUpdateTimeRef = useRef<number>(0);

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

  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });
      
      // Stop the stream immediately, we just needed to request permission
      stream.getTracks().forEach(track => track.stop());
      
      setHasPermission(true);
      setPermissionDenied(false);
      setError(null);
      return true;
    } catch (error) {
      console.error('Error requesting microphone permission:', error);
      setHasPermission(false);
      setPermissionDenied(true);
      setError('Microphone access denied');
      return false;
    }
  }, []);

  const updateAudioLevel = useCallback(() => {
    if (!analyserRef.current || !dataArrayRef.current) return;

    const now = performance.now();
    // Throttle updates to ~15fps for better performance
    if (now - lastUpdateTimeRef.current < 67) { // ~15fps = 1000ms/15 ≈ 67ms
      if (isRecording) {
        animationFrameRef.current = requestAnimationFrame(updateAudioLevel);
      }
      return;
    }
    lastUpdateTimeRef.current = now;

    // Use time-domain data for better audio level computation
    analyserRef.current.getByteTimeDomainData(dataArrayRef.current);
    
    // Calculate RMS (Root Mean Square) from time-domain data
    let sum = 0;
    for (let i = 0; i < dataArrayRef.current.length; i++) {
      const sample = (dataArrayRef.current[i] - 128) / 128; // Convert to [-1, 1]
      sum += sample * sample;
    }
    const rms = Math.sqrt(sum / dataArrayRef.current.length);
    
    setAudioLevel(rms);
    
    // Debug logging for audio levels
    if (rms > 0.001) {
      console.log('Audio detected! RMS:', rms.toFixed(4));
    }

    // Perform chord detection if audio level is above threshold (lowered for better detection)
    if (rms > 0.01 && analyserRef.current) { // Lower threshold for better sensitivity
      try {
        const chordResult = detectChord(analyserRef.current, 0.05);
        setDetectedChord(chordResult);
      } catch (error) {
        console.warn('Chord detection error:', error);
      }
    } else {
      setDetectedChord(null);
    }

    if (isRecording) {
      animationFrameRef.current = requestAnimationFrame(updateAudioLevel);
    }
  }, [isRecording]);

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      
      if (!hasPermission) {
        const granted = await requestPermission();
        if (!granted) return;
      }

      console.log('Starting recording - requesting microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 44100
        }
      });
      
      console.log('Microphone stream acquired:', stream.getAudioTracks()[0]);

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
      updateAudioLevel();
      
    } catch (error) {
      console.error('Error starting recording:', error);
      setError('Failed to start microphone');
      setIsRecording(false);
    }
  }, [hasPermission, requestPermission, updateAudioLevel]);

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
    setAudioLevel(0);
    setDetectedChord(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, [stopRecording]);

  return {
    isRecording,
    hasPermission,
    permissionDenied,
    audioLevel,
    error,
    detectedChord,
    startRecording,
    stopRecording,
    requestPermission
  };
}