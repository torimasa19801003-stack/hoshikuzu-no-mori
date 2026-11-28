(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const hpFill = document.getElementById("hpFill");
  const hpText = document.getElementById("hpText");
  const goldText = document.getElementById("goldText");
  const turnText = document.getElementById("turnText");
  const dialog = document.getElementById("dialog");
  const startOverlay = document.getElementById("startOverlay");
  const resultOverlay = document.getElementById("resultOverlay");
  const resultTitle = document.getElementById("resultTitle");

  const W = canvas.width, H = canvas.height;
  const minimumTurns = 8;
  const keys = new Set();
  let running = false, phase = "menu", hp = 20, maxHp = 20, gold = 0;
  let battleTime = 0, playerInvincible = 0, mercyProgress = 0, fightProgress = 0;
  let bullets = [], sparks = [], turnCount = 0;
  let menuIndex = 0, menuItems = [], frame = 0, actionIndex = 0, spawnTimer = 0;
  const actionButtons = [...document.querySelectorAll(".action")];
  const player = { x: 360, y: 300, r: 7, speed: 210 };
  const box = { x: 158, y: 212, w: 404, h: 168 };

  function updateHp() {
    hpFill.style.width = `${Math.max(0, hp / maxHp * 100)}%`;
    hpFill.style.background = hp <= 6 ? "#ff344f" : "#ffd84d";
    hpText.textContent = `${hp} / ${maxHp}`;
  }

  function showDialog(text) {
    dialog.textContent = text;
    dialog.classList.remove("hidden");
  }
  function hideDialog() { dialog.classList.add("hidden"); }

  function start() {
    running = true;
    hp = 20; gold = 0; turnCount = 0;
    mercyProgress = 0; fightProgress = 0;
    playerInvincible = 0; keys.clear(); actionIndex = 0;
    updateHp(); goldText.textContent = "0";
    startOverlay.classList.add("hidden");
    resultOverlay.classList.add("hidden");
    beginTurn();
    selectAction(0);
  }

  function beginTurn() {
    phase = "talk";
    turnText.textContent = `${turnCount + 1}ターン目`;
    bullets = [];
    player.x = 360; player.y = 300;
    const lines = [
      "ルミィは じっと こちらを見ている。",
      "ルミィは 星屑を 飛ばして遊んでいる。",
      "ルミィは ちいさく ため息をついた。",
      "森の風が やさしく吹いている。",
    ];
    showDialog(lines[turnCount % lines.length]);
  }

  function selectAction(index) {
    actionIndex = (index + actionButtons.length) % actionButtons.length;
    actionButtons.forEach((button, i) => button.classList.toggle("selected", i === actionIndex));
  }

  function chooseAction(action) {
    if (!running || phase !== "talk") return;
    selectAction(actionButtons.findIndex(b => b.dataset.action === action));
    if (action === "fight") {
      hideDialog();
      menuItems = ["ルミィ"];
      menuIndex = 0;
      phase = "fightMenu";
    } else if (action === "act") {
      hideDialog();
      menuItems = ["おだやかに話す", "星を見せる"];
      menuIndex = 0;
      phase = "actMenu";
    } else if (action === "item") {
      hideDialog();
      menuItems = ["星のキャンディ"];
      menuIndex = 0;
      phase = "itemMenu";
    } else if (action === "mercy") {
      hideDialog();
      menuItems = ["見逃す"];
      menuIndex = 0;
      phase = "mercyMenu";
    }
  }

  function confirmMenu() {
    if (phase === "fightMenu") {
      fightProgress += 50;
      phase = "cut";
      setTimeout(() => {
        sparks.push({ x: 360, y: 145, life: 28 });
        if (fightProgress >= 100 && turnCount + 1 >= minimumTurns) endGame(true);
        else if (fightProgress >= 100) {
          showDialog("ルミィは まだ立ち上がろうとしている。");
          phase = "result";
          setTimeout(startDodge, 900);
        } else startDodge();
      }, 380);
    } else if (phase === "actMenu") {
      if (menuItems[menuIndex] === "おだやかに話す") mercyProgress += 35;
      else mercyProgress += 25;
      showDialog(menuItems[menuIndex] === "おだやかに話す"
        ? "ルミィの耳が ぴくりと動く。"
        : "ルミィは きらめく星に 興味を見せた。");
      phase = "result";
      setTimeout(startDodge, 900);
    } else if (phase === "itemMenu") {
      hp = Math.min(maxHp, hp + 8);
      updateHp();
      showDialog("星のキャンディを食べた。 HPが8回復した！");
      menuItems = ["使い切った"];
      phase = "result";
      setTimeout(startDodge, 900);
    } else if (phase === "mercyMenu") {
      mercyProgress += 50;
      if (mercyProgress >= 100 && turnCount + 1 >= minimumTurns) endGame(false);
      else {
        showDialog("ルミィは まだ少し警戒している。");
        phase = "result";
        setTimeout(startDodge, 900);
      }
    }
  }

  function startDodge() {
    hideDialog();
    phase = "dodge";
    battleTime = 0;
    spawnTimer = 0;
    turnCount++;
    bullets = [];
  }

  function cancelMenu() {
    if (["fightMenu","actMenu","itemMenu","mercyMenu"].includes(phase)) {
      phase = "talk";
      menuItems = [];
      beginTurn();
    }
  }

  function endGame(sparedByFight) {
    running = false;
    phase = "ended";
    resultTitle.textContent = sparedByFight ? "やさしい勝利！" : "ルミィと仲直り！";
    gold += sparedByFight ? 5 : 12;
    goldText.textContent = gold;
    resultOverlay.classList.remove("hidden");
  }

  function spawnBullet() {
    const pattern = turnCount % 3;
    if (pattern === 0) {
      const side = Math.random() < .5 ? box.x : box.x + box.w;
      const vx = side === box.x ? 150 : -150;
      bullets.push({ x: side, y: box.y + 25 + Math.random() * (box.h - 50), vx, vy: 0, r: 7 });
    } else if (pattern === 1) {
      bullets.push({ x: box.x + 20 + Math.random() * (box.w - 40), y: box.y - 10, vx: 0, vy: 170, r: 8 });
    } else {
      const angle = Math.random() * Math.PI * 2;
      bullets.push({ x: 360 + Math.cos(angle) * 150, y: 296 + Math.sin(angle) * 70, vx: -Math.cos(angle) * 115, vy: -Math.sin(angle) * 115, r: 6 });
    }
  }

  function update(dt) {
    frame++;
    if (running && phase === "dodge") {
      battleTime += dt;
      spawnTimer += dt;
      if (battleTime < 6 && battleTime > 0.35 && spawnTimer >= 0.3) {
        spawnBullet();
        spawnTimer = 0;
      }
      if (battleTime >= 6) beginTurn();
    }

    if (running && playerInvincible > 0) playerInvincible -= dt;
    if (phase === "dodge") {
      let dx = 0, dy = 0;
      if (keys.has("ArrowLeft")) dx--;
      if (keys.has("ArrowRight")) dx++;
      if (keys.has("ArrowUp")) dy--;
      if (keys.has("ArrowDown")) dy++;
      const len = Math.hypot(dx, dy) || 1;
      player.x += dx / len * player.speed * dt;
      player.y += dy / len * player.speed * dt;
      player.x = Math.max(box.x + player.r + 3, Math.min(box.x + box.w - player.r - 3, player.x));
      player.y = Math.max(box.y + player.r + 3, Math.min(box.y + box.h - player.r - 3, player.y));

      bullets.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; });
      bullets = bullets.filter(b => b.x > box.x - 30 && b.x < box.x + box.w + 30 && b.y > box.y - 30 && b.y < box.y + box.h + 30);
      if (playerInvincible <= 0) {
        for (const b of bullets) {
          if (Math.hypot(player.x - b.x, player.y - b.y) < player.r + b.r) {
            hp -= 3;
            updateHp();
            playerInvincible = 1.1;
            for (let i = 0; i < 8; i++) sparks.push({ x: player.x, y: player.y, life: 20, vx: (Math.random()-.5)*180, vy: (Math.random()-.5)*180 });
            if (hp <= 0) {
              hp = 0; updateHp();
              running = false; phase = "ended";
              resultTitle.textContent = "負けてしまった...";
              resultOverlay.classList.remove("hidden");
            }
            break;
          }
        }
      }
    }
    sparks.forEach(s => {
      s.life--;
      s.x += s.vx || 0; s.y += s.vy || 0;
    });
    sparks = sparks.filter(s => s.life > 0);
  }

  function drawEnemy() {
    const bob = Math.sin(frame / 22) * 3;
    ctx.save();
    ctx.translate(360, 147 + bob);
    ctx.fillStyle = "#a9a2d4";
    ctx.beginPath();
    ctx.moveTo(-38, 32); ctx.quadraticCurveTo(-55, 5, -31, -22);
    ctx.quadraticCurveTo(-20, -42, 0, -36); ctx.quadraticCurveTo(22, -44, 31, -22);
    ctx.quadraticCurveTo(55, 6, 38, 32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e8e3ff";
    ctx.beginPath(); ctx.arc(-24, -18, 12, 0, Math.PI*2); ctx.arc(24, -18, 12, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#34304c";
    ctx.beginPath(); ctx.arc(-24, -15, 5, 0, Math.PI*2); ctx.arc(24, -15, 5, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = "#34304c"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 9, 16, 0.15, Math.PI-0.15); ctx.stroke();
    ctx.restore();
  }

  function drawMenu() {
    ctx.fillStyle = "#050507";
    ctx.fillRect(0, 0, W, H);
    drawEnemy();
    ctx.strokeStyle = phase === "dodge" ? "#fff" : "#777";
    ctx.lineWidth = 5;
    ctx.strokeRect(box.x, box.y, box.w, box.h);

    if (["fightMenu","actMenu","itemMenu","mercyMenu"].includes(phase)) {
      ctx.fillStyle = "#f7f7ed";
      ctx.font = "20px 'DotGothic16', monospace";
      menuItems.forEach((item, i) => {
        const y = box.y + 38 + i * 42;
        ctx.fillStyle = i === menuIndex ? "#ffd84d" : "#f7f7ed";
        if (i === menuIndex) { ctx.fillText("*", box.x + 24, y); }
        ctx.fillText(item, box.x + 54, y);
      });
    }

    ctx.fillStyle = "#ff344f";
    bullets.forEach(b => {
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - b.r);
      ctx.lineTo(b.x + b.r, b.y);
      ctx.lineTo(b.x, b.y + b.r);
      ctx.lineTo(b.x - b.r, b.y);
      ctx.closePath();
      ctx.fill();
    });

    if (playerInvincible <= 0 || Math.floor(frame / 5) % 2 === 0) {
      ctx.fillStyle = "#ff4d78";
      ctx.fillRect(player.x - 7, player.y - 9, 14, 18);
      ctx.fillStyle = "#fff";
      ctx.fillRect(player.x - 3, player.y - 7, 6, 6);
    }
    ctx.fillStyle = "#ffd84d";
    sparks.forEach(s => { ctx.fillRect(s.x - 2, s.y - 2, 4, 4); });
  }

  let lastFrame;
  function loop(time) {
    const dt = lastFrame === undefined ? 0 : Math.min((time - lastFrame) / 1000, 0.05);
    lastFrame = time;
    update(dt);
    drawMenu();
    requestAnimationFrame(loop);
  }

  function handleKey(key) {
    if (phase === "talk" && (key === "ArrowLeft" || key === "ArrowRight")) {
      selectAction(actionIndex + (key === "ArrowLeft" ? -1 : 1));
    } else if (["fightMenu","actMenu","itemMenu","mercyMenu"].includes(phase) && (key === "ArrowUp" || key === "ArrowDown")) {
      menuIndex = (menuIndex + (key === "ArrowUp" ? -1 : 1) + menuItems.length) % menuItems.length;
    }
    if (key === "z" || key === "Z" || key === "Enter") {
      if (!running) start();
      else if (phase === "talk") chooseAction(actionButtons[actionIndex].dataset.action);
      else if (["fightMenu","actMenu","itemMenu","mercyMenu"].includes(phase)) confirmMenu();
    }
    if (key === "x" || key === "X" || key === "Escape") cancelMenu();
  }

  window.addEventListener("keydown", e => {
    if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","z","x","Z","X"].includes(e.key)) e.preventDefault();
    if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)) keys.add(e.key);
    if (!e.repeat) handleKey(e.key);
  });
  window.addEventListener("keyup", e => keys.delete(e.key));
  window.addEventListener("blur", () => keys.clear());

  actionButtons.forEach(btn => btn.addEventListener("click", () => chooseAction(btn.dataset.action)));
  document.querySelectorAll("[data-key]").forEach(btn => {
    const key = btn.dataset.key;
    if (["ArrowUp","ArrowLeft","ArrowDown","ArrowRight"].includes(key)) {
      btn.addEventListener("pointerdown", () => { keys.add(key); handleKey(key); });
      btn.addEventListener("pointerup", () => keys.delete(key));
      btn.addEventListener("pointerleave", () => keys.delete(key));
      btn.addEventListener("pointercancel", () => keys.delete(key));
    } else {
      btn.addEventListener("click", () => handleKey(key));
    }
  });

  document.getElementById("startButton").addEventListener("click", start);
  document.getElementById("againButton").addEventListener("click", start);
  updateHp();
  requestAnimationFrame(loop);
})();
