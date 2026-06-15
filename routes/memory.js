/**
 * routes/memory.js
 *
 * MEMORY COMPARISON demo.
 *
 * This is the route that makes the "why streams matter" argument with
 * real numbers instead of just theory.
 *
 *  - /api/memory/buffer -> loads the whole file with fs.readFileSync()
 *  - /api/memory/stream -> reads the same file with fs.createReadStream()
 *
 * Both report process.memoryUsage() before and after, so you can see
 * the buffer approach causes a big jump in heap/RSS proportional to the
 * file size, while the streaming approach stays roughly flat.
 *
 * Tip: for the clearest numbers, start the server with:
 *   node --expose-gc server.js
 * so we can force garbage collection between runs.
 */

const express = require("express");
const fs = require("fs");
const path = require("path");

const router = express.Router();
const BIG_FILE = path.join(__dirname, "..", "data", "bigfile.txt");

function snapshot() {
  const mem = process.memoryUsage();
  return {
    rssMB: Number((mem.rss / (1024 * 1024)).toFixed(2)),
    heapUsedMB: Number((mem.heapUsed / (1024 * 1024)).toFixed(2)),
  };
}

function maybeGc() {
  if (typeof global.gc === "function") global.gc();
}

router.get("/buffer", (req, res) => {
  if (!fs.existsSync(BIG_FILE)) {
    return res.status(404).json({
      error: "Sample data not found. Run `npm run generate-data` first.",
    });
  }

  maybeGc();
  const before = snapshot();
  const start = Date.now();

  // Loads the ENTIRE file into memory at once.
  const data = fs.readFileSync(BIG_FILE);
  const bytesRead = data.length;

  const after = snapshot();
  const durationMs = Date.now() - start;

  res.json({
    method: "fs.readFileSync()",
    bytesRead,
    durationMs,
    memoryBefore: before,
    memoryAfter: after,
    rssDeltaMB: Number((after.rssMB - before.rssMB).toFixed(2)),
    heapUsedDeltaMB: Number((after.heapUsedMB - before.heapUsedMB).toFixed(2)),
  });
});

router.get("/stream", (req, res) => {
  if (!fs.existsSync(BIG_FILE)) {
    return res.status(404).json({
      error: "Sample data not found. Run `npm run generate-data` first.",
    });
  }

  maybeGc();
  const before = snapshot();
  const start = Date.now();

  let bytesRead = 0;
  let peak = before;

  const readStream = fs.createReadStream(BIG_FILE, { highWaterMark: 64 * 1024 });

  readStream.on("data", (chunk) => {
    bytesRead += chunk.length;

    // Track the peak memory usage observed while streaming
    const current = snapshot();
    if (current.heapUsedMB > peak.heapUsedMB) peak = current;
  });

  readStream.on("end", () => {
    const after = snapshot();
    const durationMs = Date.now() - start;

    res.json({
      method: "fs.createReadStream()",
      bytesRead,
      durationMs,
      memoryBefore: before,
      memoryPeakDuring: peak,
      memoryAfter: after,
      rssDeltaMB: Number((peak.rssMB - before.rssMB).toFixed(2)),
      heapUsedDeltaMB: Number((peak.heapUsedMB - before.heapUsedMB).toFixed(2)),
    });
  });

  readStream.on("error", (err) => {
    res.status(500).json({ error: err.message });
  });
});

module.exports = router;
