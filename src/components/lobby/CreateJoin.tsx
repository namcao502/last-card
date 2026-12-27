import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { DEFAULT_CONFIG, type RuleConfig } from '@last-card/engine';
import { useAuth } from '@/lib/auth-context';
import { callCreateRoom, callJoinRoom } from '@/lib/realtime/actions';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DeckConfig } from './DeckConfig';
import { LIMITS } from '@/lib/constants';
import { useT } from '@/lib/i18n/context';
import type { Dict } from '@/lib/i18n';

function errMsg(e: unknown, t: Dict): string {
  const err = e as { code?: string; message?: string };
  const code = err?.code ?? '';
  // Surface the real error for debugging; the UI still shows a friendly message.
  console.error('Room action failed:', code, err?.message, e);
  if (code.includes('unauthenticated')) return t.errors.signInRequired;
  if (code.includes('permission-denied')) return t.errors.googleRequired;
  if (code.includes('not-found')) return t.errors.roomNotFound;
  if (code.includes('failed-precondition')) return t.errors.alreadyStarted;
  if (code.includes('resource-exhausted')) return t.errors.roomFull;
  if (code.includes('internal') || code.includes('unavailable')) return t.errors.serverUnreachable;
  return t.errors.generic;
}

export function CreateJoin({ mode, embedded = false }: { mode: 'create' | 'join'; embedded?: boolean }) {
  const navigate = useNavigate();
  const t = useT();
  const { nickname, setNickname, ready } = useAuth();
  const [config, setConfig] = useState<RuleConfig>(DEFAULT_CONFIG);
  const [searchParams] = useSearchParams();
  const [code, setCode] = useState(() => (searchParams.get('code') ?? '').toUpperCase().slice(0, LIMITS.roomCodeLength));
  const [isPublic, setIsPublic] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const create = async () => {
    setBusy(true); setError('');
    try {
      const roomCode = await callCreateRoom({ name: nickname || t.createJoin.nicknamePlaceholder, config, isPublic });
      navigate(`/?room=${roomCode}`);
    } catch (e) { setError(errMsg(e, t)); setBusy(false); }
  };
  const join = async (role: 'player' | 'audience') => {
    setBusy(true); setError('');
    try {
      const roomCode = code.trim().toUpperCase();
      await callJoinRoom({ code: roomCode, name: nickname || t.createJoin.nicknamePlaceholder, role });
      navigate(`/?room=${roomCode}`);
    } catch (e) { setError(errMsg(e, t)); setBusy(false); }
  };

  const codeReady = code.trim().length >= LIMITS.roomCodeLength;

  return (
    <div className={embedded ? 'space-y-4' : 'mx-auto w-full max-w-2xl space-y-6 px-6 py-10'}>
      {!embedded && <h1 className="text-2xl font-black">{mode === 'join' ? t.createJoin.joinTitle : t.createJoin.createTitle}</h1>}
      <div className="space-y-2">
        <Label htmlFor="nick">{t.createJoin.nicknameLabel}</Label>
        <Input id="nick" value={nickname} onChange={(e) => setNickname(e.target.value.slice(0, LIMITS.nicknameMax))} placeholder={t.createJoin.nicknamePlaceholder} maxLength={LIMITS.nicknameMax} />
      </div>
      {mode === 'join' ? (
        <div className="space-y-3">
          <Label htmlFor="code">{t.createJoin.roomCodeLabel}</Label>
          <Input id="code" value={code} onChange={(e) => { setError(''); setCode(e.target.value.toUpperCase().slice(0, LIMITS.roomCodeLength)); }} placeholder="ABCD" className="uppercase tracking-widest" />
          {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
          <div className="flex flex-col gap-2">
            <Button size="lg" disabled={busy || !ready || !codeReady} onClick={() => join('player')} className="w-full">{t.createJoin.joinAsPlayer}</Button>
            <Button size="lg" variant="outline" disabled={busy || !ready || !codeReady} onClick={() => join('audience')} className="w-full">{t.createJoin.watchAsAudience}</Button>
          </div>
          <Link to="/?browse" className={buttonVariants({ variant: 'ghost', size: 'lg', className: 'w-full' })}>{t.createJoin.browsePrompt}</Link>
        </div>
      ) : (
        <div className="space-y-4">
          <DeckConfig config={config} onChange={setConfig} disabled={busy} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isPublic} disabled={busy} onChange={(e) => setIsPublic(e.target.checked)} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
            {t.createJoin.publicToggle}
          </label>
          {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
          <Button size="lg" disabled={busy || !ready} onClick={create} className="w-full">
            {t.createJoin.createRoom}
          </Button>
        </div>
      )}
    </div>
  );
}
