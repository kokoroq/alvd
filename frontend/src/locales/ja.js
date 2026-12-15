// Japanese messages. Keys are shared with en.js. {name} placeholders are replaced by t(key, {name: ...}).
export default {
    // --- common ---
    'common.eg': '例:',
    'common.select': '選択してください',
    'common.required': '入力してください',
    'common.digits': '半角数字で入力してください',
    'common.min1': '1以上の値を入力してください',
    'common.ipv4': '有効なIPv4アドレスを入力してください（例: 192.168.1.10）',
    'common.prefix': '0〜32の範囲で入力してください',
    'common.ntp':
        'NTPサーバーはホスト名またはIPアドレスで入力してください（複数の場合はカンマまたはスペース区切り）: {value}',
    'common.language': '言語',

    // --- App / navbar ---
    'nav.server': '接続サーバー',
    'nav.notConnected': '未接続',
    'nav.connected': '接続済み',
    'nav.localhost': 'localhost (ローカル)',

    // --- ConnectionPage ---
    'conn.title': 'Windows Server (Hyper-V) ログイン',
    'conn.desc1': 'Azure LocalをデプロイするWindows Server (Hyper-V)の接続情報を入力してください',
    'conn.desc2':
        '仮想環境へのAzure LocalデプロイはWindows Server 2022、Windows 11、またはそれ以降のバージョンで利用可能です',
    'conn.moreBefore': '詳しくは',
    'conn.moreLink': 'Azure Local 仮想展開 | Microsoft Learn',
    'conn.moreAfter': 'をご覧ください',
    'conn.learnUrl': 'https://learn.microsoft.com/ja-jp/azure/azure-local/deploy/deployment-virtual',
    'conn.target': '接続先',
    'conn.targetAria': '接続先の選択',
    'conn.modeRemote': 'リモートホスト',
    'conn.modeLocal': 'ローカルホスト',
    'conn.localUnsupported': 'ローカルホストはWindowsでのみ選択できます',
    'conn.localInfo': 'このPC上のHyper-Vに直接Azure Local評価VMを構築します。ホスト名や認証情報の入力は不要です。',
    'conn.localReq1a': 'ALVDを',
    'conn.localReq1b': '管理者として実行',
    'conn.localReq1c': 'している必要があります',
    'conn.localReq2': 'このPCでHyper-Vが有効化されている必要があります',
    'conn.host': 'ホスト名 / IPアドレス',
    'conn.hostPh': '例: 192.168.1.10 または server01.domain.local',
    'conn.port': 'ポート',
    'conn.useSSL': 'WinRM over HTTPS (SSL) を使用する',
    'conn.username': 'ユーザー名',
    'conn.usernamePh': '例: DOMAIN\\administrator',
    'conn.password': 'パスワード',
    'conn.test': '接続テスト',
    'conn.saveNext': '保存して次へ',
    'conn.busy': '処理中...',

    // --- ALVDMainPage: tabs / sections / fields ---
    'main.menu': 'メニュー',
    'main.back': '接続情報に戻る',
    'tab1.label': '1. 作成',
    'tab1.title': 'Azure Local用VMの作成',
    'tab2.label': '2. 初期設定',
    'tab2.title': 'Azure Local用VMの初期設定',

    's.vswitch': '仮想スイッチ',
    'f.selectSwitch': '仮想スイッチ',
    'f.selectSwitch.existing': '既存の仮想スイッチを使用する',
    'f.selectSwitch.new': '新規に外部スイッチを作成する',
    'f.existExternalSwitchName': '既存の外部スイッチ名',
    'f.existExternalSwitchName.ph': '例: Existing_vSwitch01',
    'f.newExternalSwitchName': '新規外部スイッチ名',
    'f.newExternalSwitchName.ph': '例: New_vSwitch01',
    'f.networkAdapterName': 'ネットワークアダプター名',
    'f.networkAdapterName.ph': '例: Ethernet',

    's.paths': '構成ファイルパス',
    'f.vhdxPath': 'VHDX パス',
    'f.vmConfigPath': 'VM 構成ファイルパス',
    'f.isoPath': 'ISO パス',

    's.profile': 'VM プロファイル',
    'f.nodeName': 'ノード名',
    'f.vCPUCount': 'vCPU 数',
    'f.vmMemory': 'メモリ (GB)',
    'f.bootDiskSize': '起動ディスクサイズ (GB)',
    'f.s2DDiskCount': 'S2D ディスク数',
    'f.s2DDiskSize': 'S2D ディスクサイズ (GB)',

    's.vmcred': 'Azure Local仮想マシンのユーザー認証情報',
    'f.vmUsername': '仮想マシンのユーザー名',
    'f.vmPassword': '仮想マシンのパスワード',

    's.network': 'ネットワーク設定',
    'f.ipv4Address': 'IPv4 アドレス',
    'f.prefixLength': 'サブネットマスクのプレフィックス長',
    'f.defaultGateway': 'デフォルトゲートウェイ',
    'f.dnsAddress': 'DNS アドレス',

    's.ntp': '時刻設定（NTP・タイムゾーン）',
    'f.ntpServers': 'NTPサーバー (任意)',
    'f.ntpServers.ph': '例: ntp.nict.jp, time.windows.com',
    'f.ntpServers.help':
        'VM内のNTPクライアント(Windows Time)の同期元です。複数指定する場合はカンマまたはスペースで区切ってください。空欄の場合は設定しません。',

    // --- ALVDMainPage: actions ---
    'main.saveAs': '名前を付けて保存',
    'main.open': 'ファイルを開く',
    'main.vmTest': 'VM接続テスト',
    'main.deploying': 'デプロイ中...',
    'main.start': '作成開始',
    'main.finish': 'セットアップ',
    'main.errFields': '入力内容に誤りがあります。赤枠の項目を確認してください。',
    'main.errFieldsNode': '入力内容に誤りがあります。「1. 作成」タブのノード名、および赤枠の項目を確認してください。',

    // --- Third-party notices ---
    'notices.link': 'ライセンス',
    'notices.title': 'ライセンス表記',
    'notices.close': '閉じる',
    'notices.loading': '読み込み中...',
    'notices.loadError': 'ライセンス表記を読み込めませんでした。',
    'notices.empty': '表示できる内容がありません。',
    'notices.appSection': 'ALVD ライセンス',
    'notices.thirdPartySection': 'サードパーティライセンス',
    'notices.appLoadError': 'ALVDのライセンスを読み込めませんでした。',
    'notices.thirdPartyLoadError': 'サードパーティライセンスを読み込めませんでした。',

    // --- language / app ---
    'lang.label': '日本語',
    'app.title': 'ALVD tool',
    'app.copyright': '© 2026 - present kokoroq.',

    // --- common (added) ---
    'common.logFile': 'ログファイル: ',
    'common.cancel': 'キャンセル',
    'common.computerName':
        'コンピューター名は15文字以内の半角英数字とハイフンで入力してください（先頭・末尾のハイフン、数字のみは不可）',
    'common.passwordComplexity': '14文字以上で、大文字・小文字・数字・特殊文字をそれぞれ1文字以上含めてください',
    'common.passwordMismatch': 'パスワードが一致しません',

    // --- navbar: deploy mode ---
    'nav.mode.recommended': '推奨デプロイ',
    'nav.mode.auto': '自動デプロイ',

    // --- ConnectionPage: deploy mode ---
    'conn.deployMode': 'デプロイ方式',
    'conn.deployModeAria': 'デプロイ方式の選択',
    'conn.mode.recommended': '推奨デプロイ',
    'conn.mode.recommended.desc': 'VMの作成と初期設定を2つのステップで実行します。OSのインストールは手動で行います。',
    'conn.mode.auto': '自動デプロイ',
    'conn.mode.auto.desc': 'VMの作成、OSの自動インストール、初期設定までを、1画面の入力で一括実行します。',
    'conn.mode.auto.warn': '自動デプロイはMicrosoft Learnに記載のない、サポートされない方式です。',

    // --- Auto deploy warning dialog (OVL-02) ---
    'autoWarn.title': '自動デプロイに関する注意',
    'autoWarn.lead': '自動デプロイは、次の点を理解したうえでご利用ください。',
    'autoWarn.item1':
        'この方法は「仮想Azure Localシステムをデプロイする | Microsoft Learn」に記載のない方法であり、サポートされない手法です。',
    'autoWarn.item2':
        'Autounattend.xmlによるOSの自動インストールを行います。VMのブートディスクは初期化され、指定したコンピューター名と管理者パスワードがゲストOSに設定されます。',
    'autoWarn.item3': '検証・学習環境の構築にのみ使用してください。',
    'autoWarn.confirm': '上記を理解しました',
    'autoWarn.proceed': '理解して進む',

    // --- AutoDeployPage (SCR-03) ---
    'auto.title': '自動デプロイ',
    'auto.banner':
        'この方法はMicrosoft Learnに記載のない、サポートされない手法です。検証・学習環境でのみ使用してください。',
    'auto.desc': '次の内容で、VMの作成、OSの自動インストール、S2Dディスクの追加、初期設定を一括で実行します。',
    'auto.time':
        'OSのインストールには時間がかかります（目安: 20〜40分、最大90分）。完了するまでこの画面を閉じないでください。',
    'auto.progress': '実行状況',
    'auto.stage.createVM': 'VMの作成（仮想スイッチ・ブートディスク・vNIC）',
    'auto.stage.unattendISO': '応答ファイル(Autounattend.xml)のISO作成・接続',
    'auto.stage.installOS': 'OSの自動インストール',
    'auto.stage.dataDisks': 'S2Dディスクの作成・接続',
    'auto.stage.setup': 'VMの初期設定（ネットワーク・NTP・Hyper-V）',
    'auto.state.pending': '待機中',
    'auto.state.running': '実行中',
    'auto.state.done': '完了',
    'auto.state.failed': '失敗',
    'auto.start': '自動デプロイ開始',
    'auto.running': '自動デプロイ中...',
    's.guest': 'ゲストOS（Autounattend.xml）',
    'f.computerName': 'コンピューター名',
    'f.computerName.ph': '例: AL-Node1',
    'f.computerName.help': 'ゲストOSのコンピューター名です。VM名（ノード名）とは別に指定します。',
    'f.adminAccount': '管理者アカウント',
    'f.adminPassword': '管理者パスワード',
    'f.adminPassword.help':
        'ゲストOSの Administrator のパスワードです。14文字以上で、大文字・小文字・数字・特殊文字をそれぞれ1文字以上含めてください。',
    'f.adminPasswordConfirm': '管理者パスワード（確認）',
    'main.dialog.save': '構成ファイル(json)の保存先を選択してください',
    'main.dialog.open': '読み込む構成ファイル(json)を選択してください',

    // --- Messages returned by the backend (codes: internal/msg/codes.go) ---
    'msg.busy': '別のデプロイが実行中です。完了するまでお待ちください。',
    'msg.unexpected': '予期しないエラーが発生しました。',
    'msg.host.noLogin': 'Windows Server (Hyper-V)のログイン情報がありません',
    'msg.conn.required': 'ホスト名・ユーザー名・パスワードは必須です。',
    'msg.conn.none': '接続情報が入力されていません。',
    'msg.conn.verified': '接続情報を確認しました。',
    'msg.conn.success': '接続に成功しました。 ( Hostname->  {host}:{port})',
    'msg.conn.failed': '接続に失敗しました。',
    'msg.conn.testError': '接続テストでエラーが発生しました。',
    'msg.local.windowsOnly': 'ローカルホストでの構築はWindowsでのみ利用できます。リモートホストを選択してください。',
    'msg.local.verified': 'ローカルホストのHyper-Vを確認しました。',
    'msg.local.available': 'ローカルホストのHyper-Vを利用できます。(管理者権限 / Hyper-V管理サービス OK)',
    'msg.local.notAdmin':
        'ローカルホストのHyper-Vを操作するには管理者権限が必要です。ALVDを「管理者として実行」で起動し直してください。',
    'msg.local.noHyperV': 'このPCではHyper-V(vmms)が見つかりません。Hyper-Vの役割/機能を有効化し、再起動してください。',
    'msg.local.vmmsStopped': 'Hyper-V仮想マシン管理サービス(vmms)が停止しています。サービスを開始してください。',
    'msg.local.noModule':
        'Hyper-Vの PowerShell モジュールが見つかりません。「Hyper-V モジュール for Windows PowerShell」を有効化してください。',
    'msg.local.checkError': 'ローカルホストの確認でエラーが発生しました。',
    'msg.local.checkUnknown': 'ローカルホストの確認結果を判定できませんでした。',
    'msg.trusted.added': 'TrustedHostsに {host} を追加しました。',
    'msg.trusted.notAdmin':
        "[注意] {host} はTrustedHostsに未登録です。接続に失敗する場合は、ALVDを「管理者として実行」で起動し直すか、管理者のPowerShellで次を実行してください: Set-Item WSMan:\\localhost\\Client\\TrustedHosts -Value '{host}' -Concatenate -Force",
    'msg.trusted.failed': 'TrustedHostsの確認・設定に失敗しました。',
    'msg.trusted.unknown': 'TrustedHostsの確認結果を判定できませんでした。',
    'msg.vm.credRequired': 'Azure Local仮想マシンのユーザー名・パスワードは必須です。',
    'msg.vm.credVerified': 'VMの認証情報を確認しました。',
    'msg.vm.credMissing': 'Azure Local仮想マシンの認証情報がありません',
    'msg.vmtest.error': 'VM接続テストでエラーが発生しました。',
    'msg.vmtest.ok': 'VMへの接続を確認しました',
    'msg.vmtest.authFailed': 'VMへの認証に失敗しました: {reason}',
    'msg.vmtest.parseFailed': '結果の解析に失敗しました。',
    'msg.vmtest.timeout': 'VM接続テストの結果を取得できませんでした（タイムアウト）',
    'msg.ntp.invalid': 'NTPサーバーの指定が正しくありません: {value}',
    'msg.computerName.invalid':
        'コンピューター名が正しくありません。15文字以内の半角英数字とハイフンで指定してください（数字のみは不可）。',
    'msg.password.required': '管理者パスワードを入力してください。',
    'msg.password.complexity':
        '管理者パスワードは14文字以上で、大文字・小文字・数字・特殊文字をそれぞれ1文字以上含める必要があります。',
    'msg.phase.unsupported': '未対応のフェーズです: {phase}',
    'msg.json.saveCancelled': '保存がキャンセルされました',
    'msg.json.saveFailed': 'JSONファイルの保存でエラーが発生しました: {detail}',
    'msg.json.saved': '{path} に保存しました({bytes} bytes)',
    'msg.json.loadCancelled': '読み込みがキャンセルされました',
    'msg.json.loadFailed': 'JSONのロードに失敗しました: {detail}',
    'msg.json.loaded': '{path} を読み込みました',
    'msg.json.newerSchema':
        'このファイルは新しいバージョンの ALVD で保存されています(schemaVersion {fileVersion} / 対応: {supported})。このバージョンが認識できる設定のみ読み込みました。値を確認してください。',
    'msg.create.failed': '作成に失敗しました。',
    'msg.create.success': '作成が成功しました。Hyper-VホストでOSをインストールしてください。',
    'msg.setup.failed': 'セットアップに失敗しました。',
    'msg.setup.success': 'セットアップが完了しました。Azure Arcの設定を行ってください。',
    'msg.auto.failed': '自動デプロイに失敗しました。',
    'msg.auto.success': '自動デプロイが完了しました。Azure Arcの設定を行ってください。',

    // --- time zone (setup of the VM) ---
    'f.timeZone': 'タイムゾーン (任意)',
    'f.timeZone.none': '変更しない',
    'f.timeZone.help':
        'VMのタイムゾーンです。NTPサーバーの設定とは独立して設定されます。「変更しない」の場合はVMの現在の設定のままです。',
    'common.timeZone': 'タイムゾーンはWindowsのタイムゾーンID(例: Tokyo Standard Time)で指定してください: {value}',
    'msg.timezone.invalid': 'タイムゾーンの指定が正しくありません: {value}',

    // --- picking a path on the host ---
    'browse.button': '参照...',
    'browse.hint.folder': 'ホスト上のフォルダーをマウスで選択します',
    'browse.hint.file': 'ホスト上のファイルをマウスで選択します',
    'browse.title.folder': 'ホストのフォルダーを選択',
    'browse.title.file': 'ホストのファイルを選択',
    'browse.address': 'ホスト上のパス',
    'browse.addressPh': '例: D:\\Hyper-V (Enterで移動)',
    'browse.breadcrumb': 'パスの階層',
    'browse.go': '移動',
    'browse.up': '1つ上のフォルダーへ',
    'browse.refresh': '再読み込み',
    'browse.drives': 'ドライブ',
    'browse.loading': 'ホストから読み込み中...',
    'browse.empty': '表示できる項目がありません。',
    'browse.notFound': '指定されたパスは存在しないため、存在する親フォルダーを表示しています。',
    'browse.truncated':
        '項目が多いため、先頭の{count}件のみ表示しています。上のパス欄に直接入力して移動することもできます。',
    'browse.showAll': 'すべてのファイルを表示',
    'browse.chosen': '選択中: ',
    'browse.selectFolder': 'このフォルダーを選択',
    'browse.selectFile': '選択',
    'msg.browse.invalid': 'このパスは指定できません(長すぎるか、使用できない文字が含まれています)。',
    'msg.browse.denied': '{path} にアクセスできません(アクセスが拒否されました)。',
    'msg.browse.failed': 'ホストのフォルダー一覧を取得できませんでした。',

    // --- picking a virtual switch / network adapter of the host ---
    'hostpick.button': '一覧から選択...',
    'hostpick.hint.switch': 'ホストにある仮想スイッチを一覧から選択します',
    'hostpick.hint.adapter': 'ホストの物理ネットワークアダプターを一覧から選択します',
    'hostpick.title.switch': 'ホストの仮想スイッチを選択',
    'hostpick.title.adapter': 'ホストのネットワークアダプターを選択',
    'hostpick.adapterNote': '仮想スイッチで使用中のアダプターは選択できません。',
    'hostpick.emptySwitch': 'このホストには仮想スイッチがありません。「新規作成」を選択してください。',
    'hostpick.emptyAdapter': '利用できる物理ネットワークアダプターが見つかりません。',
    'hostpick.uses': '使用アダプター',
    'hostpick.inUse': '仮想スイッチ「{name}」で使用中',
    'msg.network.failed': 'ホストの仮想スイッチ／ネットワークアダプターの一覧を取得できませんでした。',
    'msg.host.accessdenied':
        'ホストにサインインできませんでした(アクセスが拒否されました)。次を確認してください。①接続情報のユーザー名とパスワード(ドメインアカウントは「ドメイン名\\ユーザー名」)。②そのユーザーがホストの Administrators グループに属していること。③組み込みの Administrator 以外のローカルアカウントの場合は、リモート接続に対する UAC の制限(ホストのレジストリ LocalAccountTokenFilterPolicy)。なお「接続情報の保存」は認証を確認しないため、サインインの失敗はここで初めて分かります。',
}
