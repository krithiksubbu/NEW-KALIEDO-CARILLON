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
  { id: 1, name: "I. Dawn Chime", timeLimit: 45, targetChord: [0, 2, 4], accent: "#4deeea" },
  { id: 2, name: "II. Prism Gate", timeLimit: 45, targetChord: [1, 3, 5], accent: "#f5c451" },
  { id: 3, name: "III. Resonance", timeLimit: 40, targetChord: [0, 1, 3, 4], accent: "#ff4ecd" },
  { id: 4, name: "IV. Mirror Spire", timeLimit: 40, targetChord: [0, 2, 3, 5], accent: "#7bff7b" },
  { id: 5, name: "V. Grand Carillon", timeLimit: 35, targetChord: [0, 1, 2, 4, 5], accent: "#ffffff" },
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
    this.muteBtn = document.getElementById("mute-btn");
    this.selectedStartStage = 0;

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
    this.audio = new CarillonAudio();
    this.playerController = new PlayerController(
      this.canvas,
      () => this.state === GameState.PLAYING,
      (shardIdx) => this.onShardStrike(shardIdx)
    );
    this.gatesUnlocked = false;
    this.gateOpenProgress = 0;
    this.stageClearDelay = 0;
    this.chordStep = 0;
    this.leftTargetDone = false;
    this.rightTargetDone = false;
    this.axisAngle = index >= 3 ? 0.32 : 0;
    this.checkAxisAlignment();
    this.axisAngle = 0;
    this.axesAligned = true;
    this.timingPhase = 0;
    this.tiltingBeam = new TiltingBeamSystem();
    this.chordStep = 0;
    this.leftTargetDone = false;
    this.rightTargetDone = false;
    this.axisAngle = index >= 3 ? 0.32 : 0;
    this.checkAxisAlignment();
    this.axisAngle = 0;
    this.axesAligned = true;
    this.timingPhase = 0;
    this.tiltingBeam = new TiltingBeamSystem();
    this.feedbackMessage = "";
    this.feedbackColor = "#4deeea";
    this.feedbackTimer = 0;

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
    document.getElementById("start-btn").addEventListener("click", () => this.startNewGame(this.selectedStartStage));
    document.getElementById("pause-btn").addEventListener("click", () => this.togglePause());
    document.getElementById("mute-btn").addEventListener("click", () => this.toggleMute());
    document.getElementById("resume-btn").addEventListener("click", () => this.setState(GameState.PLAYING));
    document.getElementById("restart-pause-btn").addEventListener("click", () => this.startNewGame(this.selectedStartStage));
    document.getElementById("play-again-win-btn").addEventListener("click", () => this.startNewGame(0));
    document.getElementById("retry-btn").addEventListener("click", () => this.startNewGame(this.currentStageIndex));
    document.getElementById("menu-win-btn").addEventListener("click", () => this.setState(GameState.START));
    document.getElementById("menu-gameover-btn").addEventListener("click", () => this.setState(GameState.START));

    document.querySelectorAll(".stage-preview .pip").forEach((pip) => {
      pip.addEventListener("click", () => {
        this.selectedStartStage = Number(pip.dataset.stage) || 0;
        document.querySelectorAll(".stage-preview .pip").forEach((p) => p.classList.remove("active"));
        pip.classList.add("active");
      });
    });

    window.addEventListener("keydown", (e) => {
      if (this.state === GameState.START && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        this.startNewGame();
      } else if (
        (this.state === GameState.PLAYING || this.state === GameState.PAUSED) &&
        (e.code === "Escape" || e.code === "KeyP")
      ) {
        this.togglePause();
      } else if (this.state === GameState.PLAYING && (e.code === "KeyZ" || e.code === "KeyX")) {
        const dir = e.code === "KeyX" ? 1 : -1;
        this.axisAngle += dir * 0.08;
        this.checkAxisAlignment();
      } else if (this.state === GameState.PLAYING && (e.code === "KeyJ" || e.code === "KeyL")) {
        this.tiltingBeam.applyTorque(e.code === "KeyL" ? 1 : -1);
      } else if (e.code === "KeyM") {
        this.toggleMute();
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

  toggleMute() {
    const muted = this.audio.toggleMute();
    this.muteBtn.textContent = muted ? "🔇" : "🔊";
  }

  startNewGame(startStage = 0) {
    this.currentStageIndex = startStage;
    this.score = 0;
    this.totalElapsedTime = 0;
    this.loadStage(startStage);
    this.audio.startAmbientMusic();
    this.setState(GameState.PLAYING);
  }

  loadStage(index) {
    this.currentStageIndex = index;
    const stage = STAGES[index];
    this.stageTimeRemaining = stage.timeLimit;
    this.gatesUnlocked = false;
    this.gateOpenProgress = 0;
    this.stageClearDelay = 0;
    this.chordStep = 0;
    this.leftTargetDone = false;
    this.rightTargetDone = false;
    this.axisAngle = index >= 3 ? 0.32 : 0;
    this.checkAxisAlignment();
    this.axisAngle = 0;
    this.axesAligned = true;
    this.timingPhase = 0;
    this.tiltingBeam = new TiltingBeamSystem();
    this.chordStep = 0;
    this.leftTargetDone = false;
    this.rightTargetDone = false;
    this.axisAngle = index >= 3 ? 0.32 : 0;
    this.checkAxisAlignment();
    this.axisAngle = 0;
    this.axesAligned = true;
    this.timingPhase = 0;
    this.tiltingBeam = new TiltingBeamSystem();
    this.feedbackMessage = "";
    this.feedbackColor = "#4deeea";
    this.feedbackTimer = 0;
    const shardCount = index === 0 ? 6 : 8;
    this.playerController.resetShards(this.width, this.height, shardCount);
    this.playerController.setTargetChord(stage.targetChord);
    this.tiltingBeam.reset();
    this.updateHUD();
  }

  checkAxisAlignment() {
    const norm = Math.abs(Math.sin(this.axisAngle * 3));
    const wasAligned = this.axesAligned;
    this.axesAligned = norm < 0.12;
    if (!wasAligned && this.axesAligned && this.state === GameState.PLAYING) {
      this.score += 100;
      this.feedbackMessage = "SYMMETRY AXES ALIGNED! +100";
      this.feedbackColor = "#7bff7b";
      this.feedbackTimer = 1.2;
      this.audio.playBellNote(5);
    }
  }

  evaluateTiming() {
    // Oscillates -1..1 via sin; center sweet spot is near 0
    const cursor = Math.sin(this.timingPhase * Math.PI * 2);
    if (Math.abs(cursor) <= 0.25) {
      return { label: "ACCURATE! +50", bonus: 50, color: "#7bff7b" };
    }
    if (cursor < -0.25) {
      return { label: "EARLY +10", bonus: 10, color: "#f5c451" };
    }
    return { label: "LATE +10", bonus: 10, color: "#4deeea" };
  }

  onShardStrike(shardIdx) {
    const stage = STAGES[this.currentStageIndex];
    const shard = this.playerController.shards[shardIdx];
    const isOrderedStage = this.currentStageIndex >= 2;

    if (isOrderedStage) {
      const expectedIdx = stage.targetChord[this.chordStep];
      if (shardIdx === expectedIdx) {
        this.audio.playBellNote(shardIdx);
        const timing = this.evaluateTiming();
        this.score += timing.bonus;
        this.feedbackMessage = timing.label;
        this.feedbackColor = timing.color;
        this.feedbackTimer = 0.9;
        this.chordStep++;
        // Dual target lane tracking (left-side shards >= 4, right-side shards <= 3)
        if (shardIdx >= 4) this.leftTargetDone = true;
        else this.rightTargetDone = true;

        if (this.chordStep >= stage.targetChord.length && !this.gatesUnlocked) {
          if (this.currentStageIndex >= 2 && (!this.leftTargetDone || !this.rightTargetDone)) {
            this.feedbackMessage = "COMPLETE BOTH LEFT & RIGHT TARGETS!";
            this.feedbackColor = "#f5c451";
            this.feedbackTimer = 1.2;
            return;
          }
          if (this.currentStageIndex === 4 && !this.axesAligned) {
            this.feedbackMessage = "ALIGN SYMMETRY AXES (Z/X) TO UNLOCK!";
            this.feedbackColor = "#f5c451";
            this.feedbackTimer = 1.4;
            return;
          }
          this.gatesUnlocked = true;
          this.stageClearDelay = 1.4;
          this.score += 350 + Math.floor(this.stageTimeRemaining * 12);
          this.feedbackMessage = "ORDERED CHORD SEQUENCE COMPLETE!";
          this.feedbackColor = "#7bff7b";
          this.feedbackTimer = 1.4;
          this.audio.playChordUnlock();
        }
      } else {
        this.audio.playDissonance();
        this.chordStep = 0;
    this.leftTargetDone = false;
    this.rightTargetDone = false;
    this.axisAngle = index >= 3 ? 0.32 : 0;
    this.checkAxisAlignment();
    this.axisAngle = 0;
    this.axesAligned = true;
    this.timingPhase = 0;
    this.tiltingBeam = new TiltingBeamSystem();
        this.playerController.setTargetChord(stage.targetChord);
        this.score = Math.max(0, this.score - 20);
        this.feedbackMessage = "SEQUENCE BROKEN! Strike in Order";
        this.feedbackColor = "#ff4ecd";
        this.feedbackTimer = 1.2;
      }
      return;
    }

    const isTarget = stage.targetChord.includes(shardIdx);
    if (shard && shard.activated && !isTarget) {
      // Incorrect harmonic node struck
      this.audio.playDissonance();
      this.score = Math.max(0, this.score - 15);
      this.feedbackMessage = "DISSONANCE! Wrong Harmonic Node";
      this.feedbackColor = "#ff4ecd";
      this.feedbackTimer = 1.1;
      return;
    }

    this.audio.playBellNote(shardIdx);
    const timing = this.evaluateTiming();
    this.score += timing.bonus;
    if (this.currentStageIndex >= 1) {
      if (timing.bonus >= 50) {
        this.tiltingBeam.angularVel *= 0.35;
        this.tiltingBeam.angle *= 0.65;
      } else {
        this.tiltingBeam.applyTorque(shardIdx % 2 === 0 ? -0.35 : 0.35);
      }
    }
    this.feedbackMessage = timing.bonus >= 50 ? "ACCURATE! +50 (Beam Stabilized)" : timing.label;
    this.feedbackColor = timing.color;
    this.feedbackTimer = 0.9;
    if (!this.gatesUnlocked && this.playerController.isChordMatched(stage.targetChord)) {
      this.gatesUnlocked = true;
      this.stageClearDelay = 1.4;
      this.score += 250 + Math.floor(this.stageTimeRemaining * 10);
      this.feedbackMessage = "HARMONIC CHORD MATCHED!";
      this.feedbackColor = "#7bff7b";
      this.feedbackTimer = 1.4;
      this.audio.playChordUnlock();
    }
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
    this.timingPhase = (this.timingPhase + dt * 0.75) % 1;
    if (this.feedbackTimer > 0) {
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
    }

    if (this.gatesUnlocked) {
      this.gateOpenProgress = Math.min(1, this.gateOpenProgress + dt * 1.8);
      this.stageClearDelay -= dt;
      if (this.stageClearDelay <= 0) {
        this.advanceStage();
        return;
      }
    } else {
      this.gateOpenProgress = Math.max(0, this.gateOpenProgress - dt * 2.5);
      this.stageTimeRemaining -= dt;
    }

    const gainedScore = this.playerController.update(dt, this.width, this.height);
    if (gainedScore > 0) {
      this.score += gainedScore;
    }

    if (this.currentStageIndex >= 1 && !this.gatesUnlocked) {
      const payloadDropped = this.tiltingBeam.update(dt);
      if (payloadDropped) {
        this.audio.playDissonance();
        this.score = Math.max(0, this.score - 30);
        this.feedbackMessage = "CRYSTAL PAYLOAD DROPPED! Balance with J / L";
        this.feedbackColor = "#ff4ecd";
        this.feedbackTimer = 1.4;
      }
    }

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
    this.environment.render(
      ctx,
      this.width,
      this.height,
      stage.accent,
      this.gatesUnlocked,
      this.gateOpenProgress,
      this.currentStageIndex
    );

    if (this.state === GameState.PLAYING || this.state === GameState.PAUSED) {
      this.renderSymmetryAxes(ctx, stage.accent);
      if (this.currentStageIndex >= 1) {
        this.tiltingBeam.render(ctx, this.width / 2, this.height / 2, this.width, stage.accent);
      }
      this.playerController.render(ctx, stage.accent);
      this.renderStageBanner(ctx, stage);
      this.renderChordProgress(ctx, stage);
      this.renderTimingMeter(ctx, stage.accent);
      if (this.currentStageIndex >= 2) {
        this.renderDualTargetStatus(ctx);
      }
      if (this.currentStageIndex === 0) {
        this.renderLevel1Tutorial(ctx, stage);
      }
      if (this.feedbackTimer > 0) {
        this.renderFeedbackToast(ctx);
      }
    }
  }

  renderChordProgress(ctx, stage) {
    const total = stage.targetChord.length;
    const spacing = 26;
    const startX = this.width / 2 - ((total - 1) * spacing) / 2;
    const y = this.height - 86;

    ctx.save();
    for (let i = 0; i < total; i++) {
      const x = startX + i * spacing;
      const isDone =
        this.currentStageIndex >= 2
          ? i < this.chordStep
          : Boolean(this.playerController.shards[stage.targetChord[i]]?.activated);
      const isCurrent = this.currentStageIndex >= 2 && i === this.chordStep;

      ctx.fillStyle = isDone ? "#f5c451" : isCurrent ? "#4deeea" : "rgba(255, 255, 255, 0.2)";
      ctx.beginPath();
      ctx.arc(x, y, isCurrent ? 7 : 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderDualTargetStatus(ctx) {
    ctx.save();
    ctx.font = "600 12px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = this.leftTargetDone ? "#7bff7b" : "#9aa4bf";
    ctx.fillText(`LEFT LANE: ${this.leftTargetDone ? "READY" : "LOCKED"}`, this.width * 0.28, 100);
    ctx.fillStyle = this.rightTargetDone ? "#7bff7b" : "#9aa4bf";
    ctx.fillText(`RIGHT LANE: ${this.rightTargetDone ? "READY" : "LOCKED"}`, this.width * 0.72, 100);
    ctx.restore();
  }

  renderTimingMeter(ctx, accentColor) {
    const barW = 200;
    const barH = 8;
    const x = this.width / 2 - barW / 2;
    const y = this.height - 112;
    const cursor = Math.sin(this.timingPhase * Math.PI * 2); // -1..1
    const cursorX = this.width / 2 + cursor * (barW / 2 - 6);

    ctx.save();
    // Track background
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, 4);
    ctx.fill();

    // Sweet spot center zone
    ctx.fillStyle = "rgba(123, 255, 123, 0.45)";
    ctx.fillRect(this.width / 2 - barW * 0.125, y, barW * 0.25, barH);

    // Moving timing cursor
    ctx.fillStyle = Math.abs(cursor) <= 0.25 ? "#7bff7b" : accentColor;
    ctx.beginPath();
    ctx.arc(cursorX, y + barH / 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  renderFeedbackToast(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, this.feedbackTimer * 1.5);
    ctx.fillStyle = this.feedbackColor;
    ctx.font = "700 15px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(this.feedbackMessage, this.width / 2, this.height - 60);
    ctx.restore();
  }

  renderSymmetryAxes(ctx, accentColor) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const radius = Math.min(this.width, this.height) * 0.34;
    const axes = 3; // 6-fold symmetry (3 adjustable axes through center)

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.axisAngle);
    ctx.strokeStyle = this.axesAligned ? "#7bff7b" : "#ff4ecd";
    ctx.globalAlpha = this.axesAligned ? 0.32 : 0.5;
    ctx.lineWidth = this.axesAligned ? 1.5 : 2;
    ctx.setLineDash([6, 8]);

    for (let i = 0; i < axes; i++) {
      const a = (i / axes) * Math.PI - Math.PI / 2;
      const x1 = Math.cos(a) * -radius;
      const y1 = Math.sin(a) * -radius;
      const x2 = Math.cos(a) * radius;
      const y2 = Math.sin(a) * radius;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Axis adjustment handle nodes
      ctx.fillStyle = this.axesAligned ? "#7bff7b" : accentColor;
      ctx.beginPath();
      ctx.arc(x2, y2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  renderLevel1Tutorial(ctx, stage) {
    ctx.save();
    ctx.fillStyle = "rgba(15, 19, 36, 0.78)";
    ctx.strokeStyle = stage.accent;
    ctx.lineWidth = 1;
    const boxW = Math.min(460, this.width - 40);
    const bx = (this.width - boxW) / 2;
    const by = 82;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, 44, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f4f6fb";
    ctx.font = "500 13px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    const msg = this.gatesUnlocked
      ? "Harmonic Chord Matched! Acoustic Gates Unlocked!"
      : "TUTORIAL: Strike the 3 glowing target shards (Click or Space) to unlock the gates.";
    ctx.fillText(msg, this.width / 2, by + 27);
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

  render(ctx, width, height, accentColor, gatesUnlocked = false, gateOpenProgress = 0, stageIndex = 0) {
    const cx = width / 2;
    const cy = height / 2;

    const roseRadius = stageIndex === 4 ? Math.min(width, height) * 0.42 : Math.min(width, height) * 0.32;
    const rosePetals = stageIndex === 4 ? 16 : 12;

    this.renderStarredGlassBackdrop(ctx, width, height, cx, cy, accentColor);
    this.renderLightShafts(ctx, cx, cy, width, height, accentColor);
    this.renderRoseWindow(ctx, cx, cy, roseRadius, accentColor, rosePetals);
    this.renderCrystalBeam(ctx, cx, cy, width, height, accentColor, stageIndex);
    this.renderAcousticGates(ctx, cx, cy, width, height, accentColor, gatesUnlocked, gateOpenProgress);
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

  renderRoseWindow(ctx, cx, cy, radius, accentColor, petals = 12) {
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

  renderCrystalBeam(ctx, cx, cy, width, height, accentColor, stageIndex = 0) {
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

    // Level 2+: Tilting harmonic beam & crystal payload
    if (stageIndex >= 1) {
      const tilt = Math.sin(this.time * 1.1) * 0.16;
      const beamLen = Math.min(width * 0.44, 340);
      const payloadOffset = Math.sin(this.time * 1.7) * (beamLen * 0.36);

      ctx.translate(cx, cy);
      ctx.rotate(tilt);

      ctx.strokeStyle = accentColor;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-beamLen / 2, 0);
      ctx.lineTo(beamLen / 2, 0);
      ctx.stroke();

      // Crystal payload riding the tilting beam
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.moveTo(payloadOffset, -14);
      ctx.lineTo(payloadOffset + 10, 0);
      ctx.lineTo(payloadOffset, 14);
      ctx.lineTo(payloadOffset - 10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  renderAcousticGates(ctx, cx, cy, width, height, accentColor, gatesUnlocked = false, gateOpenProgress = 0) {
    const gatePositions = [
      { x: cx - width * 0.28, y: cy },
      { x: cx + width * 0.28, y: cy },
      { x: cx - width * 0.4, y: cy },
      { x: cx + width * 0.4, y: cy },
    ];
    const gateH = Math.min(height * 0.38, 220);
    const slideOffset = gateOpenProgress * 22;

    ctx.save();
    for (const pos of gatePositions) {
      const gx = pos.x;
      const gy = pos.y;

      ctx.strokeStyle = gatesUnlocked ? "#f5c451" : accentColor;
      ctx.lineWidth = gatesUnlocked ? 3.5 : 2.5;
      ctx.globalAlpha = gatesUnlocked ? 0.92 : 0.55;

      // Left & right gate pillars (slide apart when opening)
      ctx.beginPath();
      ctx.moveTo(gx - 18 - slideOffset, gy - gateH / 2);
      ctx.lineTo(gx - 18 - slideOffset, gy + gateH / 2);
      ctx.moveTo(gx + 18 + slideOffset, gy - gateH / 2);
      ctx.lineTo(gx + 18 + slideOffset, gy + gateH / 2);
      ctx.stroke();

      // Gate status indicator above gate
      ctx.fillStyle = gatesUnlocked ? "#7bff7b" : "#ff4ecd";
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(gx, gy - gateH / 2 - 12, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Acoustic wave arcs inside gate
      for (let w = 0; w < 3; w++) {
        const wavePhase = (this.time * 1.6 + w * 0.33) % 1;
        ctx.strokeStyle = gatesUnlocked ? "#f5c451" : accentColor;
        ctx.globalAlpha = (1 - wavePhase) * 0.45;
        ctx.beginPath();
        ctx.ellipse(gx, gy, (14 + slideOffset) * wavePhase + 4, (gateH * 0.35) * wavePhase + 10, 0, 0, Math.PI * 2);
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

/**
 * Phase 3: Player Control — Interactive Crystal Shards
 * Supports keyboard & mouse selection, rotation, and interaction with
 * highlighting and smooth pulse/ripple animations.
 */
class PlayerController {
  constructor(canvas, isPlayingFn, onStrikeFn) {
    this.canvas = canvas;
    this.isPlaying = isPlayingFn;
    this.onStrike = onStrikeFn;
    this.shards = [];
    this.selectedIndex = 0;
    this.hoveredIndex = -1;
    this.ripples = [];
    this.pendingScore = 0;
    this.targetChord = [];

    this.bindEvents();
  }

  setTargetChord(chord) {
    this.targetChord = chord || [];
    for (const s of this.shards) {
      s.activated = false;
    }
  }

  isChordMatched(targetChord) {
    return targetChord.every((idx) => this.shards[idx] && this.shards[idx].activated);
  }

  resetShards(width, height, count = 6) {
    const jewelColors = ["#4deeea", "#f5c451", "#ff4ecd", "#7bff7b", "#7b61ff", "#ff8c42"];
    this.shards = Array.from({ length: count }, (_, i) => ({
      id: i,
      color: jewelColors[i % jewelColors.length],
      angle: ((i * 45) * Math.PI) / 180,
      displayAngle: ((i * 45) * Math.PI) / 180,
      scale: 1,
      pulse: 0,
      activated: false,
      x: 0,
      y: 0,
      radius: 26,
    }));
    this.selectedIndex = 0;
    this.hoveredIndex = -1;
    this.ripples = [];
    this.pendingScore = 0;
    this.layoutShards(width, height);
  }

  layoutShards(width, height) {
    const cx = width / 2;
    const cy = height / 2;
    const orbit = Math.min(width, height) * 0.25;
    this.shards.forEach((shard, i) => {
      const a = (i / this.shards.length) * Math.PI * 2 - Math.PI / 2;
      shard.x = cx + Math.cos(a) * orbit;
      shard.y = cy + Math.sin(a) * orbit;
    });
  }

  bindEvents() {
    this.canvas.addEventListener("mousemove", (e) => {
      if (!this.isPlaying()) return;
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      this.hoveredIndex = this.findShardAt(mx, my);
      this.canvas.style.cursor = this.hoveredIndex !== -1 ? "pointer" : "default";
    });

    this.canvas.addEventListener("mousedown", (e) => {
      if (!this.isPlaying()) return;
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = this.findShardAt(mx, my);
      if (hit !== -1) {
        if (this.selectedIndex === hit) {
          this.rotateShard(hit, 1);
          this.interactShard(hit);
        } else {
          this.selectedIndex = hit;
          this.shards[hit].pulse = 1;
        }
      }
    });

    window.addEventListener("keydown", (e) => {
      if (!this.isPlaying() || this.shards.length === 0) return;

      if (e.code === "ArrowRight" || e.code === "KeyD") {
        this.selectedIndex = (this.selectedIndex + 1) % this.shards.length;
        this.shards[this.selectedIndex].pulse = 0.8;
      } else if (e.code === "ArrowLeft" || e.code === "KeyA") {
        this.selectedIndex = (this.selectedIndex - 1 + this.shards.length) % this.shards.length;
        this.shards[this.selectedIndex].pulse = 0.8;
      } else if (e.code === "KeyE" || e.code === "ArrowUp" || e.code === "KeyR") {
        this.rotateShard(this.selectedIndex, 1);
      } else if (e.code === "KeyQ" || e.code === "ArrowDown") {
        this.rotateShard(this.selectedIndex, -1);
      } else if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        this.interactShard(this.selectedIndex);
      }
    });
  }

  findShardAt(mx, my) {
    for (let i = 0; i < this.shards.length; i++) {
      const s = this.shards[i];
      if (Math.hypot(mx - s.x, my - s.y) <= s.radius + 10) {
        return i;
      }
    }
    return -1;
  }

  rotateShard(index, direction) {
    const shard = this.shards[index];
    if (!shard) return;
    shard.angle += direction * (Math.PI / 4);
    shard.pulse = 1;
  }

  interactShard(index) {
    const shard = this.shards[index];
    if (!shard) return;
    shard.activated = !shard.activated;
    shard.pulse = 1.4;
    this.ripples.push({
      x: shard.x,
      y: shard.y,
      color: shard.color,
      progress: 0,
    });
    this.pendingScore += 25;
    if (this.onStrike) {
      this.onStrike(index);
    }
  }

  update(dt, width, height) {
    this.layoutShards(width, height);

    for (const s of this.shards) {
      // Smooth angular interpolation
      s.displayAngle += (s.angle - s.displayAngle) * Math.min(1, dt * 14);
      // Decay interaction pulse
      s.pulse = Math.max(0, s.pulse - dt * 3.5);
      s.scale = 1 + s.pulse * 0.18;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].progress += dt * 2.2;
      if (this.ripples[i].progress >= 1) {
        this.ripples.splice(i, 1);
      }
    }

    const scoreOut = this.pendingScore;
    this.pendingScore = 0;
    return scoreOut;
  }

  render(ctx, accentColor) {
    // Shard network connections between activated shards
    const activeShards = this.shards.filter((s) => s.activated);
    if (activeShards.length >= 2) {
      ctx.save();
      ctx.strokeStyle = "#f5c451";
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.beginPath();
      activeShards.forEach((s, idx) => {
        if (idx === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Interaction ripples
    for (const r of this.ripples) {
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = 1 - r.progress;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 24 + r.progress * 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Shards
    this.shards.forEach((s, i) => {
      const isSelected = i === this.selectedIndex;
      const isHovered = i === this.hoveredIndex;

      ctx.save();
      ctx.translate(s.x, s.y);

      // Highlight ring for selected, hovered, or target chord shard
      const isTarget = this.targetChord.includes(i);
      if (isTarget && !s.activated) {
        ctx.strokeStyle = "#f5c451";
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, s.radius + 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (isSelected || isHovered || s.activated) {
        ctx.strokeStyle = s.activated ? "#f5c451" : isSelected ? "#ffffff" : accentColor;
        ctx.globalAlpha = s.activated ? 0.95 : isSelected ? 0.9 : 0.55;
        ctx.lineWidth = isSelected || s.activated ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius + 8 + s.pulse * 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Crystal shard body
      ctx.rotate(s.displayAngle);
      ctx.scale(s.scale, s.scale);

      // Interactive symmetry shade (mirrored ghost reflection)
      ctx.save();
      ctx.scale(-1, 1);
      ctx.fillStyle = s.color;
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.moveTo(0, -s.radius * 1.18);
      ctx.lineTo(s.radius * 0.65, 0);
      ctx.lineTo(0, s.radius * 1.18);
      ctx.lineTo(-s.radius * 0.65, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = s.color;
      ctx.globalAlpha = isSelected ? 0.92 : 0.72;
      ctx.beginPath();
      ctx.moveTo(0, -s.radius);
      ctx.lineTo(s.radius * 0.6, 0);
      ctx.lineTo(0, s.radius);
      ctx.lineTo(-s.radius * 0.6, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Alignment indicator (top notch aligns when angle is a multiple of PI)
      const norm = Math.abs(Math.sin(s.angle));
      const isAligned = norm < 0.08;
      ctx.fillStyle = isAligned ? "#7bff7b" : "#ffffff";
      ctx.globalAlpha = isAligned ? 1 : 0.55;
      ctx.beginPath();
      ctx.arc(0, -s.radius - 5, isAligned ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  }
}

/**
 * Phase 4: Carillon Audio Synthesizer (Web Audio API)
 * Generates bell chimes for each shard and harmonic chord unlock fanfare.
 */
class CarillonAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientOsc = null;
    this.ambientGain = null;
    // C major pentatonic + octave frequencies (Hz)
    this.notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(this.muted ? 0 : 0.035, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  startAmbientMusic() {
    this.ensureContext();
    if (!this.ctx || this.ambientOsc) return;
    this.ambientOsc = this.ctx.createOscillator();
    this.ambientGain = this.ctx.createGain();
    this.ambientOsc.type = "sine";
    this.ambientOsc.frequency.setValueAtTime(130.81, this.ctx.currentTime); // C3 drone
    this.ambientGain.gain.setValueAtTime(this.muted ? 0 : 0.035, this.ctx.currentTime);
    this.ambientOsc.connect(this.ambientGain);
    this.ambientGain.connect(this.ctx.destination);
    this.ambientOsc.start();
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  playBellNote(index) {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const freq = this.notes[index % this.notes.length];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.95);
  }

  playChordUnlock() {
    [0, 2, 4, 5].forEach((n, i) => {
      setTimeout(() => this.playBellNote(n), i * 80);
    });
  }

  playDissonance() {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [155.56, 164.81].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    });
  }
}

/**
 * Phase 13: Tilting Beam & Fragile Crystal Payload System
 */
class TiltingBeamSystem {
  constructor() {
    this.reset();
  }

  reset() {
    this.angle = 0.04;
    this.angularVel = 0;
    this.payloadPos = 0; // -1..1 normalized along beam
    this.payloadVel = 0;
    this.gravity = 1.65;
    this.status = "BALANCED"; // BALANCED | UNSTABLE | FAILED
  }

  applyTorque(direction) {
    this.angularVel += direction * 0.45;
  }

  update(dt) {
    // Gentle ambient disturbance
    this.angularVel += (Math.random() - 0.5) * 0.15 * dt;
    this.angularVel *= Math.pow(0.25, dt);
    this.angle = Math.max(-0.42, Math.min(0.42, this.angle + this.angularVel * dt));

    // Gravity & velocity along tilted beam
    this.payloadVel += Math.sin(this.angle) * this.gravity * dt;
    this.payloadVel *= Math.pow(0.45, dt);
    this.payloadPos += this.payloadVel * dt;

    // Balance & boundary detection
    const absPos = Math.abs(this.payloadPos);
    if (absPos > 1) {
      this.status = "FAILED";
      this.reset();
      return true; // Payload failed / dropped
    } else if (absPos > 0.65) {
      this.status = "UNSTABLE";
    } else {
      this.status = "BALANCED";
    }
    return false;
  }

  render(ctx, cx, cy, width, accentColor) {
    const beamLen = Math.min(width * 0.42, 320);
    const px = this.payloadPos * (beamLen * 0.46);
    const danger = this.status === "UNSTABLE" || this.status === "FAILED";

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.angle);

    // Horizontal tilting beam
    ctx.strokeStyle = danger ? "#ff4ecd" : accentColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-beamLen / 2, 0);
    ctx.lineTo(beamLen / 2, 0);
    ctx.stroke();

    // Fragile crystal payload
    ctx.fillStyle = danger ? "#ff4ecd" : "#ffffff";
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, -15);
    ctx.lineTo(px + 10, 0);
    ctx.lineTo(px, 15);
    ctx.lineTo(px - 10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Tilt indicator arc below center
    ctx.save();
    ctx.strokeStyle = danger ? "#ff4ecd" : "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, Math.PI * 0.5 - 0.45, Math.PI * 0.5 + 0.45);
    ctx.stroke();
    const indX = cx + Math.sin(this.angle) * 42;
    const indY = cy + Math.cos(this.angle) * 42;
    ctx.fillStyle = danger ? "#ff4ecd" : "#7bff7b";
    ctx.beginPath();
    ctx.arc(indX, indY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
