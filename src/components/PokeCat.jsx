import React, { useState, useEffect } from 'react';
import { sound } from '../utils/sound';
import {
  resolvePokeSprite,
  handlePokeImgError,
} from '../utils/pokeSprites';

const MOOD_AUTO_BUBBLES = {
  happy: 'Purr-fect English!',
  correct: 'Purr-fect English!',
  cheer: 'Awesome streak! Go team!',
  thumbsup: 'Order served! Nice job!',
  'serve-duo': 'Double boba duo served!',
  love: 'So much love & bonus tip!',
  dizzy: 'Mrrp~ Read the tip carefully!',
  wrong: 'Mrrp~ Read the tip carefully!',
  cry: 'Oh no~ Keep going!',
  shock: 'Whoa! Surprise alert!',
  laugh: 'Haha, what a café moment!',
  bye: 'Bye~ See you again!',
};

const POKE_TAP_LINES = [
  'Meow~ Check the fill line!',
  'Purr... You got this!',
  'Mrrp! Pearls go first!',
  'Meow! Love that mint tea!',
];

const BOUNCE_MOODS = new Set(['happy', 'correct', 'cheer', 'thumbsup', 'serve-duo', 'love', 'laugh']);
const WOBBLE_MOODS = new Set(['dizzy', 'wrong', 'cry', 'shock']);

export default function PokeCat({
  mood = 'wave',
  className = '',
  imgClassName = 'h-[54px] w-auto max-w-[84px]',
  showShadow = true,
  hideBubble = false,
}) {
  const [tapBubble, setTapBubble] = useState(null);
  const [autoBubble, setAutoBubble] = useState(null);

  useEffect(() => {
    const msg = MOOD_AUTO_BUBBLES[mood];
    if (!msg) {
      setAutoBubble(null);
      return;
    }
    setAutoBubble(msg);
    const t = setTimeout(() => setAutoBubble(null), 2200);
    return () => clearTimeout(t);
  }, [mood]);

  const handlePet = () => {
    sound.playMeow();
    const msg = POKE_TAP_LINES[Math.floor(Math.random() * POKE_TAP_LINES.length)];
    setTapBubble(msg);
    setTimeout(() => setTapBubble(null), 1800);
  };

  const activeSprite = resolvePokeSprite(mood);
  const activeBubble = hideBubble ? null : tapBubble || autoBubble;

  const animClass = BOUNCE_MOODS.has(mood)
    ? 'animate-poke-happy'
    : WOBBLE_MOODS.has(mood)
    ? 'animate-poke-wobble'
    : 'animate-poke-breathe';

  const isAlertStyle = WOBBLE_MOODS.has(mood);

  return (
    <div className={`relative select-none flex flex-col items-center ${className}`}>
      {activeBubble && (
        <div
          className={`absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[8.5px] font-bold shadow-pixar-sm border z-30 animate-bounce pointer-events-none ${
            isAlertStyle
              ? 'bg-amber-50 text-amber-800 border-amber-300'
              : 'bg-white/95 text-blush-600 border-blush-200'
          }`}
        >
          {activeBubble}
        </div>
      )}

      <button
        type="button"
        onClick={handlePet}
        title="Tap Poke!"
        aria-label="Poke the cat"
        className="group relative flex items-end justify-center focus:outline-none active:scale-95 transition-transform"
      >
        <div className="relative flex flex-col items-center">
          <img
            key={activeSprite}
            src={activeSprite}
            onError={handlePokeImgError}
            alt={`Poke the cat (${mood})`}
            draggable={false}
            className={`${imgClassName} object-contain object-bottom drop-shadow-[0_3px_5px_rgba(65,50,55,0.24)] ${animClass}`}
          />
          {showShadow && (
            <div className="w-12 h-1 rounded-full bg-amber-950/20 -mt-1 blur-[1px] pointer-events-none" />
          )}
        </div>
      </button>
    </div>
  );
}
