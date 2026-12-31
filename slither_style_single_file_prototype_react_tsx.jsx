/*
README — Slither‑style Single‑File Prototype (React + TypeScript)

How to run:
1) Paste this single file into GPT‑5 Canvas as a React file and press “Run/Preview”.
2) Controls: A/D or ◀/▶ to steer. W/▲ to speed‑boost. P to pause. M to mute/unmute. 
3) Goal: Eat the dots. Each bite grows your snake and increases score.

Tech notes:
- Uses requestAnimationFrame with delta time.
- Game logic is decoupled from rendering (see update() vs render()).
- No assets; all shapes are drawn procedurally on <canvas>.
- Simple camera follows the player across a large world.
- Code is intentionally compact and commented for easy extension (bots, skins, etc.).
*/

import React, { useEffect, useRef, useState } from "react";

// ---------------------- Types & Constants ----------------------
type Vec = { x: number; y: number };

type GameState = {
  running: boolean;
  muted: boolean;
  world: { w: number; h: number };
  snake: {
    path: Vec[]; // polyline of head->tail
    length: number; // current total length (px)
    targetLength: number; // grows when eating
    angle: number; // facing (rad)
    speed: number; // base speed (px/s)
    boost: number; // 0..1
    radius: number; // visual radius
  };
  foods: Vec[];
  score: number;
};

const WORLD_W = 4000;
const WORLD_H = 4000;
const N_FOOD = 120;
const FOOD_RADIUS = 6;
const GROW_PER_FOOD = 60; // how many pixels of body to add per food
const TURN_RATE = Math.PI * 1.6; // rad/s
const BOOST_SPEED = 1.8; // multiplier when boosting

// ---------------------- Utilities ----------------------
const rand = (min: number, max: number) => Math.random() * (max - min) + min;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const dist2 = (a: Vec, b: Vec) => {
  const dx = a.x - b.x, dy = a.y - b.y; return dx*dx + dy*dy;
};

// Simple audio beep when eating
function makeBeep(muted: boolean) {
  if (muted || typeof window === 'undefined' || !(window as any).AudioContext) return;
  const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
  const ctx = new AC();
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine'; o.frequency.value = 660;
  g.gain.value = 0.001; // quiet
  o.connect(g); g.connect(ctx.destination);
  o.start();
  // quick chirp
  g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
  o.stop(ctx.currentTime + 0.14);
}

// ---------------------- Game Logic (decoupled) ----------------------
function initGame(): GameState {
  const start: Vec = { x: WORLD_W / 2, y: WORLD_H / 2 };
  return {
    running: true,
    muted: false,
    world: { w: WORLD_W, h: WORLD_H },
    snake: {
      path: [start],
      length: 60,
      targetLength: 60,
      angle: rand(0, Math.PI * 2),
      speed: 200,
      boost: 0,
      radius: 10,
    },
    foods: Array.from({ length: N_FOOD }, () => ({ x: rand(50, WORLD_W - 50), y: rand(50, WORLD_H - 50) })),
    score: 0,
  };
}

function steer(state: GameState, input: { left: boolean; right: boolean; boost: boolean }, dt: number) {
  const s = state.snake;
  const turn = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  s.angle += turn * TURN_RATE * dt;
  s.boost = input.boost ? 1 : 0;
}

function moveSnake(state: GameState, dt: number) {
  const s = state.snake;
  const spd = s.speed * (s.boost > 0 ? BOOST_SPEED : 1);
  const dx = Math.cos(s.angle) * spd * dt;
  const dy = Math.sin(s.angle) * spd * dt;

  // new head position
  const head = { x: clamp(s.path[0].x + dx, 0, state.world.w), y: clamp(s.path[0].y + dy, 0, state.world.h) };
  s.path.unshift(head);

  // Trim tail to maintain total length
  let total = 0;
  for (let i = 0; i < s.path.length - 1; i++) {
    const a = s.path[i], b = s.path[i + 1];
    const seg = Math.hypot(a.x - b.x, a.y - b.y);
    total += seg;
    if (total > s.targetLength) {
      // Cut the tail within this segment
      const excess = total - s.targetLength;
      const t = clamp(1 - excess / seg, 0, 1);
      s.path.length = i + 2;
      s.path[i + 1] = { x: a.x + (b.x - a.x) * (1 - t), y: a.y + (b.y - a.y) * (1 - t) };
      break;
    }
  }
  // update displayed length smoothly
  s.length = Math.min(s.length + 200 * dt, s.targetLength);
}

