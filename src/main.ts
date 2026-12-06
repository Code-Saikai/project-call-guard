import './style.css';
import { DEFAULT_SETTINGS, judgeDuring, judgeIncoming, isHidden, type Context, type Contact, type Level, type Verdict } from './core/judge';

// ---------- 架空のデータ ----------

const ctx: Context = {
  contacts: [
    { name: '娘のさくら', number: '090-0000-1111' },
    { name: '息子のたけし', number: '080-0000-2222' },
    { name: '西海サンプル医院', number: '0959-00-1234' },
  ],
  blocklist: ['03-0000-9999'],
  settings: { ...DEFAULT_SETTINGS },
};

const SCENARIOS: { label: string; number: string }[] = [
  { label: '👩 娘のさくら（電話帳）', number: '090-0000-1111' },
  { label: '📱 知らない携帯', number: '070-0000-5555' },
  { label: '🌐 050 の番号', number: '050-0000-7777' },
  { label: '📞 フリーダイヤル', number: '0120-000-000' },
  { label: '✈️ 海外から', number: '+1-555-0100' },
  { label: '❓ 非通知', number: '非通知' },
  { label: '⛔ 迷惑電話リストの番号', number: '03-0000-9999' },
];

const FAMILY_NAME = '娘のさくら';

// ---------- 状態 ----------

type Phase = 'idle' | 'ringing' | 'talking' | 'ended';
interface CallState {
  number: string;
  incoming: Verdict;
  during: Verdict | null;
  elapsed: number; // 通話の経過秒（早送りを反映した値）
  answered: boolean;
  startedAt: Date;
}

let phase: Phase = 'idle';
let call: CallState | null = null;
let speed = 60;
let timer: number | undefined;
let endTimer: number | undefined;

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const screen = $<HTMLDivElement>('#screen');

// ---------- 電話の流れ ----------

function ring(number: string) {
  stopTimers();
  call = { number, incoming: judgeIncoming(number, ctx), during: null, elapsed: 0, answered: false, startedAt: new Date() };
  phase = 'ringing';
  hideFamily();
  render();
}

function answer() {
  if (!call) return;
  call.answered = true;
  phase = 'talking';
  let last = performance.now();
  timer = window.setInterval(() => {
    const now = performance.now();
    call!.elapsed += ((now - last) / 1000) * speed;
    last = now;
    const v = judgeDuring(call!.number, call!.elapsed, ctx);
    // 警告が変わったときだけ画面を作り直す（毎回作り直すとボタンが押しにくくなる）
    if (v && (v.reason !== call!.during?.reason || v.level !== call!.during?.level)) {
      call!.during = v;
      if (v.notifyFamily) showFamily(v);
      render();
    } else {
      updateClock();
    }
  }, 200);
  render();
}

function hangUp() {
  if (!call) return;
  stopTimers();
  addHistory(call);
  phase = 'ended';
  render();
  endTimer = window.setTimeout(() => {
    phase = 'idle';
    call = null;
    render();
  }, 2500);
}

function stopTimers() {
  window.clearInterval(timer);
  window.clearTimeout(endTimer);
}

// ---------- 画面 ----------

const LEVEL_ICON: Record<Level, string> = { safe: '✅', caution: '⚠️', danger: '🚫' };
const LEVEL_LABEL: Record<Level, string> = { safe: '安全', caution: '注意', danger: '危険' };

