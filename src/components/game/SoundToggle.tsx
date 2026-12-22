import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isSoundOn, setSoundOn } from '@/lib/sound';
import { queueProfileSave } from '@/lib/profile-autosave';
import { useT } from '@/lib/i18n/context';

/** Speaker button: toggles the synthesized game sounds, persisted in localStorage. */
export function SoundToggle() {
  const t = useT();
  const [on, setOn] = useState(isSoundOn);
  const toggle = () => { setSoundOn(!on); setOn(!on); queueProfileSave(); };
  return (
    <Button variant="ghost" size="sm" aria-label={on ? t.game.soundOff : t.game.soundOn} onClick={toggle}>
      {on ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
    </Button>
  );
}
