// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, ruleConfigSchema, type RuleConfig } from '@last-card/engine';
import { LanguageProvider } from '@/lib/i18n/context';
import { DeckConfig } from './DeckConfig';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('DeckConfig', () => {
  it('handLimit_StepsBetween30And25_AndStaysValid', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    let config: RuleConfig = DEFAULT_CONFIG;
    const draw = (): void => act(() => root.render(
      <LanguageProvider initialLocale="en"><DeckConfig config={config} onChange={(c) => { config = c; }} /></LanguageProvider>));
    const button = (label: string): HTMLButtonElement => host.querySelector<HTMLButtonElement>(`button[aria-label="${label} Hand limit (over it you are out)"]`)!;
    draw();
    act(() => host.querySelector<HTMLButtonElement>('[aria-controls="deck-custom"]')!.click());
    act(() => button('decrease').click());
    expect(config.maxHand).toBe(25);
    expect(ruleConfigSchema.safeParse(config).success).toBe(true);
    draw();
    expect(button('decrease').disabled).toBe(true);
    act(() => button('increase').click());
    expect(config.maxHand).toBe(30);
    act(() => root.unmount());
    host.remove();
  });
});
