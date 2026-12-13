import React, { useState } from 'react';
import { CUSTOMERS, NPCS } from '../data/customers';
import {
  resolveCustomerOrderImg,
  handleCustomerOrderImgError,
} from '../utils/customerSprites';

const SKIN = {
  fair: '#FFE0D2',
  warm: '#F6C8AE',
  tan: '#E5AE8A',
};

function renderEyesAndMouth(mood, isRobot = false) {
  if (isRobot) {
    return (
      <g>
        <rect x="26" y="34" width="28" height="13" rx="6.5" fill="#0F172A" />
        {mood === 'angry' ? (
          <g stroke="#FB7185" strokeWidth="2.2" strokeLinecap="round">
            <line x1="32" y1="38" x2="37" y2="42" />
            <line x1="48" y1="38" x2="43" y2="42" />
          </g>
        ) : mood === 'happy' ? (
          <g fill="#5EEAD4">
            <path d="M31 41 Q34 36 37 41" fill="none" stroke="#5EEAD4" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M43 41 Q46 36 49 41" fill="none" stroke="#5EEAD4" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        ) : (
          <g fill="#5EEAD4">
            <circle cx="34" cy="40.5" r="2.6" />
            <circle cx="46" cy="40.5" r="2.6" />
          </g>
        )}
      </g>
    );
  }

  return (
    <g>
      {/* Eyes */}
      {mood === 'happy' ? (
        <g stroke="#33292A" strokeWidth="2.2" fill="none" strokeLinecap="round">
          <path d="M29 41 Q32.5 37 36 41" />
          <path d="M44 41 Q47.5 37 51 41" />
        </g>
      ) : (
        <g>
          <circle cx="32.5" cy="40" r="2.8" fill="#2D2327" />
          <circle cx="47.5" cy="40" r="2.8" fill="#2D2327" />
          <circle cx="31.7" cy="39" r="1" fill="#FFFFFF" />
          <circle cx="46.7" cy="39" r="1" fill="#FFFFFF" />
          {mood === 'angry' && (
            <g stroke="#33292A" strokeWidth="1.8" strokeLinecap="round">
              <line x1="29" y1="35" x2="36" y2="37" />
              <line x1="51" y1="35" x2="44" y2="37" />
            </g>
          )}
        </g>
      )}

      {/* Blush */}
      <ellipse cx="26.5" cy="45" rx="3.4" ry="2" fill="#FDA4AF" opacity="0.65" />
      <ellipse cx="53.5" cy="45" rx="3.4" ry="2" fill="#FDA4AF" opacity="0.65" />

      {/* Mouth */}
      {mood === 'happy' && (
        <path d="M35 48 Q40 53 45 48 Z" fill="#FB7185" />
      )}
      {(mood === 'neutral' || mood === 'ok') && (
        <path d="M36 49 Q40 52 44 49" fill="none" stroke="#4A3538" strokeWidth="1.9" strokeLinecap="round" />
      )}
      {mood === 'meh' && (
        <line x1="36" y1="50" x2="44" y2="49" stroke="#4A3538" strokeWidth="1.9" strokeLinecap="round" />
      )}
      {mood === 'angry' && (
        <path d="M35 51 Q40 47 45 51" fill="none" stroke="#4A3538" strokeWidth="2" strokeLinecap="round" />
      )}
    </g>
  );
}

