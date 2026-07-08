import { motion, AnimatePresence } from 'framer-motion';
import { Terminal, SpellCheck, Zap } from 'lucide-react';

const wordVariants = {
  initial: { opacity: 0, y: 16, scale: 0.9, filter: 'blur(6px)' },
  animate: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' },
  exit:    { opacity: 0, y: -12, scale: 0.9, filter: 'blur(6px)' },
};

export default function TranslationDisplay({ sentence, correctedSentence, predictedWord }) {
  const words = sentence ? sentence.split(' ') : [];

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* ── Raw sentence panel ───────────────────────────────────── */}
      <div className="neon-card p-5">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-[var(--color-primary)]/15">
            <Terminal size={14} className="text-[var(--color-primary-light)]" />
          </div>
          <h3
            className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Live Translation
          </h3>
          {isCapturing(words) && (
            <span className="ml-auto flex items-center gap-1">
              <Zap size={10} className="text-[var(--color-accent)]" />
              <span className="text-[9px] text-[var(--color-accent)] font-mono font-bold tracking-wider">
                ACTIVE
              </span>
            </span>
          )}
        </div>

        <div className="min-h-[3rem] flex flex-wrap items-center gap-2">
          <AnimatePresence mode="popLayout">
            {words.length > 0 ? (
              words.map((word, i) => (
                <motion.span
                  key={`${word}-${i}`}
                  variants={wordVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
                  className="inline-block px-3 py-1 rounded-lg bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/20 text-lg font-semibold text-[var(--color-text)] shadow-sm shadow-[var(--color-primary)]/10"
                >
                  {word}
                </motion.span>
              ))
            ) : (
              <motion.span
                key="placeholder"
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.4 }}
                className="text-sm text-[var(--color-text-muted)] italic cursor-blink"
              >
                Awaiting input
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ── Corrected sentence panel ────────────────────────────── */}
      <div className="neon-card p-5">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-[var(--color-accent)]/10">
            <SpellCheck size={14} className="text-[var(--color-accent)]" />
          </div>
          <h3
            className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Grammar Corrected
          </h3>
        </div>

        <div className="min-h-[3rem] flex items-center">
          <AnimatePresence mode="wait">
            {correctedSentence ? (
              <motion.p
                key={correctedSentence}
                initial={{ opacity: 0, x: -10, filter: 'blur(4px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, x: 10, filter: 'blur(4px)' }}
                transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                className="text-lg font-semibold text-[var(--color-accent)]"
              >
                {correctedSentence}
              </motion.p>
            ) : (
              <motion.span
                key="corrected-placeholder"
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.3 }}
                className="text-sm text-[var(--color-text-muted)] italic"
              >
                Press &ldquo;Correct&rdquo; to refine
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ── Floating predicted word toast ────────────────────────── */}
      <AnimatePresence>
        {predictedWord && (
          <motion.div
            key={predictedWord + Date.now()}
            initial={{ opacity: 0, scale: 0.7, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.7, y: -20 }}
            transition={{ duration: 0.45, ease: 'backOut' }}
            className="fixed bottom-8 right-8 z-50"
          >
            <div className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-hot)] text-white font-bold text-xl shadow-2xl shadow-[var(--color-primary)]/40 glow-purple">
              <Zap size={16} className="inline mr-2 -mt-0.5" />
              {predictedWord}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function isCapturing(words) {
  return words.length > 0;
}
