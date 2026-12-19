import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";

// count (optional): the live total, shown as "Show all 11".
export default function ShowAllToggle({ expanded, onToggle, count }) {
  return (
    <div className="border-t border-border px-2 py-1.5">
      <Button variant="ghost" size="sm" onClick={onToggle} aria-expanded={expanded}>
        {expanded ? <ChevronUp /> : <ChevronDown />}
        {expanded ? "Show less" : count ? `Show all ${count}` : "Show all"}
      </Button>
    </div>
  );
}