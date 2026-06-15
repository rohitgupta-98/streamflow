/**
 * routes/transform.js
 *
 * TRANSFORM STREAM demo (the "Google Translate" of streams: read, modify,
 * then write).
 *
 * GET /api/csv-stream
 *   data/sample.csv
 *     -> fs.createReadStream()        (Readable)
 *     -> CsvStatsTransform             (Transform)
 *     -> res                           (Writable - the HTTP response)
 *
 * The response is sent as newline-delimited JSON (NDJSON), using
 * chunked transfer encoding, so the client can read and render rows as
 * they arrive instead of waiting for the whole file to be parsed.
 */

const express = require("express");
const fs = require("fs");
const path = require("path");
const { pipeline } = require("stream");

const CsvStatsTransform = require("../streams/csvStatsTransform");

const router = express.Router();
const CSV_FILE = path.join(__dirname, "..", "data", "sample.csv");

router.get("/csv-stream", (req, res) => {
  if (!fs.existsSync(CSV_FILE)) {
    return res.status(404).json({
      error: "Sample data not found. Run `npm run generate-data` first.",
    });
  }

  res.setHeader("Content-Type", "application/x-ndjson");
  res.setHeader("Transfer-Encoding", "chunked");

  const readStream = fs.createReadStream(CSV_FILE, { encoding: "utf8" });
  const transform = new CsvStatsTransform();

  pipeline(readStream, transform, res, (err) => {
    if (err) {
      console.error("CSV pipeline failed:", err.message);
      if (!res.headersSent) {
        res.status(500);
      }
      res.end();
    }
  });
});

module.exports = router;
