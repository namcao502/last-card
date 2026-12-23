// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AchievementId, Profile } from '@last-card/protocol';
import { LanguageProvider } from '@/lib/i18n/context';
import { ProfileForm } from './ProfileForm';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const initial: Profile = { displayName: 'Hana', avatar: 'photo', tableTheme: 'sunset', cardBack: 'classic', sound: true };

describe('ProfileForm', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  const render = (onSave: (p: Profile) => Promise<void>, unlocked: AchievementId[] = []) => act(() => root.render(
    <LanguageProvider initialLocale="en"><ProfileForm initial={initial} uid="u1" unlocked={new Set(unlocked)} onSave={onSave} /></LanguageProvider>,
  ));
  const byText = (text: string) => Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes(text))!;
  const typeName = (value: string) => act(() => {
    const input = host.querySelector<HTMLInputElement>('#profile-name')!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  it('ProfileForm_EditAndSave_SubmitsTrimmedDraft', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(onSave);
    typeName('  Gil  ');
    act(() => byText('Drawing').click());
    act(() => byText('Tea house').click());
    act(() => byText('Gold').click());
    act(() => host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
    expect(onSave).not.toHaveBeenCalled(); // nothing applies before Save
    await act(async () => { byText('Save').click(); });
    expect(onSave).toHaveBeenCalledWith({ displayName: 'Gil', avatar: 'drawing', tableTheme: 'tea', cardBack: 'gold', sound: false });
  });

  it('ProfileForm_RewardBack_LockedUntilItsAchievement', () => {
    render(vi.fn());
    expect(byText('Royal purple').disabled).toBe(true);
    expect(byText('Royal purple').textContent).toContain('Unlock with: Ace');
    expect(byText('Navy').disabled).toBe(false);
    render(vi.fn(), ['ace']);
    expect(byText('Royal purple').disabled).toBe(false);
    expect(byText('Midnight').disabled).toBe(true);
  });

  it('ProfileForm_EmptyName_SaveDisabledWithMessage', () => {
    render(vi.fn());
    typeName('   ');
    expect(byText('Save').disabled).toBe(true);
    expect(host.textContent).toContain('Enter a display name.');
  });
});
