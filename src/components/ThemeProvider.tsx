import { useEffect, type ReactNode } from 'react';
import { ThemeProvider as NextThemes } from 'next-themes';
import { siteMode, useTableTheme } from '@/lib/theme';

/**
 * One appearance setting for the whole app: the table theme also picks the site's light / dark palette
 * (Night is dark) and its accent colour (`<html data-site-theme>`, see globals.css).
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme] = useTableTheme();
  useEffect(() => { document.documentElement.setAttribute('data-site-theme', theme); }, [theme]);
  return <NextThemes attribute="class" forcedTheme={siteMode(theme)} enableSystem={false}>{children}</NextThemes>;
}
