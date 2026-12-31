const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const heartsDisplay = document.querySelector("#hearts");
const distanceDisplay = document.querySelector("#distance");
const resetButton = document.querySelector("#reset-button");

const VIEW_WIDTH = 960;
const VIEW_HEIGHT = 540;
const WORLD_WIDTH = 3000;
const GROUND_Y = 478;
const GRAVITY = 1800;
const keys = new Set();
const touchInput = new Set();

const platforms = [
  { x: 380, y: 390, width: 130, height: 18 },
  { x: 620, y: 340, width: 140, height: 18 },
  { x: 880, y: 405, width: 125, height: 18 },
  { x: 1120, y: 355, width: 160, height: 18 },
  { x: 2090, y: 398, width: 145, height: 18 },
  { x: 2330, y: 345, width: 150, height: 18 },
];

const player = {
  x: 70,
  y: 0,
  width: 34,
  height: 46,
  velocityX: 0,
  velocityY: 0,
  facing: 1,
  grounded: false,
  lives: 3,
  invulnerable: 0,
  attackTime: 0,
  attackCooldown: 0,
  wasAttacking: false,
};

const enemy = {
  x: 1680,
  y: GROUND_Y - 38,
  width: 36,
  height: 38,
  start: 1590,
  end: 1990,
  direction: 1,
  speed: 70,
  alive: true,
};

let cameraX = 0;
let state = "playing";
let previousTime = 0;
let jumpQueued = false;

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(bounds.width * pixelRatio);
  canvas.height = Math.round(bounds.height * pixelRatio);
  ctx.setTransform(
    (canvas.width / VIEW_WIDTH),
    0,
    0,
    (canvas.height / VIEW_HEIGHT),
    0,
    0,
  );
}

function restartGame() {
  player.x = 70;
  player.y = 0;
  player.velocityX = 0;
  player.velocityY = 0;
  player.facing = 1;
  player.lives = 3;
  player.invulnerable = 0;
  player.attackTime = 0;
  player.attackCooldown = 0;
  player.wasAttacking = false;
  player.grounded = false;
  enemy.x = 1680;
  enemy.direction = 1;
  enemy.alive = true;
  cameraX = 0;
  state = "playing";
  updateHud();
}

function updateHud() {
  heartsDisplay.textContent = `${"♥ ".repeat(player.lives).trim()}${"♡ ".repeat(3 - player.lives).trim()}` || "♡ ♡ ♡";
  heartsDisplay.setAttribute("aria-label", `残りライフ ${player.lives}`);
  distanceDisplay.innerHTML = `${Math.max(0, Math.floor(player.x / 10))} <span>m</span>`;
}

function isDown(...controls) {
  return controls.some((control) => keys.has(control) || touchInput.has(control));
}

function overlaps(a, b) {
  return a.x < b.x + b.width
    && a.x + a.width > b.x
    && a.y < b.y + b.height
    && a.y + a.height > b.y;
}

