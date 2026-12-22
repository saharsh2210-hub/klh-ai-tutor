import React from 'react';
import { motion } from 'framer-motion';

export type RobotStatus = 'teaching' | 'paused' | 'answering' | 'idle';

interface RobotLecturerProps {
  status: RobotStatus;
  isSpeaking: boolean;
}

export const RobotLecturer: React.FC<RobotLecturerProps> = ({ status, isSpeaking }) => {
  const statusMeta = {
    teaching: { label: 'Teaching', color: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30', dot: 'bg-emerald-500' },
    paused: { label: 'Paused', color: 'bg-amber-500/15 text-amber-800 border-amber-500/30', dot: 'bg-amber-500' },
    answering: { label: 'Answering Question', color: 'bg-[#7B1224]/12 text-[#7B1224] border-[#7B1224]/30', dot: 'bg-[#7B1224]' },
    idle: { label: 'Ready', color: 'bg-[#0F1F40]/10 text-[#0F1F40] border-[#0F1F40]/20', dot: 'bg-[#0F1F40]' },
  }[status];

  const antennaColor = status === 'answering' ? '#C59B2B' : status === 'teaching' ? '#10B981' : '#94A3B8';
  const eyeColor = status === 'answering' ? '#FBBF24' : '#38BDF8';

  return (
    <div className="flex flex-col items-center">
      <div className={`mb-2 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.color}`}>
        <span className={`h-2 w-2 rounded-full ${statusMeta.dot} ${isSpeaking || status === 'answering' ? 'animate-pulse' : ''}`} />
        {statusMeta.label}
      </div>

      <motion.div
        animate={
          status === 'teaching' && isSpeaking
            ? { y: [0, -4, 0] }
            : status === 'answering'
              ? { y: [0, -2, 0], rotate: [0, 1.2, -1.2, 0] }
              : { y: 0 }
        }
        transition={{ repeat: Infinity, duration: status === 'answering' ? 2.4 : 2.8, ease: 'easeInOut' }}
        className="relative"
      >
        <svg viewBox="0 0 220 215" className="h-36 w-36 drop-shadow-md select-none" aria-label="KLH AI Robot Lecturer">
          <defs>
            <linearGradient id="klhBody" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1B3161" />
              <stop offset="100%" stopColor="#0F1F40" />
            </linearGradient>
            <linearGradient id="klhHead" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E6ECF5" />
            </linearGradient>
            <linearGradient id="klhGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E4BE55" />
              <stop offset="100%" stopColor="#B8891F" />
            </linearGradient>
          </defs>

          {/* Soft floor shadow */}
          <ellipse cx="110" cy="204" rx="54" ry="8" fill="#0F1F40" opacity="0.12" />

          {/* Antenna */}
          <line x1="110" y1="42" x2="110" y2="20" stroke="#0F1F40" strokeWidth="4" strokeLinecap="round" />
          <motion.circle
            cx="110"
            cy="15"
            r="8"
            fill={antennaColor}
            stroke="#0F1F40"
            strokeWidth="2"
            animate={isSpeaking || status === 'answering' ? { scale: [1, 1.25, 1] } : { scale: 1 }}
            transition={{ repeat: Infinity, duration: 1.1 }}
          />

          {/* Left ear / headset */}
          <rect x="44" y="68" width="12" height="30" rx="5" fill="#7B1224" stroke="#0F1F40" strokeWidth="2" />
          {/* Right ear / headset */}
          <rect x="164" y="68" width="12" height="30" rx="5" fill="#7B1224" stroke="#0F1F40" strokeWidth="2" />

          {/* Left arm (points toward slides when teaching!) */}
          <g transform="translate(66, 143)">
            <motion.g
              animate={
                status === 'teaching'
                  ? { rotate: isSpeaking ? [10, 18, 10] : [8, 12, 8] }
                  : status === 'answering'
                    ? { rotate: [24, 34, 24] }
                    : { rotate: -6 }
              }
              transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
            >
              <rect x="-36" y="-8" width="38" height="16" rx="8" fill="url(#klhBody)" stroke="#C59B2B" strokeWidth="1.5" />
              <circle cx="-38" cy="0" r="9" fill="#7B1224" stroke="#FFFFFF" strokeWidth="2" />
            </motion.g>
          </g>

          {/* Right arm */}
          <g transform="translate(154, 143)">
            <motion.g
              animate={
                status === 'answering'
                  ? { rotate: [-22, -10, -22] }
                  : { rotate: isSpeaking ? [6, 12, 6] : 4 }
              }
              transition={{ repeat: Infinity, duration: 2.1, ease: 'easeInOut' }}
            >
              <rect x="-2" y="-8" width="36" height="16" rx="8" fill="url(#klhBody)" stroke="#C59B2B" strokeWidth="1.5" />
              <circle cx="36" cy="0" r="8" fill="#C59B2B" stroke="#0F1F40" strokeWidth="1.5" />
            </motion.g>
          </g>

          {/* Torso */}
          <rect x="64" y="126" width="92" height="66" rx="22" fill="url(#klhBody)" stroke="#C59B2B" strokeWidth="2.5" />
          {/* Maroon tie / academic stole */}
          <path d="M98 126 L122 126 L116 144 L110 150 L104 144 Z" fill="#7B1224" />
          {/* KLH Crest Badge */}
          <rect x="82" y="156" width="56" height="22" rx="7" fill="#7B1224" stroke="url(#klhGold)" strokeWidth="1.8" />
          <text x="110" y="171" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800" fontFamily="Plus Jakarta Sans, Inter, sans-serif">
            KLH AI
          </text>

          {/* Neck */}
          <rect x="97" y="114" width="26" height="14" rx="5" fill="#7B1224" />

          {/* Head */}
          <rect x="54" y="42" width="112" height="78" rx="26" fill="url(#klhHead)" stroke="#0F1F40" strokeWidth="3" />
          {/* Gold headband trim */}
          <path d="M74 44 L146 44" stroke="url(#klhGold)" strokeWidth="4" strokeLinecap="round" />

          {/* Visor screen */}
          <rect x="68" y="56" width="84" height="50" rx="14" fill="#0A142B" stroke="#1E3A6E" strokeWidth="1.5" />

          {/* Eyes */}
          <motion.ellipse
            cx="93"
            cy="74"
            rx="7"
            ry="7.5"
            fill={eyeColor}
            animate={{ scaleY: [1, 1, 0.12, 1, 1] }}
            transition={{ repeat: Infinity, duration: 4.5, times: [0, 0.46, 0.5, 0.54, 1] }}
          />
          <circle cx="95" cy="71.5" r="2.2" fill="#FFFFFF" />
          <motion.ellipse
            cx="127"
            cy="74"
            rx="7"
            ry="7.5"
            fill={eyeColor}
            animate={{ scaleY: [1, 1, 0.12, 1, 1] }}
            transition={{ repeat: Infinity, duration: 4.5, times: [0, 0.46, 0.5, 0.54, 1] }}
          />
          <circle cx="129" cy="71.5" r="2.2" fill="#FFFFFF" />

          {/* Mouth / Live voice equalizer */}
          {isSpeaking ? (
            <g>
              {[86, 94, 102, 110, 118, 126, 134].map((x, i) => (
                <motion.rect
                  key={x}
                  x={x - 2}
                  y={89}
                  width="4"
                  rx="2"
                  fill="#FBBF24"
                  animate={{
                    height: [4, 12 - Math.abs(i - 3) * 1.6, 5, 14 - Math.abs(i - 3) * 2, 4],
                    y: [92, 88 + Math.abs(i - 3) * 0.8, 91.5, 87 + Math.abs(i - 3), 92],
                  }}
                  transition={{ repeat: Infinity, duration: 0.55 + i * 0.05, ease: 'easeInOut' }}
                />
              ))}
            </g>
          ) : (
            <path
              d={status === 'answering' ? 'M94 94 Q110 100 126 94' : status === 'paused' ? 'M96 94 L124 94' : 'M95 92 Q110 99 125 92'}
              fill="none"
              stroke={status === 'answering' ? '#FBBF24' : '#38BDF8'}
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}
        </svg>
      </motion.div>
    </div>
  );
};
