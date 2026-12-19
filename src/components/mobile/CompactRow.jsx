const colors = {green:'bg-success', red:'bg-danger', amber:'bg-warning', blue:'bg-primary', gray:'bg-neutral'};
export default function CompactRow({name, detail, status, tone, onOpen, bar, children}) {
  return <li className="relative flex items-center border-b bg-card">
    {bar && <span className={`absolute inset-y-0 left-0 w-[3px] ${colors[bar]}`}/>}
    {children}
    <button type="button" className={`flex min-h-[62px] min-w-0 flex-1 items-start gap-3 py-3 pr-5 text-left active:bg-muted ${children ? 'pl-0' : 'pl-4'}`} onClick={onOpen}>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold leading-5">{name}</span>
        {detail && !/^[-–—\s]+$/.test(detail) && <span className="mt-0.5 block truncate text-[13px] leading-[18px] text-muted-foreground">{detail}</span>}
      </span>
      <span className={`mt-1.5 size-2 shrink-0 rounded-full ${colors[tone] ?? colors.gray}`}><span className="sr-only">{status}</span></span>
    </button>
  </li>;
}