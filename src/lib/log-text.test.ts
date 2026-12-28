import { describe, expect, it } from 'vitest';
import type { LogEntry } from '@last-card/engine';
import { vi } from '@/lib/i18n/vi';
import { en } from '@/lib/i18n/en';
import { logText } from './log-text';

const entry = (over: Partial<LogEntry>): LogEntry => ({ seq: 1, actorId: 'a', actorName: 'An', kind: 'system', text: '', ...over });

describe('logText', () => {
  it.each([
    [{ kind: 'play', text: 'played Red 5' }, 'đánh'],
    [{ kind: 'play', text: 'played a pair of 7s' }, 'đánh một đôi'],
    [{ kind: 'play', text: 'played a run 3-5' }, 'đánh sảnh 3-5'],
    [{ kind: 'play', text: 'played 3 consecutive pairs' }, 'đánh 3 đôi liên tiếp'],
    [{ kind: 'play', text: 'played +4 with x2' }, 'đánh lá cộng kèm x2'],
    [{ kind: 'draw', text: 'drew 6' }, 'bốc 6 lá'],
    [{ kind: 'draw', text: 'drew a card' }, 'bốc 1 lá'],
    [{ kind: 'draw', text: 'drew 3 until green' }, 'bốc 3 lá tới khi ra Xanh lá'],
    [{ kind: 'draw', text: 'took 4 from the bomb' }, 'dính bom, bốc 4 lá'],
    [{ kind: 'draw', text: 'took 8 back from the bomb' }, 'bị dội bom, bốc 8 lá'],
    [{ kind: 'shield', text: 'shielded the bomb' }, 'tung Khiên đỡ bom'],
    [{ kind: 'shield', text: 'shielded the swap' }, 'tung Khiên chặn đổi bài'],
    [{ kind: 'counter', text: 'countered the swap' }, 'tung Phản chặn đổi bài'],
    [{ kind: 'system', text: 'wants to swap hands with Tai' }, 'muốn đổi bài với Tai'],
    [{ kind: 'eliminate', text: 'overloaded (31) and is out' }, 'ôm 31 lá, bị loại'],
    [{ kind: 'system', text: 'overloaded (33) before playing a card: back in with 7' }, 'ôm 33 lá mà chưa đánh lá nào: chia lại 7 lá, chơi tiếp'],
    [{ kind: 'win', text: 'wins on time with the fewest cards!' }, 'thắng vì ít bài nhất khi hết giờ!'],
    [{ kind: 'system', text: 'won the duel against Bo' }, 'thắng Bo trong trận tay đôi'],
    [{ kind: 'system', detail: true, text: 'Bo must draw until red' }, 'Bo phải bốc tới khi ra Đỏ'],
    [{ kind: 'system', detail: true, text: '/2 - drew 3, stack cleared' }, '/2: bốc 3 lá là xong'],
    [{ kind: 'system', detail: true, text: '/4 - drew 2, stack cleared' }, '/4: bốc 2 lá là xong'],
    [{ kind: 'play', text: 'played a pair of /2' }, 'đánh một đôi'],
    [{ kind: 'system', detail: true, text: 'x2 - draw stack is now 8 (black)' }, 'x2: dồn lên 8 lá'],
    [{ kind: 'system', detail: true, text: 'reversed direction; +4 stack on Bo' }, 'đảo chiều: +4 cho Bo'],
    [{ kind: 'system', detail: true, text: "peeked at Bo's hand" }, 'xem trộm bài của Bo'],
    [{ kind: 'system', detail: true, text: 'dumped 2 blue cards' }, 'bỏ 2 lá Xanh dương'],
    [{ kind: 'system', detail: true, text: 'challenges Bo to a +4 duel' }, 'thách Bo đấu tay đôi +4'],
  ] as [Partial<LogEntry>, string][])('vi: %o -> %s', (over, expected) => {
    expect(logText(entry(over), vi)).toBe(expected);
  });

  it('english_ReadsBackNaturally', () => {
    expect(logText(entry({ kind: 'draw', text: 'drew 6' }), en)).toBe('drew 6');
  });

  it('unknownText_FallsBackToRaw', () => {
    expect(logText(entry({ text: 'did something new' }), vi)).toBe('did something new');
  });
});
