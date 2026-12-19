import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { EmptyRow, ErrorState } from "@/components/ui-kit/Panel";
import DealTile from "@/components/deals/DealTile";

import usePhonePreview from '@/hooks/usePhonePreview';

const GRID = "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";

export default function DealGrid({ query, filtered, onOpen }) {
  const deals = query.data?.pages.flatMap((p) => p.items) ?? [];
  const {visible, more} = usePhonePreview(deals);
  if (query.isPending) {
    return <div className={GRID}>{Array.from({ length: 6 }).map((_, i) => <div key={i} className="card-surface h-48 animate-pulse bg-muted" />)}</div>;
  }
  if (query.isLoadingError) return <div className="card-surface"><ErrorState title="Couldn't load deals" onRetry={() => query.refetch()} /></div>;
  if (deals.length === 0) {
    return (
      <div className="card-surface">
        <EmptyRow>
          {filtered ? <>No deals match these filters. <Link to="/deals" className="font-medium text-primary hover:underline">Show all deals</Link></> : "No open deals right now."}
        </EmptyRow>
      </div>
    );
  }
  return (
    <TooltipProvider delayDuration={150}>
      <div className={GRID}>
        {visible.map((a) => <DealTile key={a.id} account={a} onOpen={onOpen} />)}
      </div>
      {more || (query.hasNextPage && (
        <div className="mt-4 text-center">
          <Button variant="ghost" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {query.isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        </div>
      ))}
    </TooltipProvider>
  );
}