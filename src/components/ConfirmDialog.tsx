import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface ConfirmDialogProps {
  title: string;
  note: string;
  /** Blocks closing while the action runs. */
  busy: boolean;
  onClose: () => void;
  /** The buttons, most likely choice first. */
  children: ReactNode;
}

/** "Are you sure?" outside the game table. It may open over another dialog. */
export function ConfirmDialog({ title, note, busy, onClose, children }: ConfirmDialogProps) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent dimBehind showCloseButton={false} className="p-6 text-center">
        <DialogHeader>
          <DialogTitle className="text-xl font-black">{title}</DialogTitle>
          <DialogDescription>{note}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
