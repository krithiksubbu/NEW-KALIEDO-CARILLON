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
    this.bgRotation = 0;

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
    this.bgRotation += dt * 0.25;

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

    // Kaleidoscopic carillon background motif
    const stage = STAGES[this.currentStageIndex];
    this.renderKaleidoscopeBackdrop(ctx, stage.accent);

    if (this.state === GameState.PLAYING || this.state === GameState.PAUSED) {
      this.renderStageBanner(ctx, stage);
    }
  }

  renderKaleidoscopeBackdrop(ctx, accentColor) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const maxRadius = Math.hypot(cx, cy) * 0.75;
    const spokes = 12;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.bgRotation);
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 1.5;

    for (let r = 80; r < maxRadius; r += 90) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = 0; i < spokes; i++) {
      const angle = (i / spokes) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * maxRadius, Math.sin(angle) * maxRadius);
      ctx.stroke();
    }

    ctx.restore();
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

window.addEventListener("DOMContentLoaded", () => {
  window.game = new KaliedoCarillonGame();
});
