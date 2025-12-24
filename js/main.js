//////////////////////////////////////
// 1. LOADING
//////////////////////////////////////

// Chargement JSON
function loadJSON(path) {
  return fetch(path).then(r => r.json());
}

window.addEventListener("load", () => {
  loadJSON("data/game-data.json")
    .then(data => {
      // ✅ on garde une copie "propre" de référence
      originalGameData = JSON.parse(JSON.stringify(data));

      // ✅ on crée l’instance de travail que le jeu va muter
      gameData = JSON.parse(JSON.stringify(originalGameData));

      if (typeof ensureGlobalDepthSettings === "function") {
        ensureGlobalDepthSettings(gameData);
        ensureGlobalDepthSettings(originalGameData);
      }

      charSpriteMeta = gameData.sprites.characters;

      return preloadAssets();
    })
    .then(() => {
      // Ici tout est prêt : gameData + images + musiques
      charSpriteSheet.onload = () => {
        renderCharacterPreviews();
      };
      charSpriteSheet.src = charSpriteMeta.sheet;

      setupUI();
      requestAnimationFrame(loop);
      if (window.EDITOR_MODE && window.EditorBridge && typeof window.EditorBridge.onGameLoaded === "function") {
        window.EditorBridge.onGameLoaded();
      }
    })
    .catch(err => {
      console.error("Erreur au démarrage :", err);
    });
});


///////////////////////////////
// LOOOOOP
///////////////////////////////
function loop(timestamp) {
  const dt = (timestamp - lastTime) / 1000;
  lastTime = timestamp;

  update(dt);
  render();

  requestAnimationFrame(loop);
}

function update(dt) {
  // 1) L’animation globale tourne toujours
  animTime += dt;

  // 2) Gestion du talk (inchangée)
  if (talkTimer > 0) {
    talkTimer -= dt;
    if (talkTimer <= 0) {
      talkTimer = 0;

      if (talkSpeaker === "player") {
        if (currentAnim === "talk") currentAnim = "idle";
      } else if (typeof talkSpeaker === "number" && extraCharacters[talkSpeaker]) {
        if (extraCharacters[talkSpeaker].anim === "talk") {
          extraCharacters[talkSpeaker].anim = "idle";
        }
      }

      if (speechActive) {
        closeSpeechOrAdvance();
      }
    }
  }

  // Blink du chiffre actif dans l'interface de code
  if (codeEntryActive && currentState === "codeEntry") {
    codeBlinkTime += dt;
    if (codeBlinkTime >= CODE_BLINK_PERIOD) {
      codeBlinkTime = 0;
      codeBlinkOn = !codeBlinkOn;
      updateCodeDisplay();
    }
  }

  updateSceneRunner(dt);

  // Disco finale : toujours mise à jour
  if (finaleDiscoActive) {
    finaleDiscoElapsed += dt;
    finaleDiscoFrameTime += dt;

    if (finaleDiscoFrameTime >= DISCO_FRAME_TIME) {
      finaleDiscoFrameTime = 0;
      finaleDiscoFrameIndex = (finaleDiscoFrameIndex + 1) % 2;

      const path = finaleDiscoFrameIndex === 0
        ? "assets/bg-chambre-disco1.png"
        : "assets/bg-chambre-disco2.png";

      currentLevel.background = path;
      ensureBackgroundLoaded(path);
    }

    // On déclenche le message une seule fois, mais on NE coupe PAS la disco
    if (!finalMessageActive && finaleDiscoElapsed >= DISCO_DURATION) {
      startFinalMessage();
    }
  }

  // Timer et phases du message final
  if (finalMessageActive) {
    finalMessageTimer += dt;

    // après 4s on passe à la 2e ligne
    if (finalMessagePhase === 0 && finalMessageTimer >= 4) {
      finalMessagePhase = 1;
    }

    // après 15s on reset le jeu
    if (finalMessageTimer >= 15) {
      finalMessageActive = false;
      // restartGame();
      startEndingScreen();
    }
  }

  if (sceneRunner.active) {
    return;
  }

  // On bloque le gameplay si le message final est actif
  if (finalMessageActive) {
    return;
  }

  if (currentState !== "playing") return;
  if (speechActive) return;

  handlePlayerInput(dt);
  handleInteractions();
}
