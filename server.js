const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 8080;
const ROOT = __dirname;
const DB_PATH = path.join(ROOT, "database", "db.json");
const UPLOADS_DIR = path.join(ROOT, "uploads");

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".zip": "application/zip"
};

function formatFileSize(bytes) {
  if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  if (bytes >= 1024) return (bytes / 1024).toFixed(1) + " KB";
  return bytes + " B";
}

http.createServer((req, res) => {
  const safePath = decodeURIComponent(req.url.split("?")[0]);

  // 1. อ่านฐานข้อมูล db.json
  if (safePath === "/api/db" && req.method === "GET") {
    if (fs.existsSync(DB_PATH)) {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(fs.readFileSync(DB_PATH, "utf-8"));
    } else {
      res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: false }));
    }
    return;
  }

  // 2. บันทึกฐานข้อมูล db.json
  if (safePath === "/api/db" && req.method === "POST") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
        fs.writeFileSync(DB_PATH, body, "utf-8");
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  // 3. รายการไฟล์ในพื้นที่จัดเก็บไฟล์ทั้งหมด (/api/files)
  if (safePath === "/api/files" && req.method === "GET") {
    try {
      const files = fs.readdirSync(UPLOADS_DIR).map((name) => {
        const full = path.join(UPLOADS_DIR, name);
        const stat = fs.statSync(full);
        const ext = path.extname(name).toLowerCase();
        return {
          name,
          size: formatFileSize(stat.size),
          bytes: stat.size,
          ext,
          url: "uploads/" + encodeURIComponent(name),
          updatedAt: stat.mtime.toISOString().slice(0, 16).replace("T", " ")
        };
      });
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, files }));
    } catch (e) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: false, error: e.message }));
    }
    return;
  }

  // 4. อัปโหลดไฟล์จริงเข้าสู่โฟลเดอร์ uploads/ (/api/upload)
  if (safePath === "/api/upload" && req.method === "POST") {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      try {
        const bodyStr = Buffer.concat(chunks).toString("utf-8");
        const payload = JSON.parse(bodyStr);
        const rawName = path.basename(payload.name || "document.pdf");
        const cleanName = rawName.replace(/[<>:"/\\|?*]/g, "_");
        const targetPath = path.join(UPLOADS_DIR, cleanName);
        const fileBuffer = Buffer.from(payload.base64, "base64");
        fs.writeFileSync(targetPath, fileBuffer);

        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(
          JSON.stringify({
            ok: true,
            name: cleanName,
            size: formatFileSize(fileBuffer.length),
            url: "uploads/" + encodeURIComponent(cleanName)
          })
        );
      } catch (e) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  // 4.5 ลบไฟล์ออกจากโฟลเดอร์ uploads/ (/api/delete-file)
  if (safePath === "/api/delete-file" && req.method === "POST") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        const payload = JSON.parse(body || "{}");
        const cleanName = path.basename(payload.name || "");
        if (cleanName) {
          const targetPath = path.join(UPLOADS_DIR, cleanName);
          if (fs.existsSync(targetPath)) {
            fs.unlinkSync(targetPath);
          }
        }
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  // 5. เสิร์ฟไฟล์ Static และไฟล์เอกสารใน uploads/
  const filePath = path.join(ROOT, safePath === "/" ? "index.html" : safePath);
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  });
}).listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
