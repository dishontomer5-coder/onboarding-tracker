import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { addContactAction, updateContactAction } from "@/lib/contactActions.server";

const name = z.string().trim().max(100);
const email = z.string().trim().toLowerCase().email().max(200);
const phone = z.string().trim().max(40).regex(/^[0-9+().\-\s]*$/, "Phone can only contain digits, spaces and + ( ) . -");

export const addContact = createServerFn({ method: "POST" })
  .validator(z.object({
    account_id: z.string().max(64),
    first_name: name.min(1),
    last_name: name.optional(),
    email: email.optional(),
    job_title: z.string().trim().max(120).optional(),
    phone: phone.optional(),
  }))
  .handler(({ data, context }) => addContactAction(context.getBase44(), data));

export const updateContact = createServerFn({ method: "POST" })
  .validator(z.object({
    id: z.string().max(64),
    job_title: z.string().trim().max(120).optional(),
    phone: phone.optional(),
    email: email.optional(),
  }))
  .handler(({ data, context }) => updateContactAction(context.getBase44(), data));
