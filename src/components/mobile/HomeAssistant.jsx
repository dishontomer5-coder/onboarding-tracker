import { ArrowUpRight, Sparkles } from 'lucide-react';
import { useAssistant } from '@/lib/AssistantContext';

const questions = ['What changed this week?', 'Which deals are at risk?', 'How is onboarding going?'];

export default function HomeAssistant({onAsk}) {
  const {ask,sending} = useAssistant();
  return <section aria-label="Raider" className="overflow-hidden rounded-xl border border-ai/20 bg-ai-soft">
    <button onClick={onAsk} className="flex h-14 w-full items-center justify-center gap-2 bg-ai text-lg font-semibold text-ai-foreground active:opacity-90"><Sparkles size={22}/>Raider</button>
    <div className="divide-y divide-ai/10 px-4">
      {questions.map(question => <button key={question} disabled={sending} onClick={()=>ask(question)} className="flex w-full items-center justify-between gap-2 text-left text-sm font-medium disabled:opacity-50">
        {question}<ArrowUpRight size={17} className="text-ai"/>
      </button>)}
    </div>
  </section>;
}