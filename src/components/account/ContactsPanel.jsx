import usePhonePreview from '@/hooks/usePhonePreview';
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Loader2, Pencil, Phone, Plus, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, ErrorState, LoadingRows } from "@/components/ui-kit/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import useAccountAction from "@/hooks/useAccountAction";
import { addContact, updateContact } from "@/lib/contact-fns";

const fullName = (c) => [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email || "Unnamed contact";
const clean = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));

function CopyEmail({ email }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      toast.error("Couldn't copy");
    }
  };
  return (
    <button type="button" onClick={copy} className="inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground hover:text-foreground" title="Copy email">
      <span className="truncate">{email}</span>
      {done ? <Check className="h-3 w-3 shrink-0 text-success" /> : <Copy className="h-3 w-3 shrink-0" />}
    </button>
  );
}

function EditContact({ contact, onDone }) {
  const save = useAccountAction(updateContact, "Contact updated in HubSpot");
  const [form, setForm] = useState({ job_title: contact.job_title ?? "", phone: contact.phone ?? "" });
  const submit = (e) => {
    e.preventDefault();
    save.mutate({ id: contact.id, job_title: form.job_title.trim(), phone: form.phone.trim() }, { onSuccess: (res) => !res?.error && onDone() });
  };
  return (
    <form onSubmit={submit} className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
      <Input value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} placeholder="Job title" aria-label="Job title" className="h-8 text-sm" maxLength={120} disabled={save.isPending} />
      <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" aria-label="Phone" className="h-8 text-sm" maxLength={40} disabled={save.isPending} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" className="h-8" disabled={save.isPending}>{save.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}</Button>
        <Button type="button" size="sm" variant="ghost" className="h-8" onClick={onDone} disabled={save.isPending} aria-label="Cancel"><X className="h-3.5 w-3.5" /></Button>
      </div>
    </form>
  );
}

function AddContactForm({ account, onDone }) {
  const add = useAccountAction(addContact, "Contact added in HubSpot");
  const [form, setForm] = useState({ first_name: "", last_name: "", job_title: "", email: "", phone: "" });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    add.mutate({ account_id: account.id, ...clean(form) }, { onSuccess: (res) => !res?.error && onDone() });
  };
  return (
    <form onSubmit={submit} className="space-y-2 border-t border-border p-4">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input value={form.first_name} onChange={set("first_name")} placeholder="First name" aria-label="First name" className="h-8 text-sm" maxLength={100} required disabled={add.isPending} />
        <Input value={form.last_name} onChange={set("last_name")} placeholder="Last name" aria-label="Last name" className="h-8 text-sm" maxLength={100} disabled={add.isPending} />
        <Input value={form.job_title} onChange={set("job_title")} placeholder="Job title" aria-label="Job title" className="h-8 text-sm sm:col-span-2" maxLength={120} disabled={add.isPending} />
        <Input type="email" value={form.email} onChange={set("email")} placeholder="Email" aria-label="Email" className="h-8 text-sm" maxLength={200} disabled={add.isPending} />
        <Input value={form.phone} onChange={set("phone")} placeholder="Phone" aria-label="Phone" className="h-8 text-sm" maxLength={40} disabled={add.isPending} />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={add.isPending || !form.first_name.trim()}>
          {add.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
          {add.isPending ? "Saving…" : "Save to HubSpot"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone} disabled={add.isPending}>Cancel</Button>
      </div>
    </form>
  );
}

// People at the customer, from HubSpot. Email is copy-only on purpose: the app never sends to contacts.
export default function ContactsPanel({ account, editable }) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const { data, isPending, isLoadingError, refetch } = useQuery({
    queryKey: ["contacts", account.id],
    queryFn: () => base44.entities.Contact.filter({ account_id: account.id, is_archived: { $ne: true } }, { sort: "first_name", limit: 50 }),
  });
  const contacts = data?.items ?? [];
  const { visible, more } = usePhonePreview(contacts, account.id);
  const canAdd = editable && !!account.hubspot_record_id && account.in_hubspot !== false;

  return (
    <Panel
      title="Contacts"
      subtitle={isPending ? "From HubSpot" : `${contacts.length} at ${account.account_name}`}
      action={canAdd && !adding && (
        <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => setAdding(true)}>
          <Plus className="mr-1 h-3.5 w-3.5" /> Add
        </Button>
      )}
    >
      {isPending ? <LoadingRows rows={2} /> : isLoadingError ? <ErrorState title="Couldn't load contacts" onRetry={() => refetch()} /> : contacts.length === 0 ? (
        <EmptyRow>No contacts in HubSpot yet.</EmptyRow>
      ) : (
        <ul className="divide-y divide-border">
          {visible.map((c) => (
            <li key={c.id} className="px-4 py-3">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><UserRound className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{fullName(c)}</p>
                  <p className="truncate text-xs text-muted-foreground">{c.job_title || "No title"}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    {c.email && <CopyEmail email={c.email} />}
                    {c.phone && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Phone className="h-3 w-3" />{c.phone}</span>}
                  </div>
                </div>
                {editable && editing !== c.id && (
                  <button type="button" onClick={() => setEditing(c.id)} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Edit ${fullName(c)}`}>
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {editing === c.id && <EditContact contact={c} onDone={() => setEditing(null)} />}
            </li>
          ))}
        </ul>
      )}
      {more}
      {adding && <AddContactForm account={account} onDone={() => setAdding(false)} />}
    </Panel>
  );
}