//////////////////////////////////////
// Debug variables
//////////////////////////////////////

let http = true; // pour changer le contexte en http
let debug = true; // passe à false pour jouer "propre"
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
