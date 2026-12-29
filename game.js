/**
 * G0551 : KALIEDO CARILLON
 * 2D HTML5 Canvas Puzzle Racing Game - Foundation
 */

const GameState = Object.freeze({
  START: "START",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  WIN: "WIN",
  GAME_OVER: "GAME_OVER",
});

/**
 * Architecture for the five progress stages.
 * Each stage defines its name, time limit (seconds), target score/distance,
 * and visual accent color for the kaleidoscopic track.
 */
const STAGES = [
  { id: 1, name: "I. Dawn Chime", timeLimit: 45, targetScore: 500, accent: "#4deeea" },
  { id: 2, name: "II. Prism Gate", timeLimit: 45, targetScore: 1200, accent: "#f5c451" },
  { id: 3, name: "III. Resonance", timeLimit: 40, targetScore: 2000, accent: "#ff4ecd" },
  { id: 4, name: "IV. Mirror Spire", timeLimit: 40, targetScore: 3000, accent: "#7bff7b" },
  { id: 5, name: "V. Grand Carillon", timeLimit: 35, targetScore: 4500, accent: "#ffffff" },
];

class KaliedoCarillonGame {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");

    // UI Elements
    this.hud = document.getElementById("hud");
    this.hudStage = document.getElementById("hud-stage");
    this.hudScore = document.getElementById("hud-score");
    this.hudTimer = document.getElementById("hud-timer");

    this.screens = {
      [GameState.START]: document.getElementById("screen-start"),
      [GameState.PAUSED]: document.getElementById("screen-paused"),
      [GameState.WIN]: document.getElementById("screen-win"),
      [GameState.GAME_OVER]: document.getElementById("screen-gameover"),
    };

    // Core State
    this.state = GameState.START;
    this.currentStageIndex = 0;
    this.score = 0;
    this.stageTimeRemaining = STAGES[0].timeLimit;
    this.totalElapsedTime = 0;

    // Loop & Animation
    this.lastTimestamp = 0;
    this.rafId = null;
    this.environment = new Environment();

    // Viewport dimensions (CSS pixels)
    this.width = 0;
    this.height = 0;

    this.init();
  }

  init() {
    this.resizeCanvas();
    window.addEventListener("resize", () => this.resizeCanvas());
    this.bindControls();
    this.setState(GameState.START);
    this.startLoop();
  }

  /**
   * Responsive HTML5 canvas sizing with devicePixelRatio support.
   */
  resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  bindControls() {
    document.getElementById("start-btn").addEventListener("click", () => this.startNewGame());
    document.getElementById("pause-btn").addEventListener("click", () => this.togglePause());
    document.getElementById("resume-btn").addEventListener("click", () => this.setState(GameState.PLAYING));
    document.getElementById("restart-pause-btn").addEventListener("click", () => this.startNewGame());
    document.getElementById("play-again-win-btn").addEventListener("click", () => this.startNewGame());
    document.getElementById("retry-btn").addEventListener("click", () => this.startNewGame());

    window.addEventListener("keydown", (e) => {
      if (this.state === GameState.START && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        this.startNewGame();
      } else if (
        (this.state === GameState.PLAYING || this.state === GameState.PAUSED) &&
        (e.code === "Escape" || e.code === "KeyP")
      ) {
        this.togglePause();
      }
    });
  }

  setState(newState) {
    this.state = newState;

    // Hide all overlay screens
    Object.values(this.screens).forEach((el) => el.classList.add("hidden"));

    // Show HUD only during PLAYING or PAUSED
    if (newState === GameState.PLAYING || newState === GameState.PAUSED) {
      this.hud.classList.remove("hidden");
    } else {
      this.hud.classList.add("hidden");
    }

    if (this.screens[newState]) {
      this.screens[newState].classList.remove("hidden");
    }

    if (newState === GameState.PAUSED) {
      document.getElementById("pause-stage").textContent = this.currentStageIndex + 1;
    } else if (newState === GameState.WIN) {
      document.getElementById("win-score").textContent = Math.floor(this.score);
      document.getElementById("win-time").textContent = this.formatTime(this.totalElapsedTime);
    } else if (newState === GameState.GAME_OVER) {
      document.getElementById("gameover-stage").textContent = `${this.currentStageIndex + 1} / ${STAGES.length}`;
      document.getElementById("gameover-score").textContent = Math.floor(this.score);
    }

    this.updateHUD();
  }

  startNewGame() {
    this.currentStageIndex = 0;
    this.score = 0;
    this.totalElapsedTime = 0;
    this.loadStage(0);
    this.setState(GameState.PLAYING);
  }

  loadStage(index) {
    this.currentStageIndex = index;
    const stage = STAGES[index];
    this.stageTimeRemaining = stage.timeLimit;
    this.updateHUD();
  }

  advanceStage() {
    if (this.currentStageIndex + 1 < STAGES.length) {
      this.loadStage(this.currentStageIndex + 1);
    } else {
      this.setState(GameState.WIN);
    }
  }

  togglePause() {
    if (this.state === GameState.PLAYING) {
      this.setState(GameState.PAUSED);
    } else if (this.state === GameState.PAUSED) {
      this.setState(GameState.PLAYING);
    }
  }

  startLoop() {
    this.lastTimestamp = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - this.lastTimestamp) / 1000, 0.1);
      this.lastTimestamp = now;

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  update(dt) {
    this.environment.update(dt, this.width, this.height);

    if (this.state !== GameState.PLAYING) {
      return;
    }

    this.totalElapsedTime += dt;
    this.stageTimeRemaining -= dt;

    if (this.stageTimeRemaining <= 0) {
      this.stageTimeRemaining = 0;
      this.setState(GameState.GAME_OVER);
      return;
    }

    this.updateHUD();
  }

  updateHUD() {
    this.hudStage.textContent = `${this.currentStageIndex + 1} / ${STAGES.length}`;
    this.hudScore.textContent = String(Math.floor(this.score)).padStart(4, "0");
    this.hudTimer.textContent = this.formatTime(this.stageTimeRemaining);
  }

  formatTime(seconds) {
    const clamped = Math.max(0, seconds);
    const mins = Math.floor(clamped / 60);
    const secs = Math.floor(clamped % 60);
    const tenths = Math.floor((clamped % 1) * 10);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Deep background
    ctx.fillStyle = "#0b0d17";
    ctx.fillRect(0, 0, this.width, this.height);

    // Kaleidoscopic carillon environment
    const stage = STAGES[this.currentStageIndex];
    this.environment.render(ctx, this.width, this.height, stage.accent);

    if (this.state === GameState.PLAYING || this.state === GameState.PAUSED) {
      this.renderStageBanner(ctx, stage);
    }
  }

  renderStageBanner(ctx, stage) {
    ctx.save();
    ctx.fillStyle = "rgba(244, 246, 251, 0.75)";
    ctx.font = "600 14px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(stage.name.toUpperCase(), this.width / 2, this.height - 28);
    ctx.restore();
  }
}

