import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { LIMITS } from '@/lib/constants';
import { useT } from '@/lib/i18n/context';

/** Hero shortcut: type the 4-character room code, then open the join dialog with it filled in. */
export function JoinCodeForm() {
  const t = useT();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const ready = code.length === LIMITS.roomCodeLength;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready) navigate(`/?join&code=${code}`);
  };

  return (
    <form onSubmit={submit} className="mt-5 flex items-center gap-2.5 text-sm text-muted-foreground">
      <label htmlFor="hero-join-code">{t.hero.haveCode}</label>
      <input
        id="hero-join-code"
        aria-label={t.hero.codeLabel}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, LIMITS.roomCodeLength))}
        placeholder={t.hero.codePlaceholder}
        maxLength={LIMITS.roomCodeLength}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        className="h-9 w-24 rounded-lg border border-border bg-card text-center text-[15px] font-semibold uppercase tracking-[0.25em] text-foreground outline-none placeholder:text-muted-foreground/60 focus-visible:ring-2 focus-visible:ring-primary"
      />
      <Button type="submit" variant="outline" disabled={!ready} className="h-9 px-3.5 text-sm">{t.hero.join}</Button>
    </form>
  );
}
