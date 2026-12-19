const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf"
};

const COMPRESSIBLE = new Set([".html", ".css", ".js", ".json", ".svg"]);

const ALLOWED_FILES = new Set([
  "index.html",
  "style.css",
  "app.js",
  "engine.js",
  "yajman_data.js",
  "gotra_data.js",
  "relations.js"
]);

const SRADDHA_BOOK_DIR = path.join(ROOT, "Saraddha Kitab Images");
const SRADDHA_IMG_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const BOOKS_DIR = path.join(ROOT, "किताबहरु");

function listPdfBooks() {
  const seen = new Set();
  const out = [];
  for (const dir of [BOOKS_DIR, ROOT]) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const d of entries) {
        if (!d.isFile() || path.extname(d.name).toLowerCase() !== ".pdf") continue;
        if (seen.has(d.name)) continue;
        seen.add(d.name);
        let size = 0;
        try { size = fs.statSync(path.join(dir, d.name)).size; } catch (_) {}
        out.push({
          name: d.name,
          title: d.name.replace(/\.pdf$/i, ""),
          size,
          url: `/kitab/${encodeURIComponent(d.name)}`
        });
      }
    } catch (_) {}
  }
  return out.sort((a, b) => a.title.localeCompare(b.title, "ne", { numeric: true, sensitivity: "base" }));
}

function findPdfPath(safeName) {
  for (const dir of [BOOKS_DIR, ROOT]) {
    const p = path.join(dir, safeName);
    try {
      if (fs.statSync(p).isFile()) return p;
    } catch (_) {}
  }
  return null;
}

function listSraddhaBookFiles() {
  try {
    const entries = fs.readdirSync(SRADDHA_BOOK_DIR, { withFileTypes: true });
    return entries
      .filter(d => d.isFile() && SRADDHA_IMG_EXTS.has(path.extname(d.name).toLowerCase()))
      .map(d => d.name)
      .sort((a, b) => a.localeCompare(b, "en", { numeric: true, sensitivity: "base" }));
  } catch (_) {
    return [];
  }
}

