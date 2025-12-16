//////////////////////////////////////
// Debug variables
//////////////////////////////////////

let http = true; // pour changer le contexte en http
let debug = false; // passe à false pour jouer "propre"
let log_move = false;
let log_collision = false;
let log_nearby = false;


//////////////////////////////////////
// Image cache
//////////////////////////////////////

const ASSET_MANIFEST = {
  images: [
    "assets/toustes.jpg",
    "assets/title-game.png",
    "assets/characters.png",
    "assets/bg-exterieur.png",
    "assets/bg-exterieur-dark.png",
    "assets/bg-cave.png",
    "assets/bg-cave-dark.png",
    "assets/bg-rez.png",
    "assets/bg-etage.png",
    "assets/bg-chambre-dark.png",
    "assets/bg-chambre-light.png",
    "assets/bg-chambre-disco1.png",
    "assets/bg-chambre-disco2.png",
    "assets/bg-shed.png",    
    "assets/padlock.png",
    "assets/key.png",
    "assets/letter.png",
    "assets/fusebox.png",
    "assets/switch.png",
    "assets/cave-door.png"       
  ]
};

const backgroundCache = {};  // clé: chemin, valeur: Image
let bgScaleX = 1;
let bgScaleY = 1;



function preloadImages(urls) {
  const promises = urls.map(url => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        backgroundCache[url] = img;
        resolve();
      };
      img.onerror = reject;
      img.src = url;
    });
  });
  return Promise.all(promises);
}

function preloadAssets() {
  const imgUrls = ASSET_MANIFEST.images || [];  

  // Petit écran "LOADING..." sur le canvas
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = "10px 'Press Start 2P'";
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "top";
  const msg = "LOADING...";
  const w = ctx.measureText(msg).width;
  ctx.fillText(msg, (canvas.width - w) / 2, canvas.height / 2);

  return Promise.all([
    preloadImages(imgUrls)
  ]);
}

function ensureBackgroundLoaded(path) {
  if (!path) return;
  if (backgroundCache[path]) return;

  const img = new Image();
  img.src = path;
  backgroundCache[path] = img;
}

//////////////////////////////////////
// DOM CONSTANTS
//////////////////////////////////////

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const TITLE_SCREEN = document.getElementById("title-screen");
const CHARACTER_SCREEN = document.getElementById("character-select-screen");
const CREDITS_SCREEN = document.getElementById("credits-screen");
const BTN_START = document.getElementById("btn-start");
const BTN_BACK_TO_TITLE = document.getElementById("btn-back-to-title");
const DIALOG_BOX = document.getElementById("dialog-box");
const DIALOG_TEXT = document.getElementById("dialog-text");
const INVENTORY_LIST = document.getElementById("inventory-list");
const INVENTORY_BAR = document.getElementById("inventory-bar");
const LEVEL_INTRO_SCREEN = document.getElementById("level-intro-screen");
const LEVEL_INTRO_TEXT = document.getElementById("level-intro-text");
const CODE_SCREEN = document.getElementById("code-screen");
const CODE_LABEL = document.getElementById("code-screen-label");
const CODE_DISPLAY = document.getElementById("code-display");


//////////////////////////////////////
// Game state
//////////////////////////////////////
let gameData = null;
let originalGameData = null;
let currentState = "title"; // title, select, levelIntro, playing, cutscene, codeEntry, credits
let currentCharacter = null;
let currentLevel = null;

let levelId = null;
let pendingLevelTransition = null;
let nextSpawn = null; // { x, y } ou null

let collisions = [];


/////////////////////////////////////
// EXTERNAM CONTROL
/////////////////////////////////////

const DISCO_LIGHT_ON_URL = "http://192.168.1.99/k01=1";
const DISCO_LIGHT_OFF_URL = "http://192.168.1.99/k01=0";

function triggerDiscoLight(state="OFF") {
  let url = "";
  if (state === "ON") {
    url = DISCO_LIGHT_ON_URL;
  } else if (state === "OFF") {
    url = DISCO_LIGHT_OFF_URL;
  }
  try {
    // Option 1 : fetch "fire and forget"
    fetch(url, {
      method: "GET",
      mode: "no-cors",  // on ne lit pas la réponse
      cache: "no-store"
    }).catch(() => {
      // on ignore les erreurs réseau, le jeu doit continuer
    });
  } catch (e) {
    // en cas de vieux navigateur, fallback image
    try {
      const img = new Image();
      img.src = url + "&t=" + Date.now(); // éviter le cache
    } catch (_) {}
  }
}



/////////////////////////////////////
// KEYBOARD
/////////////////////////////////////
let keys = {};
let lastTime = 0;


/////////////////////////////////////
// MOUSE
/////////////////////////////////////
let mousePos = { x: 0, y: 0 };

canvas.addEventListener("mousemove", function (e) {
  const rect = canvas.getBoundingClientRect();

  const scaleX = canvas.width  / rect.width;
  const scaleY = canvas.height / rect.height;

  mousePos.x = Math.floor((e.clientX - rect.left) * scaleX);
  mousePos.y = Math.floor((e.clientY - rect.top) * scaleY);
});

/////////////////////////////////////
// AUDIO
/////////////////////////////////////
let currentMusic = null;
let musicVolume = 0.6;


// Audio
function playMusic(src, loop = true) {
  if (!src) return;
  if (currentMusic) {
    currentMusic.pause();
    currentMusic = null;
  }
  currentMusic = new Audio(src);
  currentMusic.loop = loop;
  currentMusic.volume = musicVolume;
  currentMusic.play().catch(() => {});
}

function stopMusic() {
  if (currentMusic) {
    currentMusic.pause();
    currentMusic = null;
  }
}

/////////////////////////////////////
// Sprites
/////////////////////////////////////
let charSpriteMeta = null;
let charSpriteSheet = new Image();
let animTime = 0;
let currentAnim = "idle";
let facing = 1; // 1 droite, -1 gauche

/////////////////////////////////////
// Bulles de texte
/////////////////////////////////////
let speechActive = false;
let speechText = "";
let speechIsCutscene = false;
let currentCutsceneHasCredits = false;


//////////////////////////////////////
// LEVELS
//////////////////////////////////////
// mémorise les niveaux dont l'intro a déjà été jouée
const shownIntroLevels = new Set();
let visitedLevels = new Set();
let pendingLevelId = null;

function goToLevel(id) {
  const lvl = gameData.levels.find(l => l.id === id);
  if (!lvl) {
    console.error("Level not found:", id);
    return;
  }
  if (!visitedLevels.has(id) && lvl.introText) {
    pendingLevelId = id;
    currentState = "levelIntro";
    LEVEL_INTRO_TEXT.textContent = lvl.introText;
    LEVEL_INTRO_SCREEN.classList.remove("hidden");
  } else {
    internalLoadLevel(id);
  }
}