function render() {
  screen.className = `screen phase-${phase}`;
  if (phase === 'idle' || !call) {
    const now = new Date();
    screen.replaceChildren(
      el('div', { class: 'idle-clock' }, `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`),
      el('div', { class: 'idle-date' }, now.toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' })),
      el('div', { class: 'guard-on' }, '🛡️ 詐欺電話チェック 作動中'),
    );
    return;
  }

  const v = call.incoming;
  const who = v.contactName ?? (isHidden(call.number) ? '非通知' : call.number);

  if (phase === 'ringing') {
    const ok = el('button', { class: 'btn answer' }, '出る');
    const ng = el('button', { class: 'btn decline' }, '出ない');
    ok.addEventListener('click', answer);
    ng.addEventListener('click', hangUp);
    screen.replaceChildren(
      el('div', { class: 'ringing-label' }, '着信中…'),
      el('div', { class: 'caller' }, who),
      banner(v),
      el('div', { class: 'buttons' }, ng, ok),
    );
    return;
  }

  if (phase === 'talking') {
    const end = el('button', { class: 'btn decline wide' }, '電話を切る');
    end.addEventListener('click', hangUp);
    screen.replaceChildren(
      el('div', { class: 'ringing-label' }, '通話中'),
      el('div', { class: 'caller' }, who),
      el('div', { class: 'clock', id: 'clock' }, clock(call.elapsed)),
      call.during ? banner(call.during) : el('div', { class: 'banner-space' }),
      el('div', { class: 'buttons' }, end),
    );
    return;
  }

  screen.replaceChildren(
    el('div', { class: 'ringing-label' }, call.answered ? '通話を終えました' : '着信を拒否しました'),
    el('div', { class: 'caller' }, who),
    el('div', { class: 'clock' }, call.answered ? clock(call.elapsed) : ''),
  );
}

function banner(v: Verdict): HTMLElement {
  return el(
    'div',
    { class: `banner ${v.level}`, role: 'alert' },
    el('div', { class: 'banner-level' }, `${LEVEL_ICON[v.level]} ${LEVEL_LABEL[v.level]}`),
    el('div', { class: 'banner-title' }, v.title),
    el('div', { class: 'banner-msg' }, v.message),
  );
}

function updateClock() {
  const c = document.getElementById('clock');
  if (c && call) c.textContent = clock(call.elapsed);
}

function clock(sec: number): string {
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// 家族への通知（デモでは画面に出すだけで、実際には送らない）
function showFamily(v: Verdict) {
  const box = $<HTMLDivElement>('#family');
  box.hidden = false;
  box.replaceChildren(
    el('div', { class: 'family-head' }, `👪 ${FAMILY_NAME}さんのスマホに届く通知（イメージ）`),
    el('div', {}, `見守り中のスマホが、知らない番号（${call?.number ?? ''}）と${v.title.replace(/^知らない相手と/, '')}。詐欺の可能性があります。電話をかけて確認してください。`),
  );
}

function hideFamily() {
  $<HTMLDivElement>('#family').hidden = true;
}

// ---------- 通話の記録 ----------

function addHistory(c: CallState) {
  const worst = c.during && rank(c.during.level) > rank(c.incoming.level) ? c.during : c.incoming;
  const tr = el(
    'tr',
    {},
    el('td', {}, c.startedAt.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })),
    el('td', {}, c.incoming.contactName ?? (isHidden(c.number) ? '非通知' : c.number)),
    el('td', {}, el('span', { class: `tag ${worst.level}` }, LEVEL_LABEL[worst.level]), ` ${worst.title}`),
    el('td', {}, c.answered ? '出た' : '出ない'),
    el('td', {}, c.answered ? clock(c.elapsed) : '—'),
  );
  $('#history').prepend(tr);
}

const rank = (l: Level) => ({ safe: 0, caution: 1, danger: 2 })[l];

// ---------- 操作パネル ----------

$('#scenarios').append(
  ...SCENARIOS.map((s) => {
    const b = el('button', { type: 'button' }, s.label);
    b.addEventListener('click', () => ring(s.number));
    return b;
  }),
);

$<HTMLFormElement>('#custom').addEventListener('submit', (e) => {
  e.preventDefault();
  ring($<HTMLInputElement>('#custom-number').value);
});

$('#speed').addEventListener('change', (e) => {
  speed = Number((e.target as HTMLInputElement).value);
});

const settingInputs: [string, keyof Context['settings']][] = [
  ['#s-caution', 'unknownCautionSec'],
  ['#s-danger', 'unknownDangerSec'],
  ['#s-long', 'longCallSec'],
];
for (const [sel, key] of settingInputs) {
  const input = $<HTMLInputElement>(sel);
  input.value = String(ctx.settings[key] / 60);
  input.addEventListener('input', () => {
    const min = Number(input.value);
    if (min > 0) ctx.settings[key] = min * 60;
  });
}

const contactsTa = $<HTMLTextAreaElement>('#contacts');
const blockTa = $<HTMLTextAreaElement>('#blocklist');
contactsTa.value = ctx.contacts.map((c) => `${c.name},${c.number}`).join('\n');
blockTa.value = ctx.blocklist.join('\n');
contactsTa.addEventListener('input', () => {
  ctx.contacts = contactsTa.value
    .split('\n')
    .map((line) => line.split(/[,，]/).map((s) => s.trim()))
    .filter(([name, number]) => name && number)
    .map(([name, number]): Contact => ({ name, number }));
});
blockTa.addEventListener('input', () => {
  ctx.blocklist = blockTa.value.split('\n').map((s) => s.trim()).filter(Boolean);
});

// 待受画面の時計を1分ごとに更新
window.setInterval(() => phase === 'idle' && render(), 30_000);
render();

// ---------- 小さな道具 ----------

function el(tag: string, attrs: Record<string, string> = {}, ...children: (Node | string)[]): HTMLElement {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
}
