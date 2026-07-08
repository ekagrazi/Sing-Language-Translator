import { motion } from 'framer-motion';
import { Wifi, WifiOff, Loader, Radio } from 'lucide-react';

const STATUS_CONFIG = {
  connected: {
    dotColor: 'bg-emerald-400',
    glow: 'shadow-emerald-400/50',
    icon: Radio,
    label: 'ONLINE',
    textColor: 'text-emerald-400',
    borderColor: 'border-emerald-400/30',
  },
  connecting: {
    dotColor: 'bg-amber-400',
    glow: 'shadow-amber-400/50',
    icon: Loader,
    label: 'SYNCING',
    textColor: 'text-amber-400',
    borderColor: 'border-amber-400/30',
  },
  disconnected: {
    dotColor: 'bg-red-500',
    glow: 'shadow-red-500/50',
    icon: WifiOff,
    label: 'OFFLINE',
    textColor: 'text-red-400',
    borderColor: 'border-red-500/30',
  },
};

export default function StatusIndicator({ status }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.disconnected;
  const Icon = cfg.icon;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full border ${cfg.borderColor} bg-[var(--color-surface-card)]/80 backdrop-blur-sm`}
    >
      {/* Animated dot */}
      <span className="relative flex h-2 w-2">
        {status !== 'disconnected' && (
          <span
            className={`absolute inset-0 rounded-full ${cfg.dotColor} animate-pulse-dot`}
          />
        )}
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${cfg.dotColor} shadow-lg ${cfg.glow}`}
        />
      </span>

      {/* Icon */}
      <Icon
        size={12}
        className={`${cfg.textColor} ${status === 'connecting' ? 'animate-spin' : ''}`}
        strokeWidth={2.5}
      />

      {/* Label */}
      <span
        className={`text-[10px] font-bold tracking-[0.15em] ${cfg.textColor}`}
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        {cfg.label}
      </span>
    </motion.div>
  );
}