function internalLoadLevel(id) {
  LEVEL_INTRO_SCREEN.classList.add("hidden");
  currentState = "playing";

  levelId = id;
  currentLevel = gameData.levels.find(l => l.id === id);
  // Met à jour les collisions à partir du JSON
  collisions = currentLevel.collisions || [];

  finaleActive = false;
  finalePhase = 0;
  finaleDiscoActive = false;
  extraVisible = false;

  if (id === "chambre_elliott") {
    startFinale();
  }

  visitedLevels.add(id);

  if (nextSpawn) {
    player.x = nextSpawn.x;
    player.y = nextSpawn.y;
    nextSpawn = null; // on consomme une fois
  } else if (currentLevel.playerStart) {
    player.x = currentLevel.playerStart.x;
    player.y = currentLevel.playerStart.y;
  }  

    // Intro spéciale sur l'extérieur (une seule fois)
  introActive = false;
  if (id === "exterieur" && !introHasRun) {
    startIntroScene();
    introHasRun = true;
  } else {
    currentState = "playing";
  }


  objects = currentLevel.objects || [];

  playMusic(currentLevel.music || "");

  if (currentLevel.background && !backgroundCache[currentLevel.background]) {
    const img = new Image();
    img.src = currentLevel.background;
    backgroundCache[currentLevel.background] = img;
  }

  const cut = (currentLevel.actions || []).find(a => a.type === "cutscene" && a.trigger === "onEnterLevel");
  if (cut && !actionsDone.has(cut.id)) {
    startCutscene(cut);
    actionsDone.add(cut.id);
  }
}

/////////////////////////////////////
// PLAYER
/////////////////////////////////////

// Position des PIEDS du perso
let player = {
  x: 50,
  y: 50,
  width: 2,
  height: 2
};

///////////////////////////////
// Player Movement
///////////////////////////////
function handlePlayerInput(dt) {
  let speed = 120;
  if (debug) {
    speed = 240;
  }
  let dx = 0;
  let dy = 0;

  if (keys["ArrowLeft"]) {
    dx = -speed;
    facing = -1;
  } else if (keys["ArrowRight"]) {
    dx = speed;
    facing = 1;
  }

  if (keys["ArrowUp"]) {
    dy = -speed;
  } else if (keys["ArrowDown"]) {
    dy = speed;
  }

  movePlayer(dx * dt, dy * dt);

  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) currentAnim = "walk";
  else currentAnim = "idle";

  //if (keys["e"] || keys["E"]) {
  //  handleUseOrInspect();
  //}
}

function movePlayer(dx, dy) {
  if (!currentLevel) return;

  const zones = currentLevel.walkZones || [];
  let nextX = player.x + dx;
  let nextY = player.y + dy;

  if (debug && log_move) {
    console.log("Tentative déplacement : ", { dx, dy, nextX, nextY });
  }

  //
  // 1️⃣ Vérifier la collision d'abord
  //
  if (collides(nextX, nextY)) {
    if (debug && log_collision) {
      console.log("%c💥 COLLISION détectée !", "color:red;font-weight:bold");
    }
    return; // on bloque
  } else {
    if (debug && log_collision) {
      console.log("%c✔ Pas de collision", "color:green");
    }
  }

  //
  // 2️⃣ Vérifier la walkZone ensuite
  //
  if (zones.length && !isInAnyWalkZone(nextX, nextY, zones)) {
    if (debug && log_move) {
      console.log("%c⚠ Hors walkZone", "color:orange");
    }

    // Tentative douce X seulement
    if (dx !== 0 && isInAnyWalkZone(player.x + dx, player.y, zones)) {
      if (!collides(player.x + dx, player.y)) {
        if (debug && log_move) {
          console.log("%c→ Mouvement latéral autorisé (dx)", "color:yellow");
        }
        player.x += dx;
      } else {
        if (debug && log_collision) {
          console.log("%c💥 Collision sur tentative dx", "color:red");
        }
      }
      return;
    }

    // Tentative douce Y seulement
    if (dy !== 0 && isInAnyWalkZone(player.x, player.y + dy, zones)) {
      if (!collides(player.x, player.y + dy)) {
        if (debug && log_move) {
          console.log("%c↓ Mouvement vertical autorisé (dy)", "color:yellow");
        }
        player.y += dy;
      } else {
        if (debug && log_collision) {
            console.log("%c💥 Collision sur tentative dy", "color:red");
          }
      }
      return;
    }

    if (debug && log_move) {
      console.log("%c⛔ Mouvement refusé : hors walkZone", "color:orange;font-weight:bold");
    }

    return;
  } else {
    if (debug && log_move) {
      console.log("%c✔ Dans une walkZone", "color:cyan");
    }
  }

  //
  // 3️⃣ Tout est OK → on bouge normalement
  //
  player.x = nextX;
  player.y = nextY;

  if (debug && log_move) {
    console.log("%c🟢 Déplacement OK", "color:lime;font-weight:bold");
  }
}


function collides(px, py) {
  for (const rect of collisions) {
    if (
      px >= rect.x1 &&
      px <= rect.x2 &&
      py >= rect.y1 &&
      py <= rect.y2
    ) {
      return true;
    }
  }
  return false;
}


function isInAnyWalkZone(x, y, zones) {
  return zones.some(z => x >= z.x1 && x <= z.x2 && y >= z.y1 && y <= z.y2);
}

/////////////////////////////////////
// ITEMS
/////////////////////////////////////
let objects = [];

/////////////////////////////////////
// ACTIONS
/////////////////////////////////////
let flags = {};
let actionsDone = new Set();



//////////////////////
// Interactions
//////////////////////

// On appelle handleInteractions dans la loop pour détecter les objets autour du joueur
function handleInteractions() {
  if (!currentLevel) return;
  const nearby = findClosestObject(50);

  if (debug && log_nearby) {
    console.log("nearby", nearby);
    console.log(objects);
  }
  if (!nearby) return;
  // donne la valeur visible à ce nom d'objet
}

function handleUseOrInspect() {
  
  // 1. On détecte les objets autour
  if (!currentLevel) return;
  const nearby = findClosestObject(50);  
  if (debug && log_nearby) { 
    console.log("nearby pick", nearby); 
  }

  if (!nearby) return;

  const obj = nearby.obj;

  if (debug) { console.log("handleUseOrInspect", obj); }

  // 2. On trigger l'action de l'objet en fonction de son type, si c'est une porte on passe par handleDoorInteraction avant de trigger
  if (obj.type === "pickup") {
    triggerAction("pickup", obj.id);

  } else if (obj.type === "inspect" || obj.type === "inspect_hidden") {
    triggerAction("inspect", obj.id);

  } else if (obj.type === "door") {
    handleDoorInteraction(obj);

  } else if (obj.type === "toggle") {
    triggerAction("toggle", obj.id);

  } else if (obj.type === "fusebox") {
    triggerAction("fusebox", obj.id);
  }
  obj.nearby = false;
}

function handleDoorInteraction(door) {
  if (debug) { console.log("handleDoorInteraction", door); }  

  // 1) D'abord on regarde si la porte est verrouillée avec un code ou pas
  const codeAct = findAction("enterCode", door.id);

  // IMPORTANT : door.locked peut être undefined dans certains cas,
  // on considère alors qu'elle EST verrouillée.
  const isLocked = (door.locked === undefined) ? true : door.locked;

  // 2) Si elle est  verrouillée avec un code, on affiche passe à l'overlay Code
  // Si le code est validé, l'action est trigger via la fonction validateCodeEntry
  if (codeAct && !codeAct.done && isLocked) {
    if (debug) { console.log("handleDoorInteraction codeAct", codeAct); }
    startCodeEntry(codeAct, door);
    return;
  }

  // 3) Ensuite on laisse l'action useItem gérer la logique
  // (messages "je n'ai pas la clé", ouverture classique, etc.)
  const useAct = findAction("useItem", door.id);

  if (useAct) {
    if (debug) { console.log("handleDoorInteraction useAct", useAct); }
    triggerAction("useItem", door.id);
    return;
  }  

  // 4) Optionnel : si rien ne matche, on peut ajouter une phrase par défaut
  // showDialog("Je ne peux rien faire avec cette porte.", "player");
}


