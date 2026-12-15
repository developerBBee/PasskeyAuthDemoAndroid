# ローカル開発メモ

debug 版アプリを、PC 上のサーバーと Firestore エミュレーターにつないで動かすための要点。

```
Android アプリ (debug) ──HTTP──> サーバー :8080 ──> Firestore エミュレーター :8081
                                                     └ 管理画面 :4000
```

Firebase プロジェクト、`google-services.json`、`firebase login`、Google Cloud の認証情報はどれも不要。

## 必要なもの

- Node.js 22
- Java 21 以上
- Firebase CLI 15 系(16 では Java 25 以上が必須になる予定)
- Android エミュレーター: Google Play 入りのイメージ。Google アカウントと画面ロックを設定する

## 起動

それぞれ別のターミナルで、リポジトリのルートから実行する。

```bash
# 1. Firestore エミュレーター
cd server-nodejs
npm run emulators

# 2. サーバー(初回のみ先に npm ci)
cd server-nodejs
npm run dev:local

# 3. アプリ
cd android
./gradlew installDebug
adb shell am start -n com.tdcolvin.passkeyauthdemo/.MainActivity
```

USB 接続の実機では、3 の `installDebug` の代わりに次を実行する。

```bash
adb reverse tcp:8080 tcp:8080
./gradlew installDebug -PserverUrl=http://localhost:8080
```

## 動作確認

- サーバー: `curl "http://localhost:8080/generate-registration-options?username=test1"` で `challenge` を含む JSON が返る
- データ: http://localhost:4000/firestore で `users` と `sessions` を確認できる
- アプリ: 最初の画面に接続先の URL が表示される。Sign up の後、アプリを終了せずに Sign in する(ユーザー名は起動のたびに変わる)

## 変更した箇所

| ファイル | 内容 |
|---|---|
| `android/app/build.gradle.kts` | 接続先を `BuildConfig.SERVER_URL` に集約。debug は `http://10.0.2.2:8080`、release は `https://auth.tomcolvin.co.uk` |
| `SignUpViewModel.kt` / `SignInViewModel.kt` | 直書きのホスト(計4か所)を `SERVER_URL` に置き換え |
| `SignedOutScreen.kt` | 画面に `SERVER_URL` を表示 |
| `android/app/src/debug/` | debug のみ、`10.0.2.2` と `localhost` への HTTP を許可 |
| `server-nodejs/package.json` | `emulators` と `dev:local` を追加 |
| `server-nodejs/firebase.json` | エミュレーターのポートを設定(既定の 8080 はサーバーと重なるため 8081) |
| `server-nodejs/.gitignore` | `emulator-data/` を追加 |

## 注意点

- **`RP_ID` は既定値(`auth.tomcolvin.co.uk`)のままにする。** パスキーの確認には、このドメインで公開されている `assetlinks.json` が使われる。`localhost` に変えるとアプリのパスキーが使えない。
- **applicationId と署名鍵も変えない。** `assetlinks.json` やサーバーの `expectedOrigin` と一致しなくなる。
- **ブラウザからの登録・認証は失敗する。** `http://localhost:8080` が `expectedOrigin` に含まれていないため。
- **Firestore エミュレーターは `Ctrl+C` で終了する。** 正常終了時だけ `server-nodejs/emulator-data/` に保存され、次回の起動時に読み込まれる。データを消すと、端末に残ったパスキーではサインインできなくなる。
- **サーバーのコードを変更したら再起動する。** 自動では反映されない。
- **端末にはインターネット接続が必要。** `assetlinks.json` の確認や Google Play 開発者サービスが使う。
