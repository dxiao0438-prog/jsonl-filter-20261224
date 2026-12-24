import { readFileSync } from "node:fs";

// JSONL object filter: keep only lines that parse (RFC 8259) as a
// top-level JSON object, emit their original bytes followed by "\n",
// and drop every other line (arrays, scalars, malformed, blank).
// Byte-accurate: lines are split on 0x0A in the raw buffer and decoded
// with a fatal UTF-8 decoder, so invalid byte sequences are dropped
// instead of being silently replaced, and kept lines are byte-identical
// to the input. Deterministic, standard library only, always exit 0.
const decoder = new TextDecoder("utf-8", { fatal: true });
const newline = Buffer.from("\n");

function isObjectLine(bytes) {
  let text;
  try {
    text = decoder.decode(bytes);
  } catch {
    return false;
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return false;
  }
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const path = process.argv[2];
if (path) {
  let data;
  try {
    data = readFileSync(path);
  } catch {
    data = null;
  }
  if (data !== null) {
    const kept = [];
    let start = 0;
    for (let i = 0; i <= data.length; i++) {
      if (i === data.length || data[i] === 0x0a) {
        let line = data.subarray(start, i);
        // Normalize a CRLF terminator: drop the trailing CR so kept
        // lines end with exactly one "\n"; all other bytes unchanged.
        if (line.length > 0 && line[line.length - 1] === 0x0d) {
          line = line.subarray(0, line.length - 1);
        }
        if (line.length > 0 && isObjectLine(line)) {
          kept.push(line, newline);
        }
        start = i + 1;
      }
    }
    if (kept.length > 0) process.stdout.write(Buffer.concat(kept));
  }
}
process.exitCode = 0;
