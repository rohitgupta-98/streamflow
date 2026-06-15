/**
 * routes/readable.js
 *
 * READABLE STREAM demo.
 *
 * /api/sample-info     -> metadata about the big demo file
 * /api/stream-download -> streams data/bigfile.txt to the client using
 *                          fs.createReadStream(), piped directly to the
 *                          HTTP response (which is a Writable stream).
 */

const express = require("express");
const fs = require("fs");
const path = require("path");

const router = express.Router();
const BIG_FILE = path.join(__dirname, "..", "data", "bigfile.txt");

router.get("/sample-info", (req, res) => {
  if (!fs.existsSync(BIG_FILE)) {
    return res.status(404).json({
      error: "Sample data not found. Run `npm run generate-data` first.",
    });
  }

  const { size } = fs.statSync(BIG_FILE);
  res.json({
    file: "bigfile.txt",
    sizeBytes: size,
    sizeMB: Number((size / (1024 * 1024)).toFixed(2)),
  });
});

router.get("/stream-download", (req, res) => {
  if (!fs.existsSync(BIG_FILE)) {
    return res.status(404).json({
      error: "Sample data not found. Run `npm run generate-data` first.",
    });
  }

  res.setHeader("Content-Type", "text/plain");
  res.setHeader("Content-Disposition", 'attachment; filename="bigfile.txt"');

  // Read in 64KB chunks (Node's default highWaterMark) and pipe straight
  // to the response. Memory usage stays flat regardless of file size.
  const readStream = fs.createReadStream(BIG_FILE, { highWaterMark: 64 * 1024 });

  readStream.on("error", (err) => {
    res.status(500).end("Error reading file");
  });

  readStream.pipe(res);
});

module.exports = router;
