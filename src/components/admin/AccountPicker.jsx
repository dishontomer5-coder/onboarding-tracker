import { useState } from "react";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

// Searchable account list for linking an ERP row by hand.
export default function AccountPicker({ accounts, onPick, disabled }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" disabled={disabled}><Link2 className="h-4 w-4" /> Link to account</Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <Command>
          <CommandInput placeholder="Search accounts…" />
          <CommandList>
            <CommandEmpty>No account found.</CommandEmpty>
            {accounts.map((a) => (
              <CommandItem key={a.id} value={`${a.account_name} ${a.domain ?? ""} ${a.id}`} onSelect={() => { setOpen(false); onPick(a.id); }}>
                <span className="truncate">{a.account_name}</span>
                {a.domain && <span className="ml-auto truncate pl-2 text-xs text-muted-foreground">{a.domain}</span>}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}