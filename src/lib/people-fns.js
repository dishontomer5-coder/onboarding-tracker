import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";

const OWNER_FIELDS = ["csm_email", "ae_email", "se_email"];
const ASSIGNERS = ["admin", "executive", "lead"];
const clean = (list) => list.filter(Boolean).map((e) => e.trim().toLowerCase());

// App account names for the people on deals. The user list is admin-only, so it is read as service role, but names come back
// only for emails the caller already sees on their own accounts and tasks. Admins, executives and leads also get the SEs they can assign.
export const getPeopleNames = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44();
    const canAssign = ASSIGNERS.includes(context.user.role);
    const [owners, taskOwners, users, ses] = await Promise.all([
      Promise.all(OWNER_FIELDS.map((f) => base44.entities.Account.list({ distinct: f }))),
      base44.entities.OnboardingTask.list({ distinct: "owner_email" }),
      base44.asServiceRole.entities.User.list(),
      canAssign ? base44.asServiceRole.entities.Account.list({ distinct: "se_email" }) : { items: [] },
    ]);
    const assignable = canAssign
      ? [...new Set([...clean(ses.items), ...clean(users.filter((u) => u.team === "Solutions Engineering").map((u) => u.email))])]
      : [];
    const wanted = new Set([...owners.flatMap((o) => clean(o.items)), ...clean(taskOwners.items), ...assignable]);
    const names = Object.fromEntries(
      users.filter((u) => u.email && u.full_name?.trim() && wanted.has(u.email.toLowerCase())).map((u) => [u.email.toLowerCase(), u.full_name.trim()])
    );
    return { names, assignable };
  });