// 電話の判定ルール。画面や OS に依存しない純粋な関数にしてある。
// Android 版（android/app/src/main/java/jp/codesaikai/callguard/CallJudge.kt）も同じルールで作っている。

export type Level = 'safe' | 'caution' | 'danger';

export interface Contact {
  name: string;
  number: string;
}

export interface Settings {
  /** 電話帳にない相手と、この秒数を超えて話すと「注意」 */
  unknownCautionSec: number;
  /** 電話帳にない相手と、この秒数を超えて話すと「危険」＋家族に通知 */
  unknownDangerSec: number;
  /** 相手を問わず、この秒数を超えると長電話のお知らせ */
  longCallSec: number;
}

export const DEFAULT_SETTINGS: Settings = {
  unknownCautionSec: 3 * 60,
  unknownDangerSec: 10 * 60,
  longCallSec: 30 * 60,
};

export interface Context {
  contacts: Contact[];
  blocklist: string[];
  settings: Settings;
}

export type Reason = 'blocked' | 'contact' | 'hidden' | 'international' | 'ip-phone' | 'toll-free' | 'unknown' | 'long-unknown' | 'long-call';

export interface Verdict {
  level: Level;
  reason: Reason;
  title: string;
  message: string;
  /** 登録済みの相手の名前 */
  contactName?: string;
  /** 家族に知らせるべきか */
  notifyFamily: boolean;
}

/** 比較用に番号をそろえる（記号を除き、+81 を 0 に） */
export function normalizeNumber(raw: string): string {
  const s = raw.normalize('NFKC').replace(/[\s\-()（）.]/g, '');
  if (s.startsWith('+81')) return '0' + s.slice(3).replace(/^0/, '');
  return s;
}

export function isHidden(raw: string): boolean {
  const s = raw.trim().toLowerCase();
  return s === '' || s === '非通知' || s === 'anonymous' || s === 'private' || s === 'unknown';
}

export function findContact(raw: string, contacts: Contact[]): Contact | undefined {
  const n = normalizeNumber(raw);
  return contacts.find((c) => normalizeNumber(c.number) === n);
}

/** 着信したときの判定 */
export function judgeIncoming(raw: string, ctx: Context): Verdict {
  const n = normalizeNumber(raw);

  if (!isHidden(raw) && ctx.blocklist.some((b) => normalizeNumber(b) === n)) {
    return v('danger', 'blocked', '迷惑電話として登録された番号です', '出ないでください。');
  }
  const contact = isHidden(raw) ? undefined : findContact(raw, ctx.contacts);
  if (contact) {
    return { ...v('safe', 'contact', `${contact.name}さんからの電話です`, '電話帳に登録されている相手です。'), contactName: contact.name };
  }
  if (isHidden(raw)) {
    return v('danger', 'hidden', '番号を通知していない電話です', '知り合いなら番号を通知してかけ直してもらいましょう。');
  }
  if (n.startsWith('+') || n.startsWith('010')) {
    return v('danger', 'international', '海外からの電話です', '心当たりがなければ出ないでください。');
  }
  if (n.startsWith('050')) {
    return v('caution', 'ip-phone', 'インターネット回線の電話です（050）', '詐欺に使われることがある番号です。用件をよく確かめましょう。');
  }
  if (/^(0120|0800|0570)/.test(n)) {
    return v('caution', 'toll-free', '営業・勧誘の電話かもしれません', '必要のない契約や支払いの話には応じないでください。');
  }
  return v('caution', 'unknown', '電話帳にない番号です', '名前と用件を確かめ、お金の話が出たら一度切りましょう。');
}

/**
 * 通話中の判定。経過秒数に応じて、出すべき警告があれば返す（なければ null）。
 * 同じ警告を何度も出さないよう、呼び出し側で reason と level の組を覚えておく。
 */
export function judgeDuring(raw: string, elapsedSec: number, ctx: Context): Verdict | null {
  const known = !isHidden(raw) && findContact(raw, ctx.contacts) !== undefined;
  const s = ctx.settings;

  if (!known && elapsedSec >= s.unknownDangerSec) {
    return {
      ...v('danger', 'long-unknown', `知らない相手と${minutes(elapsedSec)}話しています`, 'お金・カード・暗証番号の話なら詐欺です。今すぐ電話を切ってください。家族にお知らせしました。'),
      notifyFamily: true,
    };
  }
  if (!known && elapsedSec >= s.unknownCautionSec) {
    return v('caution', 'long-unknown', `知らない相手と${minutes(elapsedSec)}話しています`, 'お金・カード・暗証番号の話が出たら、一度切って家族に相談しましょう。');
  }
  if (elapsedSec >= s.longCallSec) {
    return v('caution', 'long-call', `${minutes(elapsedSec)}話しています`, '長電話になっています。');
  }
  return null;
}

function v(level: Level, reason: Reason, title: string, message: string): Verdict {
  return { level, reason, title, message, notifyFamily: false };
}

function minutes(sec: number): string {
  return `${Math.floor(sec / 60)}分以上`;
}
