import { readFile } from "node:fs/promises";
import { parseMedqaJsonl } from "../apps/api/src/case-engine/import/medqa-parser.ts";

const [path, revision] = process.argv.slice(2);
if (!path || !/^[a-f0-9]{40}$/i.test(revision ?? "")) {
  console.error(
    "Usage: node scripts/import-medqa.mjs <dataset.jsonl> <git-commit>",
  );
  process.exitCode = 1;
} else {
  const cases = parseMedqaJsonl(await readFile(path, "utf8"), revision);
  process.stdout.write(JSON.stringify(cases, null, 2) + "\n");
}
