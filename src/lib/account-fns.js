import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createAccountAction, newDealStages } from "@/lib/accountCreate.server";

const email = z.string().trim().toLowerCase().email().max(200);
const optEmail = z.union([email, z.literal("")]).optional();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const getNewDealStages = createServerFn({ method: "GET" }).handler(({ context }) => newDealStages(context.getBase44()));

export const createAccount = createServerFn({ method: "POST" })
  .validator(z.object({
    name: z.string().trim().min(2).max(120),
    domain: z.string().trim().min(3).max(120).regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, "Enter a domain like acme.com"),
    csm_email: optEmail,
    ae_email: optEmail,
    se_email: optEmail,
    territory: z.enum(["East", "West", ""]).optional(),
    customer_status: z.string().trim().max(60).optional(),
    deal: z.object({ amount: z.number().positive().max(100_000_000), stage_id: z.string().trim().min(1).max(60), close_date: date }).optional(),
    start_rollout: z.boolean().optional(),
  }))
  .handler(({ data, context }) => createAccountAction(context.getBase44(), data));