export default function CustomerAvatar({ customerId, mood = 'neutral', size = 64, className = '' }) {
  const [npcImgFailed, setNpcImgFailed] = useState(false);
  const profile = CUSTOMERS[customerId];
  if (profile?.orderImg) {
    const resolvedSrc = resolveCustomerOrderImg(profile.orderImg, customerId);
    return (
      <img
        key={resolvedSrc}
        src={resolvedSrc}
        onError={handleCustomerOrderImgError}
        alt={profile.name}
        draggable={false}
        style={{ width: size, height: size * 1.075 }}
        className={`object-contain drop-shadow-[0_4px_6px_rgba(40,30,35,0.18)] ${className}`}
      />
    );
  }

  const npc = NPCS[customerId];
  if (npc?.avatar && !npcImgFailed) {
    return (
      <img
        src={npc.avatar}
        onError={() => setNpcImgFailed(true)}
        alt={`${npc.name} - ${npc.role}`}
        draggable={false}
        style={{ width: size, height: size * 1.09 }}
        className={`object-contain mix-blend-multiply drop-shadow-[0_3px_5px_rgba(40,60,55,0.16)] ${className}`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 80 86"
      style={{ width: size, height: size * 1.075 }}
      className={`drop-shadow-[0_4px_6px_rgba(40,30,35,0.18)] overflow-visible ${className}`}
    >
      {/* MS. KHANH (Cô Khánh): Friendly wholesale supplier */}
      {customerId === 'mskhanh' && (
        <g>
          <circle cx="40" cy="18" r="8" fill="#2A2229" />
          <path d="M19 66 C19 55, 61 55, 61 66 L63 84 L17 84 Z" fill="#57CFA3" />
          <path d="M29 63 L51 63 L53 84 L27 84 Z" fill="#FFFDF8" />
          <circle cx="40" cy="41" r="17.5" fill={SKIN.warm} />
          <path d="M22 36 C25 22, 55 22, 58 36 C49 28, 31 28, 22 36 Z" fill="#2A2229" />
          <rect x="48" y="23" width="8" height="3.5" rx="1.8" fill="#FDE047" transform="rotate(15 48 23)" />
          {renderEyesAndMouth(mood)}
        </g>
      )}

      {/* GRANDMA BOBA (Bà Boba): Kind silver-haired emergency loan angel */}
      {customerId === 'grandmaboba' && (
        <g>
          <circle cx="40" cy="17" r="9.5" fill="#E2E8F0" />
          <path d="M19 66 C19 55, 61 55, 61 66 L63 84 L17 84 Z" fill="#FFA1C4" />
          <path d="M31 58 Q40 69 49 58" fill="#FFFDF8" />
          <circle cx="40" cy="41" r="17.5" fill={SKIN.fair} />
          <path d="M22 36 C24 21, 56 21, 58 36 C48 28, 32 28, 22 36 Z" fill="#CBD5E1" />
          {renderEyesAndMouth(mood)}
          <g fill="none" stroke="#64748B" strokeWidth="1.5">
            <circle cx="32.5" cy="40" r="5.2" />
            <circle cx="47.5" cy="40" r="5.2" />
            <line x1="37.7" y1="40" x2="42.3" y2="40" />
          </g>
        </g>
      )}

      {/* ANH BAO (BobaGo Rider Day 1-5): Mint helmet + BobaGo vest */}
      {customerId === 'anhbao' && (
        <g>
          <path d="M20 66 C20 55, 60 55, 60 66 L63 84 L17 84 Z" fill="#31B587" />
          <rect x="31" y="65" width="18" height="10" rx="3" fill="#FFFFFF" />
          <circle cx="40" cy="42" r="17" fill={SKIN.tan} />
          {/* Mint delivery helmet */}
          <path d="M21 35 C21 15, 59 15, 59 35 Z" fill="#57CFA3" stroke="#FFFFFF" strokeWidth="1.5" />
          <rect x="33" y="21" width="14" height="6" rx="2" fill="#FFFFFF" />
          {renderEyesAndMouth(mood)}
        </g>
      )}

      {/* CHI HA (BobaGo Rider Day 6+): Pink helmet + Mint/Pink jacket */}
      {customerId === 'chiha' && (
        <g>
          <path d="M18 42 C18 28, 62 28, 62 42 L61 57 L19 57 Z" fill="#2A2229" />
          <path d="M20 66 C20 55, 60 55, 60 66 L63 84 L17 84 Z" fill="#FB74A6" />
          <rect x="31" y="65" width="18" height="10" rx="3" fill="#FFFDF8" />
          <circle cx="40" cy="42" r="17" fill={SKIN.warm} />
          {/* Pastel Pink helmet */}
          <path d="M21 35 C21 15, 59 15, 59 35 Z" fill="#FFA1C4" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="40" cy="24" r="3.5" fill="#57CFA3" />
          {renderEyesAndMouth(mood)}
        </g>
      )}
    </svg>
  );
}