//prend une distance max
//teste tous les objets interactifs de la scène
//calcule la distance entre le joueur et chaque objet
//sélectionne l’objet le plus proche dans le rayon autorisé
//marque cet objet avec o.nearby = true (pour affichage du nom ou surbrillance)
function findClosestObject(maxDist) {
  let best = null;
  let bestDist = maxDist;
  const px = player.x + player.width / 2;
  const py = player.y - player.height / 2;

  for (const o of objects) {
    const cx = o.x + o.width / 2;
    const cy = o.y + o.height / 2;
    const dx = cx - px;
    const dy = cy - py;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < bestDist) {
      bestDist = dist;
      best = o;
      o.nearby = true;
    } else {
      o.nearby = false;
    }
  }
  return best ? { obj: best, dist: bestDist } : null;
}

function findAction(type, objectId) {
  if (debug) { console.log("finding action", type, objectId); }
  const lvlActions = (currentLevel && currentLevel.actions) || [];

  // 1) On prend seulement les actions qui concernent cet objet ET ce type
  let candidates = lvlActions.filter(a => a.objectId === objectId && a.type === type);

  // 2) On enlève celles qui ont déjà été jouées avec "once: true"
  candidates = candidates.filter(a => !(a.once && actionsDone.has(a.id)));

  if (debug) { console.log("findAction candidates", candidates); }

  // 3) On applique les conditions de flags / inventaire
  candidates = candidates.filter(a => {
    if (a.requiredFlag && !flags[a.requiredFlag]) return false;
    if (a.forbiddenFlag && flags[a.forbiddenFlag]) return false;
    if (a.requiredItem && !inventory.includes(a.requiredItem)) {
      if (debug) {
        console.log("REQUIRED", a.failureMessage);
      }
      if (a.failureMessage) {
        showDialog(a.failureMessage);
      } else {
        showDialog("Non je n'y arrive pas. Il me manque quelque chose pour y arriver.");
      }
      return false;
    }
    if (a.forbiddenItem && inventory.includes(a.forbiddenItem)) return false;
    if (debug) { console.log("findAction", a); }
    return true;
  });

  // 4) On renvoie la première valide
  return candidates[0] || null;
}


function triggerAction(type, objectId, extra = {}) {
  const action = findAction(type, objectId);

  if (debug) {
    console.log("triggerAction", type, objectId, extra, action);
  }
  if (!action) return;

  if (action.requiredFlag && !flags[action.requiredFlag]) {
    showDialog("Rien de spécial pour moi pour l'instant...");
    return;
  }

  if (action.requiredItem && !inventory.includes(action.requiredItem)) {
    showDialog("Je n'ai pas l'objet nécessaire.");
    return;
  }

  if (objectId === "boite_au_lettre") {     // adapte l'id à ton JSON
    startMailboxOverlay(action.message);
    return;
  }

  if (type === "enterCode") {
    // Géré via l'écran de code
    return;
  }

  if (action.type === "fusebox") {
    if (debug) { console.log("action fusebox", action); }
    if (fuseboxDone) {
      // Puzzle déjà résolu : on va directement à la scène cave_light
      goToLevel("cave_light");
      return;
    }

    if (action.message) {
      showDialog(action.message, "player");
    }

    startFuseboxUI();
    return;
  }



  if (action.message) showDialog(action.message);

  if (action.givesItem && !inventory.includes(action.givesItem)) {
    inventory.push(action.givesItem);
    if (inventoryVisible && inventoryIndex >= inventory.length) {
      inventoryIndex = inventory.length - 1;
    }
    updateInventoryUI();
    // 💡 cacher le sprite si présent
    let obj = objects.find(o => o.id === action.objectId);    
    if (debug) { console.log('objects', objects, 'action.objectId', action.objectId); }
    if (obj && obj.sprite) {
      if (debug) { console.log('obj sprite', obj.sprite); }
      obj.spriteVisible = false;
    }
  }

  if (action.setFlag) flags[action.setFlag] = true;

  if (action.unlockObjectId) {
    obj = objects.find(o => o.id === action.unlockObjectId);
    if (obj) obj.locked = false;
  }

  if (action.transitionToLevel) {
    let transition = action.transitionToLevel;
    // On regarde si il y a plusieurs transitions
    if (action.transitionToLevelLight) {

      // Rediriger cave -> cave_light si les fusibles sont faits
      if (fuseboxDone && transition === "cave") {
        transition = action.transitionToLevelLight;
      }

    }

    if (action.message) {
      if (debug) { console.log('action.transitionToLevel', transition); }
      // On attend que la bulle soit fermée
      pendingLevelTransition = transition;
      if (action.spawn && typeof action.spawn.x === "number" && typeof action.spawn.y === "number") {
        if (debug) { console.log('spawn', action.spawn); }
        nextSpawn = { x: action.spawn.x, y: action.spawn.y };
      } else {
        if (debug) { console.log('no spawn'); }
        nextSpawn = null;
      }
    } else {
      // Pas de message → on peut changer de scène tout de suite
      goToLevel(transition);
    }
  }

  if (action.once) actionsDone.add(action.id);
}

//////////////////////////////////////
// Extra characters
//////////////////////////////////////
let extraCharacters = [];
let extraVisible = false;

/////////////////////////////////////
// TALK
/////////////////////////////////////
let talkTimer = 0; // durée restante de l'anim "talk" en secondes
// callback optionnel appelé à la fin d'une bulle
let onSpeechEnd = null;

let speechSpeaker = "player"; // "player" ou index d'extraCharacters
let talkSpeaker = "player";   // pour savoir qui anime la bouche


/////////////////////////////////////
// INVENTORY
/////////////////////////////////////
let inventory = [];
let inventoryVisible = false;
let inventoryIndex = 0;


//////////////////////////////////////
// SCENES & OVERLAYS
//////////////////////////////////////

// General
function showScreen(which) {
  currentState = which;
  TITLE_SCREEN.classList.add("hidden");
  CHARACTER_SCREEN.classList.add("hidden");
  CREDITS_SCREEN.classList.add("hidden");
  DIALOG_BOX.classList.add("hidden");
  LEVEL_INTRO_SCREEN.classList.add("hidden");
  CODE_SCREEN.classList.add("hidden");

  if (which === "title") {
    TITLE_SCREEN.classList.remove("hidden");
  } else if (which === "select") {
    CHARACTER_SCREEN.classList.remove("hidden");
    charSelectIndex = 0;
    updateCharSelectHighlight();
  } else if (which === "credits") {
    CREDITS_SCREEN.classList.remove("hidden");
  }
}