function update(delta) {
  if (state !== "playing") return;

  const left = isDown("ArrowLeft", "a", "A", "left");
  const right = isDown("ArrowRight", "d", "D", "right");
  const attacking = isDown("j", "J", "x", "X", "attack");
  const speed = 250;

  player.velocityX = (Number(right) - Number(left)) * speed;
  if (player.velocityX !== 0) player.facing = Math.sign(player.velocityX);

  if (jumpQueued && player.grounded) {
    player.velocityY = -650;
    player.grounded = false;
  }
  jumpQueued = false;

  if (attacking && !player.wasAttacking && player.attackCooldown <= 0) {
    player.attackTime = 0.2;
    player.attackCooldown = 0.42;
  }
  player.wasAttacking = attacking;
  player.attackTime = Math.max(0, player.attackTime - delta);
  player.attackCooldown = Math.max(0, player.attackCooldown - delta);
  player.invulnerable = Math.max(0, player.invulnerable - delta);

  const previousBottom = player.y + player.height;
  player.x = Math.max(0, Math.min(WORLD_WIDTH - player.width, player.x + player.velocityX * delta));
  player.velocityY += GRAVITY * delta;
  player.y += player.velocityY * delta;
  player.grounded = false;

  if (previousBottom <= GROUND_Y && player.y + player.height >= GROUND_Y) {
    player.y = GROUND_Y - player.height;
    player.velocityY = 0;
    player.grounded = true;
  }

  for (const platform of platforms) {
    const crossesPlatform = previousBottom <= platform.y
      && player.y + player.height >= platform.y
      && player.x + player.width > platform.x
      && player.x < platform.x + platform.width;
    if (crossesPlatform && player.velocityY >= 0) {
      player.y = platform.y - player.height;
      player.velocityY = 0;
      player.grounded = true;
    }
  }

  if (enemy.alive) {
    enemy.x += enemy.direction * enemy.speed * delta;
    if (enemy.x < enemy.start || enemy.x + enemy.width > enemy.end) {
      enemy.direction *= -1;
      enemy.x = Math.max(enemy.start, Math.min(enemy.end - enemy.width, enemy.x));
    }

    if (player.attackTime > 0) {
      const hitbox = {
        x: player.facing > 0 ? player.x + player.width : player.x - 35,
        y: player.y + 8,
        width: 35,
        height: 29,
      };
      if (overlaps(hitbox, enemy)) enemy.alive = false;
    }

    if (enemy.alive && player.invulnerable <= 0 && overlaps(player, enemy)) {
      player.lives -= 1;
      player.invulnerable = 1.2;
      player.velocityY = -340;
      player.velocityX = -player.facing * 210;
      if (player.lives <= 0) state = "lost";
    }
  }

  if (player.x >= WORLD_WIDTH - 140) state = "won";

  const targetCamera = Math.max(0, Math.min(WORLD_WIDTH - VIEW_WIDTH, player.x - VIEW_WIDTH * 0.35));
  cameraX += (targetCamera - cameraX) * Math.min(1, delta * 6);
  updateHud();
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  sky.addColorStop(0, "#080a24");
  sky.addColorStop(0.65, "#14143a");
  sky.addColorStop(1, "#4a155f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  ctx.fillStyle = "rgba(255, 95, 218, 0.42)";
  ctx.shadowColor = "#ff3fd1";
  ctx.shadowBlur = 28;
  ctx.beginPath();
  ctx.arc(772 - cameraX * 0.05, 105, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  drawHills(0.16, 330, "#171b46", 90);
  drawHills(0.3, 390, "#25205a", 120);
  drawHills(0.48, 442, "#35155a", 155);
}

function drawHills(parallax, baseY, color, spacing) {
  const offset = (cameraX * parallax) % spacing;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_HEIGHT);
  ctx.lineTo(0, baseY);
  for (let x = -spacing - offset; x < VIEW_WIDTH + spacing; x += spacing) {
    ctx.quadraticCurveTo(x + spacing * 0.5, baseY - 75, x + spacing, baseY);
  }
  ctx.lineTo(VIEW_WIDTH, VIEW_HEIGHT);
  ctx.closePath();
  ctx.fill();
}

function drawWorld() {
  ctx.save();
  ctx.translate(-cameraX, 0);

  ctx.fillStyle = "#080d20";
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, VIEW_HEIGHT - GROUND_Y);
  ctx.fillStyle = "#29e7ff";
  ctx.shadowColor = "#29e7ff";
  ctx.shadowBlur = 14;
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 9);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(41, 231, 255, 0.12)";
  for (let x = 20; x < WORLD_WIDTH; x += 65) {
    ctx.fillRect(x, GROUND_Y + 22 + (x % 3) * 6, 24, 3);
  }

  for (const platform of platforms) {
    ctx.fillStyle = "#15152f";
    roundedRect(platform.x, platform.y, platform.width, platform.height, 5);
    ctx.fillStyle = "#29e7ff";
    ctx.shadowColor = "#29e7ff";
    ctx.shadowBlur = 12;
    roundedRect(platform.x, platform.y, platform.width, 7, 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 63, 209, 0.22)";
    ctx.fillRect(platform.x + 10, platform.y + 11, platform.width - 20, 2);
  }

  drawGoal();
  if (enemy.alive) drawEnemy();
  drawPlayer();
  ctx.restore();
}

