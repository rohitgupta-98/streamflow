/**
 * csvStatsTransform.js
 *
 * A custom TRANSFORM STREAM.
 *
 * Input  -> raw CSV text, arriving in arbitrary-sized chunks
 * Output -> one JSON object per line (NDJSON), where each object contains
 *           the parsed row PLUS a running snapshot of aggregate stats
 *           (rows processed so far, total revenue, average price, and a
 *           per-category breakdown).
 *
 * This demonstrates the core idea of a Transform stream:
 *    read -> modify -> write
 *
 * It also has to handle a classic streaming problem: CSV rows can be
 * split across chunk boundaries, so we keep a small internal buffer of
 * any "leftover" partial line and prepend it to the next chunk.
 */

const { Transform } = require("stream");

class CsvStatsTransform extends Transform {
  constructor(options = {}) {
    // We are emitting strings (NDJSON lines), not buffers
    super({ ...options, readableObjectMode: false });

    this.header = null; // column names, from the first line
    this.leftover = ""; // partial line carried over between chunks

    // running aggregates
    this.stats = {
      rowsProcessed: 0,
      totalRevenue: 0,
      totalQuantity: 0,
      averagePrice: 0,
      categoryTotals: {}, // { categoryName: revenue }
    };
  }

  _transform(chunk, encoding, callback) {
    try {
      const text = this.leftover + chunk.toString("utf8");
      const lines = text.split("\n");

      // The last entry might be an incomplete line - save it for next time
      this.leftover = lines.pop();

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;

        if (!this.header) {
          // first non-empty line is the CSV header
          this.header = line.split(",");
          continue;
        }

        this._processRow(line);
      }

      callback();
    } catch (err) {
      callback(err);
    }
  }

  _flush(callback) {
    try {
      // process any remaining data after the last newline
      const line = this.leftover.trim();
      if (line && this.header) {
        this._processRow(line);
      }

      // emit one final summary object
      this.push(
        JSON.stringify({ type: "summary", stats: this.stats }) + "\n"
      );

      callback();
    } catch (err) {
      callback(err);
    }
  }

  _processRow(line) {
    const values = line.split(",");
    const row = {};
    this.header.forEach((key, i) => {
      row[key] = values[i];
    });

    const price = parseFloat(row.price) || 0;
    const quantity = parseInt(row.quantity, 10) || 0;
    const revenue = price * quantity;

    this.stats.rowsProcessed += 1;
    this.stats.totalRevenue += revenue;
    this.stats.totalQuantity += quantity;
    this.stats.averagePrice =
      this.stats.totalRevenue / Math.max(this.stats.totalQuantity, 1);

    if (row.category) {
      this.stats.categoryTotals[row.category] =
        (this.stats.categoryTotals[row.category] || 0) + revenue;
    }

    // push one NDJSON line: the row + a live snapshot of the stats
    this.push(
      JSON.stringify({
        type: "row",
        row,
        revenue: Number(revenue.toFixed(2)),
        stats: {
          rowsProcessed: this.stats.rowsProcessed,
          totalRevenue: Number(this.stats.totalRevenue.toFixed(2)),
          averagePrice: Number(this.stats.averagePrice.toFixed(2)),
        },
      }) + "\n"
    );
  }
}

module.exports = CsvStatsTransform;
