# Passkey Auth Demo

- [`android/`](android/README.md) — Android アプリ
- [`server-nodejs/`](server-nodejs/README.md) — Node.js サーバー

## ローカル環境の立ち上げ

それぞれ別のターミナルで、リポジトリのルートから実行する。

### 1. Firestore エミュレーター

```bash
cd server-nodejs
npm run emulators
```

### 2. サーバー

```bash
cd server-nodejs
npm ci              # 初回のみ
npm run dev:local
```

### 3. アプリ

Android エミュレーターを起動してから実行する。

```bash
cd android
./gradlew installDebug
adb shell am start -n com.tdcolvin.passkeyauthdemo/.MainActivity
```

USB 接続の実機の場合:

```bash
cd android
adb reverse tcp:8080 tcp:8080
./gradlew installDebug -PserverUrl=http://localhost:8080
adb shell am start -n com.tdcolvin.passkeyauthdemo/.MainActivity
```

### 確認

```bash
curl "http://localhost:8080/generate-registration-options?username=test1"
```

Firestore の管理画面: http://localhost:4000/firestore

### 終了

1 と 2 のターミナルで `Ctrl+C` を押す。

必要なツール、仕組み、注意点は [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md) を参照。
