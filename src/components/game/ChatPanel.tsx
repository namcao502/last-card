import { useState } from 'react';
import { toast } from 'sonner';
import type { ChatMsg, useChat } from '@/lib/hooks/useChat';
import type { useBlockedUsers } from '@/lib/hooks/useBlockedUsers';
import { isBlocked } from '@/lib/chat-block';
import { ChatMessageMenu } from './ChatMessageMenu';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LIMITS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { panelButton } from './table/buttons';
import { useT } from '@/lib/i18n/context';

const EMOTES = ['😂', '😍', '😡', '😭', '👏', '🔥', '👀'];

interface ChatPanelProps {
  chat: ReturnType<typeof useChat>;   // owned by SidePanel so there is a single listener
  blockedUsers: ReturnType<typeof useBlockedUsers>;
  myId: string;
  isHost: boolean;
  embedded?: boolean;                 // inside a tab: no own header, fills the parent height
}

export function ChatPanel({ chat, blockedUsers, myId, isHost, embedded }: ChatPanelProps) {
  const { messages, send, report, mutedUids, setMuted } = chat;
  const { blocked, block, unblock } = blockedUsers;
  const iAmMuted = mutedUids.has(myId);
  const [text, setText] = useState('');
  const t = useT();

  // A rejected write is almost always the one-per-second rate limit enforced by the Worker.
  const sendOrWarn = (kind: 'text' | 'emote', body: string): void => {
    send(kind, body).catch(() => toast.message(t.chat.tooFast));
  };
  // A repeat report is rejected by the rules (PERMISSION_DENIED): to the user it is still reported.
  const reportMsg = (m: ChatMsg): void => {
    report(m).then(
      () => toast.success(t.chat.reported),
      (e: unknown) => {
        if ((e as { code?: string })?.code === 'PERMISSION_DENIED') toast.success(t.chat.reported);
        else toast.error(t.chat.reportError);
      },
    );
  };
  const toggleMute = (uid: string): void => {
    setMuted(uid, !mutedUids.has(uid)).catch(() => toast.error(t.chat.muteError));
  };
  const menuFor = (m: ChatMsg) => m.uid === myId ? null : (
    <ChatMessageMenu
      isMuted={mutedUids.has(m.uid)}
      onBlock={() => block({ uid: m.uid, name: m.name })}
      onReport={() => reportMsg(m)}
      onToggleMute={isHost ? () => toggleMute(m.uid) : undefined}
    />
  );
  const submit = () => { if (text.trim()) { sendOrWarn('text', text); setText(''); } };

  return (
    <div className={embedded ? 'flex h-full min-h-0 flex-col' : 'flex h-[400px] flex-col rounded-xl border bg-card'}>
      {!embedded && <div className="border-b px-4 py-3 font-bold">{t.chat.title}</div>}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto px-4 py-3">
        {messages.map((m) =>
          isBlocked(blocked, m.uid) ? (
            <div key={m.id} className="flex items-center gap-2 text-xs italic text-muted-foreground/70">
              <span>{t.chat.hidden}</span>
              <Button type="button" variant="outline" size="xs" className="not-italic" onClick={() => unblock(m.uid)}>{t.chat.unblock}</Button>
            </div>
          ) : m.kind === 'emote' ? (
            <div key={m.id} className="text-2xl"><span className="text-xs text-muted-foreground">{m.name}: </span>{m.body}{menuFor(m)}</div>
          ) : (
            <div key={m.id} className="text-sm leading-snug"><b className="text-[#8a5a10]">{m.name}:</b> {m.body} {menuFor(m)}</div>
          ),
        )}
        {messages.length === 0 && <p className="text-sm text-muted-foreground">{t.chat.empty}</p>}
      </div>
      {iAmMuted && <p className="border-t px-3 py-2 text-xs text-muted-foreground">{t.chat.mutedNotice}</p>}
      <div className="flex gap-1 border-t px-2 py-2">
        {EMOTES.map((e) => (
          <button key={e} className="rounded p-1 text-xl hover:bg-muted disabled:pointer-events-none disabled:opacity-40" aria-label={`${t.chat.send} ${e}`} disabled={iAmMuted} onClick={() => sendOrWarn('emote', e)}>{e}</button>
        ))}
      </div>
      <div className="flex gap-2 border-t p-2">
        <Input className="h-11 rounded-full bg-white px-4" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} placeholder={t.chat.placeholder} maxLength={LIMITS.chatMax} disabled={iAmMuted} />
        <button type="button" className={cn(panelButton, 'shrink-0')} onClick={submit} disabled={iAmMuted}>{t.chat.send}</button>
      </div>
    </div>
  );
}
