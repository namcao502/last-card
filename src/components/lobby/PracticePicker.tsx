import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/context';
import {
  BOT_COUNTS, BOT_SPEEDS, DEFAULT_BOTS, parseBots, parseSpeed, type BotSpeed,
} from '@/lib/practice/bot-speed';

const BOTS_KEY = 'lc-practice-bots';
const SPEED_KEY = 'lc-practice-speed';

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage blocked (private mode): the choice just is not remembered.
  }
}

interface PracticePickerProps { onStart: (bots: number, speed: BotSpeed) => void }

/** Bot count + bot speed picker, shared by the home popup and the bare /practice page. */
export function PracticePicker({ onStart }: PracticePickerProps) {
  const t = useT();
  const [bots, setBots] = useState<number>(() => parseBots(readStored(BOTS_KEY)) ?? DEFAULT_BOTS);
  const [speed, setSpeed] = useState<BotSpeed>(() => parseSpeed(readStored(SPEED_KEY)));
  const speedLabels: Record<BotSpeed, string> = { slow: t.practice.speedSlow, normal: t.practice.speedNormal, fast: t.practice.speedFast };

  const start = () => {
    writeStored(BOTS_KEY, String(bots));
    writeStored(SPEED_KEY, speed);
    onStart(bots, speed);
  };

  return (
    <div className="space-y-5 py-2 text-center">
      <div className="space-y-2">
        <p className="text-sm font-semibold text-muted-foreground">{t.practice.botCountLabel}</p>
        <div role="group" aria-label={t.practice.botCountLabel} className="flex justify-center gap-2">
          {BOT_COUNTS.map((n) => (
            <Button key={n} variant={n === bots ? 'default' : 'outline'} aria-pressed={n === bots} onClick={() => setBots(n)}>
              {n}
            </Button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold text-muted-foreground">{t.practice.speedLabel}</p>
        <div role="group" aria-label={t.practice.speedLabel} className="flex justify-center gap-2">
          {BOT_SPEEDS.map((s) => (
            <Button key={s} variant={s === speed ? 'default' : 'outline'} aria-pressed={s === speed} onClick={() => setSpeed(s)}>
              {speedLabels[s]}
            </Button>
          ))}
        </div>
      </div>
      <Button size="lg" className="w-full" onClick={start}>{t.practice.start}</Button>
    </div>
  );
}

export function practiceUrl(bots: number, speed: BotSpeed): string {
  return `/practice?bots=${bots}&speed=${speed}`;
}
