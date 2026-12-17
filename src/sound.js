let ctx;
export function chime(step = 0) {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();
  const base = [523.25, 587.33, 659.25, 783.99, 880][step % 5];
  [1, 1.5, 2].forEach((m, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    const t = ctx.currentTime + i * 0.09;
    o.frequency.value = base * m;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07 / (i + 1), t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 1.5);
  });
}