// 1. SELECTION SCENE 
let charButtons = [];
let charSelectIndex = 0;

function selectCharacterById(id) {
  currentCharacter = gameData.characters.find(c => c.id === id) || gameData.characters[0];
  charSelectIndex = gameData.characters.findIndex(c => c.id === currentCharacter.id);
  updateCharSelectHighlight();
}

function handleCharacterSelectKey(e) {
  if (!gameData || !gameData.characters) return false;
  const max = gameData.characters.length;

  if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
    charSelectIndex = (charSelectIndex - 1 + max) % max;
    updateCharSelectHighlight();
    return true;
  }
  if (e.key === "ArrowRight" || e.key === "ArrowDown") {
    charSelectIndex = (charSelectIndex + 1) % max;
    updateCharSelectHighlight();
    return true;
  }
  if (e.key === "Enter" || e.key === "s") {
    const char = gameData.characters[charSelectIndex];
    currentCharacter = char;
    startGame();
    return true;
  }
  return false;
}

function updateCharSelectHighlight() {
  if (!charButtons.length) return;
  charButtons.forEach((btn, idx) => {
    if (idx === charSelectIndex) btn.classList.add("selected");
    else btn.classList.remove("selected");
  });
}

// 2. Cutscenes
let cutsceneLines = [];
let cutsceneIndex = 0;

// 3. INTRO SCENE VARIABLES
let introActive = false;
let introPhase = 0;
let introHasRun = false;
let introTargetX = 0;

function startIntroScene() {
  introActive = true;
  introPhase = 0;
  extraVisible = true;

  // On place le joueur et les copains hors écran à gauche
  const fw = charSpriteMeta.frameWidth;
  const fh = charSpriteMeta.frameHeight;

  const yFeet = currentLevel.playerStart ? currentLevel.playerStart.y : 420;
  const spacing = 80; // distance entre chaque gamin

  // Joueur actif devant
  player.y = yFeet;
  player.x = -100;
  facing = 1;
  currentAnim = "walk";

  // 3 autres derrière lui
  extraCharacters = [];
  const others = gameData.characters.filter(c => c.id !== currentCharacter.id);
  others.forEach((c, index) => {
    extraCharacters.push({
      id: c.id,
      x: player.x - (index + 1) * spacing,
      y: yFeet,
      width: fw,
      height: fh,
      anim: "walk"
    });
  });

  // Position d'arrêt au milieu de l'écran
  introTargetX = canvas.width / 2;

  // On est en mode "cutscene" pendant l'intro
  currentState = "cutscene";
}

function advanceIntroScene() {
  if (!introActive) return;

  switch (introPhase) {
    case 0:
      // Ne devrait pas être appelé directement (phase gérée par le déplacement)
      break;

    case 1:
      // Les 3 autres disent : "Vas-y en premier !"
      introPhase = 2;

      // Le joueur se tourne vers eux (à gauche)
      facing = -1;

      // On fait parler le copain du milieu si possible
      let speaker = "player";
      if (extraCharacters.length > 1) speaker = 1;
      else if (extraCharacters.length > 0) speaker = 0;

      showDialog("Vas-y toi ! Nous finalement on a un autre truc prévu.", speaker);
      onSpeechEnd = advanceIntroScene;
      break;

    case 2:
      // Les copains s'en vont vers la gauche
      introPhase = 3;
      break;

    case 3:
      // Appelé une fois que les copains sont sortis de l'écran
      introPhase = 4;

      // Le joueur se tourne vers la maison (droite)
      facing = 1;
      currentAnim = "idle";

      showDialog("J'aurais dû me douter que c'était un traquenard...", "player");
      onSpeechEnd = advanceIntroScene;
      break;

    case 4:
      // Fin de l'intro : on repasse en mode jeu normal
      introActive = false;
      extraVisible = false;
      currentState = "playing";
      break;
  }
}


// 4. FINAL SCENE VARIABLES
let finaleActive = false;
let finalePhase = 0;

let finaleDarkHoldPoseActive = false;
let finaleDarkHoldActive = false;
let finaleDarkHoldTimer = 0;
const FINALE_DARK_HOLD_DURATION = 2.5; // durée en secondes dans le noir après la phrase

let finaleDiscoActive = false;
let finaleDiscoElapsed = 0;
let finaleDiscoFrameTime = 0;
let finaleDiscoFrameIndex = 0;
const DISCO_DURATION = 4;     // secondes totales de disco
const DISCO_FRAME_TIME = 0.1; // changement de frame toutes les 200ms

let finalMessageActive = false;
let finalMessageTimer = 0;
let finalMessagePhase = 0; // 0 = première partie, 1 = les deux lignes

// SCENE FINALE
function startFinale() {
  finaleActive = true;
  finalePhase = 0;
  finaleDiscoActive = false;
  extraVisible = false;
  finaleDarkHoldActive = false;
  finaleDarkHoldTimer = 0;
  finaleDarkHoldPoseActive = false;

  currentLevel.background = "assets/bg-chambre-dark.png";
  ensureBackgroundLoaded(currentLevel.background);

  setupExtraCharactersForFinale();

  showDialog("Aïe, c'est tout noir... Ouhou, il y a quelqu'un ?", "player");
  onSpeechEnd = advanceFinale;
}


function advanceFinale() {
  if (!finaleActive) return;

  switch (finalePhase) {
    case 0:
      // On vient de dire "Aïe, c'est tout noir..."
      // → on reste dans le noir un petit moment SANS rien dire
      finalePhase = 1;
      finaleDarkHoldActive = true;
      finaleDarkHoldTimer = 0;
      finaleDarkHoldPoseActive = true;   // 👈 le joueur reste figé en talk
      break;

    case 1:
      // Appelé après le cri "SURPRISE !!!"
      finalePhase = 2;
      finaleDarkHoldPoseActive = false;  // 👈 on libère la pose spéciale
      showDialog("Ahh ! Quelle surprise les copains !", "player");
      onSpeechEnd = advanceFinale;
      break;

    case 2:
      // 5 : un des autres personnage dit "Et maintenant DISCO !"
      finalePhase = 3;

      let discoSpeaker = "player";
      if (extraCharacters.length > 1) {
        discoSpeaker = 1; // milieu
      } else if (extraCharacters.length > 0) {
        discoSpeaker = 0;
      }      

      showDialog("On allait pas te laisser tout seul pour la fête ! Et maintenant DISCO !", discoSpeaker);      
      onSpeechEnd = advanceFinale;
      break;


    case 3:
      // Lancer le disco
      finalePhase = 4;
      startDisco();
      break;

    default:
      break;
  }
}

function startDisco() {
  triggerDiscoLight("ON");
  finaleDiscoActive = true;
  finaleDiscoElapsed = 0;
  finaleDiscoFrameTime = 0;
  finaleDiscoFrameIndex = 0;

  currentLevel.background = "assets/bg-chambre-disco1.png";
  ensureBackgroundLoaded("assets/bg-chambre-disco1.png");
  ensureBackgroundLoaded("assets/bg-chambre-disco2.png");
  playMusic("assets/end-song.ogg", true);
}

function startFinalMessage() {
  finalMessageActive = true;
  finalMessageTimer = 0;
  finalMessagePhase = 0;
}

