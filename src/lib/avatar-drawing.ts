// The Notionists drawings (dicebear, ~120 KB gzipped): loaded on demand by PlayerAvatar, never on the landing page.
import { Avatar, Style } from '@dicebear/core';
import notionists from '@dicebear/styles/notionists.json';

const style = new Style(notionists);
const cache = new Map<string, string>();

/** Notionists drawing for a seed as a data URI; memoized because rendering the SVG is not free. */
export function notionistsUri(seed: string): string {
  const cached = cache.get(seed);
  if (cached !== undefined) return cached;
  const uri = new Avatar(style, { seed }).toDataUri();
  cache.set(seed, uri);
  return uri;
}
