// Seed the Tidy experiment issues into a demo project on tidydev.
// Idempotent: an existing project is reused, and any issue whose summary
// already exists in the project is skipped and mapped to its current key.
// Auth comes from the Forge CLI credentials file, read programmatically
// inside this script. No credential value is printed, logged or copied.
// Run with: NODE_USE_ENV_PROXY=1 node experiment/seed-jira.mjs
// The script respawns itself with that setting when it is missing,
// because outbound network in this sandbox goes through a proxy.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

if (process.env.NODE_USE_ENV_PROXY !== "1" && !process.env.TIDY_SEED_RESPAWNED) {
  const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2)], {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1", TIDY_SEED_RESPAWNED: "1" },
  });
  process.exit(child.status ?? 1);
}

const here = dirname(fileURLToPath(import.meta.url));
const SITE = "https://tidydev.atlassian.net";
const API = `${SITE}/rest/api/3`;
const PROJECT_KEY = "TIDYDEMO";
const PROJECT_NAME = "Tidy Demo";

const credentialsPath =
  process.env.TIDY_FORGE_CREDENTIALS ??
  join(
    here, "..", "..", "tools", "forge-home",
    ".local", "share", "Atlassian", "Forge", "credentials.json",
  );

function loadAuthHeader() {
  if (!existsSync(credentialsPath)) {
    throw new Error(`Forge credentials file not found at ${credentialsPath}`);
  }
  const parsed = JSON.parse(readFileSync(credentialsPath, "utf8"));
  const ecosystem = parsed.Ecosystem ?? parsed.ecosystem ?? {};
  const email = ecosystem.email;
  const token = ecosystem.token;
  if (!email || !token) {
    throw new Error("Forge credentials file has no Ecosystem email and token pair");
  }
  return `Basic ${Buffer.from(`${email}:${token}`).toString("base64")}`;
}

const authHeader = loadAuthHeader();

async function api(method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: authHeader,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }
  return { status: response.status, ok: response.ok, body: parsed, text };
}

function describeError(result) {
  const messages = [];
  if (result.body?.errorMessages?.length) messages.push(...result.body.errorMessages);
  if (result.body?.errors) {
    for (const [field, message] of Object.entries(result.body.errors)) {
      messages.push(`${field}: ${message}`);
    }
  }
  if (!messages.length && result.text) messages.push(result.text.slice(0, 500));
  return `HTTP ${result.status}: ${messages.join("; ") || "no error detail returned"}`;
}

function adf(paragraphs) {
  return {
    type: "doc",
    version: 1,
    content: paragraphs.map((text) => ({
      type: "paragraph",
      content: [{ type: "text", text }],
    })),
  };
}

async function ensureProject(leadAccountId) {
  const existing = await api("GET", `/project/${PROJECT_KEY}`);
  if (existing.ok) {
    console.log(`Project ${PROJECT_KEY} already exists, reusing it.`);
    return existing.body;
  }
  if (existing.status !== 404) {
    throw new Error(`Checking project ${PROJECT_KEY} failed. ${describeError(existing)}`);
  }
  const created = await api("POST", "/project", {
    key: PROJECT_KEY,
    name: PROJECT_NAME,
    projectTypeKey: "software",
    projectTemplateKey: "com.pyxis.greenhopper.jira:gh-simplified-kanban-classic",
    leadAccountId,
    assigneeType: "PROJECT_LEAD",
    description:
      "Seeded demo project for Tidy. The issues here are synthetic, " +
      "written for a fictional invoicing product, with known ground " +
      "truth triage kept outside Jira in the experiment folder.",
  });
  if (!created.ok) {
    throw new Error(
      `Creating project ${PROJECT_KEY} was refused. ${describeError(created)} ` +
        "Manual fallback: create a software project with key TIDYDEMO in " +
        "the Jira interface, then run this script again and it will seed " +
        "the issues into that project.",
    );
  }
  console.log(`Created project ${PROJECT_KEY}.`);
  const fetched = await api("GET", `/project/${PROJECT_KEY}`);
  if (!fetched.ok) {
    throw new Error(`Reading back project ${PROJECT_KEY} failed. ${describeError(fetched)}`);
  }
  return fetched.body;
}

function pickIssueType(project) {
  const types = (project.issueTypes ?? []).filter((t) => !t.subtask);
  const preferred = ["Task", "Story", "Bug"];
  for (const name of preferred) {
    const found = types.find((t) => t.name === name);
    if (found) return found;
  }
  if (types.length) return types[0];
  throw new Error(`Project ${PROJECT_KEY} exposes no usable issue type`);
}

async function existingIssuesBySummary() {
  const jql = `project = ${PROJECT_KEY} ORDER BY created ASC`;
  let result = await api("POST", "/search/jql", {
    jql,
    fields: ["summary"],
    maxResults: 100,
  });
  if (!result.ok) {
    result = await api(
      "GET",
      `/search?jql=${encodeURIComponent(jql)}&fields=summary&maxResults=100`,
    );
  }
  if (!result.ok) {
    throw new Error(`Listing existing issues failed. ${describeError(result)}`);
  }
  const map = new Map();
  for (const issue of result.body.issues ?? []) {
    const summary = issue.fields?.summary;
    if (summary && !map.has(summary)) map.set(summary, issue.key);
  }
  return map;
}

async function main() {
  const me = await api("GET", "/myself");
  if (!me.ok) {
    throw new Error(`Authentication check failed. ${describeError(me)}`);
  }
  console.log("Authenticated to tidydev with the Forge CLI credentials.");

  const project = await ensureProject(me.body.accountId);
  const issueType = pickIssueType(project);
  console.log(`Seeding with issue type ${issueType.name}.`);

  const data = JSON.parse(readFileSync(join(here, "ground-truth.json"), "utf8"));
  const existing = await existingIssuesBySummary();
  console.log(`Found ${existing.size} existing issues in ${PROJECT_KEY}.`);

  const mapping = [];
  let createdCount = 0;
  let skippedCount = 0;
  for (const [index, issue] of data.issues.entries()) {
    const existingKey = existing.get(issue.summary);
    if (existingKey) {
      mapping.push({ index, key: existingKey, summary: issue.summary, created: false });
      skippedCount += 1;
      continue;
    }
    const result = await api("POST", "/issue", {
      fields: {
        project: { key: PROJECT_KEY },
        summary: issue.summary,
        issuetype: { id: issueType.id },
        labels: ["tidyseed"],
        description: adf([
          issue.description,
          `Seeded by the Tidy experiment. Reporter style: ${issue.reporter}.`,
        ]),
      },
    });
    if (!result.ok) {
      throw new Error(
        `Creating issue ${index} (${issue.summary}) failed. ${describeError(result)}`,
      );
    }
    mapping.push({ index, key: result.body.key, summary: issue.summary, created: true });
    createdCount += 1;
    console.log(`Created ${result.body.key} for ground truth index ${index}.`);
  }

  const output = {
    site: SITE,
    projectKey: PROJECT_KEY,
    projectName: PROJECT_NAME,
    issueType: issueType.name,
    groundTruthIssues: data.issues.length,
    createdThisRun: createdCount,
    skippedExisting: skippedCount,
    issues: mapping,
  };
  writeFileSync(join(here, "seeded.json"), `${JSON.stringify(output, null, 2)}\n`);
  console.log(
    `Done. ${createdCount} created, ${skippedCount} already present. ` +
      "Mapping written to experiment/seeded.json.",
  );
}

main().catch((error) => {
  console.error(`Seed failed: ${error.message}`);
  process.exit(1);
});
