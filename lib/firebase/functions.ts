'use client';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';
import { app, connectEmulatorOnce } from './app';

export const functions = getFunctions(app, 'asia-southeast1');

connectEmulatorOnce('__emuFn', () => connectFunctionsEmulator(functions, '127.0.0.1', 5001));
