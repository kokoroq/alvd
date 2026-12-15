
# ALVD tool

![Main screen](../images/main.png)

**Hyper-V 上に Azure Local の検証環境を構築**

Hyper-V 上への Azure Local評価VM 作成から初期ネットワーク設定までを、GUI から自動実行するデスクトップアプリケーション

[概要](#概要) ・
[機能](#主な機能) ・
[インストール](#インストール) ・
[使い方](#使い方) ・
[開発](#開発) ・

</div>

---

## 概要

**ALVD** はこれらの定型作業をあらかじめ PowerShell スクリプトとして用意し、GUI に入力したパラメータをもとに WinRM (PowerShell Remoting) 経由でリモートホストへ転送・実行することで、検証環境の構築を自動化します。

> [!WARNING]
> 本ツールは **検証・学習環境の構築を目的**としています。  
> 詳しくはこちら - [仮想Azure Local システムをデプロイする | Microsoft Learn](https://learn.microsoft.com/ja-jp/azure/azure-local/deploy/deployment-virtual)

## 主な機能

| 機能 | 説明 |
|---|---|
| 接続テスト | Windows Server (Hyper-V) ホストへの WinRM 接続情報を入力し、事前に疎通確認（HTTP/HTTPS 両対応） |
| VM 自動作成 | 仮想スイッチ・ディスクパス・VM プロファイル（vCPU/メモリ/ディスクサイズ等）を入力するだけで Azure Local評価VM を構築 |
| VM 自動設定 | ネットワークアダプター名変更、固定 IP/DNS 設定、Hyper-V 役割の有効化を自動実行 |
| 自動デプロイ | 1 画面の入力で、VM 作成・OS 自動インストール（Autounattend.xml）・S2D ディスク追加・VM 初期設定を一括実行。**Microsoft Learn に記載のない、サポートされない方法**です（後述） |
| 設定の保存/読込 | 入力したパラメータを JSON として保存し、いつでも読み込んで再利用可能（2 つのデプロイ方式で同じファイルを利用可能） |

## スクリーンショット

![1. 作成](../images/ui1.png)
![2. 初期設定](../images/ui2.png)

## 仕組み

```mermaid
flowchart LR
    A[GUI 入力] -->|JSON化| B[ローカル PC]
    B -->|WinRM: New-PSSession| C[Windows Server\nHyper-V ホスト]
    B -->|スクリプト転送\nBase64| C
    C -->|build.ps1| D[Azure Local評価VM 作成]
    C -->|setup.ps1| E[VM 内ネットワーク設定]
    C -->|new-unattend-iso.ps1\ninstall-os.ps1\n自動デプロイのみ| F[OS 自動インストール]
```

1. GUI で入力したパラメータ（`ALVDVariables`）を JSON 化し、ローカルの設定ディレクトリに保存
2. `New-PSSession` で Hyper-V ホストへ接続し、必要なスクリプトと JSON を Base64 化して転送
3. リモートセッション上でスクリプト（`build.ps1` / `setup.ps1`）を実行
4. 実行結果を GUI にフィードバックし、成功すれば次のフェーズへ

デプロイ方式は接続情報画面で選択します。

| デプロイ方式 | 流れ |
|---|---|
| **推奨デプロイ** | Phase.1（VM 作成）→ OS を手動インストール → Phase.2（初期設定） |
| **自動デプロイ** | データディスクなしで Phase.1 → OS 自動インストール → S2D ディスクの作成・接続 → Phase.2 を一括実行 |

> [!WARNING]
> **自動デプロイ**は **Microsoft Learn に記載のない、サポートされない方法**です。利用前に注意事項の確認が必要です。検証・学習環境でのみ使用してください。

自動デプロイでは、`Autounattend.xml` を含む ISO イメージを Hyper-V ホスト上で IMAPI2（Windows 標準のイメージ作成 API）により作成し、2 つ目の DVD ドライブとして VM に接続します。OS インストールの完了は、管理者資格情報が PowerShell Direct で受け付けられることで判定します。S2D ディスクは、Windows セットアップのディスク選択を妨げないよう、OS インストール後に作成します。コンピューター名と管理者パスワードは `Autounattend.xml` の変数で、画面で入力します（パスワードは JSON ファイルに保存されません）。

## 必要要件

**クライアント PC（ALVD 実行環境）**
- Windows（`powershell.exe`）／ macOS・Linux（PowerShell 7 系 `pwsh` が必要）

> [!WARNING]
> macOS・Linuxについては、未検証です。

**デプロイ先 Windows Server (Hyper-V) ホスト**
- Windows Server 2022 / Windows 11 以降
- PowerShell Remoting (WinRM) 有効化済み（リモートホストの場合のみ）
- Hyper-V 役割 有効化済み

**ローカルホスト（ALVD を実行している PC の Hyper-V）を使う場合**
- Windows のみ対応
- ALVD を**管理者として実行**して起動すること
- WinRM の設定は不要

## インストール

### ビルド済みバイナリを使う

[Releases](../../../releases) から Windows OS 向けの実行ファイルをダウンロードしてください。

- Windows: `alvd.exe`

### ソースからビルドする

ビルドするには、以下のソフトウェアが必要です。

- [Go](https://go.dev/) 1.25 or later
- [Node.js](https://nodejs.org/) 22 or later (LTS only)
- [Wails](https://wails.io/) v2
 
```bash
# リポジトリを取得
git clone https://github.com/kokoroq/alvd.git
cd alvd

# ライブラリやツールをダウンロード
cd frontend
npm install

# 依存関係のインストール & ビルド
cd ..
wails build
```

生成物は `build/bin/` に出力されます。

## 使い方

準備. （リモートホストを使う場合のみ）**Hyper-V ホスト**で PowerShell Remoting を有効化していない場合は、次のコマンドを実行
```powershell
Enable-PSRemoting -Force
```

1. アプリを起動し、**接続情報画面**で接続先と**デプロイ方式**を選択
   - **リモートホスト**: Hyper-V ホストのホスト名/IP・ポート・認証情報を入力して接続
   - **ローカルホスト**: 入力不要。ALVD を実行している PC の Hyper-V 上に直接構築（ALVD を管理者として起動する必要あり）
   - **推奨デプロイ**: 以降の手順 2〜4 を実施
   - **自動デプロイ**: 1 画面にすべてのパラメーター（ゲスト OS のコンピューター名・管理者パスワードを含む）を入力し「自動デプロイ開始」。手順 2〜4 は自動で行われるため、完了後に手順 5 へ進む
2. **「1. 作成」タブ**で Azure Local評価VM で使用する仮想スイッチ・ディスクパス・VM プロファイル（vCPU/メモリ/ディスクサイズ等）を入力し「作成開始」
3. **Hyper-V ホスト上**で作成された VM を起動し、Azure Stack HCI OS をインストール (OS インストール後、必要に応じてホスト名を変更)
4. **「2. 初期設定」タブ**で VM の認証情報・IPv4/DNS 設定・NTP サーバー・タイムゾーン（いずれも任意）を入力し「完了」を押すと、タイムゾーン設定、ネットワーク設定、NTP クライアント設定、Hyper-V 役割の有効化まで自動実行
5. [Azure Localのドキュメント](https://learn.microsoft.com/ja-jp/azure/azure-local/deploy/deployment-introduction)を参考に、Azure Arc登録、Azure Localデプロイを実施

入力内容は「名前を付けて保存 / ファイルを開く」でいつでも JSON として保存・再利用可能。ファイル形式は 2 つのデプロイ方式で共通のため、一方で保存したファイルをもう一方で開けます。

## ログ

| OS | ログの保存先 |
|---|---|
| Windows | `%LOCALAPPDATA%\Temp\alvd\logs` |
| macOS | `~/Library/Logs/alvd` |
| Linux | `$XDG_STATE_HOME/alvd/logs` (既定: `~/.local/state/alvd/logs`) |

ファイル名: `alvd_<操作名>_<yyyymmdd_hhmmss.mmm>.log` (例: `alvd_create_20260101_120000.123.log`)

## プロジェクト構成

```
alvd/
├── main.go                     # エントリーポイント（Wails 起動）
├── app.go, app_*.go, dto.go    # フロントエンドから呼ばれる API（薄い層。処理本体は internal/）
├── internal/
│   ├── msg/                      # 画面へ返すメッセージコード（文言はロケールファイル）
│   ├── applog/                   # ログファイル
│   ├── pwsh/                     # クライアント PC での PowerShell 実行
│   ├── host/                     # Hyper-V ホスト: セッション・資材転送・スクリプト呼び出し・事前チェック
│   ├── config/                   # パラメーター（alvd.json）と検証
│   ├── unattend/                 # Autounattend.xml の生成
│   └── deploy/                   # ワークフロー: 推奨デプロイ・自動デプロイ
├── assets/                     # Hyper-V ホストへ転送して使う資材（バイナリに埋め込み）
│   ├── alvd-common.ps1           # スクリプト共通関数
│   ├── build.ps1                 # Azure Local評価VM の作成
│   ├── setup.ps1                 # VM 内ネットワーク設定・Hyper-V 役割有効化
│   ├── test-vmconnection.ps1     # VM への認証・接続確認
│   ├── new-unattend-iso.ps1      # （自動デプロイ）Autounattend.xml の ISO 作成
│   ├── install-os.ps1            # （自動デプロイ）OS の自動インストール
│   ├── add-datadisks.ps1         # （自動デプロイ）S2D ディスクの作成・接続
│   └── Autounattend.xml          # （自動デプロイ）応答ファイルのテンプレート
├── frontend/src/
│   ├── App.jsx                    # 画面遷移制御
│   ├── i18n.jsx                   # 言語処理（locales/*.js を自動検出）
│   ├── locales/                   # 画面に表示する文字のすべて（言語ごとに 1 ファイル）
│   ├── components/                # 各画面（ConnectionPage, RecommendedDeployPage, AutoDeployPage ほか）
│   │   └── common/                  # 画面共通の部品
│   ├── hooks/                     # デプロイ画面共通の状態管理
│   └── lib/                       # 入力項目定義・検証・ヘルパー
└── build/                       # Wails ビルド成果物・プラットフォーム別リソース
```

## 開発

```bash
# ライブ開発モード（フロントエンドのホットリロード付き）
wails dev
```

`http://localhost:34115` に接続すると、ブラウザの DevTools から Go 側の関数を直接呼び出せます。ビルド設定は `wails.json` で管理されています。

確認（リリース前に実行）:

```bash
go test ./...                          # バックエンド（pwsh があればスクリプトの構文も検証）
cd frontend
npm test                               # 画面・ヘルパー
npm run check:locales                  # 表示文字がすべて src/locales/*.js にあり、全言語が揃っていること
npm run format:check                   # コードスタイル (Prettier)。`npm run format` で整形。Go は `gofmt -l .`
```

### 言語の追加

`frontend/src/locales/ja.js` を `<言語コード>.js`（例: `fr.js`）にコピーして値を翻訳し、`'lang.label'` に言語名を設定します。言語選択に自動で追加されます。バックエンドはメッセージコード（`internal/msg/codes.go`）しか返さないため、Go のコード変更は不要です。足りないキーは `npm run check:locales` が教えてくれます。

## Language

**[English](../README.md)**

## License

ALVD is distributed under `MIT License`. See [LICENSE](../LICENSE)  
本アプリケーションはサードパーティのライブラリ、ツール等を使用しています。[THIRD_PARTY_NOTICES](../THIRD_PARTY_NOTICES.md)  

<div align="center">
Copyright © 2026 - present <a href="https://github.com/kokoroq">kokoroq</a>

</div>
