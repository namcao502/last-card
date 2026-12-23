import { useNavigate, useSearchParams } from 'react-router';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useT } from '@/lib/i18n/context';
import { PracticePicker, practiceUrl } from './PracticePicker';

/** "Play vs bots" popup, opened by `/?practice`; Start navigates to the game route. */
export function PracticeDialog() {
  const t = useT();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  return (
    <Dialog open={params.has('practice')} onOpenChange={(open) => { if (!open) navigate('/', { replace: true }); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black">{t.practice.title}</DialogTitle>
        </DialogHeader>
        <PracticePicker onStart={(bots, speed, colors) => navigate(practiceUrl(bots, speed, colors))} />
      </DialogContent>
    </Dialog>
  );
}
