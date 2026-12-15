# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 概要

パスキー(WebAuthn)のエンドツーエンドデモ。独立した2つのプロジェクトからなるモノレポで、ルートに共通のビルドはない。

- `android/` — Jetpack Credential Manager + Compose のクライアント
- `server-nodejs/` — SimpleWebAuthn を使う Express サーバー。`public/index.html` に同じ API を使う Web クライアントもある

## コマンド

Android(`android/` で実行。Android SDK が必要なので `ANDROID_HOME` か `local.properties` を設定する):

```bash
./gradlew assembleDebug
./gradlew installDebug
./gradlew lintDebug
./gradlew testDebugUnitTest
./gradlew testDebugUnitTest --tests "com.tdcolvin.passkeyauthdemo.ExampleUnitTest"   # 単一テスト
./gradlew connectedDebugAndroidTest   # 端末/エミュレータが必要
```

既存のテストはテンプレートの `Example*Test` のみ。

サーバー(`server-nodejs/` で実行。Node 22):

```bash
npm ci
npm run build   # tsc → lib/
npm start       # lib/index.js を起動(要 build)
npm run dev     # ts-node で直接起動(本物の Firestore に接続)

# ローカル開発(それぞれ別ターミナルで起動)
npm run emulators   # Firestore エミュレーター(8081、UI は 4000)。Firebase CLI と Java 21+ が必要
npm run dev:local   # エミュレーターに接続してサーバーを起動(8080)
```

lint とテストのスクリプトはない。`public/` は `process.cwd()` 基準で配信されるため、必ず `server-nodejs/` から起動する。`dev:local` 以外で API を実行するには、Firestore に接続できる Application Default Credentials が必要。環境変数は `PORT`(既定 8080)、`RP_ID`(既定 `auth.tomcolvin.co.uk`)、`ENABLE_CONFORMANCE`(`true` で `/fido` に FIDO 適合性テスト用ルートを追加)で、`.env` からも読み込まれる。

デプロイ先は Cloud Run(`Dockerfile`、手順は `server-nodejs/README.md`)。

## アーキテクチャ

### 認証フロー

登録・認証とも「サーバーからオプション取得 → Credential Manager → レスポンスをサーバーで検証」の3段階。

| | オプション取得 (GET, `?username=`) | 検証 (POST) |
|---|---|---|
| 登録 | `/generate-registration-options` | `/verify-registration` |
| 認証 | `/generate-authentication-options` | `/verify-authentication` |

WebAuthn の JSON は Android 側でパースせず、サーバーと Credential Manager の間で文字列のまま受け渡す。

チャレンジは2つのリクエストをまたいでサーバーのセッションに保存されるため、Cookie の維持が必須。Android では `MyCookieJar`(メモリ内のみ)を設定した Hilt シングルトンの `OkHttpClient` がこれを担う。別のクライアントを生成するとフローが壊れる。

### Android

- `SignUpViewModel` / `SignInViewModel` が HTTP 通信と Credential Manager の呼び出しを直接行う(リポジトリ層はない)。各段階の状態は `Result<T>?` と `isXxx: Boolean` の組で `UiState` に持ち、次の段階は前段階の `Result` を読む。
- `SignUpFlow.kt` / `SignInFlow.kt` は、前段階が成功すると次の段階の UI を表示する。各段階はユーザーがボタンで進める。
- ナビゲーションは Navigation 3(`PasskeyDemoNav.kt`)で、バックスタックは自前の `mutableStateListOf`。ユーザー名は起動時にランダム生成される。
- AGP 9 の組み込み Kotlin を使うため、`kotlin-android` プラグインは適用しない。

### サーバー

- ルートはすべて `src/simplewebauthn/index.ts` にある。`src/index.ts` は起動のみ。
- セッションは二重構造。`express-session`(MemoryStore)は Cookie とセッション ID の発行だけに使い、チャレンジなどのデータは `session.ts` が Firestore の `sessions` コレクションに保存する。
- `database.ts` は Firestore の `users` コレクションを扱い、クレデンシャルはユーザードキュメント内の `credentials` 配列に入る。
- 認証成功時に更新される署名カウンターはメモリ上のオブジェクトのみで、Firestore には書き戻されない。

Realtime Database と Firebase Functions からは移行済み。`firebase.json`、`database.rules.json`、README の Realtime Database に関する記述は旧構成の名残。

## ドメインと署名鍵の整合性

パスキーは次の値がすべて一致しないと動作しない。ドメイン、パッケージ名、署名鍵を変更するときは同時に更新する。

- ドメイン: サーバーの `RP_ID` と、`assetlinks.json` を公開しているドメイン
- パッケージ名: `applicationId` と `public/.well-known/assetlinks.json` の `package_name`
- 署名証明書の SHA-256: `assetlinks.json` の `sha256_cert_fingerprints`(16進)と、`src/simplewebauthn/index.ts` の `expectedOrigin` の `android:apk-key-hash:`(同じ値のパディングなし base64url)

debug と release はどちらも、意図的にコミットされたデモ用キーストア `android/keystore-password-aaaaaa.jks` で署名される。

アプリの接続先は `app/build.gradle.kts` の `BuildConfig.SERVER_URL`。release は `https://auth.tomcolvin.co.uk`、debug は `http://10.0.2.2:8080`(エミュレーターから見たホスト PC)で、debug は `-PserverUrl=` で上書きできる。HTTP は `app/src/debug/` の network security config で debug のみ、`10.0.2.2` と `localhost` に限って許可している。

接続先がローカルでも `RP_ID` は既定値のままにする。`assetlinks.json` が公開ドメインにあるため、`localhost` にするとアプリのパスキーが使えない。ブラウザからは、`expectedOrigin` が `https://${RP_ID}` に固定されているので、`http://localhost:8080` からの検証は `RP_ID=localhost` にしても失敗する。
