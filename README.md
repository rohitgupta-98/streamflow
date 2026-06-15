# StreamFlow — Node.js Streams Playground

An interactive dashboard that demonstrates **all four types of Node.js
streams** (Readable, Writable, Duplex, Transform) plus **piping** and
**`zlib` compression**, with a live visualization of data flowing
through each pipeline. Built to turn the "Streams" interview topic into
something you can run, click, and *show*.

![tabs](https://img.shields.io/badge/streams-readable%20%7C%20writable%20%7C%20duplex%20%7C%20transform-4ddccb)

---

## What it demonstrates

| Tab | Stream concept | What happens |
| --- | --- | --- |
| **01 · Readable** | `fs.createReadStream()` | Streams a 24MB file to the browser in 64KB chunks, counting chunks/bytes/time live. |
| **01 · Readable** | Memory comparison | Runs `fs.readFileSync()` vs `fs.createReadStream()` on the same file and compares real `process.memoryUsage()` numbers from the server. |
| **02 · Writable** | `fs.createWriteStream()` | Uploads a file by piping the raw HTTP request stream directly to disk — no buffering, no `multer`. |
| **03 · Transform** | Custom `Transform` stream | Streams a 5,000-row CSV through a hand-written `CsvStatsTransform`, emitting NDJSON with live running totals (revenue, average price, category breakdown). |
| **04 · Pipe + Gzip** | `readable.pipe(transform).pipe(writable)` | Chains an upload stream through `zlib.createGzip()` into a file on disk, then reports the compression ratio and offers the `.gz` for download. |
| *(bonus, CLI)* | Custom `Duplex` stream | `streams/duplexUppercase.js` — a stream you can both write to and read from at once. |

---

## Project structure

```
streamflow/
├── server.js                  # Express app, mounts all routes
├── routes/
│   ├── readable.js             # GET /api/sample-info, /api/stream-download
│   ├── memory.js                # GET /api/memory/buffer, /api/memory/stream
│   ├── writable.js              # POST /api/upload
│   ├── transform.js             # GET /api/csv-stream
│   └── compress.js              # POST /api/compress, GET /api/compress/download/:id
├── streams/
│   ├── csvStatsTransform.js    # custom Transform stream (CSV -> NDJSON + stats)
│   └── duplexUppercase.js       # custom Duplex stream (CLI demo)
├── scripts/
│   └── generate-sample-data.js # creates data/sample.csv and data/bigfile.txt
├── data/                        # sample CSV + big text file (generated)
├── uploads/                      # uploaded files land here
├── tmp/                          # generated .gz files land here
└── public/
    ├── index.html               # dashboard UI
    ├── style.css
    └── app.js
```

---

## Getting started

Requires Node.js 18+.

```bash
cd streamflow
npm install
npm run generate-data   # creates data/sample.csv and data/bigfile.txt
npm start
```

Then open **http://localhost:3000**.

Tip: start the server with `node --expose-gc server.js` (instead of
`npm start`) so the memory-comparison demo can force a garbage
collection before each measurement, for more consistent numbers.

---

## How each demo maps to the concepts

### 1. Readable streams (`routes/readable.js`)

```js
const readStream = fs.createReadStream(BIG_FILE, { highWaterMark: 64 * 1024 });
readStream.pipe(res);
```

The server never loads the 24MB file into memory — it reads and sends
64KB chunks at a time. The dashboard reads the response with
`response.body.getReader()` and animates one "chunk" for every batch
that arrives, so you can *see* the chunking happen.

### 2. The memory comparison (`routes/memory.js`)

Runs the same file through `fs.readFileSync()` and
`fs.createReadStream()`, snapshotting `process.memoryUsage().rss`
before and after. `readFileSync()` causes a memory jump roughly equal
to the file size; the streaming version stays nearly flat — the actual
numbers behind "streams are more memory-efficient."

### 3. Writable streams (`routes/writable.js`)

```js
const writeStream = fs.createWriteStream(destPath);
req.pipe(writeStream);
```

The incoming HTTP request *is* a Readable stream of bytes. Piping it
straight to a `fs.createWriteStream()` writes the upload to disk chunk
by chunk, without ever holding the full file in a buffer.

### 4. Transform streams (`streams/csvStatsTransform.js`)

A custom class extending `stream.Transform`. Its `_transform()` method
receives raw CSV text in arbitrary-sized chunks, carefully handles rows
that get split across chunk boundaries, parses each completed row, and
pushes out one JSON line per row containing both the row and a running
snapshot of aggregate stats (rows processed, total revenue, average
price, per-category revenue). `_flush()` emits a final summary object
once the input ends.

### 5. Piping + `zlib` (`routes/compress.js`)

```js
pipeline(req, zlib.createGzip(), fs.createWriteStream(outPath), callback);
```

The textbook `readStream.pipe(writeStream)` pattern, with a Transform
stream (`zlib.createGzip()`) spliced into the middle. Data flows in,
gets compressed on the fly, and lands on disk — `pipeline()` is used
instead of chained `.pipe()` calls so errors on any stream in the chain
are caught in one place.

### 6. Duplex streams (`streams/duplexUppercase.js`)

```bash
echo "hello node streams" | node streams/duplexUppercase.js
# HELLO NODE STREAMS
```

A Duplex stream has independent readable and writable sides — like a
phone call, where you can talk and listen at the same time. This one
writes uppercase text out the readable side for whatever text comes in
the writable side.

---

## Putting this on your resume

A few ways to phrase this project, depending on the role:

> **StreamFlow — Node.js Streams Playground** ([GitHub link])
> Built an Express app demonstrating Readable, Writable, Transform, and
> Duplex streams, including a custom Transform stream that parses a
> 5,000-row CSV and emits live aggregate statistics over NDJSON, a
> streaming file upload/download pipeline with zero in-memory buffering,
> and a benchmark comparing `fs.readFileSync()` vs
> `fs.createReadStream()` memory usage.

Bullet-point version for a resume's project section:

- Designed and implemented a custom Node.js **Transform stream** that
  parses CSV data row-by-row and streams live aggregate statistics to
  the client as NDJSON over a chunked HTTP response.
- Implemented streaming file upload and download endpoints in Express
  by piping HTTP request/response streams directly to/from the
  filesystem, avoiding full-file buffering.
- Built a `readable.pipe(gzip).pipe(writable)` compression pipeline
  using Node's `zlib` module and `stream.pipeline()` for centralized
  error handling.
- Benchmarked and visualized the memory difference between
  `fs.readFileSync()` and `fs.createReadStream()` using
  `process.memoryUsage()`.
- Built a responsive front-end dashboard with live, animated
  visualizations of data flowing through each stream pipeline.

---

## Possible extensions (if you want to go further)

- Add a **real video streaming** demo using HTTP `Range` requests
  (`Accept-Ranges: bytes`, `206 Partial Content`) — a very common
  Node.js interview follow-up to streams.
- Add a Duplex/WebSocket chat demo to visualize bidirectional streaming.
- Swap the in-memory `files` map in `routes/compress.js` for a TTL
  cache or cleanup job so generated `.gz` files don't accumulate.