function drawGoal() {
  const x = WORLD_WIDTH - 130;
  ctx.fillStyle = "#29e7ff";
  ctx.shadowColor = "#29e7ff";
  ctx.shadowBlur = 14;
  ctx.fillRect(x, 325, 6, GROUND_Y - 325);
  ctx.fillStyle = "#ff3fd1";
  ctx.shadowColor = "#ff3fd1";
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(x + 6, 328);
  ctx.lineTo(x + 62, 345);
  ctx.lineTo(x + 6, 364);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(41, 231, 255, 0.22)";
  ctx.beginPath();
  ctx.ellipse(x + 4, GROUND_Y, 22, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawEnemy() {
  const x = enemy.x;
  const y = enemy.y;
  ctx.fillStyle = "rgba(33, 53, 49, 0.19)";
  ctx.beginPath();
  ctx.ellipse(x + enemy.width / 2, GROUND_Y + 2, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#b7259f";
  ctx.shadowColor = "#ff3fd1";
  ctx.shadowBlur = 16;
  roundedRect(x + 2, y + 9, enemy.width - 4, enemy.height - 9, 12);
  ctx.fillStyle = "#ff66d9";
  ctx.beginPath();
  ctx.arc(x + 12, y + 12, 7, 0, Math.PI * 2);
  ctx.arc(x + 25, y + 12, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#090b22";
  ctx.fillRect(x + 12, y + 19, 4, 5);
  ctx.fillRect(x + 24, y + 19, 4, 5);
  ctx.fillStyle = "#29e7ff";
  ctx.shadowColor = "#29e7ff";
  ctx.shadowBlur = 8;
  ctx.fillRect(x + 8, GROUND_Y - 3, 9, 5);
  ctx.fillRect(x + 22, GROUND_Y - 3, 9, 5);
  ctx.shadowBlur = 0;
}

function drawPlayer() {
  if (player.invulnerable > 0 && Math.floor(player.invulnerable * 12) % 2 === 0) return;

  const x = player.x;
  const y = player.y;
  ctx.fillStyle = "rgba(33, 53, 49, 0.18)";
  ctx.beginPath();
  ctx.ellipse(x + player.width / 2, GROUND_Y + 2, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (player.attackTime > 0) {
    const arcX = player.facing > 0 ? x + player.width + 5 : x - 17;
    ctx.strokeStyle = "rgba(41, 231, 255, 0.95)";
    ctx.shadowColor = "#29e7ff";
    ctx.shadowBlur = 18;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(arcX, y + 27, 23, player.facing > 0 ? -0.9 : Math.PI - 0.9, player.facing > 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  ctx.save();
  if (player.facing < 0) {
    ctx.translate(x + player.width, 0);
    ctx.scale(-1, 1);
    drawHero(0, y);
  } else {
    drawHero(x, y);
  }
  ctx.restore();
}

function drawHero(x, y) {
  ctx.fillStyle = "#171a3d";
  roundedRect(x + 5, y + 28, 10, 18, 4);
  roundedRect(x + 19, y + 28, 10, 18, 4);
  ctx.fillStyle = "#7135a4";
  ctx.shadowColor = "#7135a4";
  ctx.shadowBlur = 8;
  roundedRect(x + 4, y + 7, 27, 26, 8);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#c9f9ff";
  roundedRect(x + 9, y + 2, 20, 20, 7);
  ctx.fillStyle = "#25245a";
  roundedRect(x + 7, y, 24, 9, 5);
  ctx.fillRect(x + 7, y + 4, 6, 10);
  ctx.fillStyle = "#090b22";
  ctx.fillRect(x + 23, y + 11, 3, 4);
  ctx.fillStyle = "#29e7ff";
  ctx.shadowColor = "#29e7ff";
  ctx.shadowBlur = 14;
  ctx.fillRect(x + 1, y + 16, 7, 14);
  ctx.fillStyle = "#ff66d9";
  ctx.shadowColor = "#ff66d9";
  ctx.shadowBlur = 10;
  ctx.fillRect(x + 30, y + 21, 6, 3);
  ctx.shadowBlur = 0;
}

function drawOverlay() {
  if (state === "playing") return;
  ctx.fillStyle = "rgba(5, 7, 20, 0.72)";
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const won = state === "won";
  ctx.textAlign = "center";
  ctx.fillStyle = won ? "#29e7ff" : "#ff3fd1";
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 14;
  ctx.font = "500 13px 'DM Mono', monospace";
  ctx.fillText(won ? "STAGE CLEAR" : "TRY AGAIN", VIEW_WIDTH / 2, 215);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 34px 'Noto Sans JP', sans-serif";
  ctx.fillText(won ? "ゴール！よくできました" : "もう一度チャレンジ", VIEW_WIDTH / 2, 268);
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.font = "500 15px 'Noto Sans JP', sans-serif";
  ctx.fillText("Rキー または「最初から」で再スタート", VIEW_WIDTH / 2, 305);
}

function roundedRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function render() {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawBackground();
  drawWorld();
  drawOverlay();
}

function frame(timestamp) {
  const delta = Math.min((timestamp - previousTime) / 1000 || 0, 1 / 30);
  previousTime = timestamp;
  update(delta);
  render();
  requestAnimationFrame(frame);
}

const jumpKeys = new Set([" ", "ArrowUp", "w", "W"]);
const controlKeys = new Set([" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "a", "A", "d", "D", "j", "J", "x", "X", "w", "W"]);

window.addEventListener("keydown", (event) => {
  if (controlKeys.has(event.key)) event.preventDefault();
  if (!keys.has(event.key) && jumpKeys.has(event.key)) jumpQueued = true;
  if (event.key.toLowerCase() === "r") restartGame();
  keys.add(event.key);
});

window.addEventListener("keyup", (event) => keys.delete(event.key));
window.addEventListener("blur", () => {
  keys.clear();
  touchInput.clear();
});
window.addEventListener("resize", resizeCanvas);
resetButton.addEventListener("click", restartGame);

document.querySelectorAll("[data-control]").forEach((button) => {
  const control = button.dataset.control;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    if (control === "jump") jumpQueued = true;
    touchInput.add(control);
  });
  const release = () => touchInput.delete(control);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
});

resizeCanvas();
restartGame();
requestAnimationFrame(frame);
