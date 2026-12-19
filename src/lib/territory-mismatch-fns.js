import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { assertAdmin } from "@/lib/adminGuard.server";
import { normEmail, text } from "@/lib/syncUtils.server";

const ROLES = [["ae_email", "AE"], ["se_email", "SE"], ["csm_email", "CSM"]];
const ACCOUNT_FIELDS = ["id", "account_name", "territory", ...ROLES.map(([field]) => field)];
const PAGE_SIZE = 100;
const territoryKey = (value) => text(value)?.toLowerCase();

async function ownerTerritories(User) {
  const owners = new Map();
  const limit = 500;
  for (let skip = 0; ; skip += limit) {
    const page = await User.list("id", limit, skip);
    for (const user of page) {
      const email = normEmail(user.email);
      const territory = text(user.territory);
      if (email && territory) owners.set(email, { name: text(user.full_name) ?? email, territory });
    }
    if (page.length < limit) return owners;
  }
}

export const listTerritoryMismatches = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ cursor: z.string().max(4096).nullable() }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.user);
    const { Account, User } = context.getBase44().entities;
    const owners = await ownerTerritories(User);
    if (!owners.size) return { items: [], nextCursor: null };

    let cursor = data.cursor;
    do {
      const page = await Account.list(cursor ? { cursor, limit: PAGE_SIZE } : {
        sort: "account_name", limit: PAGE_SIZE, fields: ACCOUNT_FIELDS,
      });
      const items = page.items.flatMap((account) => {
        const territory = territoryKey(account.territory);
        if (!territory) return [];
        const mismatches = ROLES.flatMap(([field, role]) => {
          const owner = owners.get(normEmail(account[field]));
          return owner && territoryKey(owner.territory) !== territory ? [{ role, ...owner }] : [];
        });
        return mismatches.length ? [{ id: account.id, account_name: account.account_name, territory: account.territory, mismatches }] : [];
      });
      cursor = page.has_more ? page.next_cursor : null;
      if (items.length) return { items, nextCursor: cursor };
    } while (cursor);
    return { items: [], nextCursor: null };
  });