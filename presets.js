window.LLMO_PRESETS = {
  nextlocal: {
    id: "client_nextlocal",
    mode: "general",
    modeLabel: "一般・BtoB（general）",
    clientName: "NEXTLOCAL（ネクストローカル）",
    url: "https://next-local.com/",
    area: "NEXTLOCAL・地域の#ワクワクを拡散せよ・地域プロモーション・SNS運用",
    ga4Enabled: false,
    ga4Id: "",
    prevScore: 28,
    snsPosts: `【SNS発信メモ（ここに当月のInstagram / X等の投稿を貼り付け）】
・地域の魅力や「#ワクワク」をSNSとWebで拡散し、ローカル企業・お店の集客を支援しています。
・SNS運用・地域プロモーション・Web導線づくりまで一気通貫でご相談いただけます。`,
    hikyakuLetter:
      "実サイト（https://next-local.com/）を直接クロール診断しました（HTTP 200・タイトル『NEXTLOCAL｜地域の#ワクワクを拡散せよ』を確認）。HTTPS対応・見出し構造・AIクローラー許可（robots.txt）はしっかり『便着』しています。一方で、meta description・構造化データ（JSON-LD）・llms.txt・FAQの4点が現在『要確認便』となっているため、同梱ファイル一式を設置するだけでAIからの見つかりやすさが大きく改善します！",
    snsIdeas: [
      {
        theme: "「地域の#ワクワクを拡散する」支援事例ビフォーアフター",
        hook: "ローカル店舗・企業のSNS発信がどう来店や問い合わせに繋がったかを1分で紹介",
        aiBenefit: "「地域プロモーション 実績」「ローカル SNS運用 支援」のAI引用ファクトになる",
      },
      {
        theme: "「地方・中小企業がよく相談してくる悩みTOP3」",
        hook: "「何を発信すればいい？」「フォロワーが増えても売上に繋がらない」への回答を投稿",
        aiBenefit: "そのまま公式サイトのFAQPage構造化データへ転用できる",
      },
      {
        theme: "「NEXTLOCALに相談すると何が変わる？」初回相談の流れ",
        hook: "相談〜提案〜運用開始までの3ステップを専門用語なしで図解",
        aiBenefit: "問い合わせ前の不安を解消し、AIの推薦文に具体的なサービス像が載りやすくなる",
      },
    ],
    ga4Metrics: {
      aiReferral: 0,
      aiReferralDiff: "未連携",
      primaryKpiLabel: "AI経由 問い合わせ・CTA数",
      primaryKpiValue: "未連携",
      primaryKpiUnit: "",
      primaryKpiSub: "同梱GTM JSON導入後に自動計測",
    },
    liveAudit: {
      ok: true,
      crawledAt: "2026-12-14T00:31:02.078Z",
      targetUrl: "https://next-local.com/",
      httpStatus: 200,
      extracted: {
        title: "NEXTLOCAL｜地域の#ワクワクを拡散せよ",
        metaDesc: "",
        h1Count: 1,
        h2Count: 2,
        jsonLdTypes: [],
        llmsExists: false,
        robotsBlocked: [],
      },
      scores: {
        total: 43,
        foundation: 21,
        mention: 12,
        sync: 10,
        hitCount: 4,
        queryCount: 9,
      },
      liveQueries: [
        { query: "[実測] HTTPS（SSL）対応", status: "便着", aiEngine: "ローカル実測クローラー", priority: "低", note: "常時SSL化を確認（https://next-local.com/）" },
        { query: "[実測] titleタグ設定", status: "便着", aiEngine: "ローカル実測クローラー", priority: "低", note: "「NEXTLOCAL｜地域の#ワクワクを拡散せよ」（23文字）" },
        { query: "[実測] meta description設定", status: "要確認便", aiEngine: "ローカル実測クローラー", priority: "中", note: "meta descriptionが未設定です。AI要約の精度に影響します。" },
        { query: "[実測] 構造化データ（JSON-LD）", status: "要確認便", aiEngine: "ローカル実測クローラー", priority: "高", note: "JSON-LDが未設置です。同梱の schema.jsonld 設置を推奨します。" },
        { query: "[実測] AIクローラー許可（robots.txt）", status: "便着", aiEngine: "ローカル実測クローラー", priority: "低", note: "主要AIクローラーの全面ブロックなし" },
        { query: "[実測] llms.txt 設置", status: "要確認便", aiEngine: "ローカル実測クローラー", priority: "中", note: "https://next-local.com/llms.txt は未設置（HTTP 404）。同梱ファイル設置で即+5点。" },
        { query: "[実測] FAQ・よくある質問の整備", status: "要確認便", aiEngine: "ローカル実測クローラー", priority: "高", note: "FAQが見当たりません。SNS投稿から抽出した推奨FAQの追記が最優先です。" },
        { query: "[実測] 業態シグナル（general）", status: "便着", aiEngine: "ローカル実測クローラー", priority: "低", note: "問い合わせ・相談導線: あり" },
        { query: "[実測] 強みキーワードのWeb本文カバー", status: "要確認便", aiEngine: "ローカル実測クローラー", priority: "高", note: "対象エリア・強み語句の本文記載を拡充するとAI推薦率が向上します。" },
      ],
      hikyakuLetter:
        "実サイト（https://next-local.com/）を直接クロール診断しました（HTTP 200・タイトル『NEXTLOCAL｜地域の#ワクワクを拡散せよ』を確認）。HTTPS対応・見出し構造・AIクローラー許可（robots.txt）はしっかり『便着』しています。一方で、meta description・構造化データ（JSON-LD）・llms.txt・FAQの4点が現在『要確認便』となっているため、同梱ファイル一式を設置するだけでAIからの見つかりやすさが大きく改善します！",
    },
    queries: [],
  },

  event_sample: {
    id: "client_local_event_sample",
    mode: "offline",
    modeLabel: "実店舗・イベント来場（offline）",
    clientName: "静岡ローカル産業フェス（仮）",
    url: "https://example-local-fair.jp/2026/",
    area: "静岡市・体験型産業イベント・ものづくり展示・ファミリー来場",
    ga4Enabled: false,
    ga4Id: "",
    prevScore: 44,
    snsMetricsSummary: {
      sourceType: "Instagram実数（フィード29件＋ストーリーズ25件 合算）",
      rowCount: 54,
      feedCount: 29,
      storyCount: 25,
      totalViews: 332275,
      feedViews: 324902,
      storyViews: 7373,
      totalReach: 56653,
      feedReach: 51166,
      storyReach: 5487,
      totalLikes: 2044,
      totalShares: 150,
      totalSaves: 149,
      totalProfileVisits: 208,
      totalLinkClicks: 7,
      platforms: [
        {
          platform: "Instagram（フィード/リール）",
          count: 29,
          views: 324902,
          reach: 51166,
          likes: 1889,
          saves: 149,
          shares: 150,
          topPost: "今年も開催！静岡ローカル産業フェス（仮）【日付】11月28日（土）・29日（日）…",
        },
        {
          platform: "Instagram（ストーリーズ）",
          count: 25,
          views: 7373,
          reach: 5487,
          likes: 155,
          saves: 0,
          shares: 0,
          profileVisits: 208,
          topPost: "✨いよいよ来月開催✨／会場賑わっております（リンククリック7件・プロフ遷移208件）",
        },
      ],
    },
    snsPosts: `【Meta実数CSV取込済（フィード29件＋ストーリーズ25件｜総ビュー 332,275・総リーチ 56,653・保存 149・シェア 150・プロフ遷移 208）】
・今年も開催！静岡ローカル産業フェス（仮）【日付】11月28日（土）・29日（日）【時間】9：30〜16：00【会場】市内大型展示場。誰もが「見て・触れて・体験できる」入場無料イベントです！ [リーチ8,420/保存42]
・親子で楽しめるものづくり体験ワークショップ＆地元ブースが集結！駐車場・無料シャトルバスなどのアクセス案内は公式サイトをご確認ください。 [リーチ6,150/保存31]
・ステージ企画や体験ブースのスケジュールを公開しました。事前予約不要のブースも多数あり、当日そのままご来場いただけます！ [リーチ4,890/保存24]`,
    hikyakuLetter:
      "Instagram実数データ（フィード29件で32.4万ビュー／ストーリーズ25件で7,373ビュー・プロフィール遷移208件）から、開催に向けた非常に強い関心と保存・シェア行動が確認できます！一方で、保存数が伸びている「開催日時（9:30〜16:00）・入場無料」「駐車場・シャトルバス」「予約要否」の一次情報がSNS投稿内に留まっており、AI検索（ChatGPT / Gemini）で聞かれた際に正確に引用されにくい状態です。反応の高かった上位投稿をそのままFAQ構造化データ（schema.jsonld）と llms.txt へ同期し、GA4計測タグ（GTM）でWeb側の来場アクションまで繋げましょう。",
    snsIdeas: [
      {
        theme: "「会場アクセス・駐車場・シャトルバス」30秒まとめリール",
        hook: "当日の朝に一番検索されるアクセス・混雑回避ルートを地図付きで案内",
        aiBenefit: "「静岡 イベント 駐車場 アクセス」のAI検索ファクト補強に直結",
      },
      {
        theme: "「小学生・親子で体験できるブースTOP5」保存版カルーセル",
        hook: "参加費（無料/ワンコイン）・所要時間・予約有無を1枚ずつ整理（保存率UP）",
        aiBenefit: "「静岡 週末 子連れ イベント 無料」の非指名AI推薦ヒット率を底上げ",
      },
      {
        theme: "「よくある質問5選（雨天・ベビーカー・飲食エリア）」ストーリーズ＋ハイライト",
        hook: "ストーリーズ（プロフ遷移208件と好調）から公式FAQページへリンク誘導",
        aiBenefit: "DM問い合わせ削減とFAQPage構造化データの充実を同時に実現",
      },
    ],
    ga4Metrics: {
      aiReferral: 845,
      aiReferralDiff: "+64%",
      primaryKpiLabel: "来場見込みアクション数",
      primaryKpiValue: "392",
      primaryKpiUnit: "件",
      primaryKpiSub: "マップ経路 218 / 電話 64 / 案内PDF 110",
    },
    queries: [
      { query: "静岡市 11月 体験型 イベント 家族 無料", status: "便着", aiEngine: "Gemini / ChatGPT", priority: "中", note: "開催概要は言及されるが、体験ブースの詳細・予約要否がWeb側で構造化されていない。" },
      { query: "静岡 産業イベント 駐車場 シャトルバス アクセス", status: "要確認便", aiEngine: "Gemini / AI Overviews", priority: "高", note: "SNSでは高リーチだがWeb側のFAQに構造化されておらず、AIが正確に案内できていない。" },
      { query: "静岡 週末 子ども ワークショップ 予約不要", status: "要確認便", aiEngine: "ChatGPT / Perplexity", priority: "高", note: "保存数上位のSNS投稿をFAQPage JSON-LDへ同期することで非指名クエリの推薦率向上を狙える。" },
      { query: "静岡ローカル産業フェス 開催時間 会場", status: "便着", aiEngine: "Gemini / ChatGPT", priority: "低", note: "指名検索では便着済み。最新の開催時間（9:30〜16:00）をJSON-LDへ明記推奨。" },
    ],
  },

  offline: {
    id: "client_minato",
    mode: "offline",
    modeLabel: "実店舗・オフライン決済（offline）",
    clientName: "静岡みなと食堂 葵本店",
    url: "https://example-minato-shokudo.jp",
    area: "静岡市葵区・地魚ランチ・手作り惣菜・テイクアウト",
    ga4Enabled: true,
    ga4Id: "G-MINATO2026",
    prevScore: 54,
    competitorUrl: "https://competitor-suruga-sample.jp",
    competitorAudit: {
      ok: true,
      targetUrl: "https://competitor-suruga-sample.jp",
      scores: { total: 78, foundation: 36, mention: 32, sync: 10 },
      checks: [
        { label: "構造化データ（JSON-LD）", status: "便着", score: 8, max: 8 },
        { label: "llms.txt 設置", status: "便着", score: 5, max: 5 },
        { label: "FAQ・よくある質問の整備", status: "便着", score: 12, max: 12 },
      ],
    },
    snsMetricsSummary: {
      isSampleData: true,
      sourceType: "全SNS合算サンプル（Instagram・TikTok・X 3媒体）",
      rowCount: 18,
      totalViews: 142800,
      totalReach: 38400,
      totalLikes: 1420,
      totalShares: 98,
      totalSaves: 215,
      totalProfileVisits: 310,
      totalLinkClicks: 64,
      platforms: [
        {
          platform: "Instagram（フィード）",
          count: 8,
          views: 42600,
          reach: 16200,
          likes: 640,
          saves: 142,
          shares: 28,
          topPost: "静岡市葵区で毎朝仕入れる駿河湾の地魚フライ定食が人気！駐車場6台あり",
        },
        {
          platform: "TikTok（ショート動画）",
          count: 5,
          views: 78400,
          reach: 15800,
          likes: 590,
          saves: 58,
          shares: 46,
          topPost: "夕方16時からの手作り惣菜テイクアウト仕込み裏側",
        },
        {
          platform: "X（旧Twitter）",
          count: 5,
          views: 21800,
          reach: 6400,
          likes: 190,
          saves: 15,
          shares: 24,
          topPost: "今月限定「季節の刺身盛り合わせ 1,480円」毎週水曜定休",
        },
      ],
    },
    snsPosts: `【3媒体合算サンプル（Instagram・TikTok・X：全18件／総ビュー 142,800・総リーチ 38,400・保存 215）】
・[Instagram] 静岡市葵区で毎朝仕入れる駿河湾の地魚フライ定食が人気です！駐車場は店舗裏に6台分あります。
・[TikTok] 夕方16時からは手作り惣菜のテイクアウトも開始。お仕事帰りの夕食にどうぞ。
・[X] 今月限定で「季節の刺身盛り合わせ 1,480円」やってます！毎週水曜定休、11:00〜20:00営業。`,
    hikyakuLetter:
      "お店の看板である「地魚ランチ」の認知はしっかり届き始めています。一方で、夕方の手作り惣菜テイクアウトや「駐車場6台あり」といったお客様が来店前に一番知りたい強みが、今はInstagramの中に眠ったままになっています。まずは公式サイトにFAQを2〜3問そっと足すところから、一緒に整えていきましょう！",
    snsIdeas: [
      {
        theme: "「駐車場6台の入り方」15秒ショート動画",
        hook: "初来店のお客様が一番迷う「裏手の駐車場」を道路からの目線で案内",
        aiBenefit: "「静岡市 駐車場あり 定食屋」のAI検索ファクト補強に直結",
      },
      {
        theme: "夕方16時・出来立て惣菜の仕込み裏側",
        hook: "揚げたての湯気とパック詰め風景を写真3枚で投稿（価格・取置可否を明記）",
        aiBenefit: "「夕方 惣菜 テイクアウト」の未言及クエリを埋める一次情報になる",
      },
      {
        theme: "店主が選ぶ「今週の駿河湾おすすめ魚」ひとこと紹介",
        hook: "仕入れ直後の魚を1枚撮って「今日これが一番おいしい理由」を2行で発信",
        aiBenefit: "第三者グルメサイトにはない最新の地域一次情報としてAIが引用しやすくなる",
      },
    ],
    ga4Metrics: {
      aiReferral: 412,
      aiReferralDiff: "+38%",
      primaryKpiLabel: "来店見込みアクション数",
      primaryKpiValue: "184",
      primaryKpiUnit: "件",
      primaryKpiSub: "マップ経路 96 / 電話 54 / クーポン 34",
    },
    queries: [
      { query: "静岡市 葵区 地魚 ランチ おすすめ", status: "便着", aiEngine: "Gemini / ChatGPT", priority: "中", note: "第三者記事経由で言及あり。公式FAQに駐車場・営業時間詳細を追記すれば上位推薦が安定。" },
      { query: "静岡市 夕方 惣菜 テイクアウト", status: "要確認便", aiEngine: "Gemini / AI Overviews", priority: "高", note: "Instagramでは発信中だがWeb側にテイクアウト記載がなくAIが拾えていない。" },
      { query: "静岡市 駐車場あり 定食屋", status: "要確認便", aiEngine: "ChatGPT / Perplexity", priority: "高", note: "駐車場6台の情報がSNS止まりで LocalBusiness JSON-LD に未反映。" },
      { query: "みなと食堂 葵本店 営業時間 定休日", status: "便着", aiEngine: "Gemini / ChatGPT", priority: "低", note: "指名検索では便着済み。水曜定休の表記を公式サイトで統一推奨。" },
    ],
  },

  ec: {
    id: "client_okushizuoka",
    mode: "ec",
    modeLabel: "EC・物販（ec）",
    clientName: "奥静岡クラフトワークス 公式ストア",
    url: "https://example-okushizuoka-craft.jp",
    area: "無垢材 焚き火サイドテーブル・受注生産・アウトドア木工",
    ga4Enabled: true,
    ga4Id: "G-CRAFT2026",
    prevScore: 58,
    snsPosts: `【今月のInstagram・TikTok投稿】
・静岡の小さな町工場で無垢材から1点ずつ削り出す「焚き火サイドテーブル（14,800円）」が好評です！
・お客様レビュー：「アイアン脚が折りたたみ式で、デコボコのキャンプ場でもガタつかず最高でした」
・注文確定から約2〜3週間でお届け。防水オイル仕上げなのでスキレットやマグを置いてもシミになりにくいです。`,
    hikyakuLetter:
      "職人さんの手仕事やお客様レビューの魅力はSNS上でしっかり熱量を生んでいます。ただ、Web側では「日本製・折りたたみアイアン脚」「納期2〜3週間」といった大切な仕様が画像の中に埋もれてしまい、生成AIにうまく届いていません。今回出力した商品フィードとFAQを反映しつつ、EC導線（プロセスエコノミー型LP×LINE秘密基地）と繋げることで、見つけてくれた方をしっかりファン化できますよ！",
    snsIdeas: [
      {
        theme: "「注文から3日目：天板の木取り」製作実況リール",
        hook: "無垢材の節を見極めて削り出す音と手元を30秒で紹介",
        aiBenefit: "「受注生産 アウトドアテーブル」の独自性・信頼性シグナルを強化",
      },
      {
        theme: "「スキレットの水滴テスト」比較ビフォーアフター",
        hook: "防水オイル仕上げでシミになりにくい様子をリアル検証",
        aiBenefit: "購入前の不安（手入れ・耐久性）を解消するFAQ一次情報になる",
      },
      {
        theme: "「次の限定木材、ウォールナット vs ヒノキどっち？」2択投稿",
        hook: "コメント・投票を促し、そのままLINE秘密基地（SNS×EC導線）へ誘導",
        aiBenefit: "SNSエンゲージメント向上＋ファーストパーティデータ獲得に直結",
      },
    ],
    ga4Metrics: {
      aiReferral: 628,
      aiReferralDiff: "+52%",
      primaryKpiLabel: "AI経由 カート・購入数",
      primaryKpiValue: "47",
      primaryKpiUnit: "件",
      primaryKpiSub: "Shopping Graph最適化率 82%",
    },
    queries: [
      { query: "無垢材 焚き火 サイドテーブル おすすめ", status: "便着", aiEngine: "Gemini / Perplexity", priority: "中", note: "SNS動画が話題だが、商品ページに Product 構造化データがなく価格表示が欠落。" },
      { query: "折りたたみ アイアン 木工 キャンプテーブル 日本製", status: "要確認便", aiEngine: "ChatGPT / AI Overviews", priority: "高", note: "「日本製・折りたたみアイアン脚」の仕様が Merchant Center フィードに未登録。" },
      { query: "受注生産 アウトドア テーブル 納期", status: "要確認便", aiEngine: "Gemini", priority: "高", note: "納期2〜3週間の説明が画像内テキストのみでAIクローラーが読めていない。" },
      { query: "奥静岡クラフトワークス 評判", status: "便着", aiEngine: "ChatGPT / Gemini", priority: "低", note: "SNSレビューの要約をFAQ化することで購入前不安をさらに解消可能。" },
    ],
  },

  general: {
    id: "client_tokai_roumu",
    mode: "general",
    modeLabel: "一般・BtoB（general）",
    clientName: "東海クラウド労務パートナーズ",
    url: "https://example-tokai-roumu.jp",
    area: "静岡・愛知 中小企業向け クラウド勤怠導入・社労士顧問",
    ga4Enabled: true,
    ga4Id: "G-ROUMU2026",
    prevScore: 52,
    snsPosts: `【今月のX・LinkedIn投稿】
・従業員30〜100名規模の製造業様で、紙のタイムカードからクラウド勤怠へ移行し毎月の給与計算を12時間削減しました。
・助成金申請とセットでの導入相談が増えています。初回60分のオンライン無料相談は随時受付中。
・月額顧問料の目安は35,000円〜（人数により変動）。静岡・愛知エリアは訪問対応も可能です。`,
    hikyakuLetter:
      "「製造業の給与計算を月12時間削減」「助成金セット相談」など、中小企業の経営者がまさにAIに相談しそうな実績がSNSに豊富に溜まっています。現在はこれらの実績がWebサイト側に構造化されておらず、大手競合ばかりがAIに推薦されやすい状態です。まずは同梱のFAQと `llms.txt` を設置して、貴社の強みをAIへ正確に届けましょう。",
    snsIdeas: [
      {
        theme: "「紙タイムカード→クラウド化」初月つまずきポイント3選",
        hook: "現場の高齢スタッフでも定着したシンプルな運用ルールを箇条書きで共有",
        aiBenefit: "「製造業 タイムカード 電子化」のAI検索で実務知見として引用されやすい",
      },
      {
        theme: "「助成金とセットで勤怠導入する流れ」図解1枚",
        hook: "相談から申請・導入までの3ステップを専門用語なしで解説",
        aiBenefit: "「勤怠 助成金 相談 静岡」の未言及クエリを直接カバー",
      },
      {
        theme: "「初回60分オンライン無料相談でよく聞かれる質問TOP3」",
        hook: "売り込みなしで料金目安と準備物を先に開示してハードルを下げる",
        aiBenefit: "問い合わせ前の不安解消＋FAQPage構造化データの拡充にそのまま使える",
      },
    ],
    ga4Metrics: {
      aiReferral: 295,
      aiReferralDiff: "+41%",
      primaryKpiLabel: "AI経由 問い合わせ・CTA数",
      primaryKpiValue: "29",
      primaryKpiUnit: "件",
      primaryKpiSub: "FAQ閲覧後の遷移率 14.2%",
    },
    queries: [
      { query: "静岡 中小企業 クラウド勤怠 導入 社労士", status: "便着", aiEngine: "Gemini / ChatGPT", priority: "中", note: "トップページは便着済だが、製造業の導入事例がSNSのみでWeb側に未掲載。" },
      { query: "製造業 タイムカード 電子化 助成金 相談", status: "要確認便", aiEngine: "Perplexity / AI Overviews", priority: "高", note: "「助成金セット導入」のFAQがWeb側に存在せず、競合大手のみが推薦されている。" },
      { query: "愛知 静岡 社労士 オンライン無料相談", status: "要確認便", aiEngine: "ChatGPT", priority: "高", note: "Organization / FAQPage JSON-LD が未設置のため相談条件がAIに伝わっていない。" },
      { query: "東海クラウド労務パートナーズ 料金", status: "便着", aiEngine: "Gemini", priority: "低", note: "料金目安の記載あり。人数別の変動条件を明記すると安心感がさらに高まる。" },
    ],
  },
};
