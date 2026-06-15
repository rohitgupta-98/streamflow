/**
 * routes/writable.js
 *
 * WRITABLE STREAM demo.
 *
 * The incoming HTTP request (`req`) is itself a Readable stream of the
 * uploaded file's bytes. Instead of buffering the whole upload in memory
 * (e.g. with a body-parser or multer's memory storage), we pipe it
 * straight into a fs.createWriteStream(). The file is written to disk
 * chunk by chunk as it arrives.
 *
 * The client sends the raw file bytes with:
 *   Content-Type: application/octet-stream
 *   X-File-Name: <original file name>
 */

const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const router = express.Router();
const UPLOAD_DIR = path.join(__dirname, "..", "uploads");

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

router.post("/upload", (req, res) => {
  const originalName = req.get("X-File-Name") || "upload.bin";
  const safeName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${path.basename(
    originalName
  )}`;
  const destPath = path.join(UPLOAD_DIR, safeName);

  const writeStream = fs.createWriteStream(destPath);

  let bytesReceived = 0;
  let chunkCount = 0;
  const start = Date.now();

  req.on("data", (chunk) => {
    bytesReceived += chunk.length;
    chunkCount += 1;
  });

  req.on("error", (err) => {
    writeStream.destroy();
    res.status(500).json({ error: err.message });
  });

  writeStream.on("error", (err) => {
    res.status(500).json({ error: err.message });
  });

  writeStream.on("finish", () => {
    res.json({
      message: "File written to disk using a Writable stream",
      storedAs: safeName,
      bytesReceived,
      chunkCount,
      durationMs: Date.now() - start,
    });
  });

  // The magic line: pipe the request stream directly into the file
  req.pipe(writeStream);
});

module.exports = router;
