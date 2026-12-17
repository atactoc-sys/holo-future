import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { vertexShader, fragmentShader } from './shaders.js';
import { buildParticles, W, H } from './particles.js';

export const THEMES = {
  cyan: { label: 'Cyan', a: '#1668ff', b: '#7dfff0', photo: 0 },
  violet: { label: 'Ultraviolet', a: '#7a2cff', b: '#ff8ad8', photo: 0 },
  real: { label: 'True colour', a: '#1668ff', b: '#7dfff0', photo: 1 },
};

export default function Hologram({ photo, initial, open, shape, theme, onTap, onPhoto }) {
  const mount = useRef(null);
  const uniforms = useRef(null);
  const tap = useRef(onTap);
  tap.current = onTap;

  if (!uniforms.current) {
    const u = (value) => ({ value });
    uniforms.current = {
      uTime: u(0), uAssemble: u(0), uHeart: u(0), uDust: u(0), uSlice: u(0),
      uScale: u(600), uSize: u(0.02), uBurst: u(1), uPointerOn: u(0),
      uPointer: u(new THREE.Vector2()), uBurstAt: u(new THREE.Vector2()),
      uTintA: u(new THREE.Color(THEMES.cyan.a)), uTintB: u(new THREE.Color(THEMES.cyan.b)),
      uPhotoColor: u(0),
    };
  }

  // scene: rebuilt only when the photo changes
  useEffect(() => {
    const el = mount.current;
    const U = uniforms.current;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false });
    } catch {
      el.textContent = 'This device could not start 3D graphics. Try another browser.';
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
    const group = new THREE.Group();
    scene.add(group);

    let points, frame, dead = false;
    buildParticles(photo, initial).then((d) => {
      if (dead) return;
      onPhoto?.(!d.missing);
      const geo = new THREE.BufferGeometry();
      const attr = (name, arr, n) => geo.setAttribute(name, new THREE.BufferAttribute(arr, n));
      attr('position', d.position, 3);
      attr('aScatter', d.scatter, 3);
      attr('aHeart', d.heart, 3);
      attr('aColor', d.color, 3);
      attr('aSeed', d.seed, 1);
      attr('aKind', d.kind, 1);
      U.uSize.value = d.spacing * 1.75;
      const mat = new THREE.ShaderMaterial({
        uniforms: U, vertexShader, fragmentShader,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      group.add(points);
    });

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.z = Math.max((H * 1.44) / 2 / half, (W * 1.02) / 2 / (half * camera.aspect));
      camera.updateProjectionMatrix();
      U.uScale.value = (h * renderer.getPixelRatio()) / (2 * half);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    const look = { x: 0, y: 0 };
    let down = null;
    const toWorld = (e) => {
      const r = el.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const ny = 1 - ((e.clientY - r.top) / r.height) * 2;
      const hy = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
      return { nx, ny, x: nx * hy * camera.aspect, y: ny * hy };
    };
    const move = (e) => {
      const p = toWorld(e);
      look.x = p.nx;
      look.y = p.ny;
      U.uPointer.value.set(p.x, p.y);
      U.uPointerOn.value = 1;
    };
    const press = (e) => {
      down = { x: e.clientX, y: e.clientY };
      move(e);
    };
    const release = (e) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12) {
        const p = toWorld(e);
        U.uBurstAt.value.set(p.x, p.y);
        gsap.fromTo(U.uBurst, { value: 0 }, { value: 1, duration: 1.4, ease: 'power2.out', overwrite: true });
        tap.current?.(e.clientX, e.clientY);
      }
      down = null;
      if (e.pointerType !== 'mouse') U.uPointerOn.value = 0;
    };
    const leave = () => { U.uPointerOn.value = 0; down = null; };
    // tilting the phone turns the portrait too
    const tilt = (e) => {
      if (e.gamma == null || down) return;
      look.x = THREE.MathUtils.clamp(e.gamma / 25, -1, 1);
      look.y = THREE.MathUtils.clamp((45 - e.beta) / 25, -1, 1);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', press);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('pointercancel', leave);
    addEventListener('deviceorientation', tilt);

    const render = (ms) => {
      const t = ms / 1000;
      U.uTime.value = reduced ? 0 : t;
      const idle = reduced ? 0 : Math.sin(t * 0.5) * 0.12;
      group.rotation.y += (look.x * 0.45 + idle - group.rotation.y) * 0.05;
      group.rotation.x += (-look.y * 0.22 - group.rotation.x) * 0.05;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(render);
    };
    frame = requestAnimationFrame(render);

    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
      removeEventListener('deviceorientation', tilt);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', press);
      el.removeEventListener('pointerup', release);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointercancel', leave);
      points?.geometry.dispose();
      points?.material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [photo, initial]);

  useEffect(() => {
    if (open) gsap.to(uniforms.current.uAssemble, { value: 1, duration: 4.2, ease: 'power1.inOut' });
  }, [open]);

  useEffect(() => {
    const U = uniforms.current;
    const go = { duration: 2, ease: 'power3.inOut', overwrite: true };
    gsap.to(U.uHeart, { value: shape === 'heart' ? 1 : 0, ...go });
    gsap.to(U.uDust, { value: shape === 'galaxy' ? 1 : 0, ...go });
    gsap.to(U.uSlice, { value: shape === 'layers' ? 1 : 0, ...go });
  }, [shape]);

  useEffect(() => {
    const U = uniforms.current;
    const t = THEMES[theme];
    const a = new THREE.Color(t.a), b = new THREE.Color(t.b);
    gsap.to(U.uTintA.value, { r: a.r, g: a.g, b: a.b, duration: 1 });
    gsap.to(U.uTintB.value, { r: b.r, g: b.g, b: b.b, duration: 1 });
    gsap.to(U.uPhotoColor, { value: t.photo, duration: 1 });
  }, [theme]);

  return <div className="stage" ref={mount} role="img" aria-label="Holographic portrait. Drag to turn it, tap to send a ripple." />;
}
