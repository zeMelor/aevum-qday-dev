import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const CANCUN_ONLY = {
  0x49: "BLOBHASH",
  0x4a: "BLOBBASEFEE",
  0x5c: "TLOAD",
  0x5d: "TSTORE",
  0x5e: "MCOPY",
};

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (entry.endsWith(".json") && !entry.endsWith(".dbg.json")) yield full;
  }
}

function scanHex(hex) {
  if (!hex || hex === "0x") return [];
  const buf = Buffer.from(hex.replace(/^0x/, ""), "hex");
  const metaLen = buf.length >= 2 ? buf.readUInt16BE(buf.length - 2) + 2 : 0;
  const end = metaLen < buf.length ? buf.length - metaLen : buf.length;
  const bad = [];
  for (let i = 0; i < end; i++) {
    const op = buf[i];
    if (CANCUN_ONLY[op]) bad.push(`${CANCUN_ONLY[op]}@${i}`);
    if (op >= 0x60 && op <= 0x7f) i += op - 0x5f;
  }
  return bad;
}

let checked = 0;
let failed = 0;
for (const file of walk("artifacts/contracts")) {
  const art = JSON.parse(readFileSync(file, "utf8"));
  for (const [label, hex] of [
    ["creation", art.bytecode],
    ["runtime", art.deployedBytecode],
  ]) {
    if (!hex || hex === "0x") continue;
    checked++;
    const bad = scanHex(hex);
    if (bad.length) {
      failed++;
      console.error(`FAIL ${art.contractName} (${label}): ${bad.join(", ")}`);
    }
  }
}

if (checked === 0 || failed > 0) {
  console.error(`Shanghai check failed (checked=${checked}, failed=${failed})`);
  process.exit(1);
}
console.log(`OK: ${checked} bytecode blobs verified Shanghai-safe for QDay Aevum (44005).`);
