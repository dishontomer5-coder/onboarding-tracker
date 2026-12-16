import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";

// The plain WhatsApp chat link for the agent (wa.me/<number>, no activation message).
// The Base44 connect URL redirects to wa.me/<number>?text=<activation code>; we read
// that redirect on the server (the caller's token never reaches the browser twice)
// and keep only the number. The number is the same for every user, so it is cached.
let cached = null;

function numberFrom(location) {
  const u = new URL(location);
  const fromPath = u.hostname.endsWith("wa.me") ? u.pathname.replace(/\D/g, "") : "";
  const fromParam = (u.searchParams.get("phone") || "").replace(/\D/g, "");
  return fromPath || fromParam || null;
}

export const getWhatsAppChatLink = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (cached) return { url: cached };
    let url = context.getBase44().agents.getWhatsAppConnectURL("onboarding_assistant");
    for (let hop = 0; hop < 4; hop++) {
      const res = await fetch(url, { redirect: "manual" });
      const location = res.headers.get("location");
      if (!location) break;
      const next = new URL(location, url).toString();
      const number = numberFrom(next);
      if (number) {
        cached = `https://wa.me/${number}`;
        return { url: cached };
      }
      url = next;
    }
    return { url: null };
  });
