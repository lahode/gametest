const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const ROOT_DIR = __dirname;
const DATA_FILE = path.join(ROOT_DIR, "data", "game-data.json");
const PROTO_FILE = path.join(ROOT_DIR, "data", "proto-3d.json");
const SCENES_DIR = path.join(ROOT_DIR, "data", "scenes");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "POST" && parsedUrl.pathname === "/save-game-data") {
    return handleSave(req, res, DATA_FILE);
  }

  if (req.method === "POST" && parsedUrl.pathname === "/save-proto-scene") {
    const sceneParam = parsedUrl.searchParams.get("scene");
    const targetFile = resolveSceneFile(sceneParam);
    return handleSave(req, res, targetFile);
  }

  if ((req.method === "DELETE" || req.method === "POST") && parsedUrl.pathname === "/delete-proto-scene") {
    const sceneParam = parsedUrl.searchParams.get("scene");
    if (req.method === "POST") {
      req.on("data", () => {});
      req.on("end", () => handleDeleteScene(res, sceneParam));
      return;
    }
    return handleDeleteScene(res, sceneParam);
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Méthode non autorisée");
    return;
  }

  serveStatic(parsedUrl.pathname, res, req.method === "HEAD");
});

function serveStatic(urlPath, res, headOnly) {
  let requestedPath = urlPath;
  if (requestedPath === "/") {
    requestedPath = "/index.html";
  }
  const safePath = path.normalize(decodeURIComponent(requestedPath)).replace(/^(\.\.(\/|\\|$))+/, "");
  const filePath = path.join(ROOT_DIR, safePath);

  if (!filePath.startsWith(ROOT_DIR)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Accès refusé");
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Fichier introuvable");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const type = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type });

    if (headOnly) {
      res.end();
      return;
    }

    const readStream = fs.createReadStream(filePath);
    readStream.on("error", () => {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Erreur serveur");
    });
    readStream.pipe(res);
  });
}

function sanitizeSceneName(name) {
  if (!name) return "";
  return name.replace(/[^a-z0-9-_]/gi, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "").toLowerCase();
}

function resolveSceneFile(sceneParam) {
  if (!sceneParam) return PROTO_FILE;
  const safeName = sanitizeSceneName(sceneParam) || "scene";
  const targetDir = SCENES_DIR;
  ensureDir(targetDir);
  return path.join(targetDir, `${safeName}.json`);
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function handleSave(req, res, targetFile) {
  let body = "";
  req.on("data", chunk => {
    body += chunk;
    if (body.length > 5 * 1024 * 1024) {
      res.writeHead(413, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Payload trop volumineux");
      req.destroy();
    }
  });

  req.on("end", () => {
    try {
      const data = JSON.parse(body);
      ensureDir(path.dirname(targetFile));
      fs.writeFile(targetFile, JSON.stringify(data, null, 2), "utf8", err => {
        if (err) {
          console.error("Erreur de sauvegarde", err);
          res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
          res.end("Impossible d'écrire le fichier.");
          return;
        }
        console.log(`[save ${path.basename(targetFile)}] ${new Date().toISOString()} données sauvegardées.`);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true }));
      });
    } catch (err) {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("JSON invalide.");
    }
  });
}

function handleDeleteScene(res, sceneParam) {
  const safeName = sanitizeSceneName(sceneParam);
  if (!safeName) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Paramètre scene manquant.");
    return;
  }
  const targetFile = path.join(SCENES_DIR, `${safeName}.json`);
  fs.unlink(targetFile, err => {
    if (err && err.code !== "ENOENT") {
      console.error("Erreur de suppression", err);
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Impossible de supprimer la scène.");
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: true }));
  });
}

server.listen(PORT, () => {
  console.log(`Serveur TripTrap lancé sur http://localhost:${PORT}`);
});
