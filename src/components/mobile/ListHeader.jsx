import { useState } from 'react';
import { ArrowDownUp, Check, Search, X } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';

export default function ListHeader({title, summary, extra, query, onSearch, filters, active, onFilter, children, sorts, sort, onSort}) {
  const [search, setSearch] = useState(!!query);
  const [sorting, setSorting] = useState(false);
  const icon = 'grid size-11 place-items-center rounded-full text-foreground active:bg-muted';
  return <header className="px-4 pb-2 pt-3">
    <div className="flex items-center">
      <h1 className="mr-auto text-2xl font-semibold tracking-tight">{title}</h1>
      <button className={icon} aria-label={`Search ${title}`} aria-expanded={search} onClick={() => {if(search) onSearch(''); setSearch(!search)}}>{search ? <X size={20}/> : <Search size={20}/>}</button>
      <button className={icon} aria-label={`Sort ${title}`} onClick={() => setSorting(true)}><ArrowDownUp size={19}/></button>
      {extra}
    </div>
    <div className="min-h-6 text-sm text-muted-foreground [&_strong]:mr-1 [&_strong]:text-base [&_strong]:font-bold [&_strong]:text-foreground">{summary}</div>
    {search && <form className="mt-2" onSubmit={e => {e.preventDefault(); onSearch(e.currentTarget.elements.term.value.trim())}}>
      <input type="search" name="term" autoFocus defaultValue={query} onChange={e => {if(!e.target.value) onSearch('')}} placeholder={`Search ${title.toLowerCase()}`} aria-label={`Search ${title.toLowerCase()}`} className="w-full rounded-lg border bg-background px-3"/>
    </form>}
    <div className="-mx-4 mt-2 flex flex-nowrap items-center gap-1.5 overflow-x-auto whitespace-nowrap px-4 [scrollbar-width:none] [&_select]:appearance-none [&_select]:border-transparent [&_select]:bg-muted [&_select]:text-[13px] [&_select]:font-medium [&_select]:[field-sizing:content] [&_select]:[background-clip:padding-box] [&_select]:border-y-[6px]" role="group" aria-label={`Filter ${title}`}>
      {filters.map(([key,label]) => <button key={key} aria-pressed={active === key} onClick={() => onFilter(key)} className="shrink-0 text-[13px] font-medium"><span className={`block rounded-full border px-3 py-1 ${active === key ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground'}`}>{label}</span></button>)}
      {children}
    </div>
    <Sheet open={sorting} onOpenChange={setSorting}><SheetContent side="bottom" aria-describedby={undefined} className="rounded-t-2xl bg-card px-5 pb-8">
      <SheetTitle className="mb-3">Sort {title.toLowerCase()}</SheetTitle>
      {sorts.map(([key,label]) => <button key={key} className="flex w-full items-center justify-between border-t py-3 text-sm" aria-pressed={key===sort} onClick={() => {onSort(key); setSorting(false)}}>{label}{key===sort && <Check size={18} className="text-primary"/>}</button>)}
    </SheetContent></Sheet>
  </header>;
}