/**
 * Phase 2: Fantasy Starred-Glass Environment
 * Renders the symmetrical rose window, musical carillon bells,
 * acoustic gates, crystal beam, and animated lighting/decorations.
 */
class Environment {
  constructor() {
    this.time = 0;
    this.motes = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 0.6180339887) % 1,
      y: (i * 0.3819660113) % 1,
      size: 1.2 + (i % 4) * 0.7,
      speed: 0.015 + (i % 5) * 0.008,
      phase: i * 1.1,
    }));
  }

  update(dt) {
    this.time += dt;
    for (const m of this.motes) {
      m.y -= m.speed * dt;
      if (m.y < -0.05) {
        m.y = 1.05;
      }
    }
  }

  render(ctx, width, height, accentColor) {
    const cx = width / 2;
    const cy = height / 2;

    this.renderStarredGlassBackdrop(ctx, width, height, cx, cy, accentColor);
    this.renderLightShafts(ctx, cx, cy, width, height, accentColor);
    this.renderRoseWindow(ctx, cx, cy, Math.min(width, height) * 0.32, accentColor);
    this.renderCrystalBeam(ctx, cx, cy, width, height, accentColor);
    this.renderAcousticGates(ctx, cx, cy, width, height, accentColor);
    this.renderMusicalBells(ctx, cx, cy, width, height, accentColor);
    this.renderDecorations(ctx, width, height, accentColor);
  }

  renderStarredGlassBackdrop(ctx, width, height, cx, cy, accentColor) {
    const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.hypot(cx, cy));
    grad.addColorStop(0, "rgba(38, 28, 68, 0.95)");
    grad.addColorStop(0.55, "rgba(15, 19, 38, 0.98)");
    grad.addColorStop(1, "#070912");

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle stained-glass diamond lattice
    ctx.save();
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.06;
    ctx.lineWidth = 1;
    const step = 90;
    for (let x = -height; x < width + height; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height * 0.5, height);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x - height * 0.5, height);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderLightShafts(ctx, cx, cy, width, height, accentColor) {
    ctx.save();
    ctx.translate(cx, cy);
    const rayCount = 6;
    const maxLen = Math.hypot(width, height) * 0.65;

    for (let i = 0; i < rayCount; i++) {
      const baseAngle = (i / rayCount) * Math.PI * 2 + this.time * 0.06;
      const pulse = 0.04 + 0.03 * Math.sin(this.time * 1.4 + i);
      ctx.fillStyle = accentColor;
      ctx.globalAlpha = pulse;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, maxLen, baseAngle - 0.09, baseAngle + 0.09);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  renderRoseWindow(ctx, cx, cy, radius, accentColor) {
    const petals = 12;
    const jewelColors = ["#4deeea", "#ff4ecd", "#f5c451", "#7b61ff"];

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.time * 0.08);

    // Outer filigree ring
    ctx.strokeStyle = "rgba(245, 196, 81, 0.45)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Symmetrical stained-glass petals
    for (let i = 0; i < petals; i++) {
      const angle = (i / petals) * Math.PI * 2;
      ctx.save();
      ctx.rotate(angle);

      ctx.fillStyle = jewelColors[i % jewelColors.length];
      ctx.globalAlpha = 0.14 + 0.05 * Math.sin(this.time * 2 + i);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(radius * 0.45, -radius * 0.22, radius * 0.92, 0);
      ctx.quadraticCurveTo(radius * 0.45, radius * 0.22, 0, 0);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    // Inner star core
    ctx.rotate(-this.time * 0.16);
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < petals; i++) {
      const r = i % 2 === 0 ? radius * 0.36 : radius * 0.18;
      const a = (i / petals) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }

  renderCrystalBeam(ctx, cx, cy, width, height, accentColor) {
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3.2);
    const beamWidth = 4 + pulse * 4;

    ctx.save();
    // Vertical crystal resonance beam through center
    const grad = ctx.createLinearGradient(cx - 24, 0, cx + 24, 0);
    grad.addColorStop(0, "transparent");
    grad.addColorStop(0.5, accentColor);
    grad.addColorStop(1, "transparent");

    ctx.globalAlpha = 0.18 + pulse * 0.14;
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 24, 0, 48, height);

    ctx.globalAlpha = 0.55;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cx - beamWidth / 2, 0, beamWidth, height);
    ctx.restore();
  }

  renderAcousticGates(ctx, cx, cy, width, height, accentColor) {
    const gateOffsets = [-width * 0.28, width * 0.28];
    const gateH = Math.min(height * 0.42, 240);

    ctx.save();
    for (const offsetX of gateOffsets) {
      const gx = cx + offsetX;
      const gy = cy;

      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.55;

      // Left & right gate pillars
      ctx.beginPath();
      ctx.moveTo(gx - 18, gy - gateH / 2);
      ctx.lineTo(gx - 18, gy + gateH / 2);
      ctx.moveTo(gx + 18, gy - gateH / 2);
      ctx.lineTo(gx + 18, gy + gateH / 2);
      ctx.stroke();

      // Acoustic wave arcs inside gate
      for (let w = 0; w < 3; w++) {
        const wavePhase = ((this.time * 1.6 + w * 0.33) % 1);
        ctx.globalAlpha = (1 - wavePhase) * 0.45;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 14 * wavePhase + 4, (gateH * 0.35) * wavePhase + 10, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  renderMusicalBells(ctx, cx, cy, width, height, accentColor) {
    const bellPositions = [
      { x: cx - width * 0.22, y: height * 0.16 },
      { x: cx + width * 0.22, y: height * 0.16 },
      { x: cx - width * 0.36, y: height * 0.26 },
      { x: cx + width * 0.36, y: height * 0.26 },
    ];

    ctx.save();
    bellPositions.forEach((pos, idx) => {
      const sway = Math.sin(this.time * 2.2 + idx * 1.3) * 0.12;
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(sway);

      // Bell silhouette
      ctx.fillStyle = "rgba(245, 196, 81, 0.8)";
      ctx.strokeStyle = "#fff5d6";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-10, 14);
      ctx.quadraticCurveTo(-12, -2, 0, -10);
      ctx.quadraticCurveTo(12, -2, 10, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Clapper
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, 16, 3, 0, Math.PI * 2);
      ctx.fill();

      // Harmonic ring ripple
      const ripple = (this.time * 0.8 + idx * 0.25) % 1;
      ctx.strokeStyle = accentColor;
      ctx.globalAlpha = (1 - ripple) * 0.35;
      ctx.beginPath();
      ctx.arc(0, 6, 12 + ripple * 24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    });
    ctx.restore();
  }

  renderDecorations(ctx, width, height, accentColor) {
    ctx.save();
    for (const m of this.motes) {
      const x = m.x * width + Math.sin(this.time * 1.5 + m.phase) * 12;
      const y = m.y * height;
      const alpha = 0.25 + 0.35 * Math.sin(this.time * 2.5 + m.phase);

      ctx.fillStyle = m.size > 2.2 ? accentColor : "#ffffff";
      ctx.globalAlpha = Math.max(0.05, alpha);
      ctx.beginPath();
      ctx.arc(x, y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

window.addEventListener("DOMContentLoaded", () => {
  window.game = new KaliedoCarillonGame();
});
