// Shared readout toggle for the applied showcases. On a narrow phone, or a coarse
// pointer with a small viewport, the card starts as a slim bar; tap to expand.
export function isCompactReadout(media = (q) => matchMedia(q)) {
  return media('(max-width: 600px)').matches
    || (media('(pointer: coarse)').matches
        && (media('(max-width: 760px)').matches || media('(max-height: 600px)').matches));
}

export function wireCardToggle() {
  const btn = document.getElementById('card-toggle');
  const card = document.getElementById('card');
  if (!btn || !card) return;
  if (isCompactReadout()) {
    card.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
  }
  btn.addEventListener('click', () => {
    const open = card.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
  });
}
