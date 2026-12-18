/* global console, process */
// CI guardrail: every entity must declare security rules (rls) for read/create/update/delete,
// and the User entity's role, team and territory fields must be editable only by app editors.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = "base44/entities";
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const errors = [];

for (const file of readdirSync(dir).filter((f) => f.endsWith(".jsonc") || f.endsWith(".json"))) {
  let entity;
  try {
    entity = JSON.parse(stripComments(readFileSync(join(dir, file), "utf8")));
  } catch (e) {
    errors.push(`${file}: not valid JSON (${e.message})`);
    continue;
  }
  if (entity.name === "User") {
    for (const field of ["role", "team", "territory"]) {
      const rule = entity.properties?.[field]?.rls?.update;
      if (!rule) errors.push(`${file}: field "${field}" must have an rls.update rule so users cannot change their own ${field}`);
    }
    continue; // built-in entity: record-level rules are managed by the platform
  }
  if (!entity.rls) {
    errors.push(`${file}: missing "rls" block`);
    continue;
  }
  for (const op of ["read", "create", "update", "delete"]) {
    if (!(op in entity.rls)) errors.push(`${file}: rls.${op} is not set`);
    else if (entity.rls[op] === true) errors.push(`${file}: rls.${op} is true (open to everyone)`);
  }
}

if (errors.length) {
  console.error("Security rules check failed:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("Security rules check passed.");