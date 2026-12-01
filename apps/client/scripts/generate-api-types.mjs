// Generates src/api/schema.gen.ts from the API contract. Used by `npm run api:types` and by
// src/__tests__/api-schema.test.ts, which fails when the committed file is stale.
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import openapiTS, { astToString } from "openapi-typescript";

// Plain paths: the jsdom test environment replaces URL, which node:fs then rejects.
const HERE = dirname(fileURLToPath(import.meta.url));
const CONTRACT = resolve(HERE, "../../../docs/contracts/openapi.json");
export const OUTPUT = resolve(HERE, "../src/api/schema.gen.ts");
const HEADER = "// Generated from docs/contracts/openapi.json by `npm run api:types`. Do not edit.\n\n";

export async function generateApiTypes() {
  const contract = JSON.parse(await readFile(CONTRACT, "utf8"));
  return HEADER + astToString(await openapiTS(contract));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeFile(OUTPUT, await generateApiTypes());
}
