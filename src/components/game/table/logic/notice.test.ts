import { describe, expect, it } from 'vitest';
import type { LogEntry } from '@last-card/engine';
import { vi } from '@/lib/i18n/vi';
import { noticeFor, type NoticeSnapshot } from './notice';

const ME = 'me';
const seat = (id: string, name: string, status: 'active' | 'out' = 'active', isAudience = false) => ({ id, name, status, isAudience });
const base = (over: Partial<NoticeSnapshot> = {}): NoticeSnapshot => ({
  phase: 'playing', paused: false, turnId: 'bob', pendingTotal: 0, pendingUntilColor: null,
  duel: null, bombPending: [], swap: null, turnBody: 'Đỏ HOẶC ĐEN', handLimit: 30,
  seats: [seat(ME, 'Tai'), seat('bob', 'Bob'), seat('cy', 'Cy')],
  log: [], ...over,
});
const entry = (seq: number, over: Partial<LogEntry>): LogEntry => (
  { seq, actorId: 'bob', actorName: 'Bob', kind: 'system', text: '', ...over }
);
const withMeOut = (): NoticeSnapshot['seats'] => [seat(ME, 'Tai', 'out'), seat('bob', 'Bob'), seat('cy', 'Cy')];

describe('noticeFor', () => {
  it('eliminatedMe_IsPersistentDanger', () => {
    const n = noticeFor(base(), base({ seats: withMeOut() }), ME, vi);
    expect(n).toMatchObject({ tone: 'danger', title: 'Bạn bị loại rồi', persistent: true, assertive: true });
    expect(n?.body).toContain('quá 30 lá');
    expect(noticeFor(base(), base({ seats: withMeOut(), handLimit: 25 }), ME, vi)?.body).toContain('quá 25 lá');
  });
  it('secondChance_TellsMeOnly', () => {
    const line = (actorId: string) => noticeFor(base(), base({ log: [entry(99, { actorId, text: 'overloaded (33) before playing a card: back in with 7' })] }), ME, vi);
    expect(line(ME)).toMatchObject({ kind: 'secondChance', channel: 'pill', pillText: 'Quá tải! Bạn được chia bài mới' });
    expect(line('bob')?.kind).not.toBe('secondChance');
  });
  it('bombOnMe', () => {
    const n = noticeFor(base(), base({ phase: 'bombResponse', turnId: ME, bombPending: [ME, 'cy'] }), ME, vi);
    expect(n).toMatchObject({ tone: 'danger', title: 'Bom!' });
  });
  it('swapAskedOfMe_NotOfOthers', () => {
    const ask = (targetId: string) => noticeFor(base(), base({ phase: 'targetResponse', turnId: targetId, swap: { actorId: 'bob', targetId } }), ME, vi);
    expect(ask(ME)).toMatchObject({ kind: 'swapAsk', tone: 'danger', channel: 'none', title: 'Bob muốn đổi bài với bạn!' });
    expect(ask('cy')).toBeNull();
  });
  it('duelAgainstMe', () => {
    const n = noticeFor(base(), base({ phase: 'duel', turnId: ME, duel: { challengerId: 'bob', opponentId: ME } }), ME, vi);
    expect(n).toMatchObject({ tone: 'danger', title: 'Bob thách bạn tay đôi!' });
  });
  it('duelAgainstOther_NoNotice', () => {
    const n = noticeFor(base(), base({ phase: 'duel', turnId: 'bob', duel: { challengerId: 'cy', opponentId: 'bob' } }), ME, vi);
    expect(n).toBeNull();
  });
  it('stackLandsOnMe', () => {
    const n = noticeFor(base({ pendingTotal: 2 }), base({ turnId: ME, pendingTotal: 4 }), ME, vi);
    expect(n).toMatchObject({ tone: 'danger', title: 'Bị cộng +4' });
  });
  it('stackLandsOnMe_NotRepeatedWhenTotalUnchanged', () => {
    const s = base({ turnId: ME, pendingTotal: 4 });
    expect(noticeFor(s, { ...s, log: [entry(9, { kind: 'draw' })] }, ME, vi)).toBeNull();
  });
  it('untilColorOnMe', () => {
    const n = noticeFor(base(), base({ turnId: ME, pendingUntilColor: 'red' }), ME, vi);
    expect(n).toMatchObject({ tone: 'danger', title: 'Bốc tới màu Đỏ' });
  });
  it('swappedByOther', () => {
    const log = [entry(5, { detail: true, text: 'swapped hands with Tai', targetId: ME })];
    const n = noticeFor(base(), base({ log }), ME, vi);
    expect(n).toMatchObject({ tone: 'info', body: 'Bob vừa đổi cả tay bài với bạn.' });
  });
  it('stolenGiftedPeekedAndSkipped', () => {
    const run = (text: string) => noticeFor(base(), base({ log: [entry(5, { detail: true, text, targetId: ME })] }), ME, vi);
    expect(run('took a random card from Tai')?.body).toBe('Bob vừa cướp 1 lá của bạn.');
    expect(run('gave a card to Tai')?.body).toBe('Bob vừa tặng bạn 1 lá.');
    expect(run("peeked at Tai's hand")?.body).toBe('Bob vừa xem trộm bài của bạn.');
    expect(run('skips Tai')?.title).toBe('Bạn mất lượt');
    expect(run('tried to steal from Tai (no cards)')).toBeNull();
  });
  it('oldLogEntriesDoNotRefire', () => {
    const log = [entry(5, { detail: true, text: 'swapped hands with Tai', targetId: ME })];
    expect(noticeFor(base({ log }), base({ log }), ME, vi)).toBeNull();
  });
  it('otherEliminated', () => {
    const log = [entry(7, { kind: 'eliminate', actorId: 'cy', actorName: 'Cy' })];
    expect(noticeFor(base(), base({ log }), ME, vi)).toMatchObject({ tone: 'info', title: 'Cy bị loại', body: 'Ôm quá 30 lá.' });
  });
  it('myTurnPlain', () => {
    const n = noticeFor(base(), base({ turnId: ME }), ME, vi);
    expect(n).toMatchObject({ tone: 'turn', title: 'Tới lượt bạn', body: 'Đỏ HOẶC ĐEN', sound: 'turn' });
  });
  it('myTurnAtFirstSnapshot', () => {
    expect(noticeFor(null, base({ turnId: ME }), ME, vi)).toMatchObject({ tone: 'turn' });
  });
  it('noNoticeOnSameSnapshot', () => {
    const s = base({ turnId: ME });
    expect(noticeFor(s, s, ME, vi)).toBeNull();
  });
  it('gameOver_NoNotice', () => {
    expect(noticeFor(base(), base({ phase: 'gameOver', turnId: ME }), ME, vi)).toBeNull();
  });
  it('pausedTurn_NoNotice', () => {
    expect(noticeFor(base(), base({ paused: true, turnId: ME }), ME, vi)).toBeNull();
  });
  it('priority_EliminatedBeatsStack', () => {
    const next = base({ seats: withMeOut(), turnId: ME, pendingTotal: 6 });
    expect(noticeFor(base(), next, ME, vi)?.title).toBe('Bạn bị loại rồi');
  });
  it('priority_BombBeatsStack', () => {
    const next = base({ phase: 'bombResponse', turnId: ME, bombPending: [ME], pendingTotal: 2 });
    expect(noticeFor(base(), next, ME, vi)?.title).toBe('Bom!');
  });
  it('spectator_OnlyOtherEliminated', () => {
    const seats = [seat(ME, 'Tai', 'active', true), seat('bob', 'Bob'), seat('cy', 'Cy')];
    const log = [entry(7, { kind: 'eliminate', actorId: 'cy', actorName: 'Cy' })];
    expect(noticeFor(base({ seats }), base({ seats, turnId: ME, log }), ME, vi)?.title).toBe('Cy bị loại');
    expect(noticeFor(base({ seats }), base({ seats, turnId: ME }), ME, vi)).toBeNull();
  });
  it('channel_OnlyEliminationUsesTheBanner', () => {
    expect(noticeFor(base(), base({ seats: withMeOut() }), ME, vi)?.channel).toBe('banner');
    const state = [
      noticeFor(base(), base({ phase: 'bombResponse', turnId: ME, bombPending: [ME] }), ME, vi),
      noticeFor(base(), base({ phase: 'duel', turnId: ME, duel: { challengerId: 'bob', opponentId: ME } }), ME, vi),
      noticeFor(base({ pendingTotal: 2 }), base({ turnId: ME, pendingTotal: 4 }), ME, vi),
      noticeFor(base(), base({ turnId: ME, pendingUntilColor: 'red' }), ME, vi),
      noticeFor(base(), base({ turnId: ME }), ME, vi),
    ];
    // State notices live in the pill already: no banner, no transient text.
    for (const n of state) expect(n).toMatchObject({ channel: 'none', pillText: '' });
  });
  it('channel_TurnKeepsItsSound', () => {
    expect(noticeFor(base(), base({ turnId: ME }), ME, vi)).toMatchObject({ channel: 'none', sound: 'turn' });
  });
  it('channel_EventsBecomePillText', () => {
    const run = (text: string) => noticeFor(base(), base({ log: [entry(5, { detail: true, text, targetId: ME })] }), ME, vi);
    expect(run('swapped hands with Tai')).toMatchObject({ channel: 'pill', pillText: 'Bob vừa đổi cả tay bài với bạn.' });
    expect(run('skips Tai')).toMatchObject({ channel: 'pill', pillText: 'Bob vừa cho bạn nghỉ một lượt.' });
    const skipped = noticeFor(base(), base({ log: [entry(6, { kind: 'skip', actorId: ME, actorName: 'Tai' })] }), ME, vi);
    expect(skipped).toMatchObject({ channel: 'pill', pillText: 'Bạn mất lượt' });
    const out = [entry(7, { kind: 'eliminate', actorId: 'cy', actorName: 'Cy' })];
    expect(noticeFor(base(), base({ log: out }), ME, vi)).toMatchObject({ channel: 'pill', pillText: 'Cy bị loại' });
  });
  it('afterMyElimination_NoTurnNotice', () => {
    const prev = base({ seats: withMeOut() });
    expect(noticeFor(prev, base({ seats: withMeOut(), turnId: ME }), ME, vi)).toBeNull();
  });
});
