/**
 * server.js
 *
 * StreamFlow - an interactive Node.js Streams playground.
 *
 * Mounts four demo route groups, each focused on one stream concept
 * from the interview notes:
 *
 *   /api  (readable.js)   -> Readable stream: fs.createReadStream + pipe
 *   /api  (memory.js)     -> readFileSync vs createReadStream memory test
 *   /api  (writable.js)   -> Writable stream: streaming file upload
 *   /api  (transform.js)  -> Transform stream: CSV -> NDJSON stats
 *   /api  (compress.js)   -> Pipe chain: Readable -> gzip Transform -> Writable
 */

const express = require("express");
const path = require("path");

const readableRoutes = require("./routes/readable");
const memoryRoutes = require("./routes/memory");
const writableRoutes = require("./routes/writable");
const transformRoutes = require("./routes/transform");
const compressRoutes = require("./routes/compress");

const app = express();
const PORT = process.env.PORT || 3000;

// Serve the dashboard
app.use(express.static(path.join(__dirname, "public")));

// Stream demo API routes
app.use("/api", readableRoutes);
app.use("/api/memory", memoryRoutes);
app.use("/api", writableRoutes);
app.use("/api", transformRoutes);
app.use("/api", compressRoutes);

app.listen(PORT, () => {
  console.log(`StreamFlow running at http://localhost:${PORT}`);
  console.log(`If this is the first run, don't forget: npm run generate-data`);
});