// ENDING SCREEN
const ENDING_IMAGE_PATH = "assets/toustes.jpg";
let endingActive = false;
let endingButtonRect = { x: 0, y: 0, w: 0, h: 0 };

function startEndingScreen() {
  finaleDiscoActive = false;
  finalMessageActive = false; // si tu affichais encore du texte
  endingActive = true;
  currentState = "ending";
}



// 5. CODE OVERLAY SCENE VARIABLES
let codeEntryActive = false;
let currentCodeAction = null;
let currentCodeObject = null;
let codeBuffer = "";
const CODE_BLINK_PERIOD = 0.3; // en secondes (0.3s on, 0.3s off)
let codeBlinkTime = 0;
let codeBlinkOn = true;

// 6. FUSEBOX OVERLAY SCENE 
let fuseboxActive = false;
let fuseboxStates = new Array(8).fill(false); // 8 switches, tous off au début
let fuseboxSelected = 0; // index 0..7
let fuseboxDone = false;


// 7. MAILBOX OVERLAY
let mailboxActive = false;
let mailboxMessage = "";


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
    })
    .catch(err => {
      console.error("Erreur au démarrage :", err);
    });
});


//////////////////////////////////////
// SETUP UI
//////////////////////////////////////

function setupUI() {
  BTN_START.addEventListener("click", () => {
    showScreen("select");    
  });

  BTN_BACK_TO_TITLE.addEventListener("click", () => {
    stopMusic();    
    showScreen("title");
  });

  canvas.style.cursor = "none";

  charButtons = Array.from(document.querySelectorAll(".char-btn"));
  charButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.char;
      selectCharacterById(id);
      startGame();
    });
  });

  INVENTORY_BAR.classList.add("hidden");

  startEventListener();
}

//////////////////////////////////////
// KEY AND MOUSE EVENT LISTENER
//////////////////////////////////////

function startEventListener() {
  // MOUSE INPUT FOR START AND SELECT JOYPAD GAMEPAD MAPPING
  window.addEventListener("mousedown", (e) => {
    if (currentState === "title") {
      if (e.button === 0) { // clic gauche
        showScreen("select");
        currentState = "select";
      }      
    }

    if (currentState === "playing") {
      inventoryVisible = !inventoryVisible;
      if (inventoryVisible) {
        INVENTORY_BAR.classList.remove("hidden");
        if (inventoryIndex >= inventory.length) inventoryIndex = 0;
        updateInventoryUI();
      } else {
        INVENTORY_BAR.classList.add("hidden");
      }
      e.preventDefault();
      return;
    }

  });

  // KEYBOARD INPUT
  window.addEventListener("keydown", e => {
    goFullscreen();

    // Écran de fin
    if (endingActive && currentState === "ending") {
      if (e.key === "Enter" || e.key === " " || e.key === "s" || e.key === "S") {
        endingActive = false;
        restartGame();
      }
      e.preventDefault();
      return;
    }

    // 0) Code entry a priorité
    if (currentState === "codeEntry") {
      handleCodeEntryKey(e);
      handleCodeEntryArrows(e);
      return;
    }

    // 1) Bulles de texte (dialogues & cutscenes)
    if (speechActive) {
      if (e.key === "Enter" || e.key === "s") {
        closeSpeechOrAdvance();
      }
      // Tant qu'une bulle est affichée, on ne fait rien d'autre
      e.preventDefault();
      return;
    }


    // 2a) Debug : touche '9' -> téléportation dans la chambre d'Elliott
    if (debug && e.key === "9") {
      // on s'assure d'être en mode jeu
      currentState = "playing";

      // on masque toutes les écrans HTML
      document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));

      // si aucun personnage choisi, on garde juste le currentCharacter tel quel
      // sinon le moteur utilisera la valeur déjà définie
      if (!currentCharacter && gameData && gameData.characters) {
        currentCharacter = gameData.characters[0]; // fallback : Aurèle
      }

      goToLevel("chambre_elliott");

      e.preventDefault();
      return;
    }

    if (debug && e.key === "8") {
      // on s'assure d'être en mode jeu
      currentState = "playing";

      // on masque toutes les écrans HTML
      document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));

      // si aucun personnage choisi, on garde juste le currentCharacter tel quel
      // sinon le moteur utilisera la valeur déjà définie
      if (!currentCharacter && gameData && gameData.characters) {
        currentCharacter = gameData.characters[0]; // fallback : Aurèle
      }

      goToLevel("etage");

      e.preventDefault();
      return;
    }

    if (debug && e.key === "7") {
      // on s'assure d'être en mode jeu
      currentState = "playing";

      // on masque toutes les écrans HTML
      document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));

      // si aucun personnage choisi, on garde juste le currentCharacter tel quel
      // sinon le moteur utilisera la valeur déjà définie
      if (!currentCharacter && gameData && gameData.characters) {
        currentCharacter = gameData.characters[0]; // fallback : Aurèle
      }

      goToLevel("rez");

      e.preventDefault();
      return;
    }

    if (debug && e.key === "6") {
      // on s'assure d'être en mode jeu
      currentState = "playing";

      // on masque toutes les écrans HTML
      document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));

      // si aucun personnage choisi, on garde juste le currentCharacter tel quel
      // sinon le moteur utilisera la valeur déjà définie
      if (!currentCharacter && gameData && gameData.characters) {
        currentCharacter = gameData.characters[0]; // fallback : Aurèle
      }

      goToLevel("cave");

      e.preventDefault();
      return;
    }

    if (debug && e.key === "5") {
      // on s'assure d'être en mode jeu
      currentState = "playing";

      // on masque toutes les écrans HTML
      document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));

      // si aucun personnage choisi, on garde juste le currentCharacter tel quel
      // sinon le moteur utilisera la valeur déjà définie
      if (!currentCharacter && gameData && gameData.characters) {
        currentCharacter = gameData.characters[0]; // fallback : Aurèle
      }

      goToLevel("exterieur");

      e.preventDefault();
      return;
    }

    // 2b) Intro de niveau (écran noir)
    if (currentState === "levelIntro" && (e.key === "Enter" || e.key === "s")) {
      if (pendingLevelId) {
        internalLoadLevel(pendingLevelId);
        pendingLevelId = null;
      }
      e.preventDefault();
      return;
    }

    // 3) Navigation des écrans
    if (currentState === "title") {      
      if (e.key === "Enter" || e.key === "s") {
        showScreen("select");
        e.preventDefault();
        return;
      }
    } else if (currentState === "select") {
      if (handleCharacterSelectKey(e)) {
        e.preventDefault();
        return;
      }
    } else if (currentState === "credits") {
      if (e.key === "Enter" || e.key === "s") {
        stopMusic();
        showScreen("title");
        e.preventDefault();
        return;
      }
    }

    // 4) Inventaire visible : navigation
    if (currentState === "playing" && inventoryVisible) {
      if (inventory.length > 0) {
        if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
          inventoryIndex = (inventoryIndex - 1 + inventory.length) % inventory.length;
          updateInventoryUI();
          e.preventDefault();
          return;
        }
        if (e.key === "ArrowDown" || e.key === "ArrowRight") {
          inventoryIndex = (inventoryIndex + 1) % inventory.length;
          updateInventoryUI();
          e.preventDefault();
          return;
        }
        if (e.key === "Enter" || e.key === "s") {
          useSelectedInventoryItem();
          e.preventDefault();
          return;
        }
      }
    }

    // 5) Touche espace : toggle inventaire
    if (currentState === "playing" && (e.key === " " || e.key === "a") && inventoryIndex > 0) {
      inventoryVisible = !inventoryVisible;
      if (inventoryVisible) {
        INVENTORY_BAR.classList.remove("hidden");
        if (inventoryIndex >= inventory.length) inventoryIndex = 0;
        updateInventoryUI();
      } else {
        INVENTORY_BAR.classList.add("hidden");
      }
      e.preventDefault();
      return;
    }

    // 6) Action contextuelle avec ESPACE ou Entrée (si en jeu, pas d'inventaire, pas de bulle)
    if (currentState === "playing" && !inventoryVisible && !speechActive && (e.key === "Enter" || e.key === "s")) {
      handleUseOrInspect();
      e.preventDefault();
      return;
    }

    // 6b) Action fusebox
    // UI FUSEBOX active : on intercepte tout
    if (fuseboxActive && currentState === "fusebox") {
      handleFuseboxKey(e);
      e.preventDefault();
      return;
    }

    // 6)c Action mailbox

    if (mailboxActive && currentState === "mailbox") {
      if (e.key === "s" || e.key === "S" || e.key === "Enter") {
        // on ferme la bulle
        speechActive = false;
        speechText = "";
        onSpeechEnd = null;

        mailboxActive = false;
        currentState = "playing";
      }
      e.preventDefault();
      return;
    }


    // 7) Enregistrer la touche pour le gameplay
    keys[e.key] = true;
  });

  window.addEventListener("keyup", e => {
    keys[e.key] = false;
  });

}


