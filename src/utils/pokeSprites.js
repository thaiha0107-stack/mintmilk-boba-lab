export const POKE_FALLBACK_SPRITE = '/poke/poke-wave.png';

export const POKE_SPRITES = {
  wave: '/poke/poke-wave.png',
  think: '/poke/poke-think.png',
  focus: '/poke/poke-focus.png',
  happy: '/poke/poke-happy.png',
  cheer: '/poke/poke-cheer.png',
  thumbsup: '/poke/poke-thumbsup.png',
  'serve-duo': '/poke/poke-serve-duo.png',
  love: '/poke/poke-love.png',
  dizzy: '/poke/poke-dizzy.png',
  cry: '/poke/poke-cry.png',
  shock: '/poke/poke-shock.png',
  laugh: '/poke/poke-laugh.png',
  bye: '/poke/poke-bye.png',
  sleep: '/poke/poke-sleep.png',
  sip: '/poke/poke-sip.png',
  full: '/poke/poke-full.png',

  // Backward-compatible aliases
  idle: '/poke/poke-wave.png',
  study: '/poke/poke-study.png',
  correct: '/poke/poke-happy.png',
  wrong: '/poke/poke-dizzy.png',
  crafting: '/poke/poke-focus.png',
};

export function resolvePokeSprite(mood) {
  return POKE_SPRITES[mood] || POKE_FALLBACK_SPRITE;
}

export function handlePokeImgError(e) {
  const img = e.currentTarget;
  if (!img.dataset.pokeFallbackApplied) {
    img.dataset.pokeFallbackApplied = '1';
    if (!img.src.endsWith(POKE_FALLBACK_SPRITE)) {
      img.src = POKE_FALLBACK_SPRITE;
      return;
    }
  }
  img.style.visibility = 'hidden';
}
