import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { assertAdmin } from "@/lib/adminGuard.server";
import { activeUsers, countVisible, isPending, planChange } from "@/lib/team.server";

const changeInput = z.object({
  userId: z.string().min(1).max(100),
  field: z.enum(["role", "team"]),
  value: z.string().max(20),
});

// Everyone signed in gets name/role/team; only admins get emails and account counts.
export const listTeam = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const me = context.user;
    const isAdmin = me.role === "admin";
    const sr = context.getBase44().asServiceRole;
    const users = await activeUsers(sr);
    const rows = await Promise.all(
      users.map(async (u) => {
        const row = { id: u.id, name: u.full_name || "Unnamed", role: u.role || "user", team: u.team || "", pending: isPending(u), isSelf: u.id === me.id };
        if (!isAdmin) return row;
        const accounts = row.pending ? null : await countVisible(sr, { email: u.email, role: row.role, team: row.team });
        return { ...row, email: u.email, accounts };
      }),
    );
    rows.sort((a, b) => Number(a.pending) - Number(b.pending) || a.name.localeCompare(b.name));
    return { isAdmin, rows };
  });

export const previewAccessChange = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(changeInput)
  .handler(async ({ context, data }) => {
    assertAdmin(context.user);
    const { oldValue, before, after, warnings } = await planChange(context, data);
    return { oldValue, before, after, warnings };
  });

export const updateAccess = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(changeInput)
  .handler(async ({ context, data }) => {
    assertAdmin(context.user);
    const { target, sr, oldValue, before, after } = await planChange(context, data);
    await sr.entities.User.update(target.id, { [data.field]: data.value });
    await context.getBase44().entities.ChangeLog.create({
      record_type: "System",
      record_id: target.id,
      record_name: target.full_name || target.email,
      field: data.field,
      old_value: oldValue || "(none)",
      new_value: data.value || "(none)",
      changed_by_email: context.user.email,
      changed_by_name: context.user.full_name,
      changed_at: new Date().toISOString(),
    });
    return { before, after };
  });