///////////////////////////////
// Game flow
///////////////////////////////
function startGame() {
  if (!currentCharacter) {
    currentCharacter = gameData.characters[0];
  }
  flags = {};
  fuseboxDone = false;
  fuseboxStates = new Array(8).fill(false); // 8 switches, tous off au début
  actionsDone = new Set();
  inventory = [];
  inventoryIndex = 0;
  updateInventoryUI();
  stopMusic();
  triggerDiscoLight("OFF");
  INVENTORY_BAR.classList.add("hidden");
  inventoryVisible = false;
  visitedLevels = new Set();
  pendingLevelId = null;

  TITLE_SCREEN.classList.add("hidden");
  CHARACTER_SCREEN.classList.add("hidden");

  goToLevel("exterieur");
}

function restartGame() {
  if (debug) { console.log('Restart game'); }

  // 🔄 recréer un nouveau gameData propre
  if (originalGameData) {
    gameData = JSON.parse(JSON.stringify(originalGameData));
    charSpriteMeta = gameData.sprites.characters;
  }

  inventory = [];
  inventoryIndex = 0;
  inventoryVisible = false;

  flags = {};
  fuseboxDone = false;
  fuseboxStates = new Array(8).fill(false); // 8 switches, tous off au début
  actionsDone = new Set();

  pendingLevelTransition = null;

  introHasRun = false;
  introActive = false;
  introPhase = 0;  

  finaleActive = false;
  finaleDiscoActive = false;
  finalMessageActive = false;
  finalMessageTimer = 0;
  finalMessagePhase = 0;
  finaleDarkHoldActive = false;

  currentLevel = null;

  showScreen("title");
  currentState = "title";  
}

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

  // 3) Intro : on garde ton early return
  if (introActive) {
    const speed = 120;

    if (introPhase === 0) {
      const dx = speed * dt;
      player.x += dx;
      extraCharacters.forEach(ch => { ch.x += dx; });

      if (player.x >= introTargetX) {
        const offset = player.x - introTargetX;
        player.x -= offset;
        extraCharacters.forEach(ch => ch.x -= offset);

        currentAnim = "idle";
        extraCharacters.forEach(ch => ch.anim = "idle");

        introPhase = 1;
        showDialog("Voilà, qui entre le premier ?", "player");
        onSpeechEnd = advanceIntroScene;
      }
      return;
    }

    if (introPhase === 3) {
      const dx = -speed * dt;
      extraCharacters.forEach(ch => {
        ch.x += dx;
        ch.anim = "walk";
      });

      const allGone = extraCharacters.every(ch => ch.x < -100);
      if (allGone) {
        advanceIntroScene();
      }
      return;
    }

    return;
  }

  // 4) Disco de la finale : TOUJOURS mise à jour, même pendant le message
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

  // 5) Timer et phases du message final (aucun return ici)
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
    // ⚠ surtout PAS de return ici, pour laisser passer
    // le reste des effets finaux si tu en ajoutes
  }

  // 6) Pause dans le noir avant la lumière (optionnel pendant le final)
  if (!finalMessageActive && finaleActive && finaleDarkHoldActive && !speechActive) {
    finaleDarkHoldTimer += dt;
    if (finaleDarkHoldTimer >= FINALE_DARK_HOLD_DURATION) {
      finaleDarkHoldActive = false;

      extraVisible = true;
      currentLevel.background = "assets/bg-chambre-light.png";
      ensureBackgroundLoaded(currentLevel.background);

      let speaker = "player";
      if (extraCharacters.length > 1) {
        speaker = 1;
      } else if (extraCharacters.length > 0) {
        speaker = 0;
      }

      facing = 1;
      showDialog("SURPRISE !!!!\nJOYEUX ANNIVERSAIRE TRIP TRAP !!!", speaker);
      onSpeechEnd = advanceFinale;
    }
  }

  // 7) On bloque EN BAS le gameplay si le message final est actif
  if (finalMessageActive) {
    return; // la disco et le timer ont été mis à jour plus haut
  }

  if (currentState !== "playing") return;
  if (speechActive) return;

  handlePlayerInput(dt);
  handleInteractions();
}

//////////////////////////////////////
// RENDERING
//////////////////////////////////////

// Rendering order: BACKGROUNDS, SPRITES, EXTRA CHARACTERS, PLAYER, GUID, TEXTS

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

    const destX = Math.floor(ch.x - fw / 2);
    const destY = Math.floor(ch.y - fh);

    // Orientation : les copains regardent le joueur
    let localFacing = 1;
    if (player && ch.x > player.x) {
      localFacing = -1; // à droite du joueur → ils regardent vers la gauche
    } else if (player && ch.x < player.x) {
      localFacing = 1;  // à gauche du joueur → ils regardent vers la droite (orientation par défaut)
    }

    // Pendant l'intro, phase 3 = les copains repartent vers la gauche
    if (introActive && introPhase === 3) {
      localFacing = -1; // 👈 ils regardent à gauche en repartant
    }


    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (localFacing === -1) {
      ctx.translate(destX + fw, destY);
      ctx.scale(-1, 1);
      ctx.drawImage(charSpriteSheet, sx, sy, fw, fh, 0, 0, fw, fh);
    } else {
      ctx.drawImage(charSpriteSheet, sx, sy, fw, fh, destX, destY, fw, fh);
    }

    ctx.restore();
  });
}


