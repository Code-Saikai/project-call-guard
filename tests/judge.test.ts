import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, judgeDuring, judgeIncoming, normalizeNumber, type Context } from '../src/core/judge';

const ctx: Context = {
  contacts: [
    { name: '娘のさくら', number: '090-0000-1111' },
    { name: '西海サンプル医院', number: '0959-00-1234' },
  ],
  blocklist: ['03-0000-9999'],
  settings: DEFAULT_SETTINGS,
};

describe('番号のそろえ方', () => {
  it('記号・全角・+81 をそろえる', () => {
    expect(normalizeNumber('０９０－００００－１１１１')).toBe('09000001111');
    expect(normalizeNumber('+81 90-0000-1111')).toBe('09000001111');
    expect(normalizeNumber('+81-959-00-1234')).toBe('0959001234');
  });
});

describe('着信時の判定', () => {
  it.each([
    ['090-0000-1111', 'safe', 'contact'],
    ['+81 90 0000 1111', 'safe', 'contact'],
    ['03-0000-9999', 'danger', 'blocked'],
    ['非通知', 'danger', 'hidden'],
    ['', 'danger', 'hidden'],
    ['+1-555-0100', 'danger', 'international'],
    ['010-1-555-0100', 'danger', 'international'],
    ['050-0000-7777', 'caution', 'ip-phone'],
    ['0120-000-000', 'caution', 'toll-free'],
    ['070-0000-5555', 'caution', 'unknown'],
  ])('%s → %s（%s）', (num, level, reason) => {
    expect(judgeIncoming(num, ctx)).toMatchObject({ level, reason });
  });

  it('登録済みなら名前を返す', () => {
    expect(judgeIncoming('090-0000-1111', ctx).contactName).toBe('娘のさくら');
  });
});

describe('通話中の判定', () => {
  it('知らない相手：3分で注意、10分で危険＋家族に通知', () => {
    expect(judgeDuring('070-0000-5555', 179, ctx)).toBeNull();
    expect(judgeDuring('070-0000-5555', 180, ctx)).toMatchObject({ level: 'caution', notifyFamily: false });
    expect(judgeDuring('070-0000-5555', 600, ctx)).toMatchObject({ level: 'danger', notifyFamily: true });
  });

  it('非通知も知らない相手として扱う', () => {
    expect(judgeDuring('非通知', 200, ctx)?.reason).toBe('long-unknown');
  });

  it('電話帳の相手は長電話のお知らせだけ', () => {
    expect(judgeDuring('090-0000-1111', 600, ctx)).toBeNull();
    expect(judgeDuring('090-0000-1111', 1800, ctx)).toMatchObject({ level: 'caution', reason: 'long-call' });
  });

  it('しきい値は設定で変えられる', () => {
    const quick = { ...ctx, settings: { ...DEFAULT_SETTINGS, unknownCautionSec: 30 } };
    expect(judgeDuring('070-0000-5555', 30, quick)?.level).toBe('caution');
  });
});
