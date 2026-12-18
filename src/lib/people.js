import { teamContext } from "@/lib/constants";

export { teamContext };

// Client-side only: everything here works from data the signed-in user can already read.

const localPart = (email) => (email ?? "").split("@")[0];

// "jane.doe@x.com" -> "Jane Doe"; keeps a +tag so test users stay distinct ("tomerdi+csm1" -> "Tomerdi+csm1").
function nameFromEmail(email) {
  const local = localPart(email);
  if (!local) return "";
  const [base, tag] = local.split("+");
  const words = base.split(/[._-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1));
  return words.join(" ") + (tag ? `+${tag}` : "");
}

export function displayName(user) {
  return user?.full_name?.trim() || nameFromEmail(user?.email) || "Signed-in user";
}

export function initials(user) {
  const name = user?.full_name?.trim();
  if (name) {
    const parts = name.split(/\s+/);
    return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
  }
  return (localPart(user?.email)[0] ?? "?").toUpperCase();
}

export function roleLabel(user) {
  if (user?.role === "admin") return "Admin";
  if (user?.role === "lead") return "Team lead";
  if (user?.role === "executive") return "Executive";
  return "Member";
}

// How to show a person in a list: "You" for the signed-in user, otherwise a name derived from the email.
export function personLabel(email, me) {
  if (!email) return "Unassigned";
  if (me?.email && email.toLowerCase() === me.email.toLowerCase()) return "You";
  return nameFromEmail(email);
}