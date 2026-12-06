# Android 版（骨組み）

実機で着信番号を判定し、警告の通知を出すための最小構成です。**まだビルド・実機確認をしていません。**

## 開き方

1. Android Studio で、この `android/` フォルダを開く（Gradle Wrapper は Android Studio が用意します）
2. Android 12 以上の実機をつなぎ、実行する
3. アプリの画面で「着信のチェックを許可する」→ このアプリを「発信者番号・迷惑電話アプリ」に選ぶ
4. 「電話帳・通知の利用を許可する」で権限を許可する

## 仕組み

| ファイル | 役割 |
|---|---|
| `CallJudge.kt` | 判定ルール。Web デモの `src/core/judge.ts` と同じ内容 |
| `GuardScreeningService.kt` | 着信時に番号を受け取り、判定して通知を出す（着信は止めない） |
| `CallWatchService.kt` | 通話中の経過時間を測り、しきい値を超えたら通知する |
| `Notifier.kt` | 通知の出し分け。家族への通知（`FamilyNotifier`）はまだ空 |
| `Judges.kt` | 実機の電話帳（ContactsContract）を使って `CallJudge` を作る |
| `MainActivity.kt` | 役割と権限の許可をお願いする画面 |

判定ルールのテストは `app/src/test/.../CallJudgeTest.kt`（`./gradlew test` で実行）。

## 実機で確かめること

- `CallScreeningService` から常駐サービス（`CallWatchService`）を起動できるか。Android 12 以降はバックグラウンドからの起動に制限があるため、だめな場合は通話状態の監視を別の方法（アプリ起動中のみ監視など）に変える
- 通知が着信画面の上に見やすく出るか（機種によって出方が違う）
- 電話帳にある相手からの着信では、Android がこのサービスを呼ばないこと（Android 10 以降の仕様）

## 配布するときの注意

- Google Play では、通話・電話帳に関する権限の利用に申告と審査があります
- 電話番号や通話の記録は端末の外に送らない設計にしています。家族への通知を実装するときは、送る内容と送り先について本人の同意を得てください
