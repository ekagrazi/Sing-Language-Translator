import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Hand,
  RotateCcw,
  SpellCheck2,
  Braces,
  Activity,
  Fingerprint,
} from 'lucide-react';

import useOnDeviceInference from './hooks/useOnDeviceInference';
import WebcamFeed from './components/WebcamFeed';
import TranslationDisplay from './components/TranslationDisplay';
import StatusIndicator from './components/StatusIndicator';

const WS_URL = 'ws://localhost:8000/ws/translate';

export default function App() {
  const { status, lastMessage, sendFrame, sendCommand } = useOnDeviceInference();

  const [sentence, setSentence] = useState('');
  const [correctedSentence, setCorrectedSentence] = useState('');
  const [predictedWord, setPredictedWord] = useState('');
  const [frameCount, setFrameCount] = useState(0);
  const wordTimerRef = useRef(null);

  /* ── React to WebSocket messages ─────────────────────────────── */
  useEffect(() => {
    if (!lastMessage || lastMessage.error) return;

    if (lastMessage.sentence !== undefined) setSentence(lastMessage.sentence);
    if (lastMessage.corrected_sentence !== undefined)
      setCorrectedSentence(lastMessage.corrected_sentence);

    if (lastMessage.predicted_word) {
      setPredictedWord(lastMessage.predicted_word);
      clearTimeout(wordTimerRef.current);
      wordTimerRef.current = setTimeout(() => setPredictedWord(''), 2000);
    }
  }, [lastMessage]);

  /* ── Handlers ────────────────────────────────────────────────── */
  const handleFrame = useCallback(
    (base64) => {
      sendFrame(base64);
      setFrameCount((c) => c + 1);
    },
    [sendFrame],
  );

  const handleReset = useCallback(() => {
    sendCommand('reset');
    setSentence('');
    setCorrectedSentence('');
    setPredictedWord('');
    setFrameCount(0);
  }, [sendCommand]);

  const handleCorrect = useCallback(() => {
    sendCommand('correct');
  }, [sendCommand]);

  const isConnected = status === 'connected';

  return (
    <div className="min-h-screen flex flex-col">
      {/* ════════════════ HEADER ════════════════ */}
      <header className="relative flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)]">
        {/* Left: brand */}
        <div className="flex items-center gap-3.5">
          <motion.div
            className="relative p-2.5 rounded-xl bg-gradient-to-br from-[var(--color-primary)]/20 to-[var(--color-hot)]/10 border border-[var(--color-primary)]/20"
            animate={{ rotate: [0, 5, -5, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Fingerprint size={24} className="text-[var(--color-primary-light)]" />
          </motion.div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-[var(--color-text)] to-[var(--color-primary-light)] bg-clip-text text-transparent">
              SignLang AI
            </h1>
            <p
              className="text-[9px] text-[var(--color-text-muted)] tracking-[0.25em] uppercase font-bold"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              Real-time ISL Recognition
            </p>
          </div>
        </div>

        {/* Right: stats + status */}
        <div className="flex items-center gap-4">
          {/* Frame counter */}
          {isConnected && (
            <motion.div
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              className="hidden sm:flex items-center gap-1.5 text-[10px] text-[var(--color-text-muted)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <Activity size={12} className="text-[var(--color-accent)]" />
              <span className="font-bold text-[var(--color-accent)]">
                {frameCount}
              </span>
              <span>frames</span>
            </motion.div>
          )}
          <StatusIndicator status={status} />
        </div>

        {/* Bottom gradient line */}
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[var(--color-primary)]/30 to-transparent" />
      </header>

      {/* ════════════════ MAIN CONTENT ════════════════ */}
      <main className="flex-1 flex flex-col lg:flex-row gap-5 p-5 max-w-[1440px] mx-auto w-full">
        {/* ── Left Column: video + controls ──────────────────────── */}
        <section className="lg:w-[60%] flex flex-col gap-4">
          {/* Video container */}
          <div className="neon-card p-2.5 glow-purple">
            <WebcamFeed onFrame={handleFrame} isConnected={isConnected} />
          </div>

          {/* Controls */}
          <div className="flex gap-3">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={handleReset}
              className="btn-futuristic flex-1 bg-[var(--color-surface-card)] border border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]/40 hover:bg-[var(--color-surface-lighter)]"
            >
              <RotateCcw size={15} />
              Reset
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={handleCorrect}
              disabled={!sentence}
              className="btn-futuristic flex-1 bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-light)] text-white shadow-lg shadow-[var(--color-primary)]/25 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <SpellCheck2 size={15} />
              Correct Grammar
            </motion.button>
          </div>
        </section>

        {/* ── Right Column: translation output ───────────────────── */}
        <section className="lg:w-[40%] flex flex-col gap-4">
          <TranslationDisplay
            sentence={sentence}
            correctedSentence={correctedSentence}
            predictedWord={predictedWord}
          />

          {/* Disconnected warning */}
          {status === 'disconnected' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="neon-card p-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center shrink-0 mt-0.5">
                  <Braces size={14} className="text-red-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-red-400 mb-1.5">
                    Backend Offline
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)] mb-2">
                    Start the Python server to begin translating:
                  </p>
                  <code
                    className="block text-[11px] bg-[var(--color-surface)]/80 px-3 py-2 rounded-lg text-[var(--color-cyber)] border border-[var(--color-cyber)]/10"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    uvicorn api:app --reload --port 8000
                  </code>
                </div>
              </div>
            </motion.div>
          )}

          {/* Model info card */}
          <div className="glass-card p-4">
            <div className="flex items-center gap-2 mb-2.5">
              <Braces size={12} className="text-[var(--color-text-muted)]" />
              <span
                className="text-[9px] font-bold tracking-[0.15em] text-[var(--color-text-muted)] uppercase"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                System Info
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]" style={{ fontFamily: 'var(--font-mono)' }}>
              {[
                ['Model', 'LSTM'],
                ['Pipeline', 'MediaPipe'],
                ['Sequence', '10 frames'],
                ['Threshold', '90%'],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between px-2 py-1.5 rounded-md bg-[var(--color-surface)]/50">
                  <span className="text-[var(--color-text-muted)]">{label}</span>
                  <span className="text-[var(--color-primary-light)] font-semibold">{value}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* ════════════════ FOOTER ════════════════ */}
      <footer className="relative py-3 text-center border-t border-[var(--color-border)]">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[var(--color-primary)]/20 to-transparent" />
        <p
          className="text-[9px] text-[var(--color-text-muted)] tracking-[0.2em] uppercase font-bold"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          SignLang AI &middot; MediaPipe &middot; TensorFlow
        </p>
      </footer>
    </div>
  );
}
