function renderCharacterPreviews() {
  if (!gameData || !charSpriteMeta || !charSpriteSheet.complete) return;

  const fw = charSpriteMeta.frameWidth;
  const fh = charSpriteMeta.frameHeight;

  const buttons = document.querySelectorAll(".char-btn");
  buttons.forEach(btn => {
    const charId = btn.dataset.char;
    const canvas = btn.querySelector(".char-preview");
    if (!canvas) return;

    const ctxPrev = canvas.getContext("2d");
    ctxPrev.imageSmoothingEnabled = false;

    const rowIndex = gameData.characters.findIndex(c => c.id === charId);
    if (rowIndex < 0) return;

    const sx = 0; // frame 0 = idle
    const sy = rowIndex * fh;

    ctxPrev.clearRect(0, 0, canvas.width, canvas.height);
    ctxPrev.drawImage(
      charSpriteSheet,
      sx, sy, fw, fh,
      0, canvas.height - fh, fw, fh
    );
  });
}

function renderExtraCharacters() {
  if (!extraVisible || !charSpriteMeta || !charSpriteSheet.complete) return;

  const fw = charSpriteMeta.frameWidth;
  const fh = charSpriteMeta.frameHeight;

  extraCharacters.forEach(ch => {
    const rowIndex = gameData.characters.findIndex(c => c.id === ch.id);
    if (rowIndex < 0) return;

    let animName = ch.anim || "idle";

    // 🟣 Mode DISCO
    if (finaleDiscoActive) {
      animName = "disco";
    }

    const animDef = charSpriteMeta.animations[animName] || charSpriteMeta.animations.idle;
    const frames = animDef.frames;
    const fps = animDef.fps;

    const frameIndex = frames[Math.floor(animTime * fps) % frames.length];
    const sx = frameIndex * fw;
    const sy = rowIndex * fh;

    const depth = typeof getDepthInfoAt === "function" ? getDepthInfoAt(ch.x, ch.y) : null;
    const scale = depth?.scale || 1;
    const renderWidth = fw * scale;
    const renderHeight = fh * scale;
    const destX = Math.floor(ch.x - renderWidth / 2);
    const destY = Math.floor(ch.y - renderHeight);

    // Orientation : les copains regardent le joueur
    let localFacing = 1;
    if (typeof ch.facing === "number") {
      localFacing = ch.facing;
    } else if (player && ch.x > player.x) {
      localFacing = -1;
    } else if (player && ch.x < player.x) {
      localFacing = 1;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (localFacing === -1) {
      ctx.translate(destX + renderWidth, destY);
      ctx.scale(-1, 1);
      ctx.drawImage(charSpriteSheet, sx, sy, fw, fh, 0, 0, renderWidth, renderHeight);
    } else {
      ctx.drawImage(charSpriteSheet, sx, sy, fw, fh, destX, destY, renderWidth, renderHeight);
    }

    ctx.restore();
  });
}


// Rendu joueur
function renderPlayer() {
  const depthInfo = typeof getDepthInfoAt === "function" ? getDepthInfoAt(player.x, player.y) : null;
  const depthScale = depthInfo?.scale || 1;
  if (!charSpriteMeta || !charSpriteSheet.complete) {
    ctx.fillStyle = "#ffcc00";
    const rectWidth = (player.width || 2) * depthScale;
    const rectHeight = (player.height || 2) * depthScale;
    ctx.fillRect(player.x - rectWidth / 2, player.y - rectHeight, rectWidth, rectHeight);
    return;
  }

  const fw = charSpriteMeta.frameWidth;
  const fh = charSpriteMeta.frameHeight;

  // Quelle animation utiliser ?
  // let animName = currentAnim;

  // 🟣 Mode DISCO → animation spéciale
  if (finaleDiscoActive) {    
    currentAnim = "disco";    
  }

  const animDef = charSpriteMeta.animations[currentAnim];
  const frames = animDef.frames;
  const fps = animDef.fps;
  let frameIndex;

  frameIndex = frames[Math.floor(animTime * fps) % frames.length];


  const rowIndex = currentCharacter
    ? gameData.characters.findIndex(c => c.id === currentCharacter.id)
    : 0;

  const sx = frameIndex * fw;
  const sy = rowIndex * fh;

  const renderWidth = fw * depthScale;
  const renderHeight = fh * depthScale;
  const destX = Math.floor(player.x - renderWidth / 2);
  const destY = Math.floor(player.y - renderHeight + 15);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (facing === -1) {
    ctx.translate(destX + renderWidth, destY);
    ctx.scale(-1, 1);
    ctx.drawImage(charSpriteSheet, sx, sy, fw, fh, 0, 0, renderWidth, renderHeight);
  } else {
    ctx.drawImage(charSpriteSheet, sx, sy, fw, fh, destX, destY, renderWidth, renderHeight);
  }

  ctx.restore();
}

function renderObjectSprites() {
  if (!currentLevel || !currentLevel.objects) return;

  currentLevel.objects.forEach(obj => {
    // sprite "normal" (clé, etc.)
    if (obj.sprite && obj.spriteVisible !== false) {
      const img = backgroundCache[obj.sprite] || imageCache?.[obj.sprite];
      if (img) {
        const ox = obj.x + (obj.spriteOffset?.x || 0);
        const oy = obj.y + (obj.spriteOffset?.y || 0);
        ctx.drawImage(
          img,
          ox,
          oy,
          img.width * bgScaleX,
          img.height * bgScaleY
        );
      }
    }

    // sprite de porte ouverte
    if (obj.spriteOpen && obj.spriteOpenVisible) {
      const imgOpen = backgroundCache[obj.spriteOpen] || imageCache?.[obj.spriteOpen];
      if (imgOpen) {
        const ox = obj.x + (obj.spriteOffset?.x || 0);
        const oy = obj.y + (obj.spriteOffset?.y || 0);
        ctx.drawImage(
          imgOpen,
          ox,
          oy,
          imgOpen.width * bgScaleX,
          imgOpen.height * bgScaleY
        );

        // ctx.drawImage(imgOpen, ox, oy);
      }
    }

    // sprite de porte fermée
    if (obj.spriteClose && obj.spriteCloseVisible) {
      const imgClose = backgroundCache[obj.spriteClose] || imageCache?.[obj.spriteClose];
      if (imgClose) {
        const ox = obj.x + (obj.spriteOffset?.x || 0);
        const oy = obj.y + (obj.spriteOffset?.y || 0);
        ctx.drawImage(
          imgClose,
          ox,
          oy,
          imgClose.width * bgScaleX,
          imgClose.height * bgScaleY
        );

        // ctx.drawImage(imgClose, ox, oy);
      }
    }
  });

}


// Bulles de dialogue
function renderSpeechBubble() {
  const text = speechText;
  if (!text) return;

  let baseX, baseY;

  if (speechSpeaker === "player" || !extraCharacters.length) {
    baseX = Math.floor(player.x);
    baseY = Math.floor(player.y - player.height);
  } else if (typeof speechSpeaker === "number" && extraCharacters[speechSpeaker]) {
    const ch = extraCharacters[speechSpeaker];
    baseX = Math.floor(ch.x);
    baseY = Math.floor(ch.y - ch.height);
  } else {
    baseX = Math.floor(player.x);
    baseY = Math.floor(player.y - player.height);
  }
  
  const px = baseX;
  const py = baseY - 200;

  ctx.font = "16px 'Press Start 2P'";
  ctx.imageSmoothingEnabled = false;
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";

  const maxWidth = 300;
  const words = text.split(" ");
  const lines = [];
  let current = "";

  for (const w of words) {
    const test = current ? current + " " + w : w;
    if (ctx.measureText(test).width > maxWidth) {
      if (current) lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const lineHeight = 24;
  const bubbleWidth = maxWidth;
  const bubbleHeight = lineHeight * lines.length;

  const bx = Math.max(4, Math.min(px - bubbleWidth / 2, canvas.width - bubbleWidth - 4));
  const by = Math.max(4, Math.min(py, canvas.height - bubbleHeight - 4));

    // Outline épais 2 px
  const drawOutlinedText = (str, x, y) => {
    const offsets = [
      [-2, 0], [2, 0],
      [0, -2], [0, 2],
      [-2, -2], [2, -2],
      [-2, 2], [2, 2]
    ];

    ctx.fillStyle = "#000000";
    offsets.forEach(([ox, oy]) => {
      ctx.fillText(str, x + ox, y + oy);
    });

    // texte blanc au centre
    ctx.fillStyle = "#ffffff";
    ctx.fillText(str, x, y);
  };

  lines.forEach((line, i) => {
    drawOutlinedText(line, bx, by + i * lineHeight);
  });

}

function renderBackground() {
  if (!currentLevel) return;

  // Choix du background en fonction des flags
  let bgPath = currentLevel.background;

  // Si une variante "light" est définie et que les fusibles sont faits
  if (flags && fuseboxDone && currentLevel.backgroundLight) {
    bgPath = currentLevel.backgroundLight;
  }

  if (!bgPath) return;

  let img = backgroundCache[bgPath];
  if (!img) {
    img = new Image();
    img.src = bgPath;
    backgroundCache[bgPath] = img;
  }

  if (img.complete) {
    // calcul de l’échelle
    bgScaleX = canvas.width / img.width;
    bgScaleY = canvas.height / img.height;

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = "#203040";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

function renderObjectNames() {
  ctx.font = "14px 'Press Start 2P'";
  ctx.imageSmoothingEnabled = false;
  ctx.textBaseline = "top";
  // ctx.textAlign = "center";

  currentLevel.objects.forEach(obj => {
    if (!obj.nearby) return;
    if (!obj.nameVisible) return;

    const name = obj.name || obj.id;
    const ox = obj.x + (obj.namePos?.xPos || 0);
    const oy = obj.y + (obj.namePos?.yPos || -20);

    // Outline épais 2px (le même que tes bulles)
    const offsets = [
      [-2, 0], [2, 0],
      [0, -2], [0, 2],
      [-2, -2], [2, -2],
      [-2, 2], [2, 2]
    ];

    ctx.fillStyle = "#000000";
    offsets.forEach(([dx, dy]) => {
      ctx.fillText("↪ " + name, ox + dx, oy + dy);
    });

    ctx.fillStyle = "#ffffff";
    ctx.fillText("↪ " + name, ox, oy);
  });
}

function renderFuseboxUI() {
  ctx.imageSmoothingEnabled = false;

  // fond noir
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const boxImg = backgroundCache["assets/fusebox.png"];
  const switchImg = backgroundCache["assets/switch.png"];

  const boxWidth = boxImg ? boxImg.width : 200;
  const boxHeight = boxImg ? boxImg.height : 150;

  const boxX = (canvas.width - boxWidth) / 2;
  const boxY = (canvas.height - boxHeight) / 2;

  // dessiner la fusebox
  if (boxImg) {
    ctx.drawImage(boxImg, boxX, boxY);
  }

  // positions des 8 switches (4 en haut, 4 en bas)
  const cols = 4;
  const rows = 2;

  const marginX = 77;
  // const marginYTop = 141;
  const marginYTop = 141;
  const marginYBottom = 232;
  const spacingX = 71;

  for (let i = 0; i < 8; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);

    const x = boxX + marginX + col * spacingX;
    const y = boxY + (row === 0 ? marginYTop : marginYBottom);


    // switch ON -> afficher l'image
    if (fuseboxStates[i] && switchImg) {
      ctx.drawImage(switchImg, x, y);
    }

    // switch sélectionné -> bordure blanche 3px
    if (i === fuseboxSelected) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#ffffff";
      const w = switchImg ? switchImg.width : 24;
      const h = switchImg ? switchImg.height : 24;
      ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
    }
  }

  // petit rappel contrôles
  ctx.font = "16px 'Press Start 2P'";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff";
  const hint = "press B to switch";
  const wHint = ctx.measureText(hint).width;
  ctx.fillText(hint, (canvas.width - wHint) / 2, boxY + boxHeight - 20);
}

function renderMailboxOverlay() {
  ctx.imageSmoothingEnabled = false;

  // fond noir léger
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const img = backgroundCache["assets/letter.png"]; // adapte le nom

  if (img && img.complete) {
    // on centre l'image, sans la déformer
    const boxW = img.width;
    const boxH = img.height;

    const x = Math.floor((canvas.width - boxW) / 2);
    const y = Math.floor((canvas.height - boxH) / 2);

    ctx.drawImage(img, x, y);
  }

  // la bulle de texte est déjà gérée par renderSpeechBubble()
  // (puisque showDialog() a été appelé dans startMailboxOverlay)
}

function renderEndingScreen() {
  ctx.imageSmoothingEnabled = false;

  // Fond noir
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const img = backgroundCache[ENDING_IMAGE_PATH];
  let imgX = canvas.width / 2;
  let imgY = canvas.height / 2 - 40;
  let imgW = 0;
  let imgH = 0;

  if (img && img.complete && img.width > 0) {
    imgW = img.width;
    imgH = img.height;
    imgX = Math.floor((canvas.width - imgW) / 2);
    imgY = Math.floor((canvas.height - imgH) / 2) - 40;

    ctx.drawImage(img, imgX, imgY);
  }

  // Bouton "CONTINUER"
  const btnWidth = 220;
  const btnHeight = 40;
  const btnX = Math.floor((canvas.width - btnWidth) / 2);
  const btnY = Math.min(imgY + imgH + 30, canvas.height - 70);



  // style bouton pixel
  ctx.fillStyle = "#222222";
  ctx.fillRect(btnX, btnY, btnWidth, btnHeight);

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  ctx.strokeRect(btnX, btnY, btnWidth, btnHeight);

  const label = "CONTINUE";
  ctx.font = "14px 'Press Start 2P'";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(label, btnX + btnWidth / 2, btnY + btnHeight / 2);
}




function render() {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (!currentLevel) return;  

  renderBackground();  

  renderObjectSprites();

  if (extraVisible) {
    renderExtraCharacters();
  }

  renderPlayer();  

  if (fuseboxActive && currentState === "fusebox") {
    renderFuseboxUI();
    // return;
  }

  renderObjectNames();

  // 📨 Overlay boîte aux lettres
  if (mailboxActive && currentState === "mailbox") {
    renderMailboxOverlay();
    // return;
  }

  if (finalMessageActive) {
    ctx.font = "16px 'Press Start 2P'";
    ctx.imageSmoothingEnabled = false;
    ctx.textBaseline = "top";
    ctx.fillStyle = "#ffffff";

    const linesPhase0 = [
      "TRIP TRAP 10 ANS DE BONHEUR"
    ];

    const linesPhase1 = [
      "TRIP TRAP 10 ANS DE BONHEUR",
      "VIVEMENT LES 10 SUIVANTES !"
    ];

    const lines = finalMessagePhase === 0 ? linesPhase0 : linesPhase1;

    const lineHeight = 28;
    const totalHeight = lineHeight * lines.length;
    const startY = (canvas.height - totalHeight) / 2;

    lines.forEach((line, i) => {
      const w = ctx.measureText(line).width;
      const x = (canvas.width - w) / 2;
      const y = startY + i * lineHeight;
      
      // Outline épais 2 px
      ctx.fillStyle = "#000000";
      [
        [-2, 0], [2, 0],
        [0, -2], [0, 2],
        [-2, -2], [2, -2],
        [-2, 2], [2, 2]
      ].forEach(([ox, oy]) => {
        ctx.fillText(line, x + ox, y + oy);
      });

      // Texte principal blanc
      ctx.fillStyle = "#ffffff";
      ctx.fillText(line, x, y);
    });
  }  

  // 🟣 Écran de fin au-dessus de tout
  if (endingActive && currentState === "ending") {
    renderEndingScreen();
    return; // plus rien au-dessus
  }

  if (speechActive && speechText) {
    renderSpeechBubble();
  }

  // RENDER DEBUG
  if (debug) {
    const editorView = Boolean(window.EDITOR_MODE && !window.EDITOR_PLAY_MODE);
    // 1) WalkZones (zones de déplacement)
    if (!editorView) {
      const zones = currentLevel.walkZones || [];
      zones.forEach(z => {
        drawWalkZoneDebugFill(ctx, z);
        ctx.strokeStyle = "rgba(0, 255, 0, 0.4)";
        if (Array.isArray(z.polygon) && z.polygon.length) {
          ctx.beginPath();
          z.polygon.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.closePath();
          ctx.stroke();
        } else if (
          typeof z.x1 === "number" &&
          typeof z.x2 === "number" &&
          typeof z.y1 === "number" &&
          typeof z.y2 === "number"
        ) {
          ctx.strokeRect(
            z.x1,
            z.y1,
            z.x2 - z.x1,
            z.y2 - z.y1
          );
        }
      });
    }

    // 2) Zones d'objets interactifs
    if (!editorView && objects) {
      ctx.strokeStyle = "rgba(255, 255, 0, 0.6)";
      objects.forEach(o => {
        ctx.strokeRect(o.x, o.y, o.width, o.height);
      });
    }

    // 3) Hitbox du joueur
    ctx.strokeStyle = "rgba(0, 150, 255, 0.8)";
    ctx.strokeRect(
      player.x,
      player.y - player.height,
      player.width,
      player.height
    );

    // 4) Les zones de collision
    if (!editorView) {
      ctx.strokeStyle = "red";
      ctx.lineWidth = 2;

      for (const rect of collisions) {
        if (Array.isArray(rect.polygon) && rect.polygon.length) {
          ctx.beginPath();
          rect.polygon.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.closePath();
          ctx.stroke();
        } else if (
          typeof rect.x1 === "number" &&
          typeof rect.x2 === "number" &&
          typeof rect.y1 === "number" &&
          typeof rect.y2 === "number"
        ) {
          ctx.strokeRect(
            rect.x1,
            rect.y1,
            rect.x2 - rect.x1,
            rect.y2 - rect.y1
          );
        }
      }
    }

    if (!editorView) {
      drawPathfindingDebug(ctx);
      drawDebugHorizonLine(ctx);
    }

    // Position souris debug
    ctx.fillStyle = "white";
    ctx.font = "14px monospace";
    ctx.fillText(
      `X:${mousePos.x} Y:${mousePos.y}`,
      mousePos.x - 50,
      mousePos.y - 20
    );

    ctx.fillStyle = "red";
    ctx.fillRect(mousePos.x - 2, mousePos.y - 2, 4, 4);
  }
}

function drawWalkZoneDebugFill(ctx, zone) {
  if (!ctx || !zone) return;
  let polygon = Array.isArray(zone.polygon) && zone.polygon.length >= 3 ? zone.polygon : null;
  if (!polygon && typeof zone.x1 === "number" && typeof zone.x2 === "number" && typeof zone.y1 === "number" && typeof zone.y2 === "number") {
    polygon = [
      { x: zone.x1, y: zone.y1 },
      { x: zone.x2, y: zone.y1 },
      { x: zone.x2, y: zone.y2 },
      { x: zone.x1, y: zone.y2 }
    ];
  }
  if (!polygon) return;
  const gradient = createWalkZoneGradient(ctx, zone, polygon);
  ctx.save();
  ctx.fillStyle = gradient || "rgba(0, 150, 255, 0.2)";
  ctx.beginPath();
  polygon.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPathfindingDebug(ctx) {
  if (!ctx) return;
  if (typeof isClickMoveEnabled !== "function" || !isClickMoveEnabled()) return;
  if (typeof clickPath === "undefined" || typeof player === "undefined") return;
  const path = Array.isArray(clickPath) ? clickPath : [];
  const hasTarget =
    typeof clickTarget !== "undefined" &&
    clickTarget &&
    Number.isFinite(clickTarget.x) &&
    Number.isFinite(clickTarget.y);
  if (!path.length && !hasTarget) return;
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255, 0, 255, 0.8)";
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  if (path.length) {
    path.forEach(node => {
      if (node && Number.isFinite(node.x) && Number.isFinite(node.y)) {
        ctx.lineTo(node.x, node.y);
      }
    });
  } else if (hasTarget) {
    ctx.lineTo(clickTarget.x, clickTarget.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const nodes = path.length ? path : hasTarget ? [clickTarget] : [];
  nodes.forEach((node, index) => {
    if (!node || !Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
    ctx.beginPath();
    ctx.fillStyle = index === nodes.length - 1 ? "rgba(255, 255, 0, 0.9)" : "rgba(255, 0, 255, 0.8)";
    ctx.arc(node.x, node.y, index === nodes.length - 1 ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function createWalkZoneGradient(ctx, zone, polygon) {
  const meta = zone.__depthMeta || {};
  const center = meta.center || getPolygonCenter(polygon);
  if (!center) return null;
  const dir = meta.slopeDir || { x: 1, y: 0 };
  let radius = meta.slopeRadius;
  if (!Number.isFinite(radius) || radius <= 0) {
    radius = estimatePolygonRadius(polygon, center);
  }
  if (!Number.isFinite(radius) || radius <= 0) {
    radius = 50;
  }
  const start = { x: center.x - dir.x * radius, y: center.y - dir.y * radius };
  const end = { x: center.x + dir.x * radius, y: center.y + dir.y * radius };
  const gradient = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
  const base = Number(zone.elevation) || 0;
  const delta = Number(zone.elevationDelta) || 0;
  const low = base - Math.abs(delta);
  const high = base + Math.abs(delta);
  gradient.addColorStop(0, getElevationColor(low));
  gradient.addColorStop(1, getElevationColor(high));
  return gradient;
}

function getPolygonCenter(polygon) {
  if (!Array.isArray(polygon) || !polygon.length) return null;
  let sumX = 0;
  let sumY = 0;
  polygon.forEach(pt => {
    sumX += pt.x;
    sumY += pt.y;
  });
  return {
    x: sumX / polygon.length,
    y: sumY / polygon.length
  };
}

function estimatePolygonRadius(polygon, center) {
  if (!Array.isArray(polygon) || !polygon.length || !center) return 0;
  let maxDist = 0;
  polygon.forEach(pt => {
    const dx = pt.x - center.x;
    const dy = pt.y - center.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > maxDist) maxDist = dist;
  });
  return maxDist || 1;
}

function getElevationColor(value) {
  const clamped = Math.max(-200, Math.min(200, Number(value) || 0));
  const t = (clamped + 200) / 400; // 0 (bas) -> 1 (haut)
  const hue = 200 - t * 200; // bleu -> rouge
  const alpha = 0.22 + t * 0.35;
  return `hsla(${Math.round(hue)}, 85%, 55%, ${alpha.toFixed(2)})`;
}

function drawDebugHorizonLine(ctx) {
  const y = getDebugHorizonY();
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(canvas.width, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fillRect(8, y - 16, 120, 12);
  ctx.fillStyle = "#fff";
  ctx.font = "10px 'Press Start 2P'";
  ctx.fillText(`Horizon ${y}`, 12, y - 7);
  ctx.restore();
}

function getDebugHorizonY() {
  if (currentLevel && typeof currentLevel.horizonY === "number") {
    return currentLevel.horizonY;
  }
  return Math.round((canvas?.height || 450) * 0.35);
}
