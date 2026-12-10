// Online-only table pieces. GameTable loads this module lazily so /practice never pulls Firebase.
import type { ComponentProps } from 'react';
import { useIsDesktop } from '@/lib/hooks/useMediaQuery';
import { LeaveRoomButton } from '@/components/lobby/LeaveRoomButton';
import { ConnectionBanner } from './ConnectionBanner';
import { SidePanel } from './SidePanel';
import { MobileSheet } from './MobileSheet';

type ChatProps = Omit<ComponentProps<typeof SidePanel>, 'visible' | 'onUnreadChange' | 'className'>;

export function OnlineChat(props: ChatProps) {
  const isDesktop = useIsDesktop();
  return isDesktop ? <SidePanel {...props} /> : <MobileSheet {...props} />;
}

export { LeaveRoomButton, ConnectionBanner };
