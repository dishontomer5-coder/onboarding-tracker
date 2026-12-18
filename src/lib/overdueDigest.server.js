import { APP_URL, emailOwners, notify, runRule, safe } from "@/lib/automationCore.server";
import { listAll } from "@/lib/syncUtils.server";

const jerusalemToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
const lower = (e) => e?.trim().toLowerCase() || null;

// The task's owner when it is one of the account's owners, else the account's CSM (never anyone else).
function recipientOf(task) {
  const owners = [task.csm_email, task.ae_email, task.se_email].map(lower).filter(Boolean);
  const owner = lower(task.owner_email);
  return owners.includes(owner) ? owner : lower(task.csm_email);
}

// R3: one in-app notification and one email per owner listing their overdue tasks. Once per owner per day.
export async function runOverdueDigest(base44) {
  const db = base44.asServiceRole.entities;
  const today = jerusalemToday();
  const tasks = (await listAll(db.OnboardingTask)).filter((t) => !t.is_archived && t.status !== "Done" && t.due_date && t.due_date < today);
  const names = new Map((await listAll(db.Account)).map((a) => [a.monday_item_id, a.account_name]));

  const byOwner = new Map();
  for (const t of tasks) {
    const email = recipientOf(t);
    if (email) byOwner.set(email, [...(byOwner.get(email) ?? []), t]);
  }
  if (!byOwner.size) {
    await runRule(db, { key: "overdue_task_digest", owners: {} }, async () => "No overdue tasks today");
    return { owners: 0, tasks: 0 };
  }

  for (const [email, list] of byOwner) {
    list.sort((a, b) => a.due_date.localeCompare(b.due_date));
    const lines = list.map((t) => `${t.title} · ${names.get(t.account_monday_item_id) ?? "Unknown account"} (due ${t.due_date})`);
    const owners = { csm_email: email, ae_email: null, se_email: null, territory: null };
    await runRule(db, { key: "overdue_task_digest", owners, dedup_key: `overdue_task_digest:${email}:${today}` }, async () => {
      const title = `You have ${list.length} overdue task${list.length === 1 ? "" : "s"}`;
      await notify(db, [email], { account: null, title, body: lines.join("\n") });
      const sent = await emailOwners(base44, [email], "OverdueTaskDigest", { task_count: String(list.length), task_list: safe(lines.join("\n")), link: `${APP_URL}/accounts` });
      return `${list.length} overdue task(s) listed; email ${sent ? "accepted" : "not accepted"}`;
    });
  }
  return { owners: byOwner.size, tasks: tasks.length };
}