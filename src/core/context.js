// Linked context, the safe fallback for graph style context.
//
// Teamwork Graph would need new per object read:graph scopes and an
// organisation admin grant at install, which breaks the four scope
// install story. This module instead reads only what Jira already
// stores on the issue itself, under the existing read:jira-work scope:
// issue links, parent and subtasks, remote links (where a linked
// Confluence page is recorded on the issue) and links written in the
// description or comments. Confluence page content is never read, no
// graph query runs, and nothing here can write.

const MAX_ITEMS = 12;
const ISSUE_KEY_IN_URL = /\/browse\/([A-Z][A-Z0-9_]+-\d+)\b/i;

// Only plain https links leave the panel. Anything else, including
// script URLs and URLs carrying credentials, is dropped rather than
// rendered as a clickable link.
export function safeHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function titleFromUrl(url, kind) {
  try {
    const parsed = new URL(url);
    if (kind === "jira") {
      const match = parsed.pathname.match(ISSUE_KEY_IN_URL);
      if (match) return match[1].toUpperCase();
    }
    if (kind === "confluence") {
      const parts = parsed.pathname.split("/").filter(Boolean);
      const last = parts[parts.length - 1] ?? "";
      if (last && !/^\d+$/.test(last)) {
        return decodeURIComponent(last).replace(/\+/g, " ").trim() || "Confluence page";
      }
      return "Confluence page";
    }
    return parsed.hostname;
  } catch {
    return "Linked reference";
  }
}

// A link is Confluence when the remote link application says so or the
// URL sits under the wiki path. It is Jira when it points at a browse
// page. Everything else stays honestly labelled external.
export function classifyContextUrl(url, application = null) {
  const appText = `${application?.type ?? ""} ${application?.name ?? ""}`.toLowerCase();
  if (appText.includes("confluence")) return "confluence";
  try {
    const parsed = new URL(url);
    if (parsed.pathname.includes("/wiki/")) return "confluence";
    if (ISSUE_KEY_IN_URL.test(parsed.pathname)) return "jira";
  } catch { /* fall through */ }
  return "external";
}

