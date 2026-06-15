/**
 * routes/compress.js
 *
 * PIPE + TRANSFORM STREAM demo using Node's built-in zlib module.
 *
 * POST /api/compress
 *   req (Readable, the uploaded file)
 *     -> zlib.createGzip()           (Transform stream)
 *     -> fs.createWriteStream(tmp)   (Writable)
 *
 * This is exactly the "readStream.pipe(writeStream)" pattern from the
 * notes, except with a Transform stream spliced into the middle of the
 * pipe - data flows through, gets compressed on the fly, and lands on
 * disk as a .gz file. We never hold the whole file in memory.
 *
 * GET /api/compress/download/:id
 *   Streams the resulting .gz file back to the browser.
 */

const express = require("express");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const crypto = require("crypto");
const { pipeline } = require("stream");

const router = express.Router();
const TMP_DIR = path.join(__dirname, "..", "tmp");

if (!fs.existsSync(TMP_DIR)) {
  fs.mkdirSync(TMP_DIR, { recursive: true });
}

// Simple in-memory registry of generated files, keyed by id.
// (Fine for a demo project - in a real app you'd use a DB / object store.)
const files = new Map();

router.post("/compress", (req, res) => {
  const originalName = req.get("X-File-Name") || "upload.bin";
  const id = crypto.randomBytes(8).toString("hex");
  const outPath = path.join(TMP_DIR, `${id}.gz`);

  let bytesIn = 0;
  req.on("data", (chunk) => {
    bytesIn += chunk.length;
  });

  const gzip = zlib.createGzip();
  const writeStream = fs.createWriteStream(outPath);
  const start = Date.now();

  pipeline(req, gzip, writeStream, (err) => {
    if (err) {
      console.error("Compression pipeline failed:", err.message);
      return res.status(500).json({ error: err.message });
    }

    const bytesOut = fs.statSync(outPath).size;

    files.set(id, {
      path: outPath,
      originalName: `${originalName}.gz`,
    });

    res.json({
      id,
      originalName,
      originalSizeBytes: bytesIn,
      compressedSizeBytes: bytesOut,
      compressionRatio:
        bytesIn > 0 ? Number((1 - bytesOut / bytesIn).toFixed(4)) : 0,
      durationMs: Date.now() - start,
      downloadUrl: `/api/compress/download/${id}`,
    });
  });
});

router.get("/compress/download/:id", (req, res) => {
  const entry = files.get(req.params.id);

  if (!entry || !fs.existsSync(entry.path)) {
    return res.status(404).json({ error: "File not found" });
  }

  res.setHeader("Content-Type", "application/gzip");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${entry.originalName}"`
  );

  fs.createReadStream(entry.path).pipe(res);
});

module.exports = router;