const server = http.createServer((req, res) => {
  const rawUrl = req.url || "/";
  const qIdx = rawUrl.indexOf("?");
  const urlPath = qIdx === -1 ? rawUrl : rawUrl.slice(0, qIdx);
  const hasQuery = qIdx !== -1;

  if (urlPath === "/ping") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
    res.end(req.method === "HEAD" ? "" : "pong");
    return;
  }

  if (urlPath === "/api/books") {
    const body = JSON.stringify({ books: listPdfBooks() });
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-cache"
    });
    res.end(req.method === "HEAD" ? "" : body);
    return;
  }

  if (urlPath.startsWith("/kitab/")) {
    let decodedName = "";
    try {
      decodedName = decodeURIComponent(urlPath.slice("/kitab/".length));
    } catch (_) {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Bad Request");
      return;
    }
    const safeName = path.basename(decodedName);
    if (!safeName || safeName !== decodedName || path.extname(safeName).toLowerCase() !== ".pdf") {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    const pdfPath = findPdfPath(safeName);
    if (!pdfPath) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    fs.stat(pdfPath, (statErr, stat) => {
      if (statErr || !stat.isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found");
        return;
      }
      const total = stat.size;
      const etag = `W/"${total}-${Math.floor(stat.mtimeMs)}"`;
      const isDownload = /[?&]download=1\b/.test(rawUrl);
      const baseHeaders = {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(safeName)}`,
        "Accept-Ranges": "bytes",
        "Access-Control-Expose-Headers": "Accept-Ranges, Content-Range, Content-Length",
        "ETag": etag,
        "Cache-Control": "public, max-age=86400"
      };
      if (req.headers["if-none-match"] === etag) {
        res.writeHead(304, baseHeaders);
        res.end();
        return;
      }
      const rangeHeader = req.headers.range;
      if (rangeHeader) {
        const m = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim());
        if (!m) {
          res.writeHead(416, { "Content-Range": `bytes */${total}` });
          res.end();
          return;
        }
        let start = m[1] ? parseInt(m[1], 10) : 0;
        let end = m[2] ? parseInt(m[2], 10) : total - 1;
        if (!m[1] && m[2]) {
          start = Math.max(0, total - parseInt(m[2], 10));
          end = total - 1;
        }
        if (start >= total || end >= total || start > end) {
          res.writeHead(416, { "Content-Range": `bytes */${total}` });
          res.end();
          return;
        }
        res.writeHead(206, {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${total}`,
          "Content-Length": end - start + 1
        });
        if (req.method === "HEAD") { res.end(); return; }
        fs.createReadStream(pdfPath, { start, end }).pipe(res);
        return;
      }
      res.writeHead(200, { ...baseHeaders, "Content-Length": total });
      if (req.method === "HEAD") { res.end(); return; }
      fs.createReadStream(pdfPath).pipe(res);
    });
    return;
  }

  if (urlPath === "/api/sraddha-book") {
    const files = listSraddhaBookFiles();
    const body = JSON.stringify({
      pages: files.map(name => `/sraddha-kitab/${encodeURIComponent(name)}`)
    });
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-cache"
    });
    res.end(req.method === "HEAD" ? "" : body);
    return;
  }

  if (urlPath.startsWith("/sraddha-kitab/")) {
    let decodedName = "";
    try {
      decodedName = decodeURIComponent(urlPath.slice("/sraddha-kitab/".length));
    } catch (_) {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Bad Request");
      return;
    }
    const safeName = path.basename(decodedName);
    const ext = path.extname(safeName).toLowerCase();
    if (!safeName || safeName !== decodedName || !SRADDHA_IMG_EXTS.has(ext)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    const imgPath = path.join(SRADDHA_BOOK_DIR, safeName);
    fs.stat(imgPath, (statErr, stat) => {
      if (statErr || !stat.isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found");
        return;
      }
      const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
      const cacheControl = "public, max-age=604800, immutable";
      if (req.headers["if-none-match"] === etag) {
        res.writeHead(304, { "ETag": etag, "Cache-Control": cacheControl });
        res.end();
        return;
      }
      fs.readFile(imgPath, (err, data) => {
        if (err) {
          res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
          res.end("Server Error");
          return;
        }
        res.writeHead(200, {
          "Content-Type": MIME[ext] || "application/octet-stream",
          "ETag": etag,
          "Cache-Control": cacheControl
        });
        res.end(req.method === "HEAD" ? "" : data);
      });
    });
    return;
  }

  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  if (!ALLOWED_FILES.has(rel)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const filePath = path.join(ROOT, rel);
  fs.stat(filePath, (statErr, stat) => {
    if (statErr) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Server Error");
      return;
    }

    const ext = path.extname(rel).toLowerCase();
    const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
    const cacheControl = ext === ".html"
      ? "no-cache"
      : (hasQuery ? "public, max-age=604800, immutable" : "public, max-age=3600");

    if (req.headers["if-none-match"] === etag) {
      res.writeHead(304, { "ETag": etag, "Cache-Control": cacheControl });
      res.end();
      return;
    }

    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Server Error");
        return;
      }

      const headers = {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "ETag": etag,
        "Cache-Control": cacheControl,
        "Vary": "Accept-Encoding"
      };

      const acceptEnc = String(req.headers["accept-encoding"] || "");
      if (COMPRESSIBLE.has(ext) && /\bgzip\b/i.test(acceptEnc)) {
        zlib.gzip(data, (zErr, gz) => {
          if (zErr) {
            res.writeHead(200, headers);
            res.end(req.method === "HEAD" ? "" : data);
            return;
          }
          headers["Content-Encoding"] = "gzip";
          res.writeHead(200, headers);
          res.end(req.method === "HEAD" ? "" : gz);
        });
        return;
      }

      res.writeHead(200, headers);
      res.end(req.method === "HEAD" ? "" : data);
    });
  });
});

server.listen(PORT, () => {
  console.log(`Shivram Panchangam server running on port ${PORT}`);
});
