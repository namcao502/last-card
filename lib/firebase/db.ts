'use client';
import { getDatabase, connectDatabaseEmulator } from 'firebase/database';
import { app, connectEmulatorOnce } from './app';

export const rtdb = getDatabase(app);

connectEmulatorOnce('__emuDb', () => connectDatabaseEmulator(rtdb, '127.0.0.1', 9000));
