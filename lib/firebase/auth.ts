'use client';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { app, connectEmulatorOnce } from './app';

export const auth = getAuth(app);

connectEmulatorOnce('__emuAuth', () => connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }));
