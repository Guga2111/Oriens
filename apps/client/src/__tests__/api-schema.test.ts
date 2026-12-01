import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { OUTPUT, generateApiTypes } from "../../scripts/generate-api-types.mjs";

test("schema.gen.ts matches docs/contracts/openapi.json", async () => {
  const fresh = (await readFile(OUTPUT, "utf8")) === (await generateApiTypes());
  expect(fresh, "src/api/schema.gen.ts is stale: run `npm run api:types` and commit the result").toBe(true);
});
