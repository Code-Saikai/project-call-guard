# 詐欺電話防止アプリ（デモ版）

> Code SAIKAI ／ 参加年度：2026 ／ チーム：（チーム名）

## 概要

スマホにかかってきた電話の番号を調べ、知らない番号・非通知・海外・IP電話（050）などの着信を画面で警告します。
知らない相手との通話が長くなると「一度切って家族に相談」と呼びかけ、さらに長くなると家族にも知らせます。

🖥️ ブラウザで動くデモ（疑似的な着信）と、Android 実機版の骨組みが入っています。

## 背景・解決したい課題

高齢の方を狙った電話詐欺は、知らない番号からの電話で始まり、長い通話のあいだに相手の言いなりになってしまうことが多くあります。
着信の時点と通話の途中で「立ち止まるきっかけ」を作り、被害を防ぎます。

## できること

- 着信番号を「安全・注意・危険」の3段階で判定して大きく表示する
- 知らない相手と 3 分話すと注意、10 分で危険を表示して家族に通知（時間は変更可）
- 電話帳・迷惑電話リストの登録
- 通話の記録

判定ルールの詳細は [設計メモ](docs/DESIGN.md) を見てください。

## 動かし方（Web デモ）

Node.js 22 以上が必要です。

```bash
npm install
npm run dev       # http://localhost:5175 を開き、右側のボタンで着信を試す
npm test          # 判定ルールのテスト
npm run build     # dist/ に公開用ファイルを出力
```

Android 版は [android/README.md](android/README.md) を見てください（未ビルド・未検証の骨組みです）。

## iPhone について

iPhone では、他のアプリが着信番号や通話時間を読み取ることが OS の仕組み上できません。
迷惑電話番号のリストを渡して着信画面に表示する（CallKit の Call Directory）ことはできるため、iPhone 版はその方式で検討します。

## ディレクトリ構成

```
src/core/judge.ts   判定ルール（画面や OS に依存しない）
src/main.ts         Web デモの画面
tests/              判定ルールのテスト
android/            Android 版の骨組み（Kotlin）
docs/DESIGN.md      設計メモ
```

## 使っている技術

- Web デモ：TypeScript, Vite, Vitest
- Android：Kotlin, CallScreeningService, TelephonyCallback

## ライセンス

- コード：[MIT License](LICENSE)
- 文章・画像：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)（別途記載のあるものを除く）
- 画面に出てくる名前・電話番号はすべて架空のものです