// Rendu joueur
function renderPlayer() {
  if (!charSpriteMeta || !charSpriteSheet.complete) {
    ctx.fillStyle = "#ffcc00";
    ctx.fillRect(player.x, player.y - player.height, player.width, player.height);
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

  // 🟤 PRIORITÉ 2 : pose spéciale "talk figé" dans le noir
  // (mais uniquement si on n’est PAS en disco)
  if (finaleDarkHoldPoseActive && !finaleDiscoActive) {
    const talkAnim = charSpriteMeta.animations.talk || animDef;
    frameIndex = talkAnim.frames[0]; // première frame de talk
  } else {
    frameIndex = frames[Math.floor(animTime * fps) % frames.length];
  }


  const rowIndex = currentCharacter
    ? gameData.characters.findIndex(c => c.id === currentCharacter.id)
    : 0;

  const sx = frameIndex * fw;
  const sy = rowIndex * fh;

  const destX = Math.floor(player.x - fw / 2);
  const destY = Math.floor(player.y - fh + 15);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (facing === -1) {
    ctx.translate(destX + fw, destY);
    ctx.scale(-1, 1);
    ctx.drawImage(charSpriteSheet, sx, sy, fw, fh, 0, 0, fw, fh);
  } else {
    ctx.drawImage(charSpriteSheet, sx, sy, fw, fh, destX, destY, fw, fh);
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

  if (finaleActive || introActive) {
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
    // 1) WalkZones (zones de déplacement)
    const zones = currentLevel.walkZones || [];
    ctx.strokeStyle = "rgba(0, 255, 0, 0.4)";
    zones.forEach(z => {
      ctx.strokeRect(
        z.x1,
        z.y1,
        z.x2 - z.x1,
        z.y2 - z.y1
      );
    });

    // 2) Zones d'objets interactifs
    if (objects) {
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

    // 4) Les zone de collision
    // Contour rouge pour les collisions
    ctx.strokeStyle = "red";
    ctx.lineWidth = 2;

    for (const rect of collisions) {
      ctx.strokeRect(
        rect.x1,
        rect.y1,
        rect.x2 - rect.x1,
        rect.y2 - rect.y1
      );
    }
    // ===============================
    //  🖱️ AFFICHAGE POSITION SOURIS
    // ===============================

    ctx.fillStyle = "white";
    ctx.font = "14px monospace";
    ctx.fillText(
      `X:${mousePos.x} Y:${mousePos.y}`,
      mousePos.x - 50,
      mousePos.y - 20
    );

    // Petit point pour marquer la position exacte
    ctx.fillStyle = "red";
    ctx.fillRect(mousePos.x - 2, mousePos.y - 2, 4, 4);
  }

}

// Mailbox letter
function startMailboxOverlay(message) {
  mailboxActive = true;
  currentState = "mailbox";
  mailboxMessage = message || "hmmmm";

  if (mailboxMessage) {
    showDialog(mailboxMessage, "player");
  }
}


// Fusebox UI
function startFuseboxUI() {
  fuseboxActive = true;
  currentState = "fusebox";

  // première ouverture : tout off (si tu veux être sûr)
  if (!fuseboxStates || fuseboxStates.length !== 8) {
    fuseboxStates = new Array(8).fill(false);
  }

  fuseboxSelected = 0;
}

function handleFuseboxKey(e) {
  const key = e.key;

  // Quitter l'interface
  if (key === "s" || key === "S") {
    fuseboxActive = false;
    currentState = "playing";
    return;
  }

  // Toggle du switch sélectionné
  if (key === "a" || key === "A") {
    fuseboxStates[fuseboxSelected] = !fuseboxStates[fuseboxSelected];
    checkFuseboxSolution();
    return;
  }

  // Déplacements dans la grille 4x2
  const col = fuseboxSelected % 4;
  const row = Math.floor(fuseboxSelected / 4);

  if (key === "ArrowLeft") {
    const newCol = Math.max(0, col - 1);
    fuseboxSelected = row * 4 + newCol;
    return;
  }
  if (key === "ArrowRight") {
    const newCol = Math.min(3, col + 1);
    fuseboxSelected = row * 4 + newCol;
    return;
  }
  if (key === "ArrowUp") {
    const newRow = Math.max(0, row - 1);
    fuseboxSelected = newRow * 4 + col;
    return;
  }
  if (key === "ArrowDown") {
    const newRow = Math.min(1, row + 1);
    fuseboxSelected = newRow * 4 + col;
    return;
  }
}

function checkFuseboxSolution() {
  // pattern cible
  const solution = [
    0, 1, 1, 1,
    1, 0, 0, 1
  ];

  for (let i = 0; i < 8; i++) {
    const expectedOn = solution[i] === 1;
    if (fuseboxStates[i] !== expectedOn) {
      return; // pas encore bon
    }
  }

  // Si on arrive ici : la solution est correcte
  fuseboxDone = true;

  // petit feedback
  showDialog("CLIC", "player");

  // quitter l'interface
  fuseboxActive = false;
  currentState = "playing";

  // et aller à la scène cave_light
  goToLevel("cave_light");
}



// Inventaire
function updateInventoryUI() {
  INVENTORY_LIST.innerHTML = "";
  inventory.forEach((itemId, idx) => {
    const itemData = gameData.items.find(i => i.id === itemId);
    const li = document.createElement("li");
    li.textContent = itemData ? itemData.name : itemId;
    if (inventoryVisible && idx === inventoryIndex) {
      li.classList.add("selected");
    }
    INVENTORY_LIST.appendChild(li);
  });
}

function useSelectedInventoryItem() {
  if (!inventory.length) return;
  const itemId = inventory[inventoryIndex];
  const item = gameData.items.find(i => i.id === itemId);
  if (item) {
    showDialog(item.description);
    inventoryVisible = false;
    INVENTORY_BAR.classList.add("hidden");
  }
}

// Dialogues & cutscenes via bulles
function showDialog(text, speaker = "player") {
  if (debug) { console.log("showDialog", text); }
  speechActive = true;
  speechIsCutscene = false;
  speechText = text;
  speechSpeaker = speaker;
  setTalkForText(text, speaker);
}



function closeSpeechOrAdvance() {
  if (!speechActive) return;

  if (speechIsCutscene) {
    advanceCutscene();
  } else {
    speechActive = false;

    if (pendingLevelTransition) {
      const target = pendingLevelTransition;
      pendingLevelTransition = null;
      goToLevel(target);
    } else if (currentState === "cutscene") {
      currentState = "playing";
    }
  }

  // 🔁 callback finale ou autre
  if (onSpeechEnd) {
    const cb = onSpeechEnd;
    onSpeechEnd = null;
    cb();
  }
}



function setTalkForText(text, speaker = "player") {
  let base = 0.5;
  let perChar = 0.06;

  if (debug) { 
    base = 0.1; 
    perChar = 0.01;
  }

  const maxChars = 200;

  const length = Math.min(text.length, maxChars);
  talkTimer = base + perChar * length;

  talkSpeaker = speaker;
  animTime = 0;

  if (speaker === "player" || !extraCharacters.length) {
    currentAnim = "talk";
  } else if (typeof speaker === "number" && extraCharacters[speaker]) {
    extraCharacters[speaker].anim = "talk";
  }
}



function startCutscene(action) {
  cutsceneLines = action.lines || [];
  cutsceneIndex = 0;
  currentState = "cutscene";
  speechIsCutscene = true;
  currentCutsceneHasCredits = !!action.thenShowCredits;

  if (cutsceneLines.length > 0) {
    speechText = cutsceneLines[0];
    speechActive = true;
    setTalkForText(speechText); // ← talk sur la première ligne
  }
}


function advanceCutscene() {
  cutsceneIndex++;
  if (cutsceneIndex >= cutsceneLines.length) {
    speechActive = false;
    if (currentCutsceneHasCredits) {
      showScreen("credits");
      currentState = "credits";
    } else {
      currentState = "playing";
    }
    speechIsCutscene = false;
    return;
  }
  speechText = cutsceneLines[cutsceneIndex];
  setTalkForText(speechText); // ← talk pour chaque nouvelle ligne
}


// Helper
function mod(n, m) {
  return ((n % m) + m) % m;
}


// Code entry rétro
function startCodeEntry(action, doorObj) {
  currentState = "codeEntry";
  codeEntryActive = true;
  currentCodeAction = action;
  currentCodeObject = doorObj;  

  const expected = action.expectedCode || "0000";
  const CODE_DIGITS = expected.length;

  codeBuffer = "0".repeat(CODE_DIGITS);  // ex: "0000"
  currentCodeDigit = 0;

  // reset du blink
  codeBlinkTime = 0;
  codeBlinkOn = true;

  updateCodeDisplay(); 
  CODE_SCREEN.classList.remove("hidden");
}

function updateCodeDisplay() {
  if (!codeBuffer) {
    CODE_DISPLAY.textContent = "";
    return;
  }

  const expected = currentCodeAction?.expectedCode || "0000";
  const CODE_DIGITS = expected.length;

  // sécurité : on force la longueur
  let buf = codeBuffer.toString().padStart(CODE_DIGITS, "0").slice(-CODE_DIGITS);
  const chars = buf.split("");

  if (codeEntryActive && currentState === "codeEntry") {
    // si blink off → on remplace le digit courant par "_"
    if (!codeBlinkOn && currentCodeDigit >= 0 && currentCodeDigit < chars.length) {
      chars[currentCodeDigit] = "_";
    }
  }

  CODE_DISPLAY.textContent = chars.join("");
}


function handleCodeEntryArrows(e) {
  if (!codeEntryActive || !currentCodeAction) return;

  const expected = currentCodeAction.expectedCode || "0000";
  const CODE_DIGITS = expected.length;

  // sécurité : on s'assure que codeBuffer a la bonne longueur
  if (!codeBuffer || codeBuffer.length !== CODE_DIGITS) {
    codeBuffer = (codeBuffer || "").padStart(CODE_DIGITS, "0").slice(-CODE_DIGITS);
  }

  if (e.key === "ArrowRight") {
    currentCodeDigit = mod(currentCodeDigit + 1, CODE_DIGITS);
    codeBlinkTime = 0;
    codeBlinkOn = true;
    updateCodeDisplay();
    e.preventDefault();
    return;
  }

  if (e.key === "ArrowLeft") {
    currentCodeDigit = mod(currentCodeDigit - 1, CODE_DIGITS);
    codeBlinkTime = 0;
    codeBlinkOn = true;
    updateCodeDisplay();
    e.preventDefault();
    return;
  }

  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    const step = (e.key === "ArrowUp") ? 1 : -1;

    const digits = codeBuffer.split("");
    let d = parseInt(digits[currentCodeDigit], 10);
    if (isNaN(d)) d = 0;
    d = (d + step + 10) % 10;
    digits[currentCodeDigit] = String(d);
    codeBuffer = digits.join("");

    codeBlinkTime = 0;
    codeBlinkOn = true;
    updateCodeDisplay();

    e.preventDefault();
    return;
  }

}

function handleCodeEntryKey(e) {
  if (e.key >= "0" && e.key <= "9" && codeBuffer.length < 8) {
    codeBuffer += e.key;
    CODE_DISPLAY.textContent = codeBuffer;
    e.preventDefault();
    return;
  }
  if (e.key === "Backspace") {
    codeBuffer = codeBuffer.slice(0, -1);
    CODE_DISPLAY.textContent = codeBuffer || "____";
    e.preventDefault();
    return;
  }
  if (e.key === "Escape") {
    closeCodeEntry();
    e.preventDefault();
    return;
  }
  if (e.key === "Enter" || e.key === "s") {
    validateCodeEntry();
    e.preventDefault();
    return;
  }
}

function closeCodeEntry() {
  CODE_SCREEN.classList.add("hidden");
  codeEntryActive = false;
  currentCodeAction = null;
  currentCodeObject = null;
  codeBuffer = "";
  currentState = "playing";
}

function validateCodeEntry() {
  if (!currentCodeAction) {
    closeCodeEntry();
    return;
  }

  const action = currentCodeAction;
  const expected = action.expectedCode;

  if (codeBuffer === expected) {
    // Succès : on affiche le message, et on prépare la transition
    if (action.successMessage) {
      showDialog(action.successMessage);
    }

    if (action.unlockObjectId) {
      const obj = objects.find(o => o.id === action.unlockObjectId);
      if (obj) obj.locked = false;
      if (obj.spriteOpen) {
        obj.spriteOpenVisible = true;
      }
      if (obj.spriteClose) {
        obj.spriteCloseVisible = false;
      }
    }

    // déterminer le level cible
    let target = action.transitionToLevel;

    if (fuseboxDone) {
      target = action.transitionToLevelLight;
    }

    if (action.transitionToLevel) {
      // On attend la fermeture de la bulle pour changer de scène
      pendingLevelTransition = target;
    }

    if (action.onceOnSuccess) {
      actionsDone.add(action.id);
    }

    closeCodeEntry();
  } else {
    // Échec
    closeCodeEntry();
    const msg = action.failureMessage || "Le code que je viens d'entrer doit être faux.";
    showDialog(msg);
  }
}


function setupExtraCharactersForFinale() {
  extraCharacters = [];

  if (!gameData || !currentCharacter) return;

  const others = gameData.characters.filter(c => c.id !== currentCharacter.id);
  const fw = charSpriteMeta.frameWidth;
  const fh = charSpriteMeta.frameHeight;

  const centerX = canvas.width / 2;
  const yFeet = 380; // même "hauteur de pieds" que le joueur
  const spacing = 80;

  const startX = centerX - spacing;

  others.forEach((c, index) => {
    extraCharacters.push({
      id: c.id,
      x: startX + index * spacing,
      y: yFeet,
      width: fw,
      height: fh,
      anim: "idle" // 👈 chaque copain a son anim à lui
    });
  });

}

function goFullscreen() {
  const elem = document.documentElement;

  if (elem.requestFullscreen) {
    elem.requestFullscreen();
  } else if (elem.webkitRequestFullscreen) { 
    elem.webkitRequestFullscreen(); // Safari
  } else if (elem.msRequestFullscreen) { 
    elem.msRequestFullscreen(); // vieux Edge
  }
}


function exitFullscreen() {
  if (document.exitFullscreen) {
    document.exitFullscreen();
  } else if (document.webkitExitFullscreen) {
    document.webkitExitFullscreen();
  }
}
