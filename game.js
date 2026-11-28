(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const hpFill = document.getElementById("hpFill");
  const hpText = document.getElementById("hpText");
  const goldText = document.getElementById("goldText");
  const turnText = document.getElementById("turnText");
  const enemyHpText = document.getElementById("enemyHpText");
  const enemyActionText = document.getElementById("enemyActionText");
  const dialog = document.getElementById("dialog");
  const startOverlay = document.getElementById("startOverlay");
  const resultOverlay = document.getElementById("resultOverlay");
  const resultTitle = document.getElementById("resultTitle");

  const W = canvas.width, H = canvas.height;
  const enemyMaxHp = 90, attackDamage = 10, spinSideMargin = 100, spearAttackDuration = 1.1;
  const enemyActions = [
    { name: "星の雨", interval: 0.35 },
    { name: "横風の刃", interval: 0.4 },
    { name: "ねらいうち", interval: 0.7 },
    { name: "三方向ショット", interval: 0.85 },
    { name: "すきまの壁", interval: 1.25 },
    { name: "流れるリフト", interval: 0.65 },
  ];
  const homingAttack = { name: "追尾の魔槍", interval: 0.9 };
  const spinAttack = { name: "洗濯機スピン", interval: 1.7 };
  const keys = new Set();
  let running = false, phase = "menu", hp = 20, maxHp = 20, gold = 0;
  let battleTime = 0, attackTime = 0, playerInvincible = 0, enemyHp = enemyMaxHp;
  let bullets = [], sparks = [], turnCount = 0;
  let currentEnemyAction, normalActionIndex = 0, spinUsed = false, homingUsed = false;
  let lifts = [], liftTimer = 0, liftShotCount = 0;
  let playerVelocityY = 0, jumpHeld = false;
  let spinCenter = { x: 360, y: 296 }, spinWarning = null;
  let menuIndex = 0, menuItems = [], frame = 0, actionIndex = 0, spawnTimer = 0;
  const actionButtons = [...document.querySelectorAll(".action")];
  const player = { x: 360, y: 300, r: 7, speed: 210 };
  const box = { x: 158, y: 212, w: 404, h: 168 };
  const spikeY = box.y + box.h - 14;

  function updateHp() {
    hpFill.style.width = `${Math.max(0, hp / maxHp * 100)}%`;
    hpFill.style.background = hp <= 6 ? "#ff344f" : "#ffd84d";
    hpText.textContent = `${hp} / ${maxHp}`;
  }

  function updateEnemyHp() {
    enemyHpText.textContent = `敵 HP ${enemyHp} / ${enemyMaxHp}`;
  }

  function damagePlayer() {
    if (playerInvincible > 0) return;
    hp = Math.max(0, hp - 3);
    updateHp();
    playerInvincible = 1.1;
    for (let i = 0; i < 8; i++) sparks.push({ x: player.x, y: player.y, life: 20, vx: (Math.random()-.5)*180, vy: (Math.random()-.5)*180 });
    if (hp === 0) {
      running = false; phase = "ended";
      resultTitle.textContent = "負けてしまった...";
      resultOverlay.classList.remove("hidden");
    }
  }

  function showDialog(text) {
    dialog.textContent = text;
    dialog.classList.remove("hidden");
  }
  function hideDialog() { dialog.classList.add("hidden"); }

  function start() {
    running = true;
    hp = 20; gold = 0; turnCount = 0;
    enemyHp = enemyMaxHp;
    normalActionIndex = 0; spinUsed = false; homingUsed = false; lifts = [];
    playerInvincible = 0; keys.clear(); actionIndex = 0;
    updateHp(); updateEnemyHp(); goldText.textContent = "0";
    startOverlay.classList.add("hidden");
    resultOverlay.classList.add("hidden");
    beginTurn();
    selectAction(0);
  }

  function beginTurn() {
    phase = "talk";
    enemyActionText.textContent = "";
    turnText.textContent = `${turnCount + 1}ターン目`;
    bullets = [];
    player.x = 360; player.y = 300;
    const lines = [
      "闇のルミィが あらわれた！",
      "闇のルミィが 攻撃のチャンスをうかがっている。",
      "闇のルミィの 周りに星屑が集まっていく。",
      "闇のルミィが 鋭い視線を向けている。",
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
      menuItems = ["闇のルミィ"];
      menuIndex = 0;
      phase = "fightMenu";
    } else if (action === "item") {
      hideDialog();
      menuItems = ["星のキャンディ"];
      menuIndex = 0;
      phase = "itemMenu";
    }
  }

  function confirmMenu() {
    if (phase === "fightMenu") {
      phase = "cut";
      attackTime = 0;
    } else if (phase === "itemMenu") {
      const restored = Math.min(8, maxHp - hp);
      hp = Math.min(maxHp, hp + 8);
      updateHp();
      showDialog(`星のキャンディを食べた。 HPが${restored}回復した！`);
      phase = "result";
      setTimeout(startDodge, 900);
    }
  }

  function startDodge() {
    hideDialog();
    phase = "dodge";
    battleTime = 0;
    spawnTimer = 0;
    turnCount++;
    bullets = [];
    spinCenter = { x: 360, y: 296 };
    spinWarning = null;
    if (enemyHp <= attackDamage && !spinUsed) {
      currentEnemyAction = spinAttack;
      spinUsed = true;
    } else if (enemyHp > attackDamage && enemyHp <= attackDamage * 2 && !homingUsed) {
      currentEnemyAction = homingAttack;
      homingUsed = true;
    } else {
      currentEnemyAction = enemyActions[normalActionIndex];
      normalActionIndex = (normalActionIndex + 1) % enemyActions.length;
    }
    lifts = [];
    liftTimer = 0;
    liftShotCount = 0;
    playerVelocityY = 0;
    jumpHeld = false;
    if (currentEnemyAction === enemyActions[5]) {
      lifts.push({ x: box.x + box.w - 64, y: box.y + box.h - 42, w: 96, speed: 105 });
      player.x = box.x + box.w - 30;
      player.y = lifts[0].y - player.r;
    }
    if (currentEnemyAction === spinAttack) {
      spawnTimer = 0.6;
      for (const radius of [32, 70]) {
        for (let i = 0; i < 4; i++) {
          const angle = i * Math.PI / 2 + (radius === 70 ? Math.PI / 4 : 0);
          const speed = radius === 70 ? -1.6 : 2;
          bullets.push({
            x: 360 + Math.cos(angle) * radius,
            y: 296 + Math.sin(angle) * radius,
            vx: -Math.sin(angle) * speed,
            vy: Math.cos(angle) * speed,
            r: 10,
            orbit: { angle, radius, speed },
          });
        }
      }
    }
    const restriction = currentEnemyAction === spinAttack ? "（左右の端は進入禁止）"
      : currentEnemyAction === enemyActions[5] ? "（↑でジャンプ、床の槍に注意）" : "";
    enemyActionText.textContent = `敵の技：${currentEnemyAction.name}${restriction}　`;
  }

  function cancelMenu() {
    if (["fightMenu","itemMenu"].includes(phase)) {
      phase = "talk";
      menuItems = [];
      beginTurn();
    }
  }

  function endGame() {
    running = false;
    phase = "ended";
    resultTitle.textContent = "勝利！";
    gold += 12;
    goldText.textContent = gold;
    resultOverlay.classList.remove("hidden");
  }

  function spawnBullet() {
    if (currentEnemyAction === homingAttack) {
      const x = box.x + 20 + Math.random() * (box.w - 40);
      const y = box.y - 10;
      const angle = Math.atan2(player.y - y, player.x - x);
      bullets.push({ x, y, vx: Math.cos(angle) * 125, vy: Math.sin(angle) * 125, r: 8, homing: true });
      return;
    }
    const pattern = enemyActions.indexOf(currentEnemyAction);
    if (pattern === 0) {
      bullets.push({ x: box.x + 20 + Math.random() * (box.w - 40), y: box.y - 10, vx: 0, vy: 170, r: 8 });
    } else if (pattern === 1) {
      const side = Math.random() < .5 ? box.x - 10 : box.x + box.w + 10;
      const vx = side < box.x ? 150 : -150;
      bullets.push({ x: side, y: box.y + 20 + Math.random() * (box.h - 40), vx, vy: 0, r: 7 });
    } else if (pattern === 2) {
      const x = box.x + 20 + Math.random() * (box.w - 40);
      const y = box.y - 10;
      const dx = player.x - x, dy = player.y - y;
      const distance = Math.hypot(dx, dy);
      bullets.push({ x, y, vx: dx / distance * 145, vy: dy / distance * 145, r: 8 });
    } else if (pattern === 3) {
      const x = box.x + 40 + Math.random() * (box.w - 80);
      for (const vx of [-75, 0, 75]) {
        bullets.push({ x, y: box.y - 10, vx, vy: 145, r: 7 });
      }
    } else if (pattern === 4) {
      const gap = Math.floor(Math.random() * 7);
      for (let lane = 0; lane < 8; lane++) {
        if (lane !== gap && lane !== gap + 1) {
          bullets.push({ x: box.x + 25 + lane * 50, y: box.y - 10, vx: 0, vy: 115, r: 9 });
        }
      }
    } else if (pattern === 5) {
      if (liftShotCount % 2 === 0) {
        bullets.push({ x: box.x + 20 + Math.random() * (box.w - 40), y: box.y + box.h + 10, vx: 0, vy: -145, r: 8 });
      } else {
        const fromRight = Math.floor(liftShotCount / 2) % 2 === 0;
        bullets.push({
          x: fromRight ? box.x + box.w + 10 : box.x - 10,
          y: box.y + 20 + Math.random() * (box.h - 40),
          vx: fromRight ? -145 : 145, vy: 0, r: 8,
        });
      }
      liftShotCount++;
    }
  }

  function update(dt) {
    frame++;
    if (running && phase === "cut") {
      attackTime += dt;
      if (attackTime >= spearAttackDuration) {
        enemyHp = Math.max(0, enemyHp - attackDamage);
        updateEnemyHp();
        sparks.push({ x: 360, y: 145, life: 28 });
        if (enemyHp === 0) endGame();
        else {
          const warning = enemyHp <= attackDamage ? "\n闇のルミィが 最後の技を構えた！" : "";
          showDialog(`槍で攻撃！ 闇のルミィに ${attackDamage} ダメージ！${warning}`);
          phase = "result";
          setTimeout(startDodge, 900);
        }
      }
    }
    if (running && phase === "dodge") {
      battleTime += dt;
      spawnTimer += dt;
      if (currentEnemyAction === spinAttack) {
        const dx = player.x - spinCenter.x, dy = player.y - spinCenter.y;
        const distance = Math.hypot(dx, dy);
        const step = Math.min(distance, 18 * dt);
        if (distance > 0) {
          spinCenter.x = Math.max(box.x + 70, Math.min(box.x + box.w - 70, spinCenter.x + dx / distance * step));
          spinCenter.y = Math.max(box.y + 70, Math.min(box.y + box.h - 70, spinCenter.y + dy / distance * step));
        }
        if (spinWarning) {
          const dx = player.x - spinWarning.targetX, dy = player.y - spinWarning.targetY;
          const distance = Math.hypot(dx, dy);
          const step = Math.min(distance, 30 * dt);
          if (distance > 0) {
            spinWarning.targetX += dx / distance * step;
            spinWarning.targetY += dy / distance * step;
          }
          spinWarning.time -= dt;
          if (spinWarning.time <= 0) {
            const dx = spinWarning.targetX - spinWarning.x, dy = spinWarning.targetY - spinWarning.y;
            const distance = Math.hypot(dx, dy);
            bullets.push({ x: spinWarning.x, y: spinWarning.y, vx: dx / distance * 145, vy: dy / distance * 145, r: 8 });
            spinWarning = null;
          }
        }
        if (battleTime < 5.2 && !spinWarning && spawnTimer >= currentEnemyAction.interval) {
          spinWarning = {
            x: box.x + 20 + Math.random() * (box.w - 40),
            y: box.y - 10,
            targetX: player.x,
            targetY: player.y,
            time: 1,
          };
          spawnTimer = 0;
        }
      } else if (battleTime < 6 && battleTime > 0.35 && spawnTimer >= currentEnemyAction.interval) {
        spawnBullet();
        spawnTimer = 0;
      }
      if (battleTime >= 6) beginTurn();
    }

    if (running && playerInvincible > 0) playerInvincible -= dt;
    if (phase === "dodge") {
      const liftAttack = currentEnemyAction === enemyActions[5];
      let onLift = false;
      if (liftAttack) {
        liftTimer += dt;
        if (liftTimer >= 2 && battleTime < 5) {
          lifts.push({ x: box.x + box.w, y: box.y + box.h - 42, w: 96, speed: 105 });
          liftTimer -= 2;
        }
        for (const lift of lifts) {
          const wasOnLift = Math.abs(player.y + player.r - lift.y) < 1
            && player.x + player.r > lift.x && player.x - player.r < lift.x + lift.w;
          if (wasOnLift) onLift = true;
          lift.x -= lift.speed * dt;
          if (wasOnLift && !keys.has("ArrowUp")) player.x -= lift.speed * dt;
        }
        lifts = lifts.filter(lift => lift.x + lift.w > box.x);
      }
      let dx = 0, dy = 0;
      if (keys.has("ArrowLeft")) dx--;
      if (keys.has("ArrowRight")) dx++;
      if (keys.has("ArrowUp")) dy--;
      if (keys.has("ArrowDown")) dy++;
      const previousBottom = player.y + player.r;
      if (liftAttack) {
        const jumpPressed = keys.has("ArrowUp");
        const onSpikes = previousBottom >= spikeY - 1;
        if (jumpPressed && !jumpHeld && (onLift || onSpikes)) playerVelocityY = -240;
        jumpHeld = jumpPressed;
        player.x += dx * player.speed * dt;
        playerVelocityY += 500 * dt;
        player.y += playerVelocityY * dt;
      } else {
        const len = Math.hypot(dx, dy) || 1;
        player.x += dx / len * player.speed * dt;
        player.y += dy / len * player.speed * dt;
      }
      if (liftAttack && playerVelocityY >= 0) {
        for (const lift of lifts) {
          if (previousBottom <= lift.y && player.y + player.r >= lift.y
            && player.x + player.r > lift.x && player.x - player.r < lift.x + lift.w) {
            player.y = lift.y - player.r;
            playerVelocityY = 0;
            break;
          }
        }
      }
      const sideMargin = currentEnemyAction === spinAttack ? spinSideMargin : 0;
      player.x = Math.max(box.x + sideMargin + player.r + 3, Math.min(box.x + box.w - sideMargin - player.r - 3, player.x));
      player.y = Math.max(box.y + player.r + 3, Math.min(box.y + box.h - player.r - 3, player.y));
      if (liftAttack && player.y + player.r >= spikeY) {
        player.y = spikeY - player.r;
        playerVelocityY = 0;
        damagePlayer();
      }

      bullets.forEach(b => {
        if (b.orbit) {
          b.orbit.angle += b.orbit.speed * dt;
          const { angle, radius, speed } = b.orbit;
          b.x = spinCenter.x + Math.cos(angle) * radius;
          b.y = spinCenter.y + Math.sin(angle) * radius;
          b.vx = -Math.sin(angle) * speed;
          b.vy = Math.cos(angle) * speed;
        } else {
          if (b.homing) {
            const angle = Math.atan2(b.vy, b.vx);
            const target = Math.atan2(player.y - b.y, player.x - b.x);
            const difference = Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
            const turn = Math.max(-1.5 * dt, Math.min(1.5 * dt, difference));
            b.vx = Math.cos(angle + turn) * 125;
            b.vy = Math.sin(angle + turn) * 125;
          }
          b.x += b.vx * dt;
          b.y += b.vy * dt;
        }
      });
      bullets = bullets.filter(b => b.x > box.x - 30 && b.x < box.x + box.w + 30 && b.y > box.y - 30 && b.y < box.y + box.h + 30);
      if (running && playerInvincible <= 0) {
        for (const b of bullets) {
          if (Math.hypot(player.x - b.x, player.y - b.y) < player.r + b.r) {
            damagePlayer();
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
    ctx.fillStyle = "#24192e";
    ctx.fillRect(-21, -90, 42, 39);
    ctx.fillRect(-25, -80, 50, 25);
    ctx.fillStyle = "#e9c2a8";
    ctx.fillRect(-17, -78, 34, 30);
    ctx.fillRect(-7, -48, 14, 8);
    ctx.fillStyle = "#24192e";
    ctx.fillRect(-18, -82, 36, 11);
    ctx.fillRect(-18, -74, 9, 8);
    ctx.fillRect(9, -74, 9, 8);
    ctx.fillStyle = "#b52f50";
    ctx.fillRect(-12, -68, 6, 3);
    ctx.fillRect(6, -68, 6, 3);
    ctx.fillStyle = "#343048";
    ctx.fillRect(-21, -42, 42, 51);
    ctx.fillRect(-32, -37, 11, 40);
    ctx.fillRect(21, -37, 11, 40);
    ctx.fillStyle = "#a83b58";
    ctx.fillRect(-21, -42, 42, 7);
    ctx.fillRect(-4, -35, 8, 31);
    ctx.fillStyle = "#e9c2a8";
    ctx.fillRect(-32, 3, 10, 8);
    ctx.fillRect(22, 3, 10, 8);
    ctx.fillStyle = "#1c1b2b";
    ctx.fillRect(-19, 9, 16, 29);
    ctx.fillRect(3, 9, 16, 29);
    ctx.fillStyle = "#51435a";
    ctx.fillRect(-21, 33, 18, 7);
    ctx.fillRect(3, 33, 18, 7);
    ctx.shadowColor = "#c870ff";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#ffca62";
    ctx.fillRect(29, -59, 8, 100);
    ctx.fillStyle = "#ffdc83";
    ctx.fillRect(16, -64, 34, 6);
    ctx.fillRect(17, -72, 5, 10);
    ctx.fillRect(44, -72, 5, 10);
    ctx.fillStyle = "#a873f4";
    ctx.beginPath();
    ctx.moveTo(33, -108);
    ctx.lineTo(14, -71);
    ctx.lineTo(33, -55);
    ctx.lineTo(52, -71);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f9eaff";
    ctx.beginPath();
    ctx.moveTo(33, -103);
    ctx.lineTo(33, -60);
    ctx.lineTo(19, -71);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ff4f9d";
    ctx.fillRect(28, -67, 10, 10);
    ctx.fillStyle = "#fff";
    ctx.fillRect(30, -66, 3, 4);
    ctx.restore();
  }

  function drawMenu() {
    ctx.fillStyle = "#050507";
    ctx.fillRect(0, 0, W, H);
    drawEnemy();
    ctx.strokeStyle = phase === "dodge" ? "#fff" : "#777";
    ctx.lineWidth = 5;
    ctx.strokeRect(box.x, box.y, box.w, box.h);

    if (phase === "dodge" && currentEnemyAction === spinAttack) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 52, 79, 0.18)";
      ctx.fillRect(box.x, box.y, spinSideMargin, box.h);
      ctx.fillRect(box.x + box.w - spinSideMargin, box.y, spinSideMargin, box.h);
      ctx.strokeStyle = "#ff344f";
      ctx.lineWidth = 3;
      ctx.strokeRect(box.x + spinSideMargin, box.y, box.w - spinSideMargin * 2, box.h);
      ctx.fillStyle = "#ffcc66";
      ctx.font = "bold 22px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("洗濯機スピン！", W / 2, 30);
      ctx.strokeStyle = "#9652bf";
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -battleTime * 30;
      for (const radius of [32, 70]) {
        ctx.beginPath();
        ctx.arc(spinCenter.x, spinCenter.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (phase === "dodge" && spinWarning) {
      ctx.save();
      ctx.strokeStyle = "#ffcc66";
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 5]);
      ctx.beginPath();
      ctx.moveTo(spinWarning.x, box.y);
      ctx.lineTo(spinWarning.targetX, spinWarning.targetY);
      ctx.stroke();
      ctx.restore();
    }

    if (phase === "dodge" && currentEnemyAction === enemyActions[5]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();
      ctx.fillStyle = "#ff6d9d";
      for (let x = box.x; x < box.x + box.w; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, box.y + box.h);
        ctx.lineTo(x + 10, spikeY);
        ctx.lineTo(x + 20, box.y + box.h);
        ctx.closePath();
        ctx.fill();
      }
      for (const lift of lifts) {
        ctx.fillStyle = "#50627a";
        ctx.fillRect(lift.x, lift.y, lift.w, 12);
        ctx.fillStyle = "#a9eaff";
        ctx.fillRect(lift.x, lift.y, lift.w, 4);
        ctx.fillStyle = "#eaffff";
        for (let x = lift.x + 14; x < lift.x + lift.w - 8; x += 24) {
          ctx.beginPath();
          ctx.moveTo(x, lift.y + 8);
          ctx.lineTo(x + 7, lift.y + 5);
          ctx.lineTo(x + 7, lift.y + 11);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    if (["fightMenu","itemMenu"].includes(phase)) {
      ctx.fillStyle = "#f7f7ed";
      ctx.font = "20px 'DotGothic16', monospace";
      menuItems.forEach((item, i) => {
        const y = box.y + 38 + i * 42;
        ctx.fillStyle = i === menuIndex ? "#ffd84d" : "#f7f7ed";
        if (i === menuIndex) { ctx.fillText("*", box.x + 24, y); }
        ctx.fillText(item, box.x + 54, y);
      });
    }

    bullets.forEach(b => {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.shadowColor = b.homing ? "#ff586f" : "#ae79ff";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#ffce72";
      ctx.fillRect(-b.r * 2.4, -2, b.r * 2.4, 4);
      ctx.fillRect(-3, -b.r, 4, b.r * 2);
      ctx.fillStyle = b.homing ? "#ff758b" : "#b37bff";
      ctx.beginPath();
      ctx.moveTo(b.r * 2, 0);
      ctx.lineTo(0, -b.r);
      ctx.lineTo(-b.r * 0.35, 0);
      ctx.lineTo(0, b.r);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fdf1ff";
      ctx.beginPath();
      ctx.moveTo(b.r * 1.8, 0);
      ctx.lineTo(0, -b.r * 0.7);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ff63b1";
      ctx.fillRect(-4, -3, 6, 6);
      ctx.restore();
    });

    if (playerInvincible <= 0 || Math.floor(frame / 5) % 2 === 0) {
      ctx.fillStyle = "#ff4d78";
      ctx.fillRect(player.x - 7, player.y - 9, 14, 18);
      ctx.fillStyle = "#fff";
      ctx.fillRect(player.x - 3, player.y - 7, 6, 6);
    }
    if (phase === "cut") {
      const progress = Math.min(attackTime / 0.75, 1);
      const tipY = player.y - 15 + (150 - (player.y - 15)) * progress;
      ctx.save();
      ctx.shadowColor = "#45ddff";
      ctx.shadowBlur = 20;
      ctx.fillStyle = "#e7ae4a";
      ctx.fillRect(355, tipY + 39, 10, 90);
      ctx.fillStyle = "#fff0a5";
      ctx.fillRect(333, tipY + 43, 54, 7);
      ctx.fillRect(333, tipY + 32, 6, 13);
      ctx.fillRect(381, tipY + 32, 6, 13);
      ctx.fillRect(355, tipY + 76, 10, 4);
      ctx.fillRect(355, tipY + 99, 10, 4);
      ctx.fillStyle = "#41cce8";
      ctx.beginPath();
      ctx.moveTo(360, tipY);
      ctx.lineTo(337, tipY + 38);
      ctx.lineTo(360, tipY + 55);
      ctx.lineTo(383, tipY + 38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e8ffff";
      ctx.beginPath();
      ctx.moveTo(360, tipY + 3);
      ctx.lineTo(360, tipY + 50);
      ctx.lineTo(342, tipY + 38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ff54aa";
      ctx.fillRect(354, tipY + 42, 12, 12);
      ctx.fillStyle = "#fff";
      ctx.fillRect(356, tipY + 43, 4, 5);
      ctx.restore();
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
    } else if (["fightMenu","itemMenu"].includes(phase) && (key === "ArrowUp" || key === "ArrowDown")) {
      menuIndex = (menuIndex + (key === "ArrowUp" ? -1 : 1) + menuItems.length) % menuItems.length;
    }
    if (key === "z" || key === "Z" || key === "Enter") {
      if (!running) start();
      else if (phase === "talk") chooseAction(actionButtons[actionIndex].dataset.action);
      else if (["fightMenu","itemMenu"].includes(phase)) confirmMenu();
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
