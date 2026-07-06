# J.J. Technical Trading OS v1.0

テクニカル分析の学習・記録・検証を支援するWebアプリ。
**投資助言ツールではありません。** 投資判断はご自身の責任で行ってください。

搭載機能(v1 = MVP+図鑑):
- **シグナル判定**:SMAクロス / RSI / 25日線の傾き / 乖離率 / 出来高の5指標を実データで計算し、-100〜+100のスコアと判定根拠を表示
- **売買日記**:根拠タグ・感情・判定スコアのスナップショット付きで記録。保有中ポジションの後決済に対応
- **勝率分析**:勝率・PF・タグ別勝率を自動集計、インサイト表示
- **図鑑**:指標・ローソク足・チャートパターン14項目
- 対応資産:仮想通貨(Binance)/ 日本株・米国株・ETF(Stooq)── **APIキー不要で即動作**

---

## セットアップ手順(所要 約60〜90分)

### STEP 1: Supabase(DB+認証)── 約15分

1. https://supabase.com で無料アカウント作成 → 「New project」
   - Region: Northeast Asia (Tokyo) を推奨
   - Database Password は控えておく
2. 左メニュー **SQL Editor** → 「New query」→ `supabase/migrations/001_init.sql` の中身を全部貼り付けて **Run**
3. 左メニュー **Authentication → Users** → 「Add user」→ 自分のメールアドレスとパスワードを登録
   (Auto Confirm User にチェックを入れる)
4. **Project Settings → API** を開き、以下2つをコピー:
   - `Project URL`
   - `anon public` キー

### STEP 2: ローカル動作確認 ── 約15分(任意だが推奨)

前提: Node.js 18以上(https://nodejs.org LTS版)

```bash
cd jj-trading-os
npm install
cp .env.example .env.local
# .env.local を編集してSTEP1でコピーした2つの値を貼る
npm run dev
```

http://localhost:3000 を開き、STEP1-3で作ったメール/パスワードでログイン。
初回ログイン時にデフォルト4銘柄(BTC・トヨタ・Apple・1655)が自動登録されます。

### STEP 3: GitHub + Vercel デプロイ ── 約20分

1. GitHubに新規プライベートリポジトリを作成し、このフォルダをpush:
   ```bash
   git init
   git add .
   git commit -m "J.J. Technical Trading OS v1.0"
   git remote add origin https://github.com/<あなたのID>/jj-trading-os.git
   git push -u origin main
   ```
2. https://vercel.com で無料アカウント作成(GitHub連携)→ 「Add New → Project」→ 上のリポジトリをImport
3. **Environment Variables** に以下2つを追加(値はSTEP1-4のもの):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. **Deploy** を押す → 数分で `https://jj-trading-os-xxxx.vercel.app` が発行される

### STEP 4: 独自ドメイン trade.tekuyuru.com ── 約10分(反映待ち含め〜数時間)

1. Vercelのプロジェクト → **Settings → Domains** → `trade.tekuyuru.com` を追加
2. tekuyuru.com のドメイン管理画面(お名前.com / Xserver等)でDNSレコードを1行追加:
   ```
   種別: CNAME   ホスト名: trade   値: cname.vercel-dns.com
   ```
3. 反映後、Vercel側が自動でSSL証明書を発行 → https://trade.tekuyuru.com で稼働

### STEP 5: スマホのホーム画面に追加

SafariやChromeで開き「ホーム画面に追加」すると、アプリのように全画面で使えます。

---

## 運用メモ

- **月額コスト: 0円**(Supabase Free / Vercel Hobby / Binance・Stooq無料データの範囲内)
- 価格データはサーバー側でキャッシュ(仮想通貨5分、株1時間)。株・ETFは日足終値ベースで、Stooqの仕様上は前営業日までのデータになる場合があります
- データの精度・リアルタイム性を上げたくなったら:
  - 日本株 → J-Quants API(無料プランあり、要登録)
  - 米国株 → Alpha Vantage / Twelve Data
  - アダプタ追加場所: `src/app/api/prices/route.ts`

## 次のフェーズ(設計書参照)

教科書モード / チャートパターン自動判定 / マイルール学習+バックテスト は
`jj-technical-trading-os-design.md` の設計に沿ってフェーズ2以降で追加予定。

## トラブルシューティング

| 症状 | 対処 |
|---|---|
| ログインできない | Supabase Users画面でユーザーが「Confirmed」か確認。未確認なら再作成時にAuto Confirmにチェック |
| 銘柄追加で「no data」 | Stooqの銘柄コードを確認(日本株は4桁数字、米国はティッカー)。上場直後の銘柄は未対応の場合あり |
| スコアが表示されない | 上場から間もない等でローソク足が30本未満の銘柄は判定対象外 |
| デプロイ失敗 | Vercelのビルドログを確認。環境変数2つの設定漏れが最多原因 |
