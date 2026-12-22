import React from 'react';
import { motion } from 'framer-motion';

export type RobotStatus = 'teaching' | 'paused' | 'answering' | 'idle';

interface RobotLecturerProps {
  status: RobotStatus;
  isSpeaking: boolean;
}

export const RobotLecturer: React.FC<RobotLecturerProps> = ({ status, isSpeaking }) => {
  const statusMeta = {
    teaching: {
      label: 'Teaching',
      color: 'bg-[#E6FAF6] text-[#146D60] border-[#41D3BD]',
      dot: 'bg-[#1E9E8B]',
    },
    paused: {
      label: 'Paused',
      color: 'bg-[#EBF3F7] text-[#24485F] border-[#407899]/50',
      dot: 'bg-[#407899]',
    },
    answering: {
      label: 'Answering Question',
      color: 'bg-[#FDF0EC] text-[#C44B31] border-[#DE6449]',
      dot: 'bg-[#DE6449]',
    },
    idle: {
      label: 'Ready',
      color: 'bg-[#F5EBF8] text-[#791E94] border-[#791E94]/40',
      dot: 'bg-[#791E94]',
    },
  }[status];

  const antennaColor =
    status === 'answering' ? '#DE6449' : status === 'teaching' ? '#41D3BD' : '#407899';
  const eyeColor = status === 'answering' ? '#DE6449' : '#41D3BD';

  return (
    <div className="flex flex-col items-center">
      <div
        className={`mb-2 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.color}`}
      >
        <span
          className={`h-2 w-2 rounded-full ${statusMeta.dot} ${
            isSpeaking || status === 'answering' ? 'animate-pulse' : ''
          }`}
        />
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
            <linearGradient id="palBody" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#407899" />
              <stop offset="100%" stopColor="#24485F" />
            </linearGradient>
            <linearGradient id="palHead" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFF2" />
              <stop offset="100%" stopColor="#EAEAD9" />
            </linearGradient>
            <linearGradient id="palOrchid" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#932AB3" />
              <stop offset="100%" stopColor="#791E94" />
            </linearGradient>
          </defs>

          {/* Soft floor shadow */}
          <ellipse cx="110" cy="204" rx="54" ry="8" fill="#407899" opacity="0.16" />

          {/* Antenna */}
          <line x1="110" y1="42" x2="110" y2="20" stroke="#24485F" strokeWidth="4" strokeLinecap="round" />
          <motion.circle
            cx="110"
            cy="15"
            r="8"
            fill={antennaColor}
            stroke="#24485F"
            strokeWidth="2"
            animate={isSpeaking || status === 'answering' ? { scale: [1, 1.25, 1] } : { scale: 1 }}
            transition={{ repeat: Infinity, duration: 1.1 }}
          />

          {/* Headset ears — Burnt Peach & Royal Orchid trim */}
          <rect x="44" y="68" width="12" height="30" rx="5" fill="#791E94" stroke="#24485F" strokeWidth="2" />
          <rect x="164" y="68" width="12" height="30" rx="5" fill="#791E94" stroke="#24485F" strokeWidth="2" />

          {/* Left arm (points toward slides) — anchored at shoulder (66, 143) */}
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
              <rect x="-36" y="-8" width="38" height="16" rx="8" fill="url(#palBody)" stroke="#41D3BD" strokeWidth="1.5" />
              <circle cx="-38" cy="0" r="9" fill="#DE6449" stroke="#FFFFF2" strokeWidth="2" />
            </motion.g>
          </g>

          {/* Right arm — anchored at shoulder (154, 143) */}
          <g transform="translate(154, 143)">
            <motion.g
              animate={
                status === 'answering'
                  ? { rotate: [-22, -10, -22] }
                  : { rotate: isSpeaking ? [6, 12, 6] : 4 }
              }
              transition={{ repeat: Infinity, duration: 2.1, ease: 'easeInOut' }}
            >
              <rect x="-2" y="-8" width="36" height="16" rx="8" fill="url(#palBody)" stroke="#41D3BD" strokeWidth="1.5" />
              <circle cx="36" cy="0" r="8" fill="#41D3BD" stroke="#24485F" strokeWidth="1.5" />
            </motion.g>
          </g>

          {/* Torso */}
          <rect x="64" y="126" width="92" height="66" rx="22" fill="url(#palBody)" stroke="#791E94" strokeWidth="2.5" />
          {/* Peach academic tie / collar */}
          <path d="M98 126 L122 126 L116 144 L110 150 L104 144 Z" fill="#DE6449" />
          {/* KLH AI Crest Badge */}
          <rect x="82" y="156" width="56" height="22" rx="7" fill="url(#palOrchid)" stroke="#41D3BD" strokeWidth="1.8" />
          <text
            x="110"
            y="171"
            textAnchor="middle"
            fill="#FFFFF2"
            fontSize="10.5"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, Inter, sans-serif"
          >
            KLH AI
          </text>

          {/* Neck */}
          <rect x="97" y="114" width="26" height="14" rx="5" fill="#791E94" />

          {/* Head */}
          <rect x="54" y="42" width="112" height="78" rx="26" fill="url(#palHead)" stroke="#407899" strokeWidth="3" />
          {/* Turquoise headband trim */}
          <path d="M74 44 L146 44" stroke="#41D3BD" strokeWidth="4" strokeLinecap="round" />

          {/* Visor screen */}
          <rect x="68" y="56" width="84" height="50" rx="14" fill="#172A38" stroke="#407899" strokeWidth="1.5" />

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
          <circle cx="95" cy="71.5" r="2.2" fill="#FFFFF2" />
          <motion.ellipse
            cx="127"
            cy="74"
            rx="7"
            ry="7.5"
            fill={eyeColor}
            animate={{ scaleY: [1, 1, 0.12, 1, 1] }}
            transition={{ repeat: Infinity, duration: 4.5, times: [0, 0.46, 0.5, 0.54, 1] }}
          />
          <circle cx="129" cy="71.5" r="2.2" fill="#FFFFF2" />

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
                  fill={i % 2 === 0 ? '#41D3BD' : '#DE6449'}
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
              d={
                status === 'answering'
                  ? 'M94 94 Q110 100 126 94'
                  : status === 'paused'
                    ? 'M96 94 L124 94'
                    : 'M95 92 Q110 99 125 92'
              }
              fill="none"
              stroke={status === 'answering' ? '#DE6449' : '#41D3BD'}
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}
        </svg>
      </motion.div>
    </div>
  );
};
