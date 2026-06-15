/**
 * generate-sample-data.js
 *
 * Generates the data files used by the StreamFlow demos:
 *  - data/sample.csv   -> small CSV used by the Transform Stream demo
 *  - data/bigfile.txt  -> large text file (~80MB) used by the
 *                         Readable Stream + Memory Comparison demo
 *
 * Notice that even THIS script uses a Writable stream to generate the
 * big file, instead of building one giant string in memory. That's the
 * whole point of streams!
 */

const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "..", "data");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// ---------------------------------------------------------------------
// 1. Generate data/sample.csv  (used by the Transform Stream demo)
// ---------------------------------------------------------------------
function generateCsv() {
  const csvPath = path.join(DATA_DIR, "sample.csv");

  const categories = ["Electronics", "Books", "Clothing", "Toys", "Grocery"];
  const products = {
    Electronics: ["Headphones", "Smartwatch", "Bluetooth Speaker", "Webcam", "Charger"],
    Books: ["Novel", "Cookbook", "Biography", "Comic", "Textbook"],
    Clothing: ["T-Shirt", "Jacket", "Sneakers", "Cap", "Jeans"],
    Toys: ["Lego Set", "Puzzle", "Action Figure", "Drone", "Board Game"],
    Grocery: ["Coffee", "Rice", "Olive Oil", "Pasta", "Honey"],
  };
  const regions = ["North", "South", "East", "West"];

  const rows = ["id,product,category,price,quantity,region"];
  const ROW_COUNT = 5000;

  for (let i = 1; i <= ROW_COUNT; i++) {
    const category = categories[i % categories.length];
    const productList = products[category];
    const product = productList[i % productList.length];
    const price = (Math.random() * 95 + 5).toFixed(2); // 5.00 - 100.00
    const quantity = Math.floor(Math.random() * 10) + 1; // 1 - 10
    const region = regions[i % regions.length];

    rows.push(`${i},${product},${category},${price},${quantity},${region}`);
  }

  fs.writeFileSync(csvPath, rows.join("\n") + "\n");
  console.log(`✔ Created ${csvPath} (${ROW_COUNT} rows)`);
}

// ---------------------------------------------------------------------
// 2. Generate data/bigfile.txt (used by the Readable Stream + Memory demo)
//    Written using a Writable stream, one chunk at a time.
// ---------------------------------------------------------------------
function generateBigFile() {
  const bigFilePath = path.join(DATA_DIR, "bigfile.txt");

  const TARGET_SIZE_MB = 24;
  const TARGET_BYTES = TARGET_SIZE_MB * 1024 * 1024;

  const line =
    "Node.js Streams let you process data chunk by chunk instead of loading everything into memory at once. ";
  const chunk = (line + "\n").repeat(2000); // ~ a couple hundred KB per chunk
  const chunkBuffer = Buffer.from(chunk);

  const writeStream = fs.createWriteStream(bigFilePath);

  let written = 0;

  function write() {
    let ok = true;
    while (written < TARGET_BYTES && ok) {
      written += chunkBuffer.length;
      ok = writeStream.write(chunkBuffer);
    }

    if (written >= TARGET_BYTES) {
      writeStream.end();
    } else {
      // wait for the 'drain' event before writing more
      writeStream.once("drain", write);
    }
  }

  writeStream.on("finish", () => {
    const sizeMB = (fs.statSync(bigFilePath).size / (1024 * 1024)).toFixed(2);
    console.log(`✔ Created ${bigFilePath} (${sizeMB} MB)`);
  });

  write();
}

generateCsv();
generateBigFile();
