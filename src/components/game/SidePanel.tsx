import { useEffect, useState } from 'react';
import type { LogEntry } from '@last-card/engine';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useChat } from '@/lib/hooks/useChat';
import { useBlockedUsers } from '@/lib/hooks/useBlockedUsers';
import { isBlocked } from '@/lib/chat-block';
import { useT } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';
import type { SeatRow } from '@/lib/hooks/useRoom';
import { ChatPanel } from './ChatPanel';
import { GameLog } from './GameLog';

const TAB = 'rounded-full font-semibold data-active:bg-lc-ink data-active:text-lc-ivory data-active:shadow-none hover:data-active:text-lc-ivory';

interface SidePanelProps {
  roomId: string;
  log: readonly LogEntry[];
  seats: SeatRow[];
  myId: string;
  isHost: boolean;
  /** False while the panel is hidden (closed mobile sheet): the chat tab then counts as unseen. */
  visible?: boolean;
  onUnreadChange?: (unread: number) => void;
  className?: string;
  /** Tab shown first; the mobile sheet opens on Chat because its button is a chat button. */
  defaultTab?: 'history' | 'chat';
}

/** History / Chat tabs. Owns the single chat listener and the unread count. */
export function SidePanel({ roomId, log, seats, myId, isHost, visible = true, onUnreadChange, className, defaultTab = 'history' }: SidePanelProps) {
  const t = useT();
  const chat = useChat(roomId);
  const blockedUsers = useBlockedUsers();
  const [tab, setTab] = useState<'history' | 'chat'>(defaultTab);
  const [lastSeenCount, setLastSeenCount] = useState(0);

  const chatVisible = visible && tab === 'chat';
  const total = chat.messages.filter((m) => !isBlocked(blockedUsers.blocked, m.uid)).length;
  // Adjusting state during render: everything is read while the chat is on screen.
  if (chatVisible && lastSeenCount !== total) setLastSeenCount(total);
  const unread = Math.max(0, total - lastSeenCount);

  useEffect(() => { onUnreadChange?.(unread); }, [unread, onUnreadChange]);

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => setTab(v === 'chat' ? 'chat' : 'history')}
      className={cn('rounded-xl p-2', className)}
    >
      <TabsList className="w-full gap-1 bg-transparent">
        <TabsTrigger value="history" className={TAB}>{t.game.tabHistory}</TabsTrigger>
        <TabsTrigger value="chat" className={TAB}>
          {t.game.tabChat}
          {unread > 0 && <span aria-hidden className="h-2 w-2 rounded-full bg-lc-red" data-testid="chat-unread-dot" />}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="history" keepMounted className="min-h-0">
        <GameLog log={log} seats={seats} embedded />
      </TabsContent>
      <TabsContent value="chat" keepMounted className="min-h-0">
        <ChatPanel chat={chat} blockedUsers={blockedUsers} myId={myId} isHost={isHost} embedded />
      </TabsContent>
    </Tabs>
  );
}
