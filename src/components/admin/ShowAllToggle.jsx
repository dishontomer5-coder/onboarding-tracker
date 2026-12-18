import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ShowAllToggle({ expanded, onToggle }) {
  return (
    <div className="border-t border-border px-2 py-1.5">
      <Button variant="ghost" size="sm" onClick={onToggle} aria-expanded={expanded}>
        {expanded ? <ChevronUp /> : <ChevronDown />}
        {expanded ? "Show less" : "Show all"}
      </Button>
    </div>
  );
}