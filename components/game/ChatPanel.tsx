import { useState } from 'react';
import { toast } from 'sonner';
import type { useChat } from '@/lib/hooks/useChat';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LIMITS } from '@/lib/constants';
import { useT } from '@/lib/i18n/context';

const EMOTES = ['😂', '😍', '😡', '😭', '👏', '🔥', '👀'];

interface ChatPanelProps {
  chat: ReturnType<typeof useChat>;   // owned by SidePanel so there is a single listener
  embedded?: boolean;                 // inside a tab: no own header, fills the parent height
}

export function ChatPanel({ chat, embedded }: ChatPanelProps) {
  const { messages, send } = chat;
  const [text, setText] = useState('');
  const t = useT();

  // A rejected write is almost always the one-per-second rate limit in the RTDB rules.
  const sendOrWarn = (kind: 'text' | 'emote', body: string): void => {
    send(kind, body).catch(() => toast.message(t.chat.tooFast));
  };
  const submit = () => { if (text.trim()) { sendOrWarn('text', text); setText(''); } };

  return (
    <div className={embedded ? 'flex h-full min-h-0 flex-col' : 'flex h-[400px] flex-col rounded-xl border bg-card'}>
      {!embedded && <div className="border-b px-4 py-3 font-bold">{t.chat.title}</div>}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto px-4 py-3">
        {messages.map((m) =>
          m.kind === 'emote' ? (
            <div key={m.id} className="text-2xl"><span className="text-xs text-muted-foreground">{m.name}: </span>{m.body}</div>
          ) : (
            <div key={m.id} className="text-sm leading-snug"><b className="text-lc-yellow">{m.name}:</b> {m.body}</div>
          ),
        )}
        {messages.length === 0 && <p className="text-sm text-muted-foreground">{t.chat.empty}</p>}
      </div>
      <div className="flex gap-1 border-t px-2 py-2">
        {EMOTES.map((e) => (
          <button key={e} className="rounded p-1 text-xl hover:bg-muted" aria-label={`send ${e}`} onClick={() => sendOrWarn('emote', e)}>{e}</button>
        ))}
      </div>
      <div className="flex gap-2 border-t p-2">
        <Input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} placeholder={t.chat.placeholder} maxLength={LIMITS.chatMax} />
        <Button size="lg" onClick={submit}>{t.chat.send}</Button>
      </div>
    </div>
  );
}