// Pull links out of an Atlassian document format node: link marks,
// smart link cards, and bare https URLs written as plain text.
export function extractAdfLinks(node, source = "Description") {
  const found = [];
  const seen = new Set();
  const add = (rawUrl, title) => {
    const url = safeHttpsUrl(rawUrl);
    if (!url || seen.has(url)) return;
    seen.add(url);
    const kind = classifyContextUrl(url);
    found.push({
      kind,
      title: (typeof title === "string" && title.trim() && title.trim() !== rawUrl)
        ? title.trim()
        : titleFromUrl(url, kind),
      url,
      issueKey: kind === "jira"
        ? (url.match(ISSUE_KEY_IN_URL)?.[1]?.toUpperCase() ?? null)
        : null,
      relationship: "Mentioned in",
      source,
      status: null,
      summary: null,
    });
  };
  const walk = (n) => {
    if (!n || typeof n !== "object") return;
    for (const mark of n.marks ?? []) {
      if (mark?.type === "link") add(mark.attrs?.href, n.text);
    }
    if (["inlineCard", "blockCard", "embedCard"].includes(n.type)) {
      add(n.attrs?.url, null);
    }
    if (n.type === "text" && typeof n.text === "string") {
      for (const match of n.text.matchAll(/https:\/\/[^\s<>"')\]]+/g)) {
        add(match[0].replace(/[.,;]+$/, ""), null);
      }
    }
    for (const child of n.content ?? []) walk(child);
  };
  walk(node);
  return found;
}

function issueLinkItems(issueLinks) {
  const items = [];
  for (const link of issueLinks ?? []) {
    const type = link?.type ?? {};
    const pairs = [
      [link?.inwardIssue, type.inward || type.name || "Linked to"],
      [link?.outwardIssue, type.outward || type.name || "Linked to"],
    ];
    for (const [issue, relationship] of pairs) {
      if (!issue?.key) continue;
      items.push({
        kind: "jira",
        title: issue.fields?.summary || issue.key,
        url: null,
        issueKey: issue.key,
        relationship,
        source: "Issue link",
        status: issue.fields?.status?.name ?? null,
        summary: null,
      });
    }
  }
  return items;
}

function familyItems(parent, subtasks) {
  const items = [];
  const add = (issue, relationship) => {
    if (!issue?.key) return;
    items.push({
      kind: "jira",
      title: issue.fields?.summary || issue.key,
      url: null,
      issueKey: issue.key,
      relationship,
      source: "Issue hierarchy",
      status: issue.fields?.status?.name ?? null,
      summary: null,
    });
  };
  add(parent, "Parent");
  for (const subtask of subtasks ?? []) add(subtask, "Subtask");
  return items;
}

function remoteLinkItems(remoteLinks) {
  const items = [];
  for (const link of remoteLinks ?? []) {
    const object = link?.object ?? {};
    const url = safeHttpsUrl(object.url);
    if (!url) continue;
    const kind = classifyContextUrl(url, link.application);
    items.push({
      kind,
      title: (typeof object.title === "string" && object.title.trim())
        ? object.title.trim()
        : titleFromUrl(url, kind),
      url,
      issueKey: kind === "jira"
        ? (url.match(ISSUE_KEY_IN_URL)?.[1]?.toUpperCase() ?? null)
        : null,
      relationship: link.relationship || "Linked from",
      source: kind === "confluence" ? "Confluence link on the issue" : "Remote link",
      status: typeof object.status?.resolved === "boolean"
        ? (object.status.resolved ? "Resolved" : "Open")
        : null,
      summary: (typeof object.summary === "string" && object.summary.trim())
        ? object.summary.trim().slice(0, 240)
        : null,
    });
  }
  return items;
}

function rank(item) {
  if (/blocked by/i.test(item.relationship)) return 0;
  if (item.kind === "confluence") return 1;
  if (item.kind === "jira") return 2;
  return 3;
}

// One deduplicated, capped context list for the approver. Sources are
// read in trust order, so a stored issue link wins over a passing
// mention of the same issue, and a stored Confluence remote link wins
// over the same page pasted into the description.
export function buildLinkedContext({
  issueKey = null,
  issueLinks = [],
  parent = null,
  subtasks = [],
  remoteLinks = [],
  description = null,
  comments = [],
  remoteLinksChecked = true,
  remoteLinksUnavailable = false,
} = {}) {
  const ordered = [
    ...issueLinkItems(issueLinks),
    ...familyItems(parent, subtasks),
    ...remoteLinkItems(remoteLinks),
    ...extractAdfLinks(description, "Description"),
    ...(comments ?? []).flatMap((body) => extractAdfLinks(body, "Comment")),
  ];
  const seen = new Set();
  const seenIssueKeys = new Set();
  const deduped = [];
  for (const item of ordered) {
    if (issueKey && item.issueKey === issueKey && !item.url) continue;
    const key = item.url ?? `jira:${item.issueKey}`;
    if (seen.has(key)) continue;
    // A stored issue link and a pasted browse URL are the same
    // reference. The stored form was read first, so it wins.
    if (item.issueKey && seenIssueKeys.has(item.issueKey)) continue;
    seen.add(key);
    if (item.issueKey) seenIssueKeys.add(item.issueKey);
    deduped.push(item);
  }
  const sorted = deduped
    .map((item, index) => ({ item, index }))
    .sort((a, b) => rank(a.item) - rank(b.item) || a.index - b.index)
    .map(({ item }) => item);
  const items = sorted.slice(0, MAX_ITEMS);
  const counts = { confluence: 0, jira: 0, external: 0 };
  for (const item of sorted) counts[item.kind] += 1;
  return {
    items,
    counts,
    total: sorted.length,
    truncated: Math.max(0, sorted.length - items.length),
    remoteLinksChecked: Boolean(remoteLinksChecked),
    remoteLinksUnavailable: Boolean(remoteLinksUnavailable),
    scopeBasis: "read:jira-work",
    note: "Read from links stored on the Jira issue itself under the existing read:jira-work scope. Confluence page content is not read and no Teamwork Graph scope is used.",
  };
}
