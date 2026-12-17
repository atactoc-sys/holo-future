import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import Hologram, { THEMES } from './Hologram.jsx';
import config from './config.js';
import { chime } from './sound.js';

const SHAPES = { portrait: 'Portrait', layers: 'Layers', heart: 'Heart', galaxy: 'Galaxy' };
const SPOTS = [[13, 18], [87, 30], [13, 62], [87, 72], [50, 7], [50, 92]];
const HOLD = 2400; // ms she has to hold the sync button

// text that "decodes" from random symbols
function Decode({ text }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const id = setInterval(() => setN((v) => (v >= text.length ? v : v + 2)), 30);
    return () => clearInterval(id);
  }, [text]);
  const noise = text.slice(n).replace(/[^ ]/g, () => '01<>/*+#'[(Math.random() * 8) | 0]);
  return <p aria-label={text}>{text.slice(0, n)}<span className="noise">{noise}</span></p>;
}

export default function App() {
  const [open, setOpen] = useState(false);
  const [shape, setShape] = useState('portrait');
  const [theme, setTheme] = useState('cyan');
  const [found, setFound] = useState([]);
  const [node, setNode] = useState(null);
  const [synced, setSynced] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sound, setSound] = useState(true);
  const [hasPhoto, setHasPhoto] = useState(true);
  const [photo, setPhoto] = useState(import.meta.env.BASE_URL + config.photo);
  const root = useRef(null);
  const holding = useRef(0);
  const total = config.memories.length;
  const all = found.length === total;
  const play = (n) => sound && chime(n);
  const editing = new URLSearchParams(location.search).has('edit');

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.gate > *', { y: 24, opacity: 0, duration: 1.1, stagger: 0.18, ease: 'power3.out' });
    }, root);
    return () => { ctx.revert(); cancelAnimationFrame(holding.current); };
  }, []);

  useEffect(() => {
    if (node !== null) gsap.fromTo('.panel', { y: 30, opacity: 0, scale: 0.96 }, { y: 0, opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(1.5)' });
  }, [node]);

  const begin = () => {
    window.DeviceOrientationEvent?.requestPermission?.().catch(() => {});
    play(0);
    gsap.to('.gate', { opacity: 0, scale: 1.08, duration: 0.6, onComplete: () => setOpen(true) });
  };

  const burst = (x, y, count = 8) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < count; i++) {
      const s = document.createElement('span');
      s.className = 'bit';
      s.textContent = i % 2 ? '♥' : '✦';
      s.style.left = `${x}px`;
      s.style.top = `${y}px`;
      root.current.appendChild(s);
      const a = (i / count) * Math.PI * 2, r = gsap.utils.random(40, 130);
      gsap.fromTo(s, { x: 0, y: 0, opacity: 1, scale: 1.3 }, {
        x: Math.cos(a) * r, y: Math.sin(a) * r, opacity: 0, scale: 0.4,
        duration: 1.2, ease: 'power3.out', onComplete: () => s.remove(),
      });
    }
  };

  const decode = (i, e) => {
    burst(e.clientX, e.clientY, 10);
    play(i);
    setNode(i);
    setFound((f) => (f.includes(i) ? f : [...f, i]));
  };

  const startHold = () => {
    cancelAnimationFrame(holding.current);
    setShape('heart');
    let start;
    const step = (now) => {
      start ??= now;
      const k = Math.min(1, (now - start) / HOLD);
      setProgress(k);
      if (k < 1) holding.current = requestAnimationFrame(step);
      else {
        setSynced(true);
        play(4);
        navigator.vibrate?.([60, 80, 60]);
        for (let i = 0; i < 6; i++)
          setTimeout(() => burst(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.15 + Math.random() * 0.5), 16), i * 220);
      }
    };
    holding.current = requestAnimationFrame(step);
  };
  const stopHold = () => {
    if (synced || !progress) return;
    cancelAnimationFrame(holding.current);
    setProgress(0);
    setShape('portrait');
  };

  const choosePhoto = (e) => {
    const file = e.target.files?.[0];
    if (file) setPhoto(URL.createObjectURL(file));
  };

  return (
    <main ref={root}>
      <div className="grid" aria-hidden="true" />
      <Hologram photo={photo} initial={config.herName.charAt(0).toUpperCase()} open={open} shape={shape} theme={theme}
        onPhoto={setHasPhoto} onTap={(x, y) => { if (open) { burst(x, y); play(2); } }} />

      {!open && (
        <section className="gate">
          <div className="orb" aria-hidden="true" />
          <p className="kicker">Incoming transmission</p>
          <h1>{config.herName}</h1>
          <p>Someone made you a hologram.</p>
          <button className="primary" onClick={begin}>Start projection</button>
        </section>
      )}

      {open && (
        <>
          <header>
            <h1>{config.herName}</h1>
            <p aria-live="polite">{synced ? 'Hearts in sync' : `Memory fragments ${found.length} / ${total}`}</p>
          </header>
          <button className="mute" onClick={() => setSound(!sound)}>{sound ? 'Sound on' : 'Sound off'}</button>

          {node === null && !synced && (
            <div className="nodes">
              {config.memories.map((m, i) => (
                <button key={m.title} className={found.includes(i) ? 'node done' : 'node'}
                  style={{ left: `${SPOTS[i % 6][0]}%`, top: `${SPOTS[i % 6][1]}%`, animationDelay: `${i * -1.1}s` }}
                  onClick={(e) => decode(i, e)} aria-label={`Decode memory ${i + 1}`}><i /></button>
              ))}
            </div>
          )}

          {node !== null && (
            <article className="panel" role="dialog">
              <h2>{config.memories[node].title}</h2>
              <Decode text={config.memories[node].text} />
              <button className="primary" onClick={() => setNode(null)}>{all ? 'Unlock the last step' : 'Keep scanning'}</button>
            </article>
          )}

          {synced && (
            <article className="panel" role="dialog">
              <Decode text={config.message} />
              <p className="sign">Yours, {config.from}</p>
              <button className="primary" onClick={() => { setSynced(false); setProgress(0); setShape('portrait'); }}>See yourself again</button>
            </article>
          )}

          <footer>
            {all && node === null && !synced && (
              <button className="sync" style={{ '--p': progress }}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); startHold(); }}
                onPointerUp={stopHold} onPointerCancel={stopHold} onContextMenu={(e) => e.preventDefault()}
                onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) startHold(); }}
                onKeyUp={stopHold}>
                Hold to sync our hearts
              </button>
            )}
            <div className="row" role="group" aria-label="Shape">
              {Object.entries(SHAPES).map(([k, label]) => (
                <button key={k} aria-pressed={shape === k} onClick={() => setShape(k)}>{label}</button>
              ))}
            </div>
            <div className="row" role="group" aria-label="Colour">
              {Object.entries(THEMES).map(([k, t]) => (
                <button key={k} aria-pressed={theme === k} onClick={() => setTheme(k)}>{t.label}</button>
              ))}
            </div>
          </footer>
        </>
      )}

      {!hasPhoto && (
        <label className="missing">
          Photo not found. Add it as public/{config.photo}, or tap here to choose one for a preview.
          <input type="file" accept="image/*" onChange={choosePhoto} hidden />
        </label>
      )}
      {editing && <label className="pick">Try a photo<input type="file" accept="image/*" onChange={choosePhoto} hidden /></label>}
    </main>
  );
}
