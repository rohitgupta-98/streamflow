/**
 * duplexUppercase.js
 *
 * A custom DUPLEX STREAM.
 *
 * A Duplex stream can be READ from and WRITTEN to independently - think
 * of a phone call, where both sides can talk and listen at the same time.
 *
 * This one takes any text written to it, and lets you read back the
 * SAME text in UPPERCASE. The write side and the read side are
 * completely separate internal buffers.
 *
 * Run it from the command line:
 *
 *   echo "hello streams" | node streams/duplexUppercase.js
 *
 * Output:
 *   HELLO STREAMS
 */

const { Duplex } = require("stream");

class UppercaseDuplex extends Duplex {
  _write(chunk, encoding, callback) {
    // Whatever is written in, push the uppercase version out the
    // readable side.
    this.push(chunk.toString().toUpperCase());
    callback();
  }

  _read(size) {
    // No-op: data is pushed from _write(). _read() must exist, but we
    // don't need to do anything extra here.
  }

  _final(callback) {
    // Signal that no more data will be readable once writing is done
    this.push(null);
    callback();
  }
}

if (require.main === module) {
  const duplex = new UppercaseDuplex();

  // Pipe stdin -> duplex -> stdout
  process.stdin.pipe(duplex).pipe(process.stdout);
}

module.exports = UppercaseDuplex;
