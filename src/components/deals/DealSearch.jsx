import { Search, X } from "lucide-react";

export default function DealSearch({ q, onSearch }) {
  const submit = (e) => {
    e.preventDefault();
    const v = new FormData(e.currentTarget).get("q")?.toString().trim();
    onSearch(v || undefined);
  };
  return (
    <form onSubmit={submit} className="flex w-full items-center gap-2 rounded-md border border-input bg-card px-3 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 sm:w-72">
      <Search className="h-4 w-4 text-muted-foreground" />
      <input key={q} name="q" defaultValue={q ?? ""} placeholder="Search deals or companies" aria-label="Search deals by deal or company name" className="h-10 flex-1 bg-transparent text-base outline-none md:text-sm" />
      {q && (
        <button type="button" onClick={() => onSearch(undefined)} aria-label="Clear search" className="rounded p-1 text-muted-foreground hover:text-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </form>
  );
}