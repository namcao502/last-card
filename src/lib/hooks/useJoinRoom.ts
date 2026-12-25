import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useAuth } from '../auth-context';
import { useT } from '../i18n/context';
import { callJoinRoom } from '../realtime/actions';
import { translateServerError } from '../server-errors';

interface JoinRoom {
  /** Joins and opens the room; a refusal is shown as a toast. */
  join: (code: string, role: 'player' | 'audience') => Promise<void>;
  /** Code of the room being joined, '' when idle. */
  busy: string;
}

export function useJoinRoom(): JoinRoom {
  const t = useT();
  const navigate = useNavigate();
  const { nickname } = useAuth();
  const [busy, setBusy] = useState('');
  const join = async (code: string, role: 'player' | 'audience'): Promise<void> => {
    setBusy(code);
    try {
      await callJoinRoom({ code, name: nickname || t.createJoin.nicknamePlaceholder, role });
      navigate(`/?room=${code}`);
    } catch (e) {
      toast.error(translateServerError(e, t) || t.errors.generic);
    } finally {
      setBusy('');
    }
  };
  return { join, busy };
}
