import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { toast } from 'sonner';

export default function DictateButton({setText,inputRef,disabled}) {
  const active = useRef(null);
  const [listening,setListening] = useState(false);
  useEffect(()=>()=>{
    const speech = active.current;
    active.current = null;
    speech?.abort();
  },[]);
  const [supported,setSupported] = useState(false);
  useEffect(()=>setSupported(!!(window.SpeechRecognition || window.webkitSpeechRecognition)),[]);
  if (!supported) return null;
  function toggle() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(active.current) return active.current.stop();
    const speech = new Recognition();
    speech.lang = 'en-US';
    speech.onresult = event => {
      if(active.current!==speech) return;
      const transcript = event.results[0][0].transcript.trim();
      setText(previous=>[previous.trim(),transcript].filter(Boolean).join(' '));
      inputRef.current?.focus();
    };
    speech.onerror = event => {
      if(active.current===speech) toast.error(event.error==='not-allowed'?'Allow microphone access or type your update.':'Couldn’t hear that. Try again or type your update.');
    };
    speech.onend = ()=>{if(active.current===speech){active.current=null;setListening(false)}};
    active.current=speech;
    speech.start();
    setListening(true);
  }
  return <button type="button" onClick={toggle} disabled={disabled && !listening} aria-label={listening?'Stop dictation':'Dictate update'} aria-pressed={listening} className={`grid size-11 shrink-0 place-items-center rounded-md ${listening?'bg-danger text-destructive-foreground':'bg-ai-soft text-ai'}`}>
    {listening?<Square size={17} fill="currentColor"/>:<Mic size={20}/>}
  </button>;
}