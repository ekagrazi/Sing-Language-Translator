import { useCallback, useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { Camera, CameraOff, ScanLine } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const VIDEO_CONSTRAINTS = {
  width: 640,
  height: 480,
  facingMode: 'user',
};

const CAPTURE_INTERVAL_MS = 100; // ~10 FPS

export default function WebcamFeed({ onFrame, isConnected }) {
  const webcamRef = useRef(null);
  const intervalRef = useRef(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);

  const startCapture = useCallback(() => {
    if (intervalRef.current) return;
    intervalRef.current = setInterval(() => {
      if (!webcamRef.current) return;
      const screenshot = webcamRef.current.getScreenshot();
      if (screenshot && isConnected) {
        onFrame(screenshot);
      }
    }, CAPTURE_INTERVAL_MS);
  }, [onFrame, isConnected]);

  const stopCapture = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (cameraReady && isConnected) {
      startCapture();
    } else {
      stopCapture();
    }
    return stopCapture;
  }, [cameraReady, isConnected, startCapture, stopCapture]);

  return (
    <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[var(--color-surface)]">
      {/* Webcam video */}
      <Webcam
        ref={webcamRef}
        audio={false}
        screenshotFormat="image/jpeg"
        screenshotQuality={0.6}
        videoConstraints={VIDEO_CONSTRAINTS}
        mirrored
        onUserMedia={() => setCameraReady(true)}
        onUserMediaError={() => setCameraError(true)}
        className="absolute inset-0 w-full h-full object-cover"
      />

      {/* Scan line animation when connected */}
      {isConnected && cameraReady && <div className="scan-line" />}

      {/* Corner brackets (futuristic HUD) */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none z-10" preserveAspectRatio="none">
        {/* Top-left */}
        <line x1="3%" y1="5%" x2="3%" y2="15%" stroke="var(--color-cyber)" strokeWidth="1.5" opacity="0.5" />
        <line x1="3%" y1="5%" x2="13%" y2="5%" stroke="var(--color-cyber)" strokeWidth="1.5" opacity="0.5" />
        {/* Top-right */}
        <line x1="97%" y1="5%" x2="97%" y2="15%" stroke="var(--color-cyber)" strokeWidth="1.5" opacity="0.5" />
        <line x1="97%" y1="5%" x2="87%" y2="5%" stroke="var(--color-cyber)" strokeWidth="1.5" opacity="0.5" />
        {/* Bottom-left */}
        <line x1="3%" y1="95%" x2="3%" y2="85%" stroke="var(--color-cyber)" strokeWidth="1.5" opacity="0.5" />
        <line x1="3%" y1="95%" x2="13%" y2="95%" stroke="var(--color-cyber)" strokeWidth="1.5" opacity="0.5" />
        {/* Bottom-right */}
        <line x1="97%" y1="95%" x2="97%" y2="85%" stroke="var(--color-cyber)" strokeWidth="1.5" opacity="0.5" />
        <line x1="97%" y1="95%" x2="87%" y2="95%" stroke="var(--color-cyber)" strokeWidth="1.5" opacity="0.5" />
      </svg>

      {/* Camera error */}
      <AnimatePresence>
        {cameraError && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[var(--color-surface)]/95 z-20"
          >
            <CameraOff size={48} className="text-red-400" />
            <p className="text-sm text-[var(--color-text-muted)] text-center max-w-xs">
              Camera access denied.<br />
              <span className="text-[var(--color-cyber)]">Allow permissions & reload.</span>
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status badge */}
      <div className="absolute top-3 left-3 z-10">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--color-cyber)]/20 bg-black/60 backdrop-blur-sm">
          <span className={`h-1.5 w-1.5 rounded-full ${cameraReady ? 'bg-[var(--color-cyber)] shadow-lg shadow-[var(--color-cyber)]/50' : 'bg-[var(--color-text-muted)]'}`} />
          <span
            className={`text-[9px] font-bold tracking-[0.2em] ${cameraReady ? 'text-[var(--color-cyber)]' : 'text-[var(--color-text-muted)]'}`}
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {cameraReady ? '● REC' : 'INIT'}
          </span>
        </div>
      </div>

      {/* FPS indicator when active */}
      {isConnected && cameraReady && (
        <div className="absolute top-3 right-3 z-10">
          <span
            className="text-[9px] font-bold tracking-widest text-[var(--color-accent)] bg-black/60 px-2 py-1 rounded-md border border-[var(--color-accent)]/20"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            10 FPS
          </span>
        </div>
      )}

      {/* Vignette */}
      <div className="absolute inset-0 pointer-events-none z-[6]" style={{
        background: 'radial-gradient(ellipse at center, transparent 50%, rgba(7,8,15,0.4) 100%)'
      }} />
    </div>
  );
}
