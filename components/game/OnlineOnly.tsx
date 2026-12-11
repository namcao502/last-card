// Online-only table pieces. GameTable loads this module lazily so /practice never pulls Firebase.
import type { ComponentProps } from 'react';
import { LeaveRoomButton } from '@/components/lobby/LeaveRoomButton';
import { ConnectionBanner } from './ConnectionBanner';
import { SidePanel } from './SidePanel';

type DrawerProps = Omit<ComponentProps<typeof SidePanel>, 'visible' | 'onUnreadChange' | 'className' | 'defaultTab'> & {
  open: boolean;
  onUnreadChange: (unread: number) => void;
};

/** Chat/history panel filling the table drawer; stays mounted while closed so unread keeps counting. */
export function OnlineDrawer({ open, onUnreadChange, ...props }: DrawerProps) {
  return <SidePanel {...props} visible={open} onUnreadChange={onUnreadChange} className="h-full" defaultTab="chat" />;
}

export { LeaveRoomButton, ConnectionBanner };