function eatFood(state: GameState) {
  const head = state.snake.path[0];
  for (let i = 0; i < state.foods.length; i++) {
    const f = state.foods[i];
    if (dist2(head, f) < (state.snake.radius + FOOD_RADIUS) ** 2) {
      // Eat: grow and respawn this food elsewhere
      state.snake.targetLength += GROW_PER_FOOD;
      state.score += 1;
      state.foods[i] = { x: rand(30, state.world.w - 30), y: rand(30, state.world.h - 30) };
      makeBeep(state.muted);
    }
  }
}

function update(state: GameState, input: { left: boolean; right: boolean; boost: boolean }, dt: number) {
  steer(state, input, dt);
  moveSnake(state, dt);
  eatFood(state);
}

// ---------------------- Rendering ----------------------
function render(ctx: CanvasRenderingContext2D, state: GameState, view: { w: number; h: number }) {
  const { w, h } = view;
  const head = state.snake.path[0];
  // Camera centers on head
  const camX = clamp(head.x - w / 2, 0, state.world.w - w);
  const camY = clamp(head.y - h / 2, 0, state.world.h - h);

  // Clear
  ctx.clearRect(0, 0, w, h);

  // Background grid
  ctx.save();
  ctx.translate(-camX, -camY);
  ctx.fillStyle = "#0b0f19"; // deep background
  ctx.fillRect(camX, camY, w, h);
  const grid = 100;
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#1a2336";
  const x0 = Math.floor(camX / grid) * grid;
  const y0 = Math.floor(camY / grid) * grid;
  for (let x = x0; x < camX + w; x += grid) {
    ctx.beginPath(); ctx.moveTo(x, camY); ctx.lineTo(x, camY + h); ctx.stroke();
  }
  for (let y = y0; y < camY + h; y += grid) {
    ctx.beginPath(); ctx.moveTo(camX, y); ctx.lineTo(camX + w, y); ctx.stroke();
  }

  // Foods
  for (const f of state.foods) {
    ctx.beginPath();
    ctx.fillStyle = "#ffd166";
    ctx.arc(f.x, f.y, FOOD_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }

  // Snake body as thick polyline with rounded joins
  const s = state.snake;
  ctx.lineWidth = s.radius * 2;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = "#6ee7b7"; // mint
  ctx.beginPath();
  ctx.moveTo(s.path[0].x, s.path[0].y);
  const maxPoints = 300; // render budget
  for (let i = 1; i < Math.min(s.path.length, maxPoints); i++) {
    const p = s.path[i];
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();

  // Head highlight
  ctx.beginPath(); ctx.fillStyle = "#34d399"; ctx.arc(head.x, head.y, s.radius * 0.9, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

// ---------------------- React Component ----------------------
export default function SlitherLite() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [state, setState] = useState<GameState>(() => initGame());
  const [playing, setPlaying] = useState(true);
  const [hud, setHud] = useState({ fps: 0 });

  // Input state (keyboard & touch)
  const inputRef = useRef({ left: false, right: false, boost: false });

  useEffect(() => {
    const onKey = (e: KeyboardEvent, down: boolean) => {
      if (e.repeat) return;
      switch (e.key.toLowerCase()) {
        case 'arrowleft': case 'a': inputRef.current.left = down; break;
        case 'arrowright': case 'd': inputRef.current.right = down; break;
        case 'arrowup': case 'w': inputRef.current.boost = down; break;
        case 'p': if (down) togglePlay(); break;
        case 'm': if (down) toggleMute(); break;
        default: break;
      }
    };
    window.addEventListener('keydown', (e) => onKey(e, true));
    window.addEventListener('keyup', (e) => onKey(e, false));
    return () => {
      window.removeEventListener('keydown', (e) => onKey(e, true));
      window.removeEventListener('keyup', (e) => onKey(e, false));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resize canvas to device pixels
  useEffect(() => {
    const cvs = canvasRef.current!;
    const resizer = () => {
      const dpr = window.devicePixelRatio || 1;
      cvs.width = Math.floor(cvs.clientWidth * dpr);
      cvs.height = Math.floor(cvs.clientHeight * dpr);
      const ctx = cvs.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // draw in CSS pixels
    };
    resizer();
    window.addEventListener('resize', resizer);
    return () => window.removeEventListener('resize', resizer);
  }, []);

  // Main loop
  useEffect(() => {
    let raf = 0; let last = performance.now(); let frames = 0; let acc = 0;
    const tick = (t: number) => {
      const dt = Math.min((t - last) / 1000, 0.05); // clamp huge stalls
      last = t; frames++; acc += dt; if (acc >= 0.5) { setHud({ fps: Math.round(frames / acc) }); frames = 0; acc = 0; }

      setState((prev) => {
        const next = { ...prev, snake: { ...prev.snake, path: [...prev.snake.path] }, foods: [...prev.foods] };
        if (next.running && playing) {
          update(next, inputRef.current, dt);
        }
        const cvs = canvasRef.current!; const ctx = cvs.getContext('2d');
        if (ctx) render(ctx, next, { w: cvs.clientWidth, h: cvs.clientHeight });
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const togglePlay = () => setPlaying((p) => !p);
  const toggleMute = () => setState((s) => ({ ...s, muted: !s.muted }));
  const reset = () => { setState(initGame()); setPlaying(true); };

  // Touch controls (simple left/right/boost)
  const TouchBtn: React.FC<{ label: string; onDown: () => void; onUp: () => void }>
    = ({ label, onDown, onUp }) => (
      <button
        className="px-3 py-2 rounded-2xl shadow bg-white/10 hover:bg-white/20 border border-white/20"
        onMouseDown={onDown} onMouseUp={onUp} onMouseLeave={onUp}
        onTouchStart={(e) => { e.preventDefault(); onDown(); }}
        onTouchEnd={(e) => { e.preventDefault(); onUp(); }}>
        {label}
      </button>
    );

  return (
    <div className="w-full h-full bg-slate-900 text-slate-100 select-none">
      {/* Top Bar */}
      <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between">
        <div className="text-xl font-semibold tracking-wide">Slither‑Lite</div>
        <div className="flex items-center gap-2">
          <button className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20" onClick={togglePlay}>
            {playing ? 'Pause' : 'Play'} (P)
          </button>
          <button className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20" onClick={toggleMute}>
            {state.muted ? 'Unmute' : 'Mute'} (M)
          </button>
          <button className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20" onClick={reset}>
            Reset
          </button>
        </div>
      </div>

      {/* HUD */}
      <div className="absolute left-3 bottom-3 z-10 text-sm opacity-90">
        <div>Score: <b>{state.score}</b></div>
        <div>Length: <b>{Math.round(state.snake.length)}</b></div>
        <div>FPS: <b>{hud.fps}</b></div>
      </div>

      {/* Touch Controls (optional, small) */}
      <div className="absolute right-3 bottom-3 z-10 flex gap-2 items-center opacity-90">
        <TouchBtn label="◀" onDown={() => (inputRef.current.left = true)} onUp={() => (inputRef.current.left = false)} />
        <TouchBtn label="▶" onDown={() => (inputRef.current.right = true)} onUp={() => (inputRef.current.right = false)} />
        <TouchBtn label="▲" onDown={() => (inputRef.current.boost = true)} onUp={() => (inputRef.current.boost = false)} />
      </div>

      {/* Canvas Stage */}
      <div className="w-full h-full grid">
        <canvas ref={canvasRef} className="w-full h-[calc(100vh-0px)]" />
      </div>

      {/* Minimal instructions overlay */}
      <div className="absolute top-14 left-1/2 -translate-x-1/2 z-10 text-xs text-slate-300">
        Controls: A/D or ◀/▶ to steer · W/▲ boost · P pause · M mute
      </div>
    </div>
  );
}
