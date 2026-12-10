/** Online play is on unless the build sets VITE_ONLINE_ENABLED=false (new backend not live yet). */
export function isOnlineEnabled(value: string | undefined): boolean {
  return value !== 'false';
}

export const ONLINE_ENABLED = isOnlineEnabled(import.meta.env.VITE_ONLINE_ENABLED);
