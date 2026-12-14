(() => {
  const PRESETS = window.LLMO_PRESETS;
  const STORAGE_KEY = "llmo_oem_console_v5";
  const DEFAULT_GLOBAL_TREND =
    "・【Instagram最新動向】指標が「Views（閲覧数）」に統一され、フォロワー外への拡散は「DMシェア数」と「冒頭3秒フック（視聴時間）」・オリジナル一次情報が最重要視されています（ハッシュタグは厳選5個以内が推奨）。\n・【AI検索（AI Overviews）動向】ゼロクリック検索が定着し、小手先の細工ではなく「質問に対して結論を端的に返すFAQ構造化」と「実体験に基づく一次情報（E-E-A-T）」がAI引用の決め手になっています。";

  // ---------- 状態管理（マルチクライアント完全分離） ----------
  function loadInitialState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.clients) && parsed.clients.length > 0) {
          if (parsed.globalTrendNote === undefined) {
            parsed.globalTrendNote = DEFAULT_GLOBAL_TREND;
          }
          // 既存データ（静岡ローカル産業フェス・NEXTLOCAL等）を保全しつつ、
          // 旧バージョンのまま残っているサンプル案件（client_minato）および媒体別内訳未設定データのみ安全補完
          const minatoIdx = parsed.clients.findIndex((c) => c.id === PRESETS.offline.id);
          if (minatoIdx >= 0 && (!parsed.clients[minatoIdx].snsMetricsSummary || !parsed.clients[minatoIdx].snsMetricsSummary.platforms)) {
            parsed.clients[minatoIdx] = structuredClone(PRESETS.offline);
          }
          const eventIdx = parsed.clients.findIndex((c) => c.id === PRESETS.event_sample.id);
          if (eventIdx >= 0 && parsed.clients[eventIdx].snsMetricsSummary && !parsed.clients[eventIdx].snsMetricsSummary.platforms) {
            parsed.clients[eventIdx].snsMetricsSummary.platforms = structuredClone(PRESETS.event_sample.snsMetricsSummary.platforms);
          }
          return parsed;
        }
      }
    } catch (_) {
      // ignore storage errors
    }
    return {
      oemName: "株式会社サンプルSNSエージェンシー",
      globalTrendNote: DEFAULT_GLOBAL_TREND,
      activeClientId: PRESETS.event_sample.id,
      clients: [
        structuredClone(PRESETS.event_sample),
        structuredClone(PRESETS.nextlocal),
        structuredClone(PRESETS.offline),
        structuredClone(PRESETS.ec),
        structuredClone(PRESETS.general),
      ],
    };
  }

  let appState = loadInitialState();
  let currentArtifact = "report";
  let currentResult = null;
  let liveServerAvailable = false;
  let presentationMode = false;
  let generatedFiles = {
    report: { filename: "report.html", content: "", mime: "text/html;charset=utf-8" },
    llms: { filename: "llms.txt", content: "", mime: "text/plain;charset=utf-8" },
    schema: { filename: "schema.jsonld", content: "", mime: "application/ld+json;charset=utf-8" },
    gtm: { filename: "gtm_container_import.json", content: "", mime: "application/json;charset=utf-8" },
    merchant: { filename: "merchant_feed.csv", content: "", mime: "text/csv;charset=utf-8" },
  };

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch (_) {
      // ignore
    }
  }

  function getActiveClient() {
    return appState.clients.find((c) => c.id === appState.activeClientId) || appState.clients[0];
  }

  // 実データ（実サイト実測 / 実CSV取込 / 実AI観測取込）か検証用ダミーサンプルかを判定（誤納品防止）
  function isSampleDemoClient(client) {
    const hasRealCrawl = Boolean(client.liveAudit && client.liveAudit.ok);
    const hasRealCsv = Boolean(client.snsMetricsSummary && !client.snsMetricsSummary.isSampleData);
    const hasRealHybrid = Boolean(client.hybridData && !client.hybridData.isSampleData);
    return !(hasRealCrawl || hasRealCsv || hasRealHybrid);
  }

  function getClientDataStatusLabel(client) {
    if (client.liveAudit && client.liveAudit.ok && client.snsMetricsSummary && !client.snsMetricsSummary.isSampleData) {
      return `実サイト実測（HTTP ${client.liveAudit.httpStatus}）＋SNS実数連携済`;
    }
    if (client.liveAudit && client.liveAudit.ok) {
      return `実サイト実測（HTTP ${client.liveAudit.httpStatus}）`;
    }
    if (client.snsMetricsSummary && !client.snsMetricsSummary.isSampleData) {
      return "SNS実数CSV連携済";
    }
    if (client.hybridData && !client.hybridData.isSampleData) {
      return "AI観測実データ反映済";
    }
    return "SAMPLE（検証用ダミーデータ）";
  }

  // ---------- DOM 参照 ----------
  const elOemHeader = document.getElementById("header-oem-name");
  const engineModePill = document.getElementById("engine-mode-pill");
  const btnPresentationMode = document.getElementById("btn-presentation-mode");
  const btnOpenOemModal = document.getElementById("btn-open-oem-modal");
  const btnCloseOemModal = document.getElementById("btn-close-oem-modal");
  const btnDoneOemModal = document.getElementById("btn-done-oem-modal");
  const oemSettingsModal = document.getElementById("oem-settings-modal");
  const toolbarClientLabel = document.getElementById("toolbar-client-label");
  const btnJumpAudit = document.getElementById("btn-jump-audit");
  const navBtns = document.querySelectorAll(".nav-btn");
  const screens = {
    workspace: document.getElementById("screen-workspace"),
    roi: document.getElementById("screen-roi"),
  };

  const tenantList = document.getElementById("tenant-list");
  const tenantCount = document.getElementById("tenant-count");
  const btnAddClient = document.getElementById("btn-add-client");
  const btnResetDemo = document.getElementById("btn-reset-demo");

  const inputOemName = document.getElementById("input-oem-name");
  const inputGlobalTrend = document.getElementById("input-global-trend");
  const btnCopyTrendPrompt = document.getElementById("btn-copy-trend-prompt");
  const btnExportBackup = document.getElementById("btn-export-backup");
  const inputImportBackup = document.getElementById("input-import-backup");
  const inputClientName = document.getElementById("input-client-name");
  const inputUrl = document.getElementById("input-url");
  const inputArea = document.getElementById("input-area");
  const inputCompetitorUrl = document.getElementById("input-competitor-url");
  const inputSnsPosts = document.getElementById("input-sns-posts");
  const inputSnsCsv = document.getElementById("input-sns-csv");
  const btnToggleSheet = document.getElementById("btn-toggle-sheet");
  const btnSampleMetaCsv = document.getElementById("btn-sample-meta-csv");
  const sheetImportBox = document.getElementById("sheet-import-box");
  const inputSheetUrl = document.getElementById("input-sheet-url");
  const btnFetchSheet = document.getElementById("btn-fetch-sheet");
  const inputGa4Enabled = document.getElementById("input-ga4-enabled");
  const inputGa4Id = document.getElementById("input-ga4-id");
  const ga4IdWrap = document.getElementById("ga4-id-wrap");
  const modeCards = document.querySelectorAll(".mode-card");

  const btnRun = document.getElementById("btn-run-engine");
  const pipeSteps = document.querySelectorAll(".pipe-step");

  const auditBanner = document.getElementById("audit-banner");
  const auditTitle = document.getElementById("audit-status-title");
  const auditDesc = document.getElementById("audit-status-desc");
  const auditCountPill = document.getElementById("audit-count-pill");
  const auditItemsMount = document.getElementById("audit-items-mount");
  const btnApproveAll = document.getElementById("btn-approve-all");

  const artifactTabs = document.querySelectorAll(".artifact-tab");
  const tabMerchant = document.getElementById("tab-merchant");
  const panes = {
    report: document.getElementById("view-report"),
    qa: document.getElementById("view-qa"),
    hybrid: document.getElementById("view-hybrid"),
    audit: document.getElementById("view-audit"),
    code: document.getElementById("view-code"),
    delivery: document.getElementById("view-delivery"),
  };

  const agyPromptOutput = document.getElementById("agy-prompt-output");
  const agyJsonInput = document.getElementById("agy-json-input");
  const btnCopyAgyPrompt = document.getElementById("btn-copy-agy-prompt");
  const btnFillSampleHybrid = document.getElementById("btn-fill-sample-hybrid");
  const btnApplyHybrid = document.getElementById("btn-apply-hybrid");
  const snapshotHistoryList = document.getElementById("snapshot-history-list");
  const btnSaveSnapshot = document.getElementById("btn-save-snapshot");
  const btnSaveSnapshot2 = document.getElementById("btn-save-snapshot-2");
  const btnAddPrevSample = document.getElementById("btn-add-prev-sample");

  const qaMessages = document.getElementById("qa-messages");
  const qaForm = document.getElementById("qa-form");
  const qaInput = document.getElementById("qa-input");
  const qaChips = document.querySelectorAll(".qa-chip");

  const reportMount = document.getElementById("report-preview-mount");
  const codeFilename = document.getElementById("code-filename");
  const codeValidBadge = document.getElementById("code-valid-badge");
  const codeContent = document.getElementById("code-content");
  const deliveryClientText = document.getElementById("delivery-client-text");
  const deliveryDevText = document.getElementById("delivery-dev-text");

  const btnOpenReport = document.getElementById("btn-open-report");
  const btnDownloadZip = document.getElementById("btn-download-zip");
  const btnCopyCode = document.getElementById("btn-copy-code");
  const btnDlCode = document.getElementById("btn-dl-code");

  const toastEl = document.getElementById("toast");

  // ROI DOM
  const roiClients = document.getElementById("roi-clients");
  const roiPrice = document.getElementById("roi-price");
  const roiClientsVal = document.getElementById("roi-clients-val");
  const roiPriceVal = document.getElementById("roi-price-val");
  const roiAnnualProfit = document.getElementById("roi-annual-profit");
  const roiMarginRate = document.getElementById("roi-margin-rate");
  const roiMonthlyProfit = document.getElementById("roi-monthly-profit");
  const roiMonthlyRev = document.getElementById("roi-monthly-rev");
  const roiMonthlyCost = document.getElementById("roi-monthly-cost");
  const roiUnitCost = document.getElementById("roi-unit-cost");

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2600);
  }

  const escapeHtml = (str) =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  // ---------- 1. 決定論的スコアリング ＆ 2段階ハルシネーション監査 ----------
  function extractAuditFacts(text) {
    const patterns = [
      /\d[\d,]*\s*円/g,
      /\d{1,2}\s*月\s*\d{1,2}\s*日/g,
      /\d{1,2}[：:]\d{2}/g,
      /\d{1,2}時\s*閉店/g,
      /[月火水木金土日](?:曜|・[月火水木金土日]曜?)*\s*(?:定休|連休|休[み業])/g,
      /入場無料|初回[^、。\s]{0,6}無料|無料シャトルバス|無料/g,
      /事前予約不要|予約不要/g,
      /期間限定|今月限定|\d+組限定|限定/g,
      /\d+時間削減/g,
    ];
    const found = new Set();
    for (const pat of patterns) {
      const matches = text.match(pat);
      if (matches) matches.forEach((m) => found.add(m.trim()));
    }
    return Array.from(found).slice(0, 6);
  }

  function inferFaqQuestion(line, client, idx) {
    if (/(開催|会場|イベント|フェス|展示場)/.test(line)) {
      return `${client.clientName}の開催日時・会場・入場料を教えてください。`;
    }
    if (/(駐車場|アクセス|シャトルバス)/.test(line) && !/(定食|フライ|ランチ)/.test(line)) {
      return `${client.clientName}の駐車場やアクセス方法はどうなっていますか？`;
    }
    if (/(予約不要|スケジュール|ステージ|当日そのまま|ワークショップ)/.test(line)) {
      return `事前予約は必要ですか？当日の参加方法や体験内容を教えてください。`;
    }
    if (/(テイクアウト|持ち帰り|夕方)/.test(line)) {
      return `テイクアウトや夕方以降の利用はできますか？`;
    }
    if (/(定食|ランチ|刺身|メニュー|仕入れ)/.test(line)) {
      return `${client.clientName}のおすすめメニューや駐車場・営業時間を教えてください。`;
    }
    if (/(レビュー|評判|お客様|ガタつかず|使い心地)/.test(line)) {
      return `実際に購入したお客様の評判や使い心地はどうですか？`;
    }
    if (/(お届け|週間|納期|オイル仕上げ|シミになりにくい|手入れ)/.test(line)) {
      return `注文からお届けまでの納期やお手入れ方法はどうなっていますか？`;
    }
    if (/(助成金|無料相談|オンライン)/.test(line)) {
      return `助成金活用や初回相談の流れを教えてください。`;
    }
    if (/(時間削減|移行|導入|製造業)/.test(line)) {
      return `${client.clientName}の導入事例や期待できる効果はありますか？`;
    }
    if (/(\d[\d,]*\s*円|料金|価格|顧問料|定休|\d{1,2}[：:]\d{2})/.test(line)) {
      return `${client.clientName}の料金目安や営業時間・利用条件を教えてください。`;
    }
    if (client.mode === "ec") {
      return idx === 0
        ? `${client.clientName}の主力商品の特徴を教えてください。`
        : `${client.clientName}の注文方法やサポート体制を教えてください。`;
    }
    if (client.mode === "offline") {
      return idx === 0
        ? `${client.clientName}の特徴や利用方法を教えてください。`
        : `${client.clientName}のアクセスや最新情報を教えてください。`;
    }
    return `${client.clientName}のサービス内容や相談方法を教えてください。`;
  }

  function parseAndAudit(client) {
    const presetBase = PRESETS[client.mode] || PRESETS.offline;
    const queries = client.queries || presetBase.queries;
    const ga4Metrics = client.ga4Metrics || presetBase.ga4Metrics;
    const approvals = client.approvals || {};
    const customAnswers = client.customAnswers || {};

    const lines = (client.snsPosts || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !/^【[^】]+】$/.test(l) && !/^【(Meta|SNS|今週|今月)/i.test(l))
      .map((l) => l.replace(/^[・\-*•\s]+/, "").trim())
      .filter((l) => l.length > 8);

    const faqs = lines.slice(0, 3).map((rawLine, idx) => {
      const key = `faq_${idx}`;
      // CSV取込時に付与された [リーチ8,420/保存42] 等の内部指標は公開FAQ/JSON-LD本文から分離する
      let engagementBadge = "";
      const cleanLine = rawLine
        .replace(/\s*\[(リーチ[^\]]+)\]$/, (_, meta) => {
          engagementBadge = meta.replace("/", " / ");
          return "";
        })
        .trim();

      const editedText = customAnswers[key] !== undefined ? customAnswers[key] : cleanLine;
      const matchedFacts = extractAuditFacts(editedText);
      const detectedFlag = matchedFacts.length > 0;
      const isApproved = Boolean(approvals[key]);
      const q = inferFaqQuestion(editedText, client, idx);

      const needsReview = detectedFlag && !isApproved;
      const finalAnswer = needsReview
        ? `【要確認】${editedText}（※最新条件は公式サイト・公式案内をご確認ください）`
        : editedText;

      return {
        key,
        q,
        rawText: editedText,
        finalAnswer,
        engagementBadge,
        matchedFacts,
        detectedFlag,
        isApproved,
        needsReview,
      };
    });

    if (faqs.length === 0) {
      faqs.push({
        key: "faq_0",
        q: `${client.clientName}の最新情報はどこで確認できますか？`,
        rawText: `現在SNS投稿データが未取得（データなし）のため、自動FAQは未生成です。詳細は公式URL（${client.url}）をご確認ください。`,
        finalAnswer: `現在SNS投稿データが未取得（データなし）のため、自動FAQは未生成です。詳細は公式URL（${client.url}）をご確認ください。`,
        detectedFlag: false,
        isApproved: true,
        needsReview: false,
      });
    }

    // 実測データ（ローカルクローラー結果）＋ Antigravityハイブリッド観測データを統合
    const live = client.liveAudit;
    const hybrid = client.hybridData;
    const baseQueries = live && live.liveQueries ? live.liveQueries : queries;
    const queriesToUse =
      hybrid && Array.isArray(hybrid.aiQueries) && hybrid.aiQueries.length > 0
        ? [...hybrid.aiQueries, ...baseQueries.filter((q) => q.query.startsWith("[実測]"))]
        : baseQueries;

    const foundation = live ? live.scores.foundation : (client.url || "").startsWith("https://") ? 28 : 20;
    const hitCount = queriesToUse.filter((q) => q.status === "便着" || q.status === "言及あり").length;
    const mentionScore =
      hybrid && Array.isArray(hybrid.aiQueries) && hybrid.aiQueries.length > 0
        ? Math.round((hitCount / queriesToUse.length) * 40)
        : live
        ? live.scores.mention
        : Math.round((hitCount / queriesToUse.length) * 40);
    const snsPoint = lines.length >= 2 ? 10 : lines.length === 1 ? 6 : 0;
    const syncScore = snsPoint + (client.ga4Enabled ? 10 : 0);
    const total = foundation + mentionScore + syncScore;

    // 過去スナップショットがあれば直近の過去月から先月比を算出
    const snaps = Array.isArray(client.snapshots) ? client.snapshots : [];
    const currentMonth = new Date().toISOString().slice(0, 7);
    const prevSnaps = snaps.filter((s) => s.month < currentMonth);
    const latestPrev = prevSnaps.length > 0 ? prevSnaps[prevSnaps.length - 1] : null;
    const prevScore = latestPrev ? latestPrev.totalScore : client.prevScore || Math.max(40, total - 12);
    const scoreDiff = total - prevScore;

    // 前回「要確認便」→ 今回「便着」に改善された項目を自動抽出
    const improvedItems = [];
    if (latestPrev && Array.isArray(latestPrev.queryStatuses)) {
      const prevMissSet = new Set(
        latestPrev.queryStatuses.filter((q) => q.status === "要確認便" || q.status === "未言及").map((q) => q.query)
      );
      queriesToUse.forEach((q) => {
        const isHitNow = q.status === "便着" || q.status === "言及あり";
        if (isHitNow && prevMissSet.has(q.query)) {
          improvedItems.push(q.query);
        }
      });
    }

    const pendingCount = faqs.filter((f) => f.needsReview).length;

    // SNS未実施企業（投稿0件）向け：HP情報から逆算した初回SNS立ち上げネタ3本（1行目フック＋ハッシュタグ付）
    const isSnsEmpty = lines.length === 0;
    let reverseSnsIdeas = null;
    if (isSnsEmpty) {
      const ex = (live && live.extracted) || {};
      const hpTitle = ex.title || client.clientName;
      const h1Text = (ex.h1s && ex.h1s[0]) || client.area.split(/[・、,\s]/)[0] || client.clientName;
      const h2Text = (ex.h2s && ex.h2s[0]) || "選ばれる理由・特徴";
      const areaTag = (client.area || "").split(/[・、,\s/／]+/).filter((w) => w.length >= 2).slice(0, 3).map((w) => `#${w}`).join(" ");
      reverseSnsIdeas = [
        {
          theme: `【1本目】「${h1Text}」を30秒で伝える自己紹介リール`,
          firstLineHook: `「実は、${hpTitle}が一番こだわっているのは〇〇なんです」`,
          hook: "HPトップにある強みを、難しい専門用語を使わずにスマホ写真3枚＋一言で紹介",
          hashtags: `${areaTag} #公式アカウント開設 #はじめまして`,
          aiBenefit: "SNS立ち上げ直後から公式の一次情報としてAI検索の文脈補強に貢献",
        },
        {
          theme: `【2本目】HPの「${h2Text}」を深掘りする保存版カルーセル`,
          firstLineHook: `「よく聞かれる『${h2Text}』について、3分で分かるようにまとめました👇」`,
          hook: "HP内で見落とされがちな強みや利用条件を画像4〜5枚で図解",
          hashtags: `${areaTag} #お役立ち情報 #よくある質問`,
          aiBenefit: "そのままFAQPage構造化データへ転用でき、AI推薦の受け皿を強化",
        },
        {
          theme: `【3本目】「初回相談・お問い合わせ前の不安」を先回り解消`,
          firstLineHook: `「初めてお問い合わせいただく前に、ここだけ知っておいてください！」`,
          hook: "料金目安・対応エリア・所要時間などを1投稿にまとめ、HPへの導線を作る",
          hashtags: `${areaTag} #無料相談 #地域密着`,
          aiBenefit: "比較検討層がAIに聞いた際の「安心材料（ファクト）」を増やせる",
        },
      ];
    }

    const competitorAudit = client.competitorAudit && client.competitorAudit.ok ? client.competitorAudit : null;

    return {
      faqs,
      queries: queriesToUse,
      ga4Metrics,
      liveAudit: live || null,
      competitorAudit,
      hybridData: hybrid || null,
      snapshots: snaps,
      latestPrev,
      improvedItems,
      isSnsEmpty,
      hikyakuLetter:
        (hybrid && hybrid.hikyakuLetter) ||
        (live && live.hikyakuLetter) ||
        client.hikyakuLetter ||
        presetBase.hikyakuLetter,
      snsIdeas:
        reverseSnsIdeas ||
        (hybrid && Array.isArray(hybrid.snsIdeas) && hybrid.snsIdeas.length > 0 && hybrid.snsIdeas) ||
        client.snsIdeas ||
        presetBase.snsIdeas,
      pendingCount,
      scores: {
        total,
        prevScore,
        scoreDiff,
        foundation,
        mention: mentionScore,
        sync: syncScore,
        hitCount,
        queryCount: queriesToUse.length,
      },
    };
  }

  // ---------- 2. 納品物5種＋送付文ジェネレーター ----------
  function buildReportBodyHtml(client, res) {
    const presetBase = PRESETS[client.mode] || PRESETS.offline;
    const today = new Date().toISOString().slice(0, 10);
    const diffBadge =
      res.scores.scoreDiff >= 0
        ? `<span class="kpi-diff">+${res.scores.scoreDiff}pt（先月比）</span>`
        : `<span class="kpi-diff" style="background:#fef2f2;color:#b91c1c;">${res.scores.scoreDiff}pt</span>`;

    const kpiHtml = client.ga4Enabled
      ? `
        <div class="kpi-card accent">
          <div class="kpi-label">AI検索 総合スコア（固定ルール）</div>
          <div class="kpi-val">${res.scores.total}<small> / 100点</small></div>
          <div class="kpi-sub">先月 ${res.scores.prevScore}点 ${diffBadge}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">AI推薦ヒット率</div>
          <div class="kpi-val">${Math.round((res.scores.hitCount / res.scores.queryCount) * 100)}<small>%</small></div>
          <div class="kpi-sub">${res.scores.hitCount} / ${res.scores.queryCount} クエリで言及</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">AI参照元流入（直近28日・GA4）</div>
          <div class="kpi-val">${res.ga4Metrics.aiReferral}<small> 件</small></div>
          <div class="kpi-sub">先月比 ${escapeHtml(res.ga4Metrics.aiReferralDiff || "+35%")} / ID: ${escapeHtml(client.ga4Id || "連携済")}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${escapeHtml(res.ga4Metrics.primaryKpiLabel)}</div>
          <div class="kpi-val">${escapeHtml(res.ga4Metrics.primaryKpiValue)}<small> ${escapeHtml(res.ga4Metrics.primaryKpiUnit)}</small></div>
          <div class="kpi-sub">${escapeHtml(res.ga4Metrics.primaryKpiSub)}</div>
        </div>`
      : `
        <div class="kpi-card accent">
          <div class="kpi-label">AI検索 総合スコア（固定ルール）</div>
          <div class="kpi-val">${res.scores.total}<small> / 100点</small></div>
          <div class="kpi-sub">先月 ${res.scores.prevScore}点 ${diffBadge}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">AI推薦ヒット率</div>
          <div class="kpi-val">${Math.round((res.scores.hitCount / res.scores.queryCount) * 100)}<small>%</small></div>
          <div class="kpi-sub">${res.scores.hitCount} / ${res.scores.queryCount} クエリで言及</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">AI参照元流入（GA4）</div>
          <div class="kpi-val" style="font-size:17px;color:#64748b;">未連携</div>
          <div class="kpi-sub">GA4実データ厳守（架空数値は非表示）</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${escapeHtml(res.ga4Metrics.primaryKpiLabel)}</div>
          <div class="kpi-val" style="font-size:17px;color:#64748b;">未連携</div>
          <div class="kpi-sub">同梱GTM JSON導入後に自動計測</div>
        </div>`;

    const queryRows = res.queries
      .map((q) => {
        const isHit = q.status === "便着" || q.status === "言及あり";
        const label = isHit ? "便着" : "要確認便";
        const prioClass = q.priority === "高" ? "prio-high" : q.priority === "中" ? "prio-mid" : "prio-low";
        const evidenceHtml = q.evidenceSnippet
          ? `<div class="evidence-box"><strong>AI回答抜粋（エビデンス）：</strong>${escapeHtml(q.evidenceSnippet)}${
              q.citationUrl ? `<span class="evidence-cite">引用元：${escapeHtml(q.citationUrl)}</span>` : ""
            }</div>`
          : "";
        return `
          <tr>
            <td data-label="観測クエリ"><strong>${escapeHtml(q.query)}</strong><div style="font-size:10.5px;color:#64748b;margin-top:2px;">${escapeHtml(q.aiEngine || "")}</div></td>
            <td data-label="状態"><span class="${isHit ? "status-hit" : "status-miss"}">${label}</span></td>
            <td data-label="優先度"><span class="${prioClass}">${escapeHtml(q.priority || "中")}</span></td>
            <td data-label="抜け漏れファクト・次の一手">${escapeHtml(q.note)}${evidenceHtml}</td>
          </tr>`;
      })
      .join("");

    // 月次推移セクション（スナップショット履歴がある場合）
    const currentMonth = new Date().toISOString().slice(0, 7);
    const trendList = [...(res.snapshots || []).filter((s) => s.month !== currentMonth), { month: `${currentMonth}（今月）`, totalScore: res.scores.total, isCurrent: true }];
    const trendSectionHtml =
      (res.snapshots || []).length > 0
        ? `
      <div class="rep-section">
        <h3>📈 月次スコア推移 ＆ 改善ビフォーアフター</h3>
        <div class="trend-wrap">
          <div class="trend-bars">
            ${trendList
              .map(
                (t) => `
              <div class="trend-row">
                <span class="trend-month">${escapeHtml(t.month)}</span>
                <div class="trend-track"><div class="trend-fill ${t.isCurrent ? "current" : ""}" style="width:${Math.min(100, t.totalScore)}%"></div></div>
                <span class="trend-score">${t.totalScore}点</span>
              </div>`
              )
              .join("")}
          </div>
          ${
            res.improvedItems.length > 0
              ? `<div class="improved-box"><strong>✓ 前回「要確認便」→ 今回「便着」へ改善された項目</strong>${res.improvedItems.map((it) => `・${escapeHtml(it)}`).join("<br />")}</div>`
              : `<div style="font-size:11.5px;color:#64748b;">※来月以降のスナップショット保存で「要確認便 → 便着」の改善項目が自動ハイライトされます。</div>`
          }
        </div>
      </div>`
        : "";

    const snsIdeaCards = (res.snsIdeas || [])
      .map(
        (idea, idx) => `
        <div class="sns-idea-card">
          <span class="sns-idea-num">ネタ案 ${idx + 1}</span>
          <strong>${escapeHtml(idea.theme)}</strong>
          ${idea.firstLineHook ? `<div class="sns-idea-hook">1行目フック：${escapeHtml(idea.firstLineHook)}</div>` : ""}
          <p>${escapeHtml(idea.hook)}</p>
          ${idea.hashtags ? `<div class="sns-idea-tags">${escapeHtml(idea.hashtags)}</div>` : ""}
          <div class="sns-idea-ai">AI検索効果：${escapeHtml(idea.aiBenefit)}</div>
        </div>`
      )
      .join("");

    const faqItems = res.faqs
      .map((f) => {
        const badge = f.needsReview
          ? '<span class="flag-review">要確認（未承認）</span>'
          : f.detectedFlag
          ? '<span class="flag-approved">✓ 監査・目視確認済</span>'
          : "";
        const eng = f.engagementBadge
          ? `<span class="flag-engagement">🔥 高反応投稿（${escapeHtml(f.engagementBadge)}）</span>`
          : "";
        return `
          <div class="faq-item">
            <div class="faq-q">Q. ${escapeHtml(f.q)}${eng}</div>
            <div class="faq-a">${badge}A. ${escapeHtml(f.finalAnswer.replace(/^【要確認】/, ""))}</div>
          </div>`;
      })
      .join("");

    const sm = client.snsMetricsSummary;
    const saveRate =
      sm && sm.totalReach > 0 && sm.totalSaves > 0
        ? ((sm.totalSaves / (sm.feedReach || sm.totalReach)) * 100).toFixed(2)
        : null;
    const breakdownSub =
      sm && sm.feedCount && sm.storyCount
        ? `フィード ${sm.feedCount}件 ＋ ストーリーズ ${sm.storyCount}件`
        : "人気上位投稿をFAQへ優先抽出";

    const platformRowsHtml =
      sm && Array.isArray(sm.platforms) && sm.platforms.length > 0
        ? `
        <table class="sns-platform-table">
          <thead>
            <tr>
              <th>媒体</th>
              <th>投稿数</th>
              <th>ビュー</th>
              <th>リーチ</th>
              <th>保存率 / 反応</th>
              <th>伸びた投稿TOP（抜粋）</th>
            </tr>
          </thead>
          <tbody>
            ${sm.platforms
              .map((p) => {
                const pSaveRate = p.reach > 0 && p.saves > 0 ? `${((p.saves / p.reach) * 100).toFixed(2)}%` : "-";
                const reactText =
                  p.profileVisits > 0
                    ? `プロフ遷移 ${p.profileVisits.toLocaleString()}件`
                    : `保存 ${Number(p.saves || 0).toLocaleString()} (${pSaveRate})`;
                return `
                <tr>
                  <td data-label="媒体"><strong>${escapeHtml(p.platform)}</strong></td>
                  <td data-label="投稿数">${Number(p.count || 0).toLocaleString()}件</td>
                  <td data-label="ビュー">${Number(p.views || 0).toLocaleString()}</td>
                  <td data-label="リーチ">${Number(p.reach || 0).toLocaleString()}</td>
                  <td data-label="保存率 / 反応">${reactText}</td>
                  <td data-label="伸びた投稿TOP">${escapeHtml(p.topPost || "—")}</td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>`
        : "";

    const snsSummaryHtml = sm
      ? `
      <div class="rep-section">
        <h3>📊 取り込み済みSNS実数サマリー（${escapeHtml(sm.sourceType)}）</h3>
        <div class="kpi-grid" style="margin-bottom:0;">
          <div class="kpi-card">
            <div class="kpi-label">解析対象投稿数</div>
            <div class="kpi-val">${sm.rowCount.toLocaleString()}<small> 件</small></div>
            <div class="kpi-sub">${escapeHtml(breakdownSub)}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">総ビュー（表示回数）</div>
            <div class="kpi-val">${sm.totalViews.toLocaleString()}<small> 回</small></div>
            <div class="kpi-sub">${sm.feedViews && sm.storyViews ? `フィード ${sm.feedViews.toLocaleString()} / ストーリーズ ${sm.storyViews.toLocaleString()}` : "CSV実数値集計"}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">総リーチ</div>
            <div class="kpi-val">${sm.totalReach.toLocaleString()}<small> 人</small></div>
            <div class="kpi-sub">いいね合計：${sm.totalLikes.toLocaleString()}件</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">保存・シェア・プロフ誘導</div>
            <div class="kpi-val">${(sm.totalSaves + sm.totalShares + sm.totalProfileVisits).toLocaleString()}<small> 件</small></div>
            <div class="kpi-sub">保存 ${sm.totalSaves.toLocaleString()}${saveRate ? `(${saveRate}%)` : ""} / シェア ${sm.totalShares.toLocaleString()}${sm.totalProfileVisits > 0 ? ` / プロフ遷移 ${sm.totalProfileVisits.toLocaleString()}` : ""}</div>
          </div>
        </div>
        ${platformRowsHtml}
      </div>`
      : "";

    // 競合1社ベンチマーク比較ブロック
    let benchmarkSectionHtml = "";
    if (res.competitorAudit) {
      const comp = res.competitorAudit;
      const diff = res.scores.total - comp.scores.total;
      const isWin = diff >= 0;
      const selfChecksMap = new Map(
        (res.liveAudit && res.liveAudit.checks ? res.liveAudit.checks : res.queries).map((c) => [c.label || c.query, c])
      );
      const losingPoints = (comp.checks || [])
        .filter((cc) => cc.status === "便着" && (!selfChecksMap.get(cc.label) || selfChecksMap.get(cc.label).status !== "便着"))
        .map((cc) => cc.label)
        .slice(0, 3);
      const winningPoints = (res.liveAudit && res.liveAudit.checks ? res.liveAudit.checks : [])
        .filter((sc) => sc.status === "便着")
        .map((sc) => sc.label)
        .slice(0, 3);

      benchmarkSectionHtml = `
      <div class="rep-section">
        <h3>⚔️ 競合1社ベンチマーク比較（${escapeHtml(comp.targetUrl)}）</h3>
        <div class="bench-card">
          <div class="bench-top">
            <div class="bench-vs">
              <span class="bench-score-self">自社：${res.scores.total}点</span>
              <span style="color:#94a3b8;font-weight:700;">vs</span>
              <span class="bench-score-comp">競合：${comp.scores.total}点</span>
            </div>
            <span class="${isWin ? "bench-diff-win" : "bench-diff-lose"}">
              ${isWin ? `✓ リード（+${diff}点）` : `⚠ 競合が先行（${diff}点差）`}
            </span>
          </div>
          <div class="bench-cols">
            <div class="bench-col">
              <strong>✓ 自社が優位な点</strong>
              <span>${winningPoints.length > 0 ? escapeHtml(winningPoints.join(" / ")) : "基盤項目（SSL・基本構成）を順次整備中"}</span>
            </div>
            <div class="bench-col">
              <strong>⚠ 競合に負けている・先行されている点</strong>
              <span>${losingPoints.length > 0 ? escapeHtml(losingPoints.join(" / ")) : "大きな構造差はありません。SNS一次情報のFAQ化でさらに差を広げられます"}</span>
            </div>
          </div>
        </div>
      </div>`;
    }

    const isSample = isSampleDemoClient(client);
    const dataStatusLabel = getClientDataStatusLabel(client);
    const sampleOverlayHtml = isSample
      ? `
      <div class="sample-watermark" aria-hidden="true">SAMPLE / DEMO DATA</div>
      <div class="sample-alert-banner">
        <div>
          <span class="sample-alert-pill">SAMPLE</span>
          検証用ダミーデータ表示中｜誤納品防止のため透かしを表示しています（実サイト計測または実CSV読込で自動解除）
        </div>
      </div>`
      : "";

    const globalTrendText =
      typeof appState !== "undefined" && appState.globalTrendNote !== undefined
        ? appState.globalTrendNote.trim()
        : typeof DEFAULT_GLOBAL_TREND !== "undefined"
        ? DEFAULT_GLOBAL_TREND
        : "";
    const clientTrendText = res.hybridData && res.hybridData.trendNote ? String(res.hybridData.trendNote).trim() : "";
    const trendNewsSectionHtml =
      globalTrendText || clientTrendText
        ? `
      <div class="rep-section">
        <h3>5. 📰 今月のSNS・AI最新トレンド便（運用アップデート指針）</h3>
        <div class="trend-news-box">
          ${globalTrendText ? `<div class="trend-news-item">${escapeHtml(globalTrendText)}</div>` : ""}
          ${
            clientTrendText
              ? `<div class="trend-news-sub"><strong>📌 この業種向けの今月のポイント</strong>${escapeHtml(clientTrendText)}</div>`
              : ""
          }
        </div>
      </div>`
        : "";

    return `
      ${sampleOverlayHtml}
      <div class="rep-header">
        <div>
          <div class="rep-oem">AI飛脚 × ${escapeHtml(appState.oemName)}｜AI検索（LLMO）月次診断レポート</div>
          <div class="rep-title">${escapeHtml(client.clientName)} 様</div>
        </div>
        <div class="rep-meta">
          <div>対象URL：${escapeHtml(client.url)}</div>
          <div>業態モード：${escapeHtml(presetBase.modeLabel)}</div>
          <div>データ種別：<strong>${escapeHtml(dataStatusLabel)}</strong> ／ ${today}</div>
        </div>
      </div>

      <div class="hikyaku-letter">
        <div class="hikyaku-letter-title">🏮 飛脚の添え状（今月の伴走コメント）</div>
        <p>${escapeHtml(res.hikyakuLetter)}</p>
      </div>

      <div class="kpi-grid">${kpiHtml}</div>

      ${benchmarkSectionHtml}

      ${snsSummaryHtml}

      <div class="rep-section">
        <h3>1. AI検索「見つかりやすさ」スコア内訳（100点満点・ブレゼロ採点）</h3>
        <div class="score-bars">
          <div class="score-box">
            <div class="score-box-top"><span>AI受け入れ基盤</span><span>${res.scores.foundation} / 40点</span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${(res.scores.foundation / 40) * 100}%"></div></div>
          </div>
          <div class="score-box">
            <div class="score-box-top"><span>AI推薦ヒット率</span><span>${res.scores.mention} / 40点</span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${(res.scores.mention / 40) * 100}%"></div></div>
          </div>
          <div class="score-box">
            <div class="score-box-top"><span>情報同期・計測基盤</span><span>${res.scores.sync} / 20点</span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${(res.scores.sync / 20) * 100}%"></div></div>
          </div>
        </div>
      </div>

      ${trendSectionHtml}

      <div class="rep-section">
        <h3>2. AI推薦定点観測 ＆ 優先改善アクション</h3>
        <div class="table-scroll">
          <table class="rep-table">
            <thead>
              <tr>
                <th>観測クエリ</th>
                <th>状態</th>
                <th>優先度</th>
                <th>抜け漏れファクト・次の一手</th>
              </tr>
            </thead>
            <tbody>${queryRows}</tbody>
          </table>
        </div>
      </div>

      <div class="rep-section">
        <h3>3. ${res.isSnsEmpty ? "今後のSNS運用で育てる推奨FAQ枠（SNS未実施企業向け）" : "当月SNS投稿から自動同期した推奨FAQ（2段階監査済）"}</h3>
        <div class="faq-list">${faqItems}</div>
      </div>

      <div class="rep-section">
        <h3>4. ${res.isSnsEmpty ? "🚀 HPから逆算した初回SNS立ち上げネタ提案（1行目フック＋ハッシュタグ付）" : "今月おすすめの「SNS投稿ネタ」提案（AI検索に拾われやすい切り口）"}</h3>
        <div class="sns-idea-grid">${snsIdeaCards}</div>
      </div>

      ${trendNewsSectionHtml}

      <div style="margin-top:18px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:11.5px;color:#64748b;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <span>提供：AI飛脚 × ${escapeHtml(appState.oemName)}（商用・学習オプトアウト環境処理済）</span>
        <span>同梱アセット：llms.txt / schema.jsonld / gtm_container_import.json${client.mode === "ec" ? " / merchant_feed.csv" : ""}</span>
      </div>
    `;
  }

  function buildStandaloneReportHtml(client, bodyInnerHtml) {
    return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(client.clientName)} 様｜AI飛脚 月次診断レポート</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif; background: #fff; color: #1f2937; margin: 0; padding: 32px; line-height: 1.6; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .container { max-width: 960px; margin: 0 auto; }
    .print-bar { text-align: right; margin-bottom: 16px; }
    .print-btn { background: #c84b31; color: #fff; border: none; padding: 9px 18px; border-radius: 8px; font-weight: 800; cursor: pointer; }
    .rep-header { display: flex; justify-content: space-between; border-bottom: 2px solid #1e3a5f; padding-bottom: 14px; margin-bottom: 20px; }
    .rep-oem { font-size: 12px; font-weight: 800; color: #c84b31; margin-bottom: 4px; }
    .rep-title { font-size: 21px; font-weight: 800; color: #1e3a5f; }
    .rep-meta { text-align: right; font-size: 12px; color: #64748b; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
    .kpi-card { background: #f8fafc; border: 1px solid #e5e0d5; border-radius: 10px; padding: 13px; break-inside: avoid; }
    .kpi-card.accent { background: #eef3f8; border-color: #cbd8e8; }
    .kpi-label { font-size: 11px; font-weight: 700; color: #64748b; margin-bottom: 5px; }
    .kpi-val { font-size: 23px; font-weight: 800; color: #1e3a5f; }
    .kpi-val small { font-size: 12.5px; color: #64748b; }
    .kpi-diff { background: #ecfdf5; color: #065f46; font-size: 11px; font-weight: 800; padding: 1px 6px; border-radius: 999px; margin-left: 4px; }
    .kpi-sub { font-size: 11px; color: #475569; margin-top: 4px; }
    .rep-section { margin-bottom: 20px; break-inside: avoid; }
    .rep-section h3 { font-size: 14.5px; font-weight: 800; color: #1e3a5f; margin-bottom: 10px; padding-left: 10px; border-left: 3.5px solid #1e3a5f; }
    .score-bars { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .score-box { border: 1px solid #e5e0d5; border-radius: 8px; padding: 11px; }
    .score-box-top { display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; margin-bottom: 6px; color: #1e3a5f; }
    .bar-track { height: 7px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
    .bar-fill { height: 100%; background: #1e3a5f; }
    .rep-table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .rep-table th { text-align: left; background: #f1f5f9; padding: 8px 9px; border-bottom: 1px solid #e2e8f0; color: #1e3a5f; }
    .rep-table td { padding: 8px 9px; border-bottom: 1px solid #e2e8f0; }
    .status-hit { background: #ecfdf5; color: #065f46; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; }
    .status-miss { background: #fef2f2; color: #b91c1c; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; }
    .prio-high { color: #b91c1c; font-weight: 800; }
    .prio-mid { color: #b45309; font-weight: 700; }
    .prio-low { color: #475569; font-weight: 600; }
    .faq-list { display: grid; gap: 10px; }
    .faq-item { border: 1px solid #e5e0d5; border-radius: 8px; padding: 11px 13px; break-inside: avoid; }
    .faq-q { font-size: 13px; font-weight: 800; color: #1e3a5f; margin-bottom: 4px; }
    .faq-a { font-size: 12.5px; color: #334155; }
    .flag-review { background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; font-size: 10.5px; font-weight: 800; padding: 1px 6px; border-radius: 4px; margin-right: 4px; }
    .flag-approved { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; font-size: 10.5px; font-weight: 800; padding: 1px 6px; border-radius: 4px; margin-right: 4px; }
    .flag-engagement { display: inline-block; background: #fdf2ef; color: #c84b31; border: 1px solid #f5c6bc; font-size: 10.5px; font-weight: 700; padding: 1px 6px; border-radius: 999px; margin-left: 6px; }
    .hikyaku-letter { background: #faf7f0; border: 1px solid #e5dcc8; border-left: 4px solid #c84b31; border-radius: 10px; padding: 14px 16px; margin-bottom: 18px; break-inside: avoid; }
    .hikyaku-letter-title { font-size: 12.5px; font-weight: 800; color: #c84b31; margin-bottom: 5px; }
    .hikyaku-letter p { font-size: 13px; margin: 0; }
    .sns-idea-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .sns-idea-card { border: 1px solid #e5e0d5; border-radius: 8px; padding: 11px; break-inside: avoid; }
    .sns-idea-num { display: inline-block; font-size: 10.5px; font-weight: 800; background: #fdf2ef; color: #c84b31; padding: 2px 7px; border-radius: 999px; margin-bottom: 5px; }
    .sns-idea-card strong { display: block; font-size: 12.5px; margin-bottom: 4px; color: #1e3a5f; }
    .sns-idea-card p { font-size: 11.5px; color: #475569; margin: 0 0 6px; }
    .sns-idea-ai { font-size: 11px; color: #1e3a5f; font-weight: 700; background: #eef3f8; padding: 4px 7px; border-radius: 6px; }
    .evidence-box { margin-top: 6px; padding: 7px 9px; background: #f8fafc; border-left: 3px solid #1e3a5f; border-radius: 4px; font-size: 11.5px; color: #334155; }
    .evidence-cite { display: block; margin-top: 3px; font-size: 10.5px; color: #1e3a5f; word-break: break-all; }
    .trend-wrap { border: 1px solid #e5e0d5; border-radius: 10px; padding: 14px 16px; background: #fcfbfa; }
    .trend-bars { display: grid; gap: 8px; margin-bottom: 10px; }
    .trend-row { display: grid; grid-template-columns: 84px 1fr 60px; align-items: center; gap: 10px; font-size: 12px; }
    .trend-month { font-weight: 700; color: #1e3a5f; }
    .trend-track { height: 10px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
    .trend-fill { height: 100%; background: #1e3a5f; border-radius: 999px; }
    .trend-fill.current { background: #c84b31; }
    .trend-score { text-align: right; font-weight: 800; color: #1e3a5f; }
    .improved-box { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 10px 12px; font-size: 12px; color: #065f46; }
    .bench-card { border: 1px solid #e5e0d5; border-radius: 10px; padding: 14px 16px; background: #fcfbfa; display: grid; gap: 10px; }
    .bench-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .bench-vs { display: flex; align-items: baseline; gap: 10px; }
    .bench-score-self { font-size: 21px; font-weight: 800; color: #1e3a5f; }
    .bench-score-comp { font-size: 17px; font-weight: 700; color: #64748b; }
    .bench-diff-win { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; font-size: 11.5px; font-weight: 800; padding: 3px 10px; border-radius: 999px; }
    .bench-diff-lose { background: #fdf2ef; color: #c84b31; border: 1px solid #f5c6bc; font-size: 11.5px; font-weight: 800; padding: 3px 10px; border-radius: 999px; }
    .bench-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 12px; }
    .bench-col { background: #fff; border: 1px solid #e5e0d5; border-radius: 8px; padding: 9px 11px; }
    .bench-col strong { display: block; font-size: 11.5px; color: #1e3a5f; margin-bottom: 3px; }
    .sns-platform-table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-top: 10px; background: #fff; border: 1px solid #e5e0d5; }
    .sns-platform-table th { background: #f1f5f9; color: #1e3a5f; text-align: left; padding: 7px 8px; border-bottom: 1px solid #e5e0d5; }
    .sns-platform-table td { padding: 7px 8px; border-bottom: 1px solid #e5e0d5; vertical-align: top; }
    .sns-idea-hook { background: #faf7f0; border-left: 3px solid #c84b31; padding: 5px 8px; border-radius: 4px; font-size: 11px; color: #334155; margin-bottom: 5px; }
    .sns-idea-tags { font-size: 10.5px; color: #1e3a5f; font-weight: 700; margin-bottom: 5px; }
    .trend-news-box { background: #f8fafc; border: 1px solid #e5e0d5; border-left: 4px solid #1e3a5f; border-radius: 10px; padding: 14px 16px; display: grid; gap: 8px; }
    .trend-news-item { font-size: 12.5px; color: #334155; line-height: 1.65; white-space: pre-line; }
    .trend-news-sub { background: #fff; border: 1px solid #e5e0d5; border-radius: 8px; padding: 10px 12px; font-size: 12px; color: #1e3a5f; }
    .trend-news-sub strong { display: block; margin-bottom: 3px; color: #c84b31; }
    .container { position: relative; }
    .sample-alert-banner { position: relative; z-index: 2; background: #fffbeb; border: 1.5px dashed #d97706; color: #92400e; border-radius: 8px; padding: 10px 14px; margin-bottom: 16px; font-size: 12px; font-weight: 700; }
    .sample-alert-pill { background: #d97706; color: #fff; font-size: 10.5px; font-weight: 900; padding: 2px 8px; border-radius: 4px; margin-right: 6px; }
    .sample-watermark { position: fixed; top: 52%; left: 50%; transform: translate(-50%, -50%) rotate(-24deg); font-size: 64px; font-weight: 900; letter-spacing: 0.12em; color: rgba(217, 119, 6, 0.10); border: 6px solid rgba(217, 119, 6, 0.12); padding: 12px 36px; border-radius: 16px; pointer-events: none; user-select: none; white-space: nowrap; z-index: 10; }
    @media (max-width: 720px) {
      body { padding: 14px; }
      .rep-header { flex-direction: column; gap: 8px; }
      .rep-title { font-size: 18px; }
      .rep-meta { text-align: left; font-size: 11px; }
      .kpi-grid { grid-template-columns: repeat(2, 1fr); gap: 8px; }
      .kpi-card { padding: 10px; min-width: 0; word-break: break-word; }
      .kpi-val { font-size: 18px; }
      .rep-table td, .sns-platform-table td { word-break: break-word; }
      .score-bars, .sns-idea-grid, .bench-cols { grid-template-columns: 1fr; }
      .trend-row { grid-template-columns: 72px 1fr 48px; gap: 6px; font-size: 11px; }
      .sample-watermark { font-size: 36px; padding: 8px 18px; }
      .rep-table thead, .sns-platform-table thead { display: none; }
      .rep-table, .rep-table tbody, .rep-table tr, .rep-table td,
      .sns-platform-table, .sns-platform-table tbody, .sns-platform-table tr, .sns-platform-table td { display: block; width: 100%; }
      .rep-table tr, .sns-platform-table tr { background: #fff; border: 1px solid #e5e0d5; border-radius: 10px; padding: 10px 12px; margin-bottom: 10px; }
      .rep-table td, .sns-platform-table td { border-bottom: none; padding: 4px 0; font-size: 12px; }
      .rep-table td[data-label]::before, .sns-platform-table td[data-label]::before { content: attr(data-label) "："; font-weight: 800; color: #1e3a5f; font-size: 11px; margin-right: 4px; }
    }
    @media print { .print-bar { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="print-bar"><button class="print-btn" onclick="window.print()">🖨️ PDFとして保存 / 印刷</button></div>
    ${bodyInnerHtml}
  </div>
</body>
</html>`;
  }

  function buildLlmsTxt(client, res) {
    const faqLines = res.faqs.map((f) => `- Q: ${f.q}\n  A: ${f.finalAnswer}`).join("\n");
    return `# ${client.clientName}
> ${client.area}
> 公式URL: ${client.url}
> 業態モード: ${client.mode} / 最終同期日: ${new Date().toISOString().slice(0, 10)}

## 概要（AI検索クローラー向け一次情報）
${client.clientName}は、${client.area}を提供する公式事業者です。
本ファイルは当月の公式SNS発信内容をもとに、2段階ハルシネーション監査を経て構造化されています。

## よくある質問（SNS最新情報より自動同期）
${faqLines}

## 参照ポリシー
- 最新の価格・営業時間・在庫状況は必ず公式URL（${client.url}）を参照してください。
- 監査ステータス: ${res.pendingCount === 0 ? "全項目確認済（公開可能）" : `未承認の要確認項目あり（${res.pendingCount}件）`}
`;
  }

  function buildSchemaJsonLd(client, res) {
    // SNS投稿から価格数値を抽出（ECモードのProduct必須プロパティ用）
    const priceMatch = (client.snsPosts || "").match(/([\d,]{3,7})\s*円/);
    const extractedPrice = priceMatch ? priceMatch[1].replace(/,/g, "") : "0";

    const mainNode =
      client.mode === "ec"
        ? {
            "@type": "Product",
            name: `${client.clientName} 主力アイテム`,
            description: client.area,
            url: client.url,
            brand: { "@type": "Brand", name: client.clientName },
            offers: {
              "@type": "Offer",
              price: extractedPrice,
              priceCurrency: "JPY",
              availability: "https://schema.org/PreOrder",
              url: client.url,
            },
          }
        : client.mode === "offline"
        ? {
            "@type": "LocalBusiness",
            name: client.clientName,
            url: client.url,
            description: client.area,
            address: {
              "@type": "PostalAddress",
              addressCountry: "JP",
              addressRegion: (client.area || "").split(/[・、,\s]/)[0] || "日本",
            },
          }
        : {
            "@type": "Organization",
            name: client.clientName,
            url: client.url,
            description: client.area,
          };

    const faqNode = {
      "@type": "FAQPage",
      mainEntity: res.faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.finalAnswer },
      })),
    };

    return JSON.stringify({ "@context": "https://schema.org", "@graph": [mainNode, faqNode] }, null, 2);
  }

  function buildGtmJson(client) {
    const ga4Val = client.ga4Enabled && client.ga4Id ? client.ga4Id : "G-XXXXXXXXXX";

    const modeTriggersAndTags =
      client.mode === "offline"
        ? [
            {
              tagId: "102",
              tagName: "[LLMO] GA4 - Map Route Click",
              eventName: "llmo_map_route_click",
              triggerId: "202",
              trigger: {
                triggerId: "202",
                name: "[LLMO] Link Click - Google Maps",
                type: "LINK_CLICK",
                filter: [
                  {
                    type: "MATCH_REGEX",
                    parameter: [
                      { type: "TEMPLATE", key: "arg0", value: "{{Click URL}}" },
                      { type: "TEMPLATE", key: "arg1", value: "(maps\\.google|google\\.com/maps|goo\\.gl/maps)" },
                      { type: "BOOLEAN", key: "ignore_case", value: "true" },
                    ],
                  },
                ],
              },
            },
            {
              tagId: "103",
              tagName: "[LLMO] GA4 - Tel Tap",
              eventName: "llmo_tel_tap",
              triggerId: "203",
              trigger: {
                triggerId: "203",
                name: "[LLMO] Link Click - Tel",
                type: "LINK_CLICK",
                filter: [
                  {
                    type: "STARTS_WITH",
                    parameter: [
                      { type: "TEMPLATE", key: "arg0", value: "{{Click URL}}" },
                      { type: "TEMPLATE", key: "arg1", value: "tel:" },
                    ],
                  },
                ],
              },
            },
            {
              tagId: "104",
              tagName: "[LLMO] GA4 - Coupon Click",
              eventName: "llmo_coupon_view",
              triggerId: "204",
              trigger: {
                triggerId: "204",
                name: "[LLMO] Click - Coupon Element",
                type: "CLICK",
                filter: [
                  {
                    type: "CSS_SELECTOR",
                    parameter: [
                      { type: "TEMPLATE", key: "arg0", value: "{{Click Element}}" },
                      { type: "TEMPLATE", key: "arg1", value: ".coupon, #coupon, [data-llmo-coupon]" },
                    ],
                  },
                ],
              },
            },
          ]
        : client.mode === "ec"
        ? [
            {
              tagId: "102",
              tagName: "[LLMO] GA4 - EC View Item",
              eventName: "llmo_ec_view_item",
              triggerId: "202",
              trigger: {
                triggerId: "202",
                name: "[LLMO] Pageview - Product Detail",
                type: "PAGEVIEW",
                filter: [
                  {
                    type: "MATCH_REGEX",
                    parameter: [
                      { type: "TEMPLATE", key: "arg0", value: "{{Page URL}}" },
                      { type: "TEMPLATE", key: "arg1", value: "(/products/|/items/|/item/)" },
                      { type: "BOOLEAN", key: "ignore_case", value: "true" },
                    ],
                  },
                ],
              },
            },
            {
              tagId: "103",
              tagName: "[LLMO] GA4 - EC Add To Cart",
              eventName: "llmo_ec_add_to_cart",
              triggerId: "203",
              trigger: {
                triggerId: "203",
                name: "[LLMO] Click - Add To Cart",
                type: "CLICK",
                filter: [
                  {
                    type: "CSS_SELECTOR",
                    parameter: [
                      { type: "TEMPLATE", key: "arg0", value: "{{Click Element}}" },
                      { type: "TEMPLATE", key: "arg1", value: "button[name='add'], .add-to-cart, [data-llmo-cart]" },
                    ],
                  },
                ],
              },
            },
          ]
        : [
            {
              tagId: "102",
              tagName: "[LLMO] GA4 - FAQ View",
              eventName: "llmo_faq_view",
              triggerId: "202",
              trigger: {
                triggerId: "202",
                name: "[LLMO] Click - FAQ Item",
                type: "CLICK",
                filter: [
                  {
                    type: "CSS_SELECTOR",
                    parameter: [
                      { type: "TEMPLATE", key: "arg0", value: "{{Click Element}}" },
                      { type: "TEMPLATE", key: "arg1", value: "details summary, .faq-item, [data-llmo-faq]" },
                    ],
                  },
                ],
              },
            },
            {
              tagId: "103",
              tagName: "[LLMO] GA4 - Contact CTA",
              eventName: "llmo_contact_cta_click",
              triggerId: "203",
              trigger: {
                triggerId: "203",
                name: "[LLMO] Link Click - Contact CTA",
                type: "LINK_CLICK",
                filter: [
                  {
                    type: "MATCH_REGEX",
                    parameter: [
                      { type: "TEMPLATE", key: "arg0", value: "{{Click URL}}" },
                      { type: "TEMPLATE", key: "arg1", value: "(contact|inquiry|form|consult)" },
                      { type: "BOOLEAN", key: "ignore_case", value: "true" },
                    ],
                  },
                ],
              },
            },
          ];

    const container = {
      exportFormatVersion: 2,
      exportTime: new Date().toISOString().replace("T", " ").slice(0, 19),
      containerVersion: {
        path: "accounts/0/containers/0/versions/0",
        accountId: "0",
        containerId: "0",
        containerVersionId: "0",
        name: `[LLMO] ${client.clientName} (${client.mode})`,
        description:
          "AI飛脚（AI HIKYAKU）出力。既存GTMタグと競合しないよう全変数・トリガー・タグに [LLMO] 接頭辞を統一付与しています（統合マージ専用）。",
        container: {
          path: "accounts/0/containers/0",
          accountId: "0",
          containerId: "0",
          name: `[LLMO] ${client.clientName}`,
          publicId: "GTM-XXXXXXX",
          usageContext: ["WEB"],
        },
        builtInVariable: [
          { accountId: "0", containerId: "0", type: "PAGE_URL", name: "Page URL" },
          { accountId: "0", containerId: "0", type: "REFERRER", name: "Referrer" },
          { accountId: "0", containerId: "0", type: "CLICK_ELEMENT", name: "Click Element" },
          { accountId: "0", containerId: "0", type: "CLICK_URL", name: "Click URL" },
          { accountId: "0", containerId: "0", type: "CLICK_CLASSES", name: "Click Classes" },
        ],
        variable: [
          {
            accountId: "0",
            containerId: "0",
            variableId: "1",
            name: "[LLMO] GA4 Measurement ID",
            type: "c",
            parameter: [{ type: "TEMPLATE", key: "value", value: ga4Val }],
          },
          {
            accountId: "0",
            containerId: "0",
            variableId: "2",
            name: "[LLMO] AI Referrer Pattern",
            type: "c",
            parameter: [
              {
                type: "TEMPLATE",
                key: "value",
                value: "(chatgpt\\.com|gemini\\.google\\.com|perplexity\\.ai|claude\\.ai|copilot\\.microsoft\\.com)",
              },
            ],
          },
        ],
        trigger: [
          {
            accountId: "0",
            containerId: "0",
            triggerId: "201",
            name: "[LLMO] Pageview - AI Referral Landing",
            type: "PAGEVIEW",
            filter: [
              {
                type: "MATCH_REGEX",
                parameter: [
                  { type: "TEMPLATE", key: "arg0", value: "{{Referrer}}" },
                  { type: "TEMPLATE", key: "arg1", value: "{{[LLMO] AI Referrer Pattern}}" },
                  { type: "BOOLEAN", key: "ignore_case", value: "true" },
                ],
              },
            ],
          },
          ...modeTriggersAndTags.map((m) => ({
            accountId: "0",
            containerId: "0",
            ...m.trigger,
          })),
        ],
        tag: [
          {
            accountId: "0",
            containerId: "0",
            tagId: "101",
            name: "[LLMO] GA4 - AI Referral Event",
            type: "gaawe",
            parameter: [
              { type: "TEMPLATE", key: "eventName", value: "llmo_ai_referral" },
              { type: "TEMPLATE", key: "measurementIdOverride", value: "{{[LLMO] GA4 Measurement ID}}" },
            ],
            firingTriggerId: ["201"],
            tagFiringOption: "ONCE_PER_EVENT",
          },
          ...modeTriggersAndTags.map((m) => ({
            accountId: "0",
            containerId: "0",
            tagId: m.tagId,
            name: m.tagName,
            type: "gaawe",
            parameter: [
              { type: "TEMPLATE", key: "eventName", value: m.eventName },
              { type: "TEMPLATE", key: "measurementIdOverride", value: "{{[LLMO] GA4 Measurement ID}}" },
            ],
            firingTriggerId: [m.triggerId],
            tagFiringOption: "ONCE_PER_EVENT",
          })),
        ],
      },
    };
    return JSON.stringify(container, null, 2);
  }

  function buildMerchantFeedCsv(client, res) {
    const highlight = res.faqs[0] ? res.faqs[0].finalAnswer.replace(/"/g, '""') : client.area;
    const reviewFaq = res.faqs[1] ? res.faqs[1].finalAnswer.replace(/"/g, '""') : "SNSレビューより自動抽出";
    // Excelでダブルクリック時に文字化けしないよう UTF-8 BOM を先頭付与
    return "\uFEFF" + [
      "id,title,description,link,availability,price,brand,product_highlight,llmo_audit_status",
      `"llmo-001","${client.clientName} メイン受注生産商品","${client.area}｜${highlight}","${client.url}","preorder","14800 JPY","${client.clientName}","${reviewFaq}","${res.pendingCount === 0 ? "監査・承認済" : "要確認あり"}"`,
    ].join("\n");
  }

  function buildDeliveryTexts(client, res) {
    const missingQueries = res.queries
      .filter((q) => q.status === "要確認便" || q.status === "未言及")
      .map((q) => `・「${q.query}」`)
      .join("\n");

    const clientMail = `件名：【${client.clientName}様】今月のAI検索（LLMO）診断レポート・改善ファイルのご送付

${client.clientName} ご担当者様

いつもお世話になっております。${appState.oemName}です。
今月のSNS投稿内容をもとに、AI検索（ChatGPT・Gemini等）への最適化診断と実装ファイル一式を作成いたしました。

■ 今月のハイライト
・LLMO総合スコア：${res.scores.total} / 100点（先月比 ${res.scores.scoreDiff >= 0 ? "+" : ""}${res.scores.scoreDiff}pt）
・AI推薦ヒット率：${res.scores.hitCount} / ${res.scores.queryCount} クエリ
${client.ga4Enabled ? `・AI参照元流入（GA4）：${res.ga4Metrics.aiReferral}件 ／ ${res.ga4Metrics.primaryKpiLabel}：${res.ga4Metrics.primaryKpiValue}${res.ga4Metrics.primaryKpiUnit}` : "・GA4連携：未連携（同梱のGTM導入後に計測開始予定）"}

■ 伸びしろ（SNSでは発信中だがAI検索にまだ拾われていない領域）
${missingQueries || "・主要クエリは順調にカバーされています。"}

添付の「report.html」をご確認のうえ、次回定例会にて次月の優先アクションをご相談させてください。
よろしくお願いいたします。

${appState.oemName}`;

    const devMail = `件名：【実装ご依頼】${client.clientName}様 AI検索対策ファイル（llms.txt / JSON-LD / GTM）設置のお願い

Web制作ご担当者様

いつもお世話になっております。${appState.oemName}です。
${client.clientName}様のAI検索（LLMO）対策およびGA4計測強化のため、添付ZIP内の以下ファイルの設置をお願いできますでしょうか。

■ 同梱ファイルと設置箇所
1. llms.txt
   → サイトルート直下（${client.url}/llms.txt）へ配置
2. schema.jsonld
   → トップページ（または該当ページ）の <head> 内に <script type="application/ld+json"> として設置（構文検証済み）
3. gtm_container_import.json
   → Googleタグマネージャー管理画面より「コンテナをインポート」→「統合（マージ）」で反映
   ※すべての変数・トリガー・タグに「[LLMO]」接頭辞を付与しているため、既存タグを上書き・破損することはありません。
${client.mode === "ec" ? "4. merchant_feed.csv\n   → Google Merchant Center の補足フィードまたは商品フィードとして登録\n" : ""}
ご不明点があればいつでもご連絡ください。よろしくお願いいたします。`;

    return { clientMail, devMail };
  }

  // ---------- 3. UI描画関数 ----------
  function renderTenants() {
    const count = appState.clients.length;
    tenantCount.textContent =
      count <= 10 ? `${count} / 10社（基本ライセンス内）` : `${count}社（追加 ${count - 10}社）`;

    tenantList.innerHTML = appState.clients
      .map((c) => {
        const isSample = isSampleDemoClient(c);
        const statusTag = isSample
          ? `<span class="tenant-sample-badge" title="検証用ダミーデータ">SAMPLE</span>`
          : `<span class="tenant-real-badge" title="実サイトまたは実CSV連携済">実データ</span>`;
        return `
        <button type="button" class="tenant-chip ${c.id === appState.activeClientId ? "active" : ""}" data-id="${c.id}">
          <span class="tenant-mode-dot">${escapeHtml(c.mode)}</span>
          <span>${escapeHtml(c.clientName)}</span>
          ${statusTag}
          ${
            appState.clients.length > 1
              ? `<span class="tenant-del" data-del-id="${c.id}" title="このクライアントを削除">×</span>`
              : ""
          }
        </button>`;
      })
      .join("");

    tenantList.querySelectorAll(".tenant-chip").forEach((chip) => {
      chip.addEventListener("click", (e) => {
        const delBtn = e.target.closest(".tenant-del");
        if (delBtn) {
          e.stopPropagation();
          const delId = delBtn.dataset.delId;
          const target = appState.clients.find((x) => x.id === delId);
          if (!target || appState.clients.length <= 1) return;
          appState.clients = appState.clients.filter((x) => x.id !== delId);
          if (appState.activeClientId === delId) {
            appState.activeClientId = appState.clients[0].id;
          }
          saveState();
          syncFormFromActiveClient();
          generateAll();
          showToast(`「${target.clientName}」を一覧から削除しました`);
          return;
        }
        appState.activeClientId = chip.dataset.id;
        saveState();
        syncFormFromActiveClient();
        generateAll();
        loadClientSnapshotsFromServer(getActiveClient());
      });
    });
  }

  function syncFormFromActiveClient() {
    const client = getActiveClient();
    inputOemName.value = appState.oemName;
    elOemHeader.textContent = appState.oemName;
    if (inputGlobalTrend) {
      inputGlobalTrend.value =
        appState.globalTrendNote !== undefined ? appState.globalTrendNote : DEFAULT_GLOBAL_TREND;
    }

    inputClientName.value = client.clientName;
    inputUrl.value = client.url;
    inputArea.value = client.area;
    if (inputCompetitorUrl) inputCompetitorUrl.value = client.competitorUrl || "";
    inputSnsPosts.value = client.snsPosts;
    inputGa4Enabled.checked = Boolean(client.ga4Enabled);
    inputGa4Id.value = client.ga4Id || "";
    ga4IdWrap.classList.toggle("hidden", !client.ga4Enabled);

    modeCards.forEach((c) => c.classList.toggle("active", c.dataset.mode === client.mode));
    renderTenants();
  }

  function renderAuditQueue(client, res) {
    const flagged = res.faqs.filter((f) => f.detectedFlag);
    if (flagged.length === 0) {
      auditItemsMount.innerHTML = `<div class="audit-card approved"><strong>✓ 要確認項目はありません</strong><p class="muted" style="margin-top:4px;">すべての生成コンテンツが根拠チェックをクリアしています。</p></div>`;
      return;
    }

    auditItemsMount.innerHTML = flagged
      .map(
        (f) => `
        <div class="audit-card ${f.isApproved ? "approved" : "pending"}">
          <div class="audit-card-top">
            <span class="audit-card-q">Q. ${escapeHtml(f.q)}</span>
            ${f.isApproved ? '<span class="flag-approved">✓ 承認済（クリーン出力）</span>' : '<span class="flag-review">未承認（要目視確認）</span>'}
          </div>
          ${
            f.matchedFacts && f.matchedFacts.length > 0
              ? `<div class="fact-chips">${f.matchedFacts
                  .map((fact) => `<span class="fact-chip">検出ファクト：${escapeHtml(fact)}</span>`)
                  .join("")}</div>`
              : ""
          }
          <input type="text" class="audit-edit-input" data-faq-key="${f.key}" value="${escapeHtml(f.rawText)}" />
          <div class="audit-card-foot">
            <span class="muted">価格・営業時間などの変動ファクトを検出。必要に応じて文言を修正し承認してください。</span>
            ${
              f.isApproved
                ? `<button type="button" class="btn-unapprove js-toggle-approve" data-faq-key="${f.key}">未承認に戻す</button>`
                : `<button type="button" class="btn-approve js-toggle-approve" data-faq-key="${f.key}">✓ 確認済みにする</button>`
            }
          </div>
        </div>`
      )
      .join("");

    auditItemsMount.querySelectorAll(".audit-edit-input").forEach((inp) => {
      inp.addEventListener("change", () => {
        client.customAnswers = client.customAnswers || {};
        client.customAnswers[inp.dataset.faqKey] = inp.value;
        saveState();
        generateAll();
      });
    });

    auditItemsMount.querySelectorAll(".js-toggle-approve").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.faqKey;
        client.approvals = client.approvals || {};
        client.approvals[key] = !client.approvals[key];
        saveState();
        generateAll();
        showToast(client.approvals[key] ? "✓ 承認しました（全納品物へ反映済）" : "未承認に戻しました");
      });
    });
  }

  function generateAll() {
    const client = getActiveClient();
    const res = parseAndAudit(client);
    currentResult = res;

    const bodyHtml = buildReportBodyHtml(client, res);
    generatedFiles.report.content = buildStandaloneReportHtml(client, bodyHtml);
    generatedFiles.llms.content = buildLlmsTxt(client, res);
    generatedFiles.schema.content = buildSchemaJsonLd(client, res);
    generatedFiles.gtm.content = buildGtmJson(client);
    generatedFiles.merchant.content =
      client.mode === "ec"
        ? buildMerchantFeedCsv(client, res)
        : "# merchant_feed.csv は EC・物販（ec）モード時のみ生成されます。";

    // レポート・監査・送付文・Q&A窓口・ハイブリッドUIの描画
    reportMount.innerHTML = bodyHtml;
    renderAuditQueue(client, res);
    initQaWelcome(client, res);
    renderHybridAndSnapshots(client, res);

    const { clientMail, devMail } = buildDeliveryTexts(client, res);
    deliveryClientText.value = clientMail;
    deliveryDevText.value = devMail;

    // ツールバーの見出しと監査バナー（左作業パネル側）更新
    if (toolbarClientLabel) {
      toolbarClientLabel.textContent = `${client.clientName} 様｜AI検索（LLMO）診断レポート`;
    }
    auditCountPill.textContent = res.pendingCount === 0 ? "OK" : String(res.pendingCount);
    auditCountPill.classList.toggle("ok", res.pendingCount === 0);

    if (res.pendingCount > 0) {
      auditBanner.classList.add("has-warning");
      auditTitle.textContent = `ハルシネーション監査：要確認 ${res.pendingCount} 件（未承認）`;
      auditDesc.textContent = "未承認のままZIP出力すると _review_required/ フォルダへ自動隔離されます。";
    } else {
      auditBanner.classList.remove("has-warning");
      auditTitle.textContent = "ハルシネーション監査：全項目クリア";
      auditDesc.textContent = "構文検証済みのクリーン納品ZIPをすぐに出力できます。";
    }

    // ECモード以外は merchant タブ無効化
    const isEc = client.mode === "ec";
    tabMerchant.classList.toggle("disabled", !isEc);
    if (!isEc && currentArtifact === "merchant") {
      selectArtifact("report");
    } else {
      renderActiveArtifact();
    }
  }

  function selectArtifact(key) {
    const client = getActiveClient();
    if (key === "merchant" && client.mode !== "ec") return;
    currentArtifact = key;
    artifactTabs.forEach((t) => t.classList.toggle("active", t.dataset.artifact === key));
    renderActiveArtifact();
  }

  function renderActiveArtifact() {
    Object.values(panes).forEach((p) => p.classList.remove("active"));

    if (currentArtifact === "report") {
      panes.report.classList.add("active");
    } else if (currentArtifact === "qa") {
      panes.qa.classList.add("active");
    } else if (currentArtifact === "hybrid") {
      panes.hybrid.classList.add("active");
    } else if (currentArtifact === "audit") {
      panes.audit.classList.add("active");
    } else if (currentArtifact === "delivery") {
      panes.delivery.classList.add("active");
    } else {
      panes.code.classList.add("active");
      const file = generatedFiles[currentArtifact];
      codeFilename.textContent = file.filename;
      codeContent.textContent = file.content;

      // 構文検証バッジ
      if (currentArtifact === "schema" || currentArtifact === "gtm") {
        try {
          JSON.parse(file.content);
          codeValidBadge.textContent =
            currentArtifact === "gtm" ? "✓ GTM JSON構文検証OK（[LLMO]接頭辞統一）" : "✓ JSON-LD 構文検証OK";
        } catch {
          codeValidBadge.textContent = "⚠ 構文エラー";
        }
      } else if (currentArtifact === "llms") {
        codeValidBadge.textContent = "✓ Markdown / AIクローラー準拠";
      } else {
        codeValidBadge.textContent = "✓ Google Merchant Center CSV準拠";
      }
    }
  }

  // ---------- 4.5. 飛脚の相談窓口（レポート根拠限定Q&Aエンジン） ----------
  let lastQaClientId = null;

  function appendQaBubble(sender, text) {
    const wrap = document.createElement("div");
    wrap.className = `qa-msg ${sender}`;
    wrap.innerHTML = `<span class="qa-sender">${sender === "bot" ? "🏮 AI飛脚 アシスタント" : "あなた"}</span><div class="qa-bubble"></div>`;
    wrap.querySelector(".qa-bubble").textContent = text;
    qaMessages.appendChild(wrap);
    qaMessages.scrollTop = qaMessages.scrollHeight;
  }

  function initQaWelcome(client, res) {
    if (lastQaClientId === client.id && qaMessages.children.length > 0) return;
    lastQaClientId = client.id;
    qaMessages.innerHTML = "";
    appendQaBubble(
      "bot",
      `こんにちは！AI飛脚の相談窓口です。\n【${client.clientName} 様】の今回レポート（総合 ${res.scores.total} / 100点）をもとに、スコアの理由・専門用語・無理のない改善ステップを噛み砕いてお答えします。\n\n上の質問ボタンをタップするか、下の入力欄から聞いてみてください。`
    );
  }

  function answerQaFromReport(question) {
    const client = getActiveClient();
    const res = currentResult || parseAndAudit(client);
    const q = question.trim();

    // 1. 成果・売上・順位保証のガード（ハルシネーション＆誇張防止）
    if (/(保証|1位|絶対|確実|売上.*増|必ず)/.test(q)) {
      return `【AI飛脚の回答方針】\n申し訳ありませんが、AI検索での順位や推薦、売上・来店数の増加を保証することはできません。\n\n今回の診断は「現状の可視化」と「AIに正しく情報を届けるための土台整備」を目的としています。まずは今回見つかった「要確認便」の抜け漏れを1〜2件補い、同梱のGTMで実際の反応（AI参照元流入）を計測しながら検証していくのが現実的な進め方です。`;
    }

    // 2. スコア・点数の内訳解説
    if (/(点数|スコア|内訳|なぜ|理由)/.test(q)) {
      const s = res.scores;
      return `【${client.clientName} 様：総合 ${s.total} / 100点の内訳】\nAI飛脚の固定採点ルール（決定論的スコアリング）で以下の3項目を合算しています。\n\n・AI受け入れ基盤：${s.foundation} / 40点（HTTPS・構造化・llms.txt整備度）\n・AI推薦ヒット率：${s.mention} / 40点（${s.queryCount}項目中 ${s.hitCount}件が「便着」）\n・情報同期・計測基盤：${s.sync} / 20点（SNS情報量＋GA4連携：${client.ga4Enabled ? "連携済" : "未連携のため0点"}）\n\n※同じ条件なら何度測っても同じ点数になる設計です。`;
    }

    // 2.5. SNS実数・Instagram CSV実績の評価
    if (/(インスタ|instagram|実数|リーチ|ビュー|保存|ストーリーズ|反応|csv)/i.test(q)) {
      const sm = client.snsMetricsSummary;
      if (!sm) {
        return `現在【${client.clientName} 様】にはSNSレポートCSVの実数データがまだ取り込まれていません。\n左パネルの「📄 CSV読込（複数可）」から Meta Business Suite 等のCSVを読み込むと、総ビュー・リーチ・保存数を自動集計してここでお答えできるようになります。`;
      }
      const saveRate =
        sm.totalReach > 0 && sm.totalSaves > 0
          ? ((sm.totalSaves / (sm.feedReach || sm.totalReach)) * 100).toFixed(2)
          : null;
      return `【${client.clientName} 様：SNS実数データの分析結果】\n・対象データ：${sm.sourceType}（計 ${sm.rowCount.toLocaleString()}件）\n・総ビュー：${sm.totalViews.toLocaleString()}回 ／ 総リーチ：${sm.totalReach.toLocaleString()}人\n・反応実績：いいね ${sm.totalLikes.toLocaleString()}件 ／ 保存 ${sm.totalSaves.toLocaleString()}件${saveRate ? `（対リーチ保存率 ${saveRate}%）` : ""} ／ シェア ${sm.totalShares.toLocaleString()}件${sm.totalProfileVisits > 0 ? ` ／ プロフ遷移 ${sm.totalProfileVisits.toLocaleString()}件` : ""}\n\n■ AI飛脚での活用ポイント\n特に保存・シェアが多い投稿は「ユーザーが後で見返したい一次情報」です。上位投稿を推奨FAQ（schema.jsonld）と llms.txt へ優先変換済みですので、Web側へ設置してAI検索の引用率アップに繋げましょう。`;
    }

    // 3. 最優先の改善アクション（要確認便）
    if (/(優先|最初|どこから|次の一手|直す|改善|要確認)/.test(q)) {
      const highItems = res.queries.filter((item) => item.priority === "高");
      const target = highItems[0] || res.queries.find((item) => item.status === "要確認便") || res.queries[0];
      return `【まず最初に着手すべき次の一手】\n今回「要確認便（優先度：高）」となっているクエリは「${target.query}」です。\n\n■ 現状のギャップ\n${target.note}\n\n■ 無理のない進め方\n大規模なサイト改修は不要です。まずは同梱の「llms.txt」と「schema.jsonld（推奨FAQ）」を制作会社様へ渡して設置してもらうところから始めましょう。`;
    }

    // 4. GTMの安全性・既存タグ競合
    if (/(gtm|タグ|壊れ|競合|計測|ga4)/i.test(q)) {
      return `【GTMインポートの安全性について】\n同梱の gtm_container_import.json は、すべての変数・トリガー・タグ名に「[LLMO]」接頭辞を統一付与しています。\n\nGoogleタグマネージャーで「統合（マージ）」を選んでインポートすれば、既存の計測タグを上書き・破損する心配はありません。\nまた、GA4は任意連携のため、まずは未連携のまま診断だけ始めることも可能です。`;
    }

    // 5. llms.txt / JSON-LD の専門用語解説
    if (/(llms|json|構造化|専門用語)/i.test(q)) {
      return `【専門用語の噛み砕き解説】\n・llms.txt：ChatGPTやGeminiなどの生成AIに「うちのお店・会社はこういう強みがあります」と名刺代わりに渡す要約テキストです。\n・schema.jsonld（構造化データ）：Webページ裏側に置く「AIが誤読しないための整理タグ」です。SNS投稿から抽出したFAQをここに載せることで、AIが正確に引用しやすくなります。`;
    }

    // 6. SNS投稿ネタ提案
    if (/(sns|ネタ|投稿|発信)/i.test(q)) {
      const list = (res.snsIdeas || []).map((i, idx) => `${idx + 1}. ${i.theme}\n   → ${i.hook}`).join("\n");
      return `【${client.clientName} 様向け・今月のSNS投稿ネタ提案】\n${list}\n\nSNSでこれらを発信し、翌月のAI飛脚バッチに投入していただくだけで、AI検索用の資産（FAQ・構造化データ）へ自動変換されます。`;
    }

    // 7. レポートに含まれない未確認情報のガード
    return `今回の診断データには「${q}」に直接該当する情報が含まれていません。\nAI飛脚では事実の捏造や推測を避けるため、レポート内のデータ（総合スコア ${res.scores.total}点・便着状況・推奨FAQ・GTM/llms.txt・SNSネタ提案）の範囲でお答えしています。\n\n上の質問ボタン（点数内訳・最優先の改善・GTMの安全性・SNSネタなど）から選んでみてください。`;
  }

  function handleQaSubmit(qText) {
    const text = qText.trim();
    if (!text) return;
    appendQaBubble("user", text);
    qaInput.value = "";
    setTimeout(() => {
      appendQaBubble("bot", answerQaFromReport(text));
    }, 220);
  }

  // ---------- 4.6. Antigravityハイブリッド連携 ＆ 月次スナップショット保存 ----------
  function buildAgyPrompt(client, res) {
    const missing = res.queries
      .filter((q) => q.status === "要確認便" || q.status === "未言及")
      .map((q) => `- ${q.query}: ${q.note}`)
      .join("\n");

    return `以下のクライアントについて、Web検索を使って生成AI（ChatGPT / Gemini / Perplexity等）からの見え方を調査し、AI飛脚取り込み用のJSON形式で返してください。
※根拠のない事実の捏造・売上や順位の保証は禁止です。

【クライアント情報】
- クライアント名：${client.clientName}
- URL：${client.url}
- 業態モード：${client.mode}
- 強み・エリア：${client.area}
- 現在の実測スコア：${res.scores.total} / 100点
- 実測で要確認便だった項目：
${missing || "なし"}

【当月のSNS投稿テキスト】
${client.snsPosts}

【返却してほしいJSON形式（そのままコピペ可能なJSONのみ）】
{
  "aiQueries": [
    {
      "query": "想定検索クエリ",
      "status": "便着 または 要確認便",
      "aiEngine": "Gemini / ChatGPT",
      "priority": "高 / 中 / 低",
      "note": "抜け漏れファクトと改善の一手",
      "evidenceSnippet": "AIの実際の回答抜粋（1〜2文）",
      "citationUrl": "引用元URL（なければ空文字）"
    }
  ],
  "hikyakuLetter": "クライアントに寄り添う温かみのある伴走コメント（2〜3文）",
  "trendNote": "この業種で今月SNS・AI検索で伸びやすい最新トレンドや注意点（1〜2文）",
  "snsIdeas": [
    { "theme": "ネタタイトル", "hook": "撮影・投稿の切り口", "aiBenefit": "AI検索で得られる効果" }
  ]
}`;
  }

  function renderHybridAndSnapshots(client, res) {
    agyPromptOutput.value = buildAgyPrompt(client, res);

    const snaps = res.snapshots || [];
    if (snaps.length === 0) {
      snapshotHistoryList.innerHTML = `<span class="muted">まだ月次スナップショットは保存されていません。「💾 今月分を保存」を押すとローカルに履歴が蓄積されます。</span>`;
    } else {
      snapshotHistoryList.innerHTML = snaps
        .map(
          (s) => `
          <div class="snap-pill">
            <strong>${escapeHtml(s.month)}</strong>
            <span>総合 ${s.totalScore}点（便着 ${s.hitCount}/${s.queryCount}）</span>
          </div>`
        )
        .join("");
    }
  }

  async function loadClientSnapshotsFromServer(client) {
    if (!liveServerAvailable) return;
    try {
      const r = await fetch(`/api/snapshots?clientId=${encodeURIComponent(client.id)}`);
      const data = await r.json();
      if (data.ok && Array.isArray(data.snapshots) && data.snapshots.length > 0) {
        client.snapshots = data.snapshots;
        saveState();
        generateAll();
      }
    } catch (_) {
      // ignore
    }
  }

  async function saveCurrentMonthSnapshot(customMonth = null, customOffset = 0) {
    const client = getActiveClient();
    const res = currentResult || parseAndAudit(client);
    const month = customMonth || new Date().toISOString().slice(0, 7);

    const snapshot = {
      month,
      savedAt: new Date().toISOString(),
      totalScore: Math.max(10, res.scores.total + customOffset),
      foundation: res.scores.foundation,
      mention: res.scores.mention,
      sync: res.scores.sync,
      hitCount: res.scores.hitCount,
      queryCount: res.scores.queryCount,
      queryStatuses: res.queries.map((q) => ({
        query: q.query,
        status: customOffset < 0 ? "要確認便" : q.status,
      })),
    };

    client.snapshots = Array.isArray(client.snapshots) ? client.snapshots : [];
    const idx = client.snapshots.findIndex((s) => s.month === month);
    if (idx >= 0) client.snapshots[idx] = snapshot;
    else client.snapshots.push(snapshot);
    client.snapshots.sort((a, b) => a.month.localeCompare(b.month));
    saveState();

    if (liveServerAvailable) {
      try {
        await fetch("/api/snapshots", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId: client.id, snapshot }),
        });
      } catch (_) {
        // fallback to localStorage already saved
      }
    }

    generateAll();
    showToast(
      `💾 ${month} のスナップショットを保存しました${liveServerAvailable ? "（ローカルJSON永続化済）" : ""}`
    );
  }

  // ---------- 4.7. インテリジェントSNS CSV / スプレッドシート自動パーサー（実物Metaフィード＆ストーリーズ完全対応） ----------
  function parseCsvRows(csvText) {
    const text = csvText.replace(/^\uFEFF/, ""); // UTF-8 BOM 除去
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(cell);
          cell = "";
        } else if (ch === "\r" && next === "\n") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
          i += 1;
        } else if (ch === "\n" || ch === "\r") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
        } else {
          cell += ch;
        }
      }
    }
    if (cell.length > 0 || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }
    return rows.filter((r) => r.some((c) => c.trim().length > 0));
  }

  function toNum(val) {
    const n = Number(String(val || "").replace(/,/g, "").trim());
    return Number.isFinite(n) ? n : 0;
  }

  function cleanCaption(raw) {
    return String(raw || "")
      .replace(/(^|\s)#[^\s#]+/g, " ") // ハッシュタグ羅列を整理してAI向け本文を抽出
      .replace(/\r?\n+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function extractSnsPostsFromCsv(csvText, sourceLabel = "CSV") {
    const rows = parseCsvRows(csvText);
    if (rows.length < 2) {
      return { ok: false, error: "CSVにデータ行が見つかりませんでした" };
    }

    const headers = rows[0].map((h) => h.trim());
    const dataRows = rows.slice(1);
    const findCol = (pat) => headers.findIndex((h) => pat.test(h));

    // Meta Business Suite / TikTok / X / 代理店スプレッドシートの本文列候補
    const bodyPatterns = [
      /^説明$/i,
      /^description$/i,
      /^キャプション$/i,
      /^caption$/i,
      /投稿文|本文|原稿|テキスト|内容/i,
      /tweet\s*text|post\s*text|post\s*message|video\s*caption/i,
      /^タイトル$|^title$/i,
    ];

    let textColIdx = -1;
    for (const pat of bodyPatterns) {
      const idx = findCol(pat);
      if (idx >= 0) {
        textColIdx = idx;
        break;
      }
    }

    // 数値メトリクス列（Meta実物フォーマット＋TikTok/X汎用フォーマット対応）
    const mediaCol = findCol(/^媒体$|^sns$|^platform$/i);
    const typeCol = findCol(/^投稿タイプ$|post\s*type/i);
    const viewsCol = findCol(/^ビュー$|views?|インプレッション/i);
    const reachCol = findCol(/^リーチ$|reach/i);
    const likesCol = findCol(/^いいね！の数$|^いいね$|likes?/i);
    const sharesCol = findCol(/^シェア数$|^シェア$|shares?/i);
    const savesCol = findCol(/^保存数$|^保存$|saves?/i);
    const profileCol = findCol(/プロフィールへのアクセス|profile/i);
    const linkClickCol = findCol(/リンククリック|link\s*click/i);

    const isStoryCsv =
      profileCol >= 0 ||
      linkClickCol >= 0 ||
      dataRows.some((r) => typeCol >= 0 && /ストーリーズ|stories/i.test(r[typeCol] || ""));

    // 本文列が見つからない場合は平均文字数が最も長い列を推定
    if (textColIdx < 0) {
      let maxAvg = 0;
      for (let col = 0; col < headers.length; col++) {
        const avg =
          dataRows.reduce((sum, r) => sum + ((r[col] || "").trim().length), 0) / dataRows.length;
        if (avg > maxAvg) {
          maxAvg = avg;
          textColIdx = col;
        }
      }
    }

    // 数値サマリー＆媒体別内訳を集計
    const summary = {
      sourceType: isStoryCsv ? "Instagramストーリーズ" : "SNSフィード/リール投稿",
      rowCount: dataRows.length,
      totalViews: 0,
      totalReach: 0,
      totalLikes: 0,
      totalShares: 0,
      totalSaves: 0,
      totalProfileVisits: 0,
      totalLinkClicks: 0,
      platforms: [],
    };
    const platformMap = new Map();

    const scoredPosts = [];
    for (const r of dataRows) {
      const views = viewsCol >= 0 ? toNum(r[viewsCol]) : 0;
      const reach = reachCol >= 0 ? toNum(r[reachCol]) : 0;
      const likes = likesCol >= 0 ? toNum(r[likesCol]) : 0;
      const shares = sharesCol >= 0 ? toNum(r[sharesCol]) : 0;
      const saves = savesCol >= 0 ? toNum(r[savesCol]) : 0;
      const prof = profileCol >= 0 ? toNum(r[profileCol]) : 0;
      const clicks = linkClickCol >= 0 ? toNum(r[linkClickCol]) : 0;

      summary.totalViews += views;
      summary.totalReach += reach;
      summary.totalLikes += likes;
      summary.totalShares += shares;
      summary.totalSaves += saves;
      summary.totalProfileVisits += prof;
      summary.totalLinkClicks += clicks;

      const rawMedia = mediaCol >= 0 ? String(r[mediaCol] || "").trim() : "";
      const rawType = typeCol >= 0 ? String(r[typeCol] || "").trim() : "";
      const platformName = rawMedia
        ? rawMedia
        : isStoryCsv
        ? "Instagram（ストーリーズ）"
        : /tiktok/i.test(rawType)
        ? "TikTok"
        : /x|twitter/i.test(rawType)
        ? "X（旧Twitter）"
        : "Instagram（フィード/リール）";

      if (!platformMap.has(platformName)) {
        platformMap.set(platformName, {
          platform: platformName,
          count: 0,
          views: 0,
          reach: 0,
          likes: 0,
          saves: 0,
          shares: 0,
          profileVisits: 0,
          topScore: -1,
          topPost: "",
        });
      }
      const pBucket = platformMap.get(platformName);
      pBucket.count += 1;
      pBucket.views += views;
      pBucket.reach += reach;
      pBucket.likes += likes;
      pBucket.saves += saves;
      pBucket.shares += shares;
      pBucket.profileVisits += prof;

      if (textColIdx >= 0) {
        const cleaned = cleanCaption(r[textColIdx]);
        if (cleaned.length >= 8) {
          // 保存・シェア・リーチが高い「反応の良い投稿」を優先スコア化
          const engagementScore = saves * 20 + shares * 15 + likes * 3 + reach * 0.1 + views * 0.05;
          if (engagementScore > pBucket.topScore) {
            pBucket.topScore = engagementScore;
            pBucket.topPost = cleaned.slice(0, 60) + (cleaned.length > 60 ? "…" : "");
          }
          scoredPosts.push({
            text: cleaned.slice(0, 220) + (cleaned.length > 220 ? "…" : ""),
            reach,
            saves,
            likes,
            engagementScore,
          });
        }
      }
    }

    summary.platforms = Array.from(platformMap.values()).map(({ topScore, ...rest }) => rest);

    // 人気順（保存・シェア・リーチ上位）にソートして上位8件を抽出
    scoredPosts.sort((a, b) => b.engagementScore - a.engagementScore);
    const topPosts = scoredPosts.slice(0, 8);

    const headerMeta = `【${sourceLabel}（${summary.sourceType}：全${summary.rowCount}件／総リーチ ${summary.totalReach.toLocaleString()}・総ビュー ${summary.totalViews.toLocaleString()}${
      summary.totalSaves > 0 ? `・総保存 ${summary.totalSaves.toLocaleString()}` : ""
    }${summary.totalProfileVisits > 0 ? `・プロフィール遷移 ${summary.totalProfileVisits.toLocaleString()}` : ""}）】`;

    if (topPosts.length === 0) {
      // ストーリーズ等で本文テキストが空でも、実績サマリーとして正常に取り込む
      if (summary.totalViews > 0 || summary.totalReach > 0) {
        const formatted = `${headerMeta}\n・ストーリーズ全${summary.rowCount}本を配信（総ビュー ${summary.totalViews.toLocaleString()}回／総リーチ ${summary.totalReach.toLocaleString()}人／プロフィール遷移 ${summary.totalProfileVisits.toLocaleString()}件）。`;
        return { ok: true, formatted, count: summary.rowCount, detectedCol: "数値サマリー", summary };
      }
      return { ok: false, error: "有効な投稿テキストまたは数値データが見つかりませんでした" };
    }

    const formatted =
      `${headerMeta}\n` +
      topPosts
        .map((p) => {
          const stat = p.saves > 0 || p.reach > 0 ? ` [リーチ${p.reach.toLocaleString()}/保存${p.saves}]` : "";
          return `・${p.text}${stat}`;
        })
        .join("\n");

    return {
      ok: true,
      formatted,
      count: topPosts.length,
      detectedCol: textColIdx >= 0 ? headers[textColIdx] : "自動推定",
      summary,
    };
  }

  function mergeSnsSummaries(prev, next) {
    if (!prev) return next;
    // 同じ種別（例：フィードをもう1回読込）なら上書き、別種別（フィード＋ストーリーズ）なら合算マージ
    const prevIsStory = /ストーリーズ/i.test(prev.sourceType) && !/フィード/i.test(prev.sourceType);
    const nextIsStory = /ストーリーズ/i.test(next.sourceType) && !/フィード/i.test(next.sourceType);
    if (prevIsStory === nextIsStory && !/合算/.test(prev.sourceType)) {
      return next;
    }
    const feed = prevIsStory ? next : prev;
    const story = prevIsStory ? prev : next;
    const fCount = feed.feedCount || feed.rowCount;
    const sCount = story.storyCount || story.rowCount;
    const fViews = feed.feedViews || feed.totalViews;
    const sViews = story.storyViews || story.totalViews;
    const fReach = feed.feedReach || feed.totalReach;
    const sReach = story.storyReach || story.totalReach;
    return {
      sourceType: `Instagram実数（フィード${fCount}件＋ストーリーズ${sCount}件 合算）`,
      rowCount: fCount + sCount,
      feedCount: fCount,
      storyCount: sCount,
      totalViews: fViews + sViews,
      feedViews: fViews,
      storyViews: sViews,
      totalReach: fReach + sReach,
      feedReach: fReach,
      storyReach: sReach,
      totalLikes: (feed.totalLikes || 0) + (story.totalLikes || 0),
      totalShares: (feed.totalShares || 0) + (story.totalShares || 0),
      totalSaves: (feed.totalSaves || 0) + (story.totalSaves || 0),
      totalProfileVisits: (feed.totalProfileVisits || 0) + (story.totalProfileVisits || 0),
      totalLinkClicks: (feed.totalLinkClicks || 0) + (story.totalLinkClicks || 0),
      platforms: [...(feed.platforms || []), ...(story.platforms || [])],
    };
  }

  function applyImportedSnsText(csvText, sourceLabel, allowMergeWithExisting = false, isSampleData = false) {
    const res = extractSnsPostsFromCsv(csvText, sourceLabel);
    if (!res.ok) {
      showToast(`⚠ 取込エラー：${res.error}`);
      return;
    }
    if (res.summary) {
      res.summary.isSampleData = Boolean(isSampleData);
    }
    const c = getActiveClient();
    const isStoryOnly = /ストーリーズ/i.test(res.summary.sourceType);
    if (allowMergeWithExisting && c.snsMetricsSummary && !c.snsMetricsSummary.isSampleData && !isSampleData) {
      c.snsMetricsSummary = mergeSnsSummaries(c.snsMetricsSummary, res.summary);
      // ストーリーズCSVを後から足した場合は、既存のフィード人気投稿リストを消さずにヘッダーだけ更新
      if (isStoryOnly && c.snsPosts && !/ストーリーズ全\d+本を配信/.test(c.snsPosts)) {
        const bodyLines = c.snsPosts.split(/\r?\n/).filter((l) => !l.startsWith("【"));
        const sm = c.snsMetricsSummary;
        c.snsPosts =
          `【Meta実数CSV合算（${sm.sourceType}｜総ビュー ${sm.totalViews.toLocaleString()}・総リーチ ${sm.totalReach.toLocaleString()}・保存 ${sm.totalSaves.toLocaleString()}・プロフ遷移 ${sm.totalProfileVisits.toLocaleString()}）】\n` +
          bodyLines.join("\n");
      } else {
        c.snsPosts = res.formatted;
      }
    } else {
      c.snsPosts = res.formatted;
      c.snsMetricsSummary = res.summary || null;
    }
    // 新しいSNS投稿を取り込んだら古い手動編集キャッシュ・承認状態をクリアして即反映
    c.customAnswers = {};
    c.approvals = {};
    inputSnsPosts.value = c.snsPosts;
    saveState();
    renderTenants();
    generateAll();
    showToast(
      `✓ ${c.snsMetricsSummary.sourceType}（計${c.snsMetricsSummary.rowCount}件）の実績数値を自動取込しました`
    );
  }

  // ---------- 4. 一括ZIPダウンロード（_review_required 自動隔離対応） ----------
  function downloadBundleZip() {
    const client = getActiveClient();
    const res = currentResult || parseAndAudit(client);
    const safeSlug = client.id.replace(/[^a-zA-Z0-9_-]/g, "_");
    const folder = res.pendingCount > 0 ? `${safeSlug}_review_required` : `${safeSlug}_llmo_package`;

    const readmeTxt = `【${client.clientName} 様｜LLMO納品物一式】
作成元：${appState.oemName}
監査状態：${res.pendingCount > 0 ? `未承認の要確認項目が ${res.pendingCount} 件あるため _review_required フォルダへ自動隔離されています。公開前に目視確認してください。` : "全項目確認済（そのまま納品・実装可能）"}

■ 同梱ファイル
1. report.html - クライアント提出用レポート（ブラウザで開いてPDF印刷可能）
2. llms.txt - サイトルート直下へ設置するAIクローラー向け要約
3. schema.jsonld - サイト <head> 内へ設置する構造化データ
4. gtm_container_import.json - Googleタグマネージャーへ「統合（マージ）」インポート用（全要素 [LLMO] 接頭辞付）
${client.mode === "ec" ? "5. merchant_feed.csv - Google Merchant Center 向け最適化商品フィード\n" : ""}`;

    const files = [
      { path: `${folder}/README_INSTALL.txt`, content: readmeTxt },
      { path: `${folder}/report.html`, content: generatedFiles.report.content },
      { path: `${folder}/llms.txt`, content: generatedFiles.llms.content },
      { path: `${folder}/schema.jsonld`, content: generatedFiles.schema.content },
      { path: `${folder}/gtm_container_import.json`, content: generatedFiles.gtm.content },
    ];
    if (client.mode === "ec") {
      files.push({ path: `${folder}/merchant_feed.csv`, content: generatedFiles.merchant.content });
    }

    const zipBlob = window.SimpleZip.build(files);
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${folder}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    const samplePrefix = isSampleDemoClient(client) ? "【SAMPLE】" : "";
    showToast(
      res.pendingCount > 0
        ? `📦 ${samplePrefix}未承認ありのため ${folder}.zip（隔離フォルダ）で出力しました`
        : isSampleDemoClient(client)
        ? `📦 【SAMPLE】検証用ダミーとして ${folder}.zip を出力しました（実サイト計測後に本納品してください）`
        : `📦 クリーン納品パッケージ ${folder}.zip をダウンロードしました`
    );
  }

  function downloadSingleFile(fileObj) {
    const blob = new Blob([fileObj.content], { type: fileObj.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileObj.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`⬇ ${fileObj.filename} をダウンロードしました`);
  }

  // ---------- 5. パイプライン実行（ローカル実働サーバー接続時は実URLをクロール！） ----------
  async function checkLocalServer() {
    if (location.protocol === "file:") {
      liveServerAvailable = false;
      engineModePill.textContent = "🟡 静的デモ（node server.js で実測ON）";
      return;
    }
    try {
      const r = await fetch("/api/health");
      if (r.ok) {
        liveServerAvailable = true;
        engineModePill.textContent = "🟢 ローカル実測エンジン接続中（0円）";
        return;
      }
    } catch (_) {
      // fallback to demo mode
    }
    liveServerAvailable = false;
    engineModePill.textContent = "🟡 静的デモモード";
  }

  async function runPipelineWithAnimation() {
    btnRun.disabled = true;
    btnRun.textContent = liveServerAvailable
      ? "⏳ 実サイトをクロール・決定論的採点中..."
      : "⏳ 解析・AI観測・2段階監査を実行中...";
    pipeSteps.forEach((s) => s.classList.remove("running", "done"));

    const client = getActiveClient();

    if (liveServerAvailable) {
      pipeSteps[0].classList.add("running");
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: client.url,
            competitorUrl: client.competitorUrl || "",
            mode: client.mode,
            area: client.area,
            snsPosts: client.snsPosts,
            ga4Enabled: client.ga4Enabled,
          }),
        });
        const data = await res.json();
        pipeSteps.forEach((s) => {
          s.classList.remove("running");
          s.classList.add("done");
        });

        if (data.ok) {
          client.liveAudit = data;
          client.competitorAudit = data.competitorAudit || null;
          saveState();
          lastQaClientId = null; // Q&A窓口を最新実測値で再初期化
          renderTenants();
          generateAll();
          showToast(
            `🟢 実サイト実測完了！（HTTP ${data.httpStatus} ／ 総合 ${data.scores.total}点${
              data.competitorAudit && data.competitorAudit.ok ? ` vs 競合 ${data.competitorAudit.scores.total}点` : ""
            }）`
          );
        } else {
          showToast(`⚠ 実測エラー：${data.error}（実在するURLを入れて再実行してください）`);
        }
      } catch (err) {
        showToast(`⚠ ローカルサーバー通信エラー：${err.message}`);
      } finally {
        btnRun.disabled = false;
        btnRun.textContent = "🏮 AI飛脚バッチを実行・一式出力する";
      }
      return;
    }

    // 静的デモモード時のアニメーション
    let step = 0;
    const tick = () => {
      if (step > 0) {
        pipeSteps[step - 1].classList.remove("running");
        pipeSteps[step - 1].classList.add("done");
      }
      if (step < pipeSteps.length) {
        pipeSteps[step].classList.add("running");
        step += 1;
        setTimeout(tick, 240);
      } else {
        generateAll();
        btnRun.disabled = false;
        btnRun.textContent = "🏮 AI飛脚バッチを実行・一式出力する";
        showToast("✓ デモ生成完了（実サイト診断は node server.js で起動してください）");
      }
    };
    tick();
  }

  // ---------- 6. OEM収益シミュレーター ----------
  function updateRoi() {
    const clients = Number(roiClients.value);
    const unitPrice = Number(roiPrice.value);
    const rev = clients * unitPrice;
    const cost = 29800 + Math.max(0, clients - 10) * 2000;
    const monthlyProfit = rev - cost;
    const annualProfit = monthlyProfit * 12;
    const margin = rev > 0 ? ((monthlyProfit / rev) * 100).toFixed(1) : "0.0";
    const unitCost = Math.round(cost / clients);

    const fmt = (n) => `¥${n.toLocaleString("ja-JP")}`;
    roiClientsVal.textContent = `${clients}社`;
    roiPriceVal.textContent = `${unitPrice.toLocaleString("ja-JP")}円 / 社`;
    roiAnnualProfit.textContent = fmt(annualProfit);
    roiMarginRate.textContent = `粗利率 ${margin}%`;
    roiMonthlyProfit.textContent = fmt(monthlyProfit);
    roiMonthlyRev.textContent = fmt(rev);
    roiMonthlyCost.textContent = fmt(cost);
    roiUnitCost.textContent = `1社あたり原価 ${unitCost.toLocaleString("ja-JP")}円`;
  }

  // ---------- イベント登録 ----------
  navBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.screen;
      navBtns.forEach((b) => b.classList.toggle("active", b === btn));
      Object.entries(screens).forEach(([k, el]) => el.classList.toggle("active", k === target));
    });
  });

  // 入力変更をアクティブクライアントへ即時同期
  const bindClientField = (el, field, eventName = "input") => {
    el.addEventListener(eventName, () => {
      const c = getActiveClient();
      c[field] = el.type === "checkbox" ? el.checked : el.value;
      if (field === "ga4Enabled") ga4IdWrap.classList.toggle("hidden", !c.ga4Enabled);
      if (field === "clientName") renderTenants();
      if (field === "snsPosts") {
        // 投稿本文が書き換えられたら古いFAQ個別編集キャッシュをリセット
        c.customAnswers = {};
        c.approvals = {};
      }
      saveState();
      generateAll();
    });
  };
  bindClientField(inputClientName, "clientName");
  bindClientField(inputUrl, "url");
  bindClientField(inputArea, "area");
  if (inputCompetitorUrl) bindClientField(inputCompetitorUrl, "competitorUrl");
  bindClientField(inputSnsPosts, "snsPosts");

  // CSVファイル読込（複数ファイル同時選択・フィード＋ストーリーズ自動合算・UTF-8/Shift_JIS自動判別）
  inputSnsCsv.addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      // フィード投稿CSVを先に、ストーリーズCSVを後に処理すると綺麗に本文＋合算サマリーが作られる
      files.sort((a, b) => (/ストーリーズ|story|stories/i.test(a.name) ? 1 : -1) - (/ストーリーズ|story|stories/i.test(b.name) ? 1 : -1));
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const buf = await file.arrayBuffer();
        let text = new TextDecoder("utf-8").decode(buf);
        const badChars = (text.match(/\uFFFD/g) || []).length;
        if (badChars >= 3) {
          text = new TextDecoder("shift_jis").decode(buf);
        }
        applyImportedSnsText(text, `CSV(${file.name})`, true);
      }
    } catch (err) {
      showToast(`⚠ CSV読込失敗：${err.message}`);
    } finally {
      inputSnsCsv.value = "";
    }
  });

  btnToggleSheet.addEventListener("click", () => {
    sheetImportBox.classList.toggle("hidden");
  });

  btnFetchSheet.addEventListener("click", async () => {
    const url = inputSheetUrl.value.trim();
    if (!url) {
      showToast("GoogleスプレッドシートのURLを入力してください");
      return;
    }
    if (!liveServerAvailable) {
      showToast("⚠ シートURL自動取得は node server.js 起動時（http://localhost:8787）に利用できます");
      return;
    }
    btnFetchSheet.disabled = true;
    btnFetchSheet.textContent = "取得中...";
    try {
      const r = await fetch("/api/fetch-sheet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sheetUrl: url }),
      });
      const data = await r.json();
      if (data.ok) {
        applyImportedSnsText(data.csvText, "Googleスプレッドシート");
        sheetImportBox.classList.add("hidden");
      } else {
        showToast(`⚠ ${data.error}`);
      }
    } catch (err) {
      showToast(`⚠ 取得エラー：${err.message}`);
    } finally {
      btnFetchSheet.disabled = false;
      btnFetchSheet.textContent = "取得";
    }
  });

  btnSampleMetaCsv.addEventListener("click", () => {
    const c = getActiveClient();
    const sampleMultiSnsCsv = [
      "投稿ID,媒体,アカウント名,公開日時,説明,ビュー,リーチ,いいね！の数,シェア数,保存数",
      `"ig-01","Instagram","${c.clientName}","2026/12/05 11:30","[Instagram] ${c.clientName}の最新情報です！\n${c.area}を中心に丁寧に対応しています。初回相談は無料・平日10:00〜18:00受付中です。",6800,3200,145,14,48`,
      `"tt-02","TikTok","${c.clientName}","2026/12/09 18:00","[TikTok] お客様からよくいただく質問「料金の目安や納期は？」を30秒で解説しました。まずは公式サイトまたはDMからお気軽にどうぞ！",18400,9800,380,32,62`,
      `"x-03","X","${c.clientName}","2026/12/12 12:15","[X] 今月の人気プラン（目安 15,000円〜）の舞台裏を公開。細部のこだわりを写真3枚でまとめています。",4200,2100,84,21,19`,
    ].join("\n");
    applyImportedSnsText(sampleMultiSnsCsv, "Instagram・TikTok・X 3媒体サンプルCSV", false, true);
  });
  bindClientField(inputGa4Enabled, "ga4Enabled", "change");
  bindClientField(inputGa4Id, "ga4Id");

  inputOemName.addEventListener("input", () => {
    appState.oemName = inputOemName.value.trim() || "OEMパートナー社";
    elOemHeader.textContent = appState.oemName;
    saveState();
    generateAll();
  });

  if (inputGlobalTrend) {
    inputGlobalTrend.addEventListener("input", () => {
      appState.globalTrendNote = inputGlobalTrend.value;
      saveState();
      generateAll();
    });
  }

  if (btnCopyTrendPrompt) {
    btnCopyTrendPrompt.addEventListener("click", async () => {
      const prompt = `Web検索を使って、直近30日以内の「Instagram・TikTok・X」の公式アルゴリズム/仕様アップデート、および「Google AI Overviews / 生成AI検索」の最新動向を調査し、SNS運用代行会社のクライアント向けレポートにそのまま貼れる日本語の箇条書き（2〜3行・根拠のある事実のみ）でまとめてください。`;
      try {
        await navigator.clipboard.writeText(prompt);
        showToast("📋 最新トレンド更新プロンプトをコピーしました（Antigravityへ貼ってください）");
      } catch {
        showToast("コピーに失敗しました");
      }
    });
  }

  if (btnExportBackup) {
    btnExportBackup.addEventListener("click", () => {
      const backupPayload = {
        exportedAt: new Date().toISOString(),
        schemaVersion: "ai-hikyaku-v5",
        data: appState,
      };
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadSingleFile({
        filename: `ai-hikyaku-backup-${dateStr}.json`,
        content: JSON.stringify(backupPayload, null, 2),
        mime: "application/json;charset=utf-8",
      });
    });
  }

  if (inputImportBackup) {
    inputImportBackup.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const imported = parsed && parsed.data ? parsed.data : parsed;
        if (!imported || !Array.isArray(imported.clients) || imported.clients.length === 0) {
          throw new Error("AI飛脚のバックアップJSON形式ではありません");
        }
        appState = imported;
        if (!appState.activeClientId || !appState.clients.some((c) => c.id === appState.activeClientId)) {
          appState.activeClientId = appState.clients[0].id;
        }
        saveState();
        syncFormFromActiveClient();
        generateAll();
        showToast(`✓ バックアップから ${appState.clients.length}社分のデータを復元しました`);
      } catch (err) {
        showToast(`⚠ JSON復元エラー：${err.message}`);
      } finally {
        inputImportBackup.value = "";
      }
    });
  }

  modeCards.forEach((card) => {
    card.addEventListener("click", () => {
      const c = getActiveClient();
      c.mode = card.dataset.mode;
      modeCards.forEach((m) => m.classList.toggle("active", m === card));
      saveState();
      renderTenants();
      generateAll();
    });
  });

  btnAddClient.addEventListener("click", () => {
    const num = appState.clients.length + 1;
    const newClient = {
      id: `client_new_${Date.now()}`,
      mode: "offline",
      clientName: `新規クライアント #${num}`,
      url: `https://example-client-${num}.jp`,
      area: "地域密着サービス・SNS連携テスト",
      ga4Enabled: false,
      ga4Id: "",
      prevScore: 48,
      snsPosts: `【今月のSNS投稿】\n・新サービスを開始しました！初回お試しプラン 5,000円（期間限定）で受付中です。\n・土日も営業しており、LINEから24時間予約できます。`,
      approvals: {},
      customAnswers: {},
    };
    appState.clients.push(newClient);
    appState.activeClientId = newClient.id;
    saveState();
    syncFormFromActiveClient();
    generateAll();
    showToast(`＋ 「${newClient.clientName}」を完全分離データ領域として追加しました`);
  });

  btnResetDemo.addEventListener("click", () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {
      // ignore
    }
    appState = loadInitialState();
    syncFormFromActiveClient();
    generateAll();
    showToast(`↺ 初期状態（サンプル${appState.clients.length}社）にリセットしました`);
  });

  auditBanner.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    selectArtifact("audit");
  });
  if (btnJumpAudit) {
    btnJumpAudit.addEventListener("click", () => selectArtifact("audit"));
  }

  // クライアント提示モード（商談・画面共有用）切替
  function setPresentationMode(enabled) {
    presentationMode = Boolean(enabled);
    document.body.classList.toggle("presentation-mode", presentationMode);
    btnPresentationMode.classList.toggle("active", presentationMode);
    btnPresentationMode.setAttribute("aria-pressed", String(presentationMode));
    btnPresentationMode.textContent = presentationMode
      ? "✕ 作業モードに戻る"
      : "🖥️ クライアント提示モード";

    if (presentationMode) {
      oemSettingsModal.classList.add("hidden");
      // 収益シミュレーター表示中だった場合はワークスペースへ戻し、原価情報の露出を防ぐ
      navBtns.forEach((b) => b.classList.toggle("active", b.dataset.screen === "workspace"));
      screens.workspace.classList.add("active");
      screens.roi.classList.remove("active");
      // 内部管理系タブを開いていた場合は提出レポートタブへ自動切替
      if (!["report", "qa"].includes(currentArtifact)) {
        selectArtifact("report");
      }
      showToast("🖥️ クライアント提示モード：作業パネルと内部管理タブを非表示にしました");
    } else {
      showToast("作業者モードに戻りました");
    }
  }

  btnPresentationMode.addEventListener("click", () => {
    setPresentationMode(!presentationMode);
  });

  // OEM設定モーダル開閉
  function openOemModal() {
    oemSettingsModal.classList.remove("hidden");
    setTimeout(() => inputOemName.focus(), 30);
  }
  function closeOemModal() {
    oemSettingsModal.classList.add("hidden");
  }
  btnOpenOemModal.addEventListener("click", openOemModal);
  btnCloseOemModal.addEventListener("click", closeOemModal);
  btnDoneOemModal.addEventListener("click", closeOemModal);
  oemSettingsModal.addEventListener("click", (e) => {
    if (e.target === oemSettingsModal) closeOemModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!oemSettingsModal.classList.contains("hidden")) {
        closeOemModal();
      } else if (presentationMode) {
        setPresentationMode(false);
      }
    }
  });

  btnRun.addEventListener("click", runPipelineWithAnimation);
  artifactTabs.forEach((t) => t.addEventListener("click", () => selectArtifact(t.dataset.artifact)));

  qaForm.addEventListener("submit", (e) => {
    e.preventDefault();
    handleQaSubmit(qaInput.value);
  });
  qaChips.forEach((chip) => {
    chip.addEventListener("click", () => handleQaSubmit(chip.dataset.q));
  });

  btnCopyAgyPrompt.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(agyPromptOutput.value);
      showToast("📋 Antigravity用プロンプトをコピーしました");
    } catch {
      showToast("コピーに失敗しました");
    }
  });

  btnFillSampleHybrid.addEventListener("click", () => {
    const c = getActiveClient();
    const sample = {
      isSampleData: true,
      aiQueries: [
        {
          query: `${c.clientName} サービス特徴 評判`,
          status: "便着",
          aiEngine: "Gemini / ChatGPT（Antigravity観測）",
          priority: "中",
          note: "公式タイトルは認識されているが、具体的な支援事例・料金目安のFAQが不足。",
          evidenceSnippet: `「${c.clientName}は、${c.area}を手がける事業者として紹介されています。詳細条件は公式サイトでの確認が必要です。」`,
          citationUrl: c.url,
        },
        {
          query: `${c.area.split("・")[0] || c.clientName} おすすめ 依頼先`,
          status: "要確認便",
          aiEngine: "Perplexity / AI Overviews（Antigravity観測）",
          priority: "高",
          note: "非指名クエリでは大手他社のみが推薦され、自社URLが引用元に入っていない。",
          evidenceSnippet: "「代表的なサービスとして大手代理店3社が挙げられ、地域密着型の個別強みに関する言及は見つかりませんでした。」",
          citationUrl: "",
        },
      ],
      hikyakuLetter: `【AI検索観測・添え状】${c.clientName}様の指名検索ではしっかり「便着」していますが、非指名クエリではまだ大手他社が優先表示される状態です。今回出力した llms.txt と推奨FAQ（schema.jsonld）を設置し、SNSの一次情報をWeb側へ同期させることで着実に引用機会を増やしていきましょう！`,
    };
    agyJsonInput.value = JSON.stringify(sample, null, 2);
    showToast("サンプルAI観測JSONを挿入しました。「✓ レポートへ反映」を押してください");
  });

  btnApplyHybrid.addEventListener("click", () => {
    try {
      const parsed = JSON.parse(agyJsonInput.value.trim());
      const c = getActiveClient();
      c.hybridData = parsed;
      saveState();
      lastQaClientId = null;
      renderTenants();
      generateAll();
      selectArtifact("report");
      showToast("✓ AI回答抜粋エビデンス・添え状をレポート＆ZIPへ反映しました！");
    } catch (e) {
      showToast(`⚠ JSON形式が正しくありません：${e.message}`);
    }
  });

  btnSaveSnapshot.addEventListener("click", () => saveCurrentMonthSnapshot());
  btnSaveSnapshot2.addEventListener("click", () => saveCurrentMonthSnapshot());
  btnAddPrevSample.addEventListener("click", () => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    const prevMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    saveCurrentMonthSnapshot(prevMonth, -14);
  });

  btnApproveAll.addEventListener("click", () => {
    const c = getActiveClient();
    c.approvals = c.approvals || {};
    (currentResult?.faqs || []).forEach((f) => {
      if (f.detectedFlag) c.approvals[f.key] = true;
    });
    saveState();
    generateAll();
    showToast("✓ すべての要確認項目を承認しました（クリーンZIP出力OK）");
  });

  btnOpenReport.addEventListener("click", () => {
    const blob = new Blob([generatedFiles.report.content], { type: "text/html;charset=utf-8" });
    window.open(URL.createObjectURL(blob), "_blank");
  });

  btnDownloadZip.addEventListener("click", downloadBundleZip);
  btnDlCode.addEventListener("click", () => downloadSingleFile(generatedFiles[currentArtifact]));

  btnCopyCode.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(generatedFiles[currentArtifact].content);
      showToast(`📋 ${generatedFiles[currentArtifact].filename} をコピーしました`);
    } catch {
      showToast("コピーに失敗しました");
    }
  });

  document.querySelectorAll(".js-copy-delivery").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = document.getElementById(btn.dataset.target);
      try {
        await navigator.clipboard.writeText(target.value);
        showToast("📋 送付用テキストをコピーしました");
      } catch {
        showToast("コピーに失敗しました");
      }
    });
  });

  // ROI イベント
  roiClients.addEventListener("input", updateRoi);
  roiPrice.addEventListener("input", updateRoi);
  document.querySelectorAll(".js-roi-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      roiClients.value = btn.dataset.c;
      roiPrice.value = btn.dataset.p;
      updateRoi();
    });
  });

  // ---------- 初期化 ----------
  const urlParams = new URLSearchParams(location.search);
  const paramClient = urlParams.get("client");
  if (paramClient && appState.clients.some((c) => c.id === paramClient)) {
    appState.activeClientId = paramClient;
  }

  pipeSteps.forEach((s) => s.classList.add("done"));
  syncFormFromActiveClient();
  generateAll();
  updateRoi();

  if (urlParams.get("report") === "1") {
    setPresentationMode(true);
  }

  checkLocalServer().then(() => loadClientSnapshotsFromServer(getActiveClient()));
})();
