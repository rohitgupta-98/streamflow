/* =========================================================
   StreamFlow — dashboard logic
   ========================================================= */

// ---------- Shared helpers ----------

function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
}

function formatMoney(n) {
  return `$${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Spawns a small animated "chunk" square that travels across a pipe
 * track, then removes itself once the CSS animation finishes.
 */
function spawnChunk(trackId, variant) {
  const container = document.getElementById(trackId);
  if (!container) return;

  const chunk = document.createElement("div");
  chunk.className = "chunk" + (variant ? ` ${variant}` : "");

  // small vertical jitter so a burst of chunks doesn't perfectly overlap
  const jitter = Math.floor(Math.random() * 16) - 8;
  chunk.style.marginTop = `${jitter}px`;

  container.appendChild(chunk);
  chunk.addEventListener("animationend", () => chunk.remove());
}

// ---------- Tab navigation ----------

function initTabs() {
  const tabs = document.querySelectorAll(".tab");
  const panels = document.querySelectorAll(".panel");

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => {
        t.classList.remove("active");
        t.setAttribute("aria-selected", "false");
      });
      panels.forEach((p) => p.classList.remove("active"));

      tab.classList.add("active");
      tab.setAttribute("aria-selected", "true");
      document.getElementById(`panel-${tab.dataset.tab}`).classList.add("active");
    });
  });
}

// ---------- Panel 1: Readable stream + memory comparison ----------

async function loadSampleInfo() {
  try {
    const res = await fetch("/api/sample-info");
    const data = await res.json();
    if (data.error) {
      document.getElementById("readable-file-size").textContent = data.error;
      return;
    }
    document.getElementById("readable-file-size").textContent = `${data.sizeMB} MB`;
  } catch (err) {
    document.getElementById("readable-file-size").textContent = "unavailable";
  }
}

function initReadablePanel() {
  loadSampleInfo();

  const btn = document.getElementById("btn-stream-download");
  const chunkCountEl = document.getElementById("readable-chunk-count");
  const bytesEl = document.getElementById("readable-bytes");
  const timeEl = document.getElementById("readable-time");
  const progressEl = document.getElementById("readable-progress");
  const linkEl = document.getElementById("link-download");

  btn.addEventListener("click", async () => {
    btn.disabled = true;
    linkEl.hidden = true;
    chunkCountEl.textContent = "0";
    bytesEl.textContent = "0 B";
    timeEl.textContent = "0 ms";
    progressEl.textContent = "streaming…";

    const start = performance.now();

    try {
      const res = await fetch("/api/stream-download");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const reader = res.body.getReader();
      const receivedChunks = [];
      let chunkCount = 0;
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        receivedChunks.push(value);
        chunkCount += 1;
        totalBytes += value.byteLength;

        // visualize every 8th chunk so the animation stays readable
        if (chunkCount % 8 === 0) spawnChunk("readable-chunks", "");

        chunkCountEl.textContent = chunkCount.toLocaleString();
        bytesEl.textContent = formatBytes(totalBytes);
        timeEl.textContent = `${Math.round(performance.now() - start)} ms`;
      }

      const blob = new Blob(receivedChunks);
      linkEl.href = URL.createObjectURL(blob);
      linkEl.hidden = false;

      progressEl.textContent = "done";
    } catch (err) {
      progressEl.textContent = "error";
      console.error(err);
    } finally {
      btn.disabled = false;
    }
  });

  // Memory comparison
  const btnBuffer = document.getElementById("btn-mem-buffer");
  const btnStream = document.getElementById("btn-mem-stream");
  const memBars = document.getElementById("mem-bars");
  const barBuffer = document.getElementById("bar-buffer");
  const barStream = document.getElementById("bar-stream");
  const valBuffer = document.getElementById("val-buffer");
  const valStream = document.getElementById("val-stream");

  let lastBufferDelta = null;
  let lastStreamDelta = null;

  function renderMemBars() {
    memBars.hidden = false;
    const max = Math.max(lastBufferDelta ?? 0, lastStreamDelta ?? 0, 1);

    if (lastBufferDelta !== null) {
      barBuffer.style.width = `${Math.min(100, (lastBufferDelta / max) * 100)}%`;
      valBuffer.textContent = `+${lastBufferDelta.toFixed(2)} MB resident memory`;
    }
    if (lastStreamDelta !== null) {
      barStream.style.width = `${Math.min(100, (lastStreamDelta / max) * 100)}%`;
      valStream.textContent = `+${lastStreamDelta.toFixed(2)} MB resident memory`;
    }
  }

  btnBuffer.addEventListener("click", async () => {
    btnBuffer.disabled = true;
    try {
      const res = await fetch("/api/memory/buffer");
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      lastBufferDelta = Math.max(data.rssDeltaMB, 0);
      renderMemBars();
    } catch (err) {
      console.error(err);
    } finally {
      btnBuffer.disabled = false;
    }
  });

  btnStream.addEventListener("click", async () => {
    btnStream.disabled = true;
    try {
      const res = await fetch("/api/memory/stream");
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      lastStreamDelta = Math.max(data.rssDeltaMB, 0);
      renderMemBars();
    } catch (err) {
      console.error(err);
    } finally {
      btnStream.disabled = false;
    }
  });
}

// ---------- Panel 2: Writable stream (upload) ----------

function initWritablePanel() {
  const fileInput = document.getElementById("writable-file-input");
  const fileNameEl = document.getElementById("writable-file-name");
  const btnUpload = document.getElementById("btn-upload");
  const progressEl = document.getElementById("writable-progress");
  const progressFill = document.getElementById("writable-progress-fill");
  const output = document.getElementById("writable-output");

  let selectedFile = null;
  let chunkInterval = null;

  fileInput.addEventListener("change", () => {
    selectedFile = fileInput.files[0] || null;
    fileNameEl.textContent = selectedFile ? selectedFile.name : "no file selected";
    btnUpload.disabled = !selectedFile;
    progressFill.style.width = "0%";
    progressEl.textContent = selectedFile ? "ready" : "idle";
  });

  btnUpload.addEventListener("click", () => {
    if (!selectedFile) return;

    btnUpload.disabled = true;
    progressEl.textContent = "uploading…";
    progressFill.style.width = "0%";
    output.textContent = "Uploading…";

    // spawn a steady stream of chunk visuals while the upload is in flight
    chunkInterval = setInterval(() => spawnChunk("writable-chunks", "write"), 120);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.setRequestHeader("X-File-Name", selectedFile.name);

    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      const percent = (e.loaded / e.total) * 100;
      progressFill.style.width = `${percent}%`;
    };

    xhr.onload = () => {
      clearInterval(chunkInterval);
      progressFill.style.width = "100%";
      progressEl.textContent = "done";
      btnUpload.disabled = false;

      try {
        const data = JSON.parse(xhr.responseText);
        output.textContent = JSON.stringify(data, null, 2);
      } catch {
        output.textContent = xhr.responseText;
      }
    };

    xhr.onerror = () => {
      clearInterval(chunkInterval);
      progressEl.textContent = "error";
      btnUpload.disabled = false;
      output.textContent = "Upload failed.";
    };

    xhr.send(selectedFile);
  });
}

// ---------- Panel 3: Transform stream (CSV -> NDJSON stats) ----------

function renderCategoryBars(categoryTotals) {
  const container = document.getElementById("category-bars");
  const entries = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...entries.map(([, v]) => v), 1);

  container.innerHTML = "";
  for (const [name, value] of entries) {
    const row = document.createElement("div");
    row.className = "category-bar-row";

    const nameEl = document.createElement("span");
    nameEl.className = "category-bar-name";
    nameEl.textContent = name;

    const track = document.createElement("div");
    track.className = "category-bar-track";
    const fill = document.createElement("div");
    fill.className = "category-bar-fill";
    fill.style.width = `${(value / max) * 100}%`;
    track.appendChild(fill);

    const valueEl = document.createElement("span");
    valueEl.className = "category-bar-value";
    valueEl.textContent = formatMoney(value);

    row.append(nameEl, track, valueEl);
    container.appendChild(row);
  }
}

function initTransformPanel() {
  const btn = document.getElementById("btn-process-csv");
  const statRows = document.getElementById("stat-rows");
  const statRevenue = document.getElementById("stat-revenue");
  const statAvg = document.getElementById("stat-avg");
  const progressEl = document.getElementById("transform-progress");
  const rowOutput = document.getElementById("transform-row");

  btn.addEventListener("click", async () => {
    btn.disabled = true;
    progressEl.textContent = "streaming…";
    rowOutput.textContent = "";
    statRows.textContent = "0";
    statRevenue.textContent = "$0.00";
    statAvg.textContent = "$0.00";

    try {
      const res = await fetch("/api/csv-stream");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let rowCount = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop(); // keep any partial line for next time

        for (const line of lines) {
          if (!line.trim()) continue;
          const msg = JSON.parse(line);

          if (msg.type === "row") {
            rowCount += 1;
            spawnChunk("transform-chunks", "transform");

            statRows.textContent = msg.stats.rowsProcessed.toLocaleString();
            statRevenue.textContent = formatMoney(msg.stats.totalRevenue);
            statAvg.textContent = formatMoney(msg.stats.averagePrice);

            // throttle the row preview so it's readable, not flickering
            if (rowCount % 25 === 0 || rowCount <= 3) {
              rowOutput.textContent = JSON.stringify(msg.row, null, 2);
            }
          } else if (msg.type === "summary") {
            renderCategoryBars(msg.stats.categoryTotals);
          }
        }
      }

      progressEl.textContent = "done";
    } catch (err) {
      progressEl.textContent = "error";
      console.error(err);
    } finally {
      btn.disabled = false;
    }
  });
}

// ---------- Panel 4: Pipe chain (Readable -> gzip Transform -> Writable) ----------

function initGzipPanel() {
  const fileInput = document.getElementById("gzip-file-input");
  const fileNameEl = document.getElementById("gzip-file-name");
  const btn = document.getElementById("btn-compress");
  const progressEl = document.getElementById("gzip-progress");
  const progressFill = document.getElementById("gzip-progress-fill");
  const originalEl = document.getElementById("gzip-original");
  const compressedEl = document.getElementById("gzip-compressed");
  const ratioEl = document.getElementById("gzip-ratio");
  const downloadLink = document.getElementById("link-gzip-download");

  let selectedFile = null;
  let chunkInterval = null;

  fileInput.addEventListener("change", () => {
    selectedFile = fileInput.files[0] || null;
    fileNameEl.textContent = selectedFile ? selectedFile.name : "no file selected";
    btn.disabled = !selectedFile;
    progressFill.style.width = "0%";
    downloadLink.hidden = true;
    progressEl.textContent = selectedFile ? "ready" : "idle";
  });

  btn.addEventListener("click", () => {
    if (!selectedFile) return;

    btn.disabled = true;
    downloadLink.hidden = true;
    progressEl.textContent = "compressing…";
    progressFill.style.width = "0%";
    originalEl.textContent = "—";
    compressedEl.textContent = "—";
    ratioEl.textContent = "—";

    chunkInterval = setInterval(() => spawnChunk("gzip-chunks", "transform"), 120);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/compress");
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.setRequestHeader("X-File-Name", selectedFile.name);

    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      progressFill.style.width = `${(e.loaded / e.total) * 100}%`;
    };

    xhr.onload = () => {
      clearInterval(chunkInterval);
      progressFill.style.width = "100%";
      btn.disabled = false;

      try {
        const data = JSON.parse(xhr.responseText);
        if (data.error) throw new Error(data.error);

        originalEl.textContent = formatBytes(data.originalSizeBytes);
        compressedEl.textContent = formatBytes(data.compressedSizeBytes);
        ratioEl.textContent = `${(data.compressionRatio * 100).toFixed(1)}% smaller`;

        downloadLink.href = data.downloadUrl;
        downloadLink.download = `${selectedFile.name}.gz`;
        downloadLink.hidden = false;

        progressEl.textContent = "done";
      } catch (err) {
        progressEl.textContent = "error";
        console.error(err);
      }
    };

    xhr.onerror = () => {
      clearInterval(chunkInterval);
      progressEl.textContent = "error";
      btn.disabled = false;
    };

    xhr.send(selectedFile);
  });
}

// ---------- Init ----------

document.addEventListener("DOMContentLoaded", () => {
  initTabs();
  initReadablePanel();
  initWritablePanel();
  initTransformPanel();
  initGzipPanel();
});
