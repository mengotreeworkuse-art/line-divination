// =========================================================================
// 星語占卜 v3.12.0 主程式（app.js）
// 修改後請同步更新 index.html 裡 app.js?v= 後面的版本號，避免 LINE 讀到舊的快取
// =========================================================================

// =========================================================================
// 【Supabase、LINE LIFF 設定】
// 通關密語與版主權限已移到 Supabase 伺服器端，網頁裡不再存放任何密碼
// =========================================================================
const CONFIG = {
  SUPABASE_URL: 'https://mwnuqourgpgcxxwpqhxl.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_yMna7S8Cz2i_SJhOV9x6iQ__VIIzWcN',
  LIFF_ID: '2012928275-hBL6MrpN'
};

// =========================================================================
// 【全套 28 款水彩圓形徽章圖示對照表（GitHub icons/ 資料夾）】
// =========================================================================
const CUSTOM_ICON_MAP = {
  SUN: 'icons/sun.jpg',
  MOON: 'icons/moon.jpg',
  MERCURY: 'icons/mercury.jpg',
  VENUS: 'icons/venus.jpg',
  MARS: 'icons/mars.jpg',
  JUPITER: 'icons/jupiter.jpg',
  SATURN: 'icons/saturn.jpg',
  URANUS: 'icons/uranus.jpg',
  NEPTUNE: 'icons/neptune.jpg',
  PLUTO: 'icons/pluto.jpg',
  EARTH: 'icons/earth.jpg',
  NODE: 'icons/north_node.jpg',
  NORTH_NODE: 'icons/north_node.jpg',
  SOUTH_NODE: 'icons/south_node.jpg',
  CHIRON: 'icons/chiron.jpg',
  ASC: 'icons/asc.jpg',
  MC: 'icons/mc.jpg',
  ARIES: 'icons/aries.jpg',
  TAURUS: 'icons/taurus.jpg',
  GEMINI: 'icons/gemini.jpg',
  CANCER: 'icons/cancer.jpg',
  LEO: 'icons/leo.jpg',
  VIRGO: 'icons/virgo.jpg',
  LIBRA: 'icons/libra.jpg',
  SCORPIO: 'icons/scorpio.jpg',
  SAGITTARIUS: 'icons/sagittarius.jpg',
  CAPRICORN: 'icons/capricorn.jpg',
  AQUARIUS: 'icons/aquarius.jpg',
  PISCES: 'icons/pisces.jpg'
};

function handleIconFallback(imgEl, fallbackSymbol, size) {
  const span = document.createElement('span');
  span.className = 'astro-glyph';
  span.style.width = size + 'px';
  span.style.height = size + 'px';
  span.style.fontSize = Math.round(size * 0.68) + 'px';
  span.textContent = fallbackSymbol;
  if (imgEl && imgEl.parentElement) {
    imgEl.parentElement.replaceWith(span);
  }
}

function getIconHtml(key, fallbackSymbol, size = 26) {
  const src = CUSTOM_ICON_MAP[key];
  if (!src) {
    return `<span class="astro-glyph" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.68)}px;">${fallbackSymbol}</span>`;
  }
  return `
    <span class="astro-badge-wrap" style="width:${size}px;height:${size}px;">
      <img src="${src}" alt="${key}" class="astro-badge-img" loading="lazy" decoding="async" onerror="handleIconFallback(this, '${fallbackSymbol}', ${size})" />
    </span>
  `;
}

// 初始化 Supabase（登入成功後會換成帶有 session 標頭的連線）
let supabaseClient = null;

function makeSupabaseClient(sessionToken) {
  if (!window.supabase || !CONFIG.SUPABASE_URL.startsWith('http')) return null;
  const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
  if (sessionToken) options.global = { headers: { 'x-app-session': sessionToken } };
  return window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, options);
}

try {
  supabaseClient = makeSupabaseClient(null);
  if (!supabaseClient) console.warn('Supabase SDK 未載入，改用本機模式');
} catch (e) {
  console.error('Supabase 初始化失敗:', e);
}

// =========================================================================
// 【LINE LIFF 初始化 ＋ 伺服器端驗證（ID Token）＋ 通關密語綁定】
// =========================================================================
let lineProfile = null;
let boundUserRecord = null;
let isAdminUser = false;

let lastUserLabel = null;
function setUserBadge(displayLabel) {
  lastUserLabel = displayLabel;
  const statusEl = document.getElementById('userStatus');
  statusEl.textContent = L(`歡迎，${displayLabel}（已綁定 @209opdwb）`, `Welcome, ${displayLabel} (linked to @209opdwb)`);
  statusEl.classList.add('connected');
}

function hideAuthGate() {
  const gate = document.getElementById('authGateOverlay');
  if (!gate || gate.classList.contains('hidden')) return;
  // v3.10.0：淡出，不要「啪」一下換畫面
  gate.classList.add('auth-gate-leaving');
  setTimeout(() => { gate.classList.add('hidden'); gate.classList.remove('auth-gate-leaving'); }, 260);
}

function urlStartTab() {
  const params = new URLSearchParams(window.location.search);
  let tab = params.get('tab');
  // 從 https://liff.line.me/… 開啟時，原本的參數會包在 liff.state 裡
  if (!tab && params.get('liff.state')) {
    try { tab = new URLSearchParams(params.get('liff.state').replace(/^[^?]*\?/, '')).get('tab'); } catch (e) {}
  }
  return ['astro', 'love', 'dice', 'tarot', 'numerology', 'wiki', 'journal'].includes(tab) ? tab : null;
}

async function unlockAppForUser(displayLabel) {
  setUserBadge(displayLabel);
  // 英文模式要等英文資料下載完再畫結果（中文模式立刻通過）
  try { await window.__enReady; } catch (e) {}
  const urlTab = urlStartTab();
  if (urlTab) switchTab(urlTab);
  hideAuthGate();
  loadSavedCharts();
}

// sessionStorage 在部分瀏覽器（隱私模式、內嵌網頁）會被禁止，存取失敗時不能讓登入中斷
function safeSession(op, key, val) {
  try {
    if (op === 'get') return window.sessionStorage.getItem(key);
    if (op === 'set') window.sessionStorage.setItem(key, val);
    if (op === 'del') window.sessionStorage.removeItem(key);
  } catch (e) {}
  return null;
}

// =========================================================================
// v3.10.0：記住登入（快速開啟）
// 伺服器的登入連線（session）有效 12 小時。登入成功後把它存在這支手機，
// 10 小時內再從 LINE 打開，就先直接進入系統，LINE 與資料庫的驗證改在背景進行；
// 背景驗證發現帳號被停用、換了 LINE 帳號或已登出，會立刻鎖回登入畫面。
// =========================================================================
const SESSION_CACHE_KEY = 'star_session_v1';
const SESSION_CACHE_MS = 10 * 3600 * 1000;

function readSessionCache() {
  try {
    const o = JSON.parse(localStorage.getItem(SESSION_CACHE_KEY) || 'null');
    if (!o || !o.session || !o.line_user_id || !o.saved_at) return null;
    const age = Date.now() - o.saved_at;
    if (age < 0 || age > SESSION_CACHE_MS) return null;
    return o;
  } catch (e) { return null; }
}

function writeSessionCache(res, savedAt) {
  try {
    localStorage.setItem(SESSION_CACHE_KEY, JSON.stringify({
      session: res.session,
      line_user_id: res.line_user_id,
      real_name: res.real_name || '',
      is_admin: Boolean(res.is_admin),
      display_name: (lineProfile && lineProfile.displayName) || '',
      picture_url: (lineProfile && lineProfile.pictureUrl) || '',
      saved_at: savedAt || Date.now()
    }));
  } catch (e) {}
}

function clearSessionCache() {
  try { localStorage.removeItem(SESSION_CACHE_KEY); } catch (e) {}
}

// 背景驗證失敗時：清掉記住的登入，重新載入走正常登入流程
let relocking = false;
function relockApp() {
  if (relocking) return;
  relocking = true;
  clearSessionCache();
  window.location.reload();
}

// LIFF 初始化完成的訊號（分享按鈕要等它）
let liffReadyResolve;
const liffReady = new Promise(r => { liffReadyResolve = r; });

// 伺服器回傳 approved 後：換成帶 session 的連線並進入系統
let lastLoginAt = 0;
let appUnlocked = false;

function applyApprovedLogin(res, opts) {
  const fromCache = Boolean(opts && opts.fromCache);
  lastLoginAt = fromCache ? res.saved_at : Date.now();
  safeSession('del', 'star_relogin_tried');
  supabaseClient = makeSupabaseClient(res.session) || supabaseClient;
  isAdminUser = Boolean(res.is_admin);
  boundUserRecord = res;
  if (!fromCache) writeSessionCache(res);
  const label = res.real_name || (lineProfile && lineProfile.displayName) || L('會員', 'Member');
  if (appUnlocked) {
    // 已經用記住的登入進來了：只更新連線，不重畫畫面（避免跳動）
    setUserBadge(label);
    return;
  }
  appUnlocked = true;
  unlockAppForUser(label);
}

// ID Token 失效時，在外部瀏覽器自動重新登入一次（避免無限循環）
function handleInvalidToken(descEl, loginView) {
  if (!liff.isInClient() && !safeSession('get', 'star_relogin_tried')) {
    safeSession('set', 'star_relogin_tried', '1');
    descEl.textContent = 'LINE 登入已過期，正在重新登入...';
    liff.logout();
    liff.login({ redirectUri: window.location.href });
    return;
  }
  descEl.textContent = 'LINE 身分驗證失敗，請關閉後從官方帳號 @209opdwb 重新開啟。';
  loginView.classList.remove('hidden');
}

async function initLiff() {
  const descEl = document.getElementById('authGateDesc');
  const loginView = document.getElementById('authLoginView');
  const bindView = document.getElementById('authBindView');
  const blockedView = document.getElementById('authBlockedView');
  const avatarEl = document.getElementById('authAvatar');

  // 快速開啟：有記住的登入就先進入系統
  const cached = readSessionCache();
  if (!cached) document.documentElement.classList.remove('has-session');
  if (cached) {
    lineProfile = { userId: cached.line_user_id, displayName: cached.display_name, pictureUrl: cached.picture_url };
    applyApprovedLogin(Object.assign({ status: 'approved' }, cached), { fromCache: true });
  }

  try {
    if (typeof liff === 'undefined') {
      throw new Error(L('LINE LIFF SDK 未載入（請檢查網路或是否被瀏覽器擋住）', 'The LINE LIFF SDK didn’t load (check your connection or whether the browser blocked it)'));
    }
    // 最多等 10 秒，避免 LIFF 沒回應時畫面永遠卡住
    await Promise.race([
      liff.init({ liffId: CONFIG.LIFF_ID }),
      new Promise((_, reject) => setTimeout(() => reject(new Error(L('LIFF 初始化逾時（10 秒）', 'LIFF start-up timed out (10 s)'))), 10000))
    ]);
    liffReadyResolve(true);
    setupShareButtons();

    if (!liff.isLoggedIn()) {
      if (cached) { relockApp(); return; }
      descEl.textContent = '本系統為專屬預約／會員制，請先登入 LINE 並完成綁定。';
      loginView.classList.remove('hidden');
      return;
    }

    // 記住的登入是別的 LINE 帳號（同一支手機換帳號）→ 重新登入
    let decoded = null;
    try { decoded = typeof liff.getDecodedIDToken === 'function' ? liff.getDecodedIDToken() : null; } catch (e) {}
    if (cached && decoded && decoded.sub && decoded.sub !== cached.line_user_id) { relockApp(); return; }

    if (!supabaseClient) {
      throw new Error(L('資料庫連線元件未載入', 'The database component didn’t load'));
    }
    const idToken = liff.getIDToken();
    if (!idToken) {
      throw new Error(L('取不到 LINE ID Token，請版主到 LINE Developers 的 LIFF 設定勾選 openid 權限', 'Couldn’t get a LINE ID token; the host needs to enable the openid scope in the LIFF settings'));
    }

    // v3.10.0：個人資料和伺服器驗證同時進行，不用排隊等
    const profilePromise = liff.getProfile().then(p => {
      lineProfile = p;
      if (p.pictureUrl) avatarEl.src = p.pictureUrl;
      return p;
    }).catch(e => {
      console.warn('取得 LINE 個人資料失敗:', e);
      if (!lineProfile && decoded && decoded.sub) lineProfile = { userId: decoded.sub, displayName: decoded.name || '', pictureUrl: decoded.picture || '' };
      return lineProfile;
    });

    // 由 Supabase 伺服器向 LINE 驗證身分，並回傳綁定狀態
    const [{ data: res, error }] = await Promise.all([
      supabaseClient.rpc('app_login', { p_id_token: idToken }),
      profilePromise
    ]);
    if (error) throw new Error(L('身分驗證服務異常：', 'Login verification error: ') + error.message);

    if (res.status === 'approved') {
      applyApprovedLogin(res);
      return;
    }
    if (cached && res.status === 'invalid_token') {
      // 記住的登入還有效，只是 LINE 這次的憑證過期了：先繼續使用，不打斷
      console.warn('背景驗證：LINE ID Token 過期，沿用記住的登入');
      return;
    }
    if (cached) { relockApp(); return; }  // 帳號被停用或解除綁定
    if (res.status === 'blocked') {
      descEl.textContent = L(`您好，${lineProfile.displayName}`, `Hello, ${lineProfile.displayName}`);
      blockedView.classList.remove('hidden');
      return;
    }
    if (res.status === 'invalid_token') {
      handleInvalidToken(descEl, loginView);
      return;
    }

    // unbound：首次使用，顯示綁定表單
    descEl.textContent = L(`嗨 ${lineProfile.displayName}！首次使用請填寫稱呼並輸入通關密語完成綁定。`, `Hi ${lineProfile.displayName}! First time here? Enter your name and the access code to link your account.`);
    document.getElementById('bindRealName').value = lineProfile.displayName || '';
    bindView.classList.remove('hidden');

  } catch (err) {
    liffReadyResolve(false);
    if (cached) {
      // 已經用記住的登入進來了：網路不穩時不要把人踢出去
      console.warn('背景驗證失敗，沿用記住的登入:', err);
      return;
    }
    console.error('LIFF 初始化失敗:', err);
    descEl.textContent = L('請於手機 LINE 官方帳號 @209opdwb 內開啟本系統，或點擊下方登入。', 'Please open this app from the LINE official account @209opdwb on your phone, or log in below.') + `（${err && err.message ? err.message : err}）`;
    loginView.classList.remove('hidden');
  }
}

async function submitLineBinding() {
  const realName = document.getElementById('bindRealName').value.trim();
  const inputCode = document.getElementById('bindInviteCode').value.trim();
  const errEl = document.getElementById('authErrorMsg');
  const btn = document.getElementById('bindSubmitBtn');

  errEl.textContent = '';

  if (!realName) {
    errEl.textContent = '請填寫您的稱呼，方便版主辨識帳號。';
    return;
  }
  if (!inputCode) {
    errEl.textContent = '請輸入版主給你的個人綁定碼。';
    return;
  }
  if (!lineProfile || !supabaseClient) {
    errEl.textContent = 'LINE 或資料庫連線異常，請重新整理頁面。';
    return;
  }

  btn.disabled = true;
  btn.textContent = '驗證中...';

  try {
    const { data: res, error } = await supabaseClient.rpc('app_bind', {
      p_id_token: liff.getIDToken(),
      p_real_name: realName,
      p_code: inputCode
    });
    if (error) throw error;

    if (res.status === 'approved') {
      showToast('綁定成功！歡迎進入星語占卜 ✦');
      applyApprovedLogin(res);
      return;
    }

    const messages = {
      wrong_code: L(`綁定碼不正確或已作廢，請確認後再試${typeof res.remaining === 'number' ? `（1 小時內還能再試 ${res.remaining} 次）` : ''}。`, `The code is wrong or no longer valid. Please check and try again${typeof res.remaining === 'number' ? ` (${res.remaining} tries left this hour)` : ''}.`),
      code_used: '這組綁定碼已經被其他帳號使用過了，每組碼只能綁定一個人，請向版主索取新的綁定碼。',
      too_many_attempts: '錯誤次數過多，請 1 小時後再試，或聯繫版主。',
      blocked: '此帳號目前為停用狀態，如有疑問請於官方 LINE 聯繫版主。',
      missing_name: '請填寫您的稱呼，方便版主辨識帳號。',
      invalid_token: 'LINE 身分驗證失敗，請關閉後重新開啟本系統。'
    };
    errEl.textContent = messages[res.status] || '綁定失敗，請稍後再試或聯繫版主。';
  } catch (err) {
    console.error('綁定失敗:', err);
    errEl.textContent = '綁定失敗，請稍後再試或聯繫版主。';
  }
  btn.disabled = false;
  btn.textContent = '✦ 驗證綁定碼並開通';
}

// 把使用者輸入的文字轉成安全的 HTML（防止 XSS）
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2600);
}

// v3.10.0：抽牌、擲骰後，結果在畫面下方看不到時，平順地捲過去（已經看得到就不動，避免畫面亂跳）
function revealResult(el) {
  if (!el || el.classList.contains('hidden')) return;
  const top = el.getBoundingClientRect().top;
  if (top > 0 && top < window.innerHeight * 0.55) return;
  let smooth = true;
  try { smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
}

// 上方固定標題列的高度，讓「捲到某處」時內容不會被標題列蓋住（style.css 的 scroll-padding-top 會用到）
function updateHeaderHeightVar() {
  const h = document.querySelector('header');
  if (h) document.documentElement.style.setProperty('--header-h', h.offsetHeight + 'px');
}
updateHeaderHeightVar();
window.addEventListener('resize', updateHeaderHeightVar);
window.addEventListener('langchange', () => setTimeout(updateHeaderHeightVar, 0));

function switchTab(tab) {
  ['astro', 'love', 'dice', 'tarot', 'numerology', 'wiki', 'journal'].forEach(id => {
    const btn = document.getElementById('tab-' + id);
    const panel = document.getElementById('panel-' + id);
    if (btn) btn.classList.toggle('active', id === tab);
    if (panel) panel.classList.toggle('active', id === tab);
  });
  if (tab === 'love') {
    renderLoveAndSynastry();
  } else if (tab === 'wiki') {
    loadAstroWiki();
  } else if (tab === 'journal') {
    loadJournalMonth();
  }
}

// =========================================================================
// 【講義 12 宮位完整場域庫（工作・財帛・健康・戀愛）】
// =========================================================================
const HOUSE_FIELD_LIBRARY = {
  1: {
    name: '第 1 宮・自我宮（命宮 / 上升起點）',
    keywords: '人格面具、外貌氣質、身體狀況、命運模式、自由財',
    venues: '身體、戰場、競爭場所',
    career: '名人、自由工作者、個人工作室、舞者、身體工作者、模特兒',
    financeAndLove: '財帛：個人自主與自由財起點；戀愛：個人魅力與對外吸引的第一印象。'
  },
  2: {
    name: '第 2 宮・財帛宮（正財 / 價值觀）',
    keywords: '正財收入、價值觀、理財與賺錢能力、個人資源、感官',
    venues: '銀行、存放貴重物的地方、糧食儲藏處、田園自然、音樂廳',
    career: '銀行金融、會計出納、投資理財、不動產買賣、古董珠寶（金/木/冥落入具財帛格局）',
    financeAndLove: '財帛：核心正財與本命財來源；戀愛：重視價值觀契合與實際陪伴安全感。'
  },
  3: {
    name: '第 3 宮・兄弟手足宮（溝通 / 學習）',
    keywords: '溝通表達、中小學教育、短程輕旅行、語言文字、手足鄰居',
    venues: '車站、停車場、機場、計程車、短程交通車、中小學學校',
    career: '大眾傳播（廣播／電視／媒體）、老師教育、作家寫作、業務溝通',
    financeAndLove: '財帛：靠資訊、口才、文字或短程往來累積；戀愛：互動從同學、同修或日常聊天展開。'
  },
  4: {
    name: '第 4 宮・家庭宮（根基 / 天底 IC）',
    keywords: '家庭養育、家世背景、家庭生活、不動產、內在之家、母親與根',
    venues: '房屋、臥房／廚房／餐廳、菜園庭園、地下室、水管、房車',
    career: '店面、餐館、民宿、房屋不動產經紀、園藝、幼兒教育',
    financeAndLove: '財帛：居家不動產或家族資源；戀愛：渴望建立像家人般安全滋養的歸屬關係。'
  },
  5: {
    name: '第 5 宮・娛樂宮（戀愛 / 創意 / 偏財）',
    keywords: '戀愛、子女、創造力與表達力、娛樂休閒、偏財運',
    venues: '娛樂育樂中心、主題遊樂園、撞球／賽車場、吧台、彩券行、孩童房',
    career: '運動員、賽車手、藝術創作者、電玩競賽、政治、金飾珠寶、心臟科、棋藝',
    financeAndLove: '財帛：樂透／偏財與才華變現；戀愛：浪漫戀愛、約會火花與內在小孩的歡愉互動。'
  },
  6: {
    name: '第 6 宮・工作宮（職場 / 健康 / 服務）',
    keywords: '身心健康、部屬與日常工作運、飲食作息、勞動服務、寵物、疾病',
    venues: '寵物店、雜貨／便利商店、衣櫃、工作場所、藥房、日常服務現場',
    career: '寫作編輯、教育培訓、另類療法、草藥醫事、寵物業、職場上班族（替人打工模式）',
    financeAndLove: '財帛：穩定薪資與勞務付出所得；戀愛：在職場共事或日常互助照顧中培養默契。'
  },
  7: {
    name: '第 7 宮・伴侶宮（婚姻 / 合夥 / 下降 DC）',
    keywords: '婚姻關係、合夥人與股東、人際社交、公開對手、合約與訴訟',
    venues: '伴侶或合夥人辦公室、仲介所、代書處、律師樓、公開協商場所',
    career: '仲介、諮詢師、代理商、經紀人、律師、美容師',
    financeAndLove: '財帛：合夥契約與合作利益；戀愛：一對一伴侶、婚姻承諾與「我們」的關係互動。'
  },
  8: {
    name: '第 8 宮・慾望宮（他人財 / 深層轉化）',
    keywords: '他人財、共有資源、配偶或合夥人財務、性與深層情慾、保險、遺產、稅務、潛能',
    venues: '貸款機構、手術室、浴室、地下室、保險公司、墓地／殯儀館、視線隱密處',
    career: '占星學、心靈心理學、神秘學、生死學、股票投資、保險、直銷、繼承、偵探情報、軍警、外科',
    financeAndLove: '財帛：他人財、投資共資、保險稅務與資源整合；戀愛：深層情慾、信任考驗與靈魂蛻變。'
  },
  9: {
    name: '第 9 宮・遷移宮（遠行 / 高等教育 / 哲學）',
    keywords: '高等教育、宗教道德、長途旅行、國外與異文化、大智慧、出版、社會福利',
    venues: '法院、大學／研究所、國外異地、寺廟道場、長程飛機／巴士、圖書館',
    career: '出版、宗教信仰、外貿進出口、高等教育教授、法律司法、跨國旅遊',
    financeAndLove: '財帛：海外、外貿、進修或出版智慧累積；戀愛：容易在異地、旅行、進修或理念交流中結緣。'
  },
  10: {
    name: '第 10 宮・事業宮（官祿 / 天頂 MC）',
    keywords: '外在形象、社會地位、名聲、事業、政治野心、老闆、父母與人生頂點',
    venues: '禮堂、會堂、百貨公司、事業舞台、建築樑柱／屋頂、父母房間',
    career: '政治公職、藝人明星、名人、企業主／創業（若無財帛支援可走名人路線或尋求長輩協助）',
    financeAndLove: '財帛：名人財、事業成就與社會地位帶來的資源；戀愛：伴侶常與事業舞台、社會形象或長輩期待相關。'
  },
  11: {
    name: '第 11 宮・朋友宮（社群 / 志業 / 願景）',
    keywords: '社群與網路社群、朋友人脈、社團道友、群體志業、社會意識、俱樂部',
    venues: '組織協會、社群平台、社團俱樂部、文康室、團體聚會場所',
    career: '社群組織、協會俱樂部、管理委員會、非營利事業、公益利他團體',
    financeAndLove: '財帛：社群人脈、團隊合作與群體願景帶來的機會；戀愛：從朋友、社團或志同道合的圈子發展。'
  },
  12: {
    name: '第 12 宮・精神宮（幕後 / 潛意識 / 前世）',
    keywords: '精神健康、夢想、幕後工作、隱藏敵人與秘密、集體潛意識、地下情、前世記憶',
    venues: '隱密場所、夢境、醫院／診所、監獄、安養院、錄音間、幕後工作室、道場靈修中心',
    career: '醫院安養／隱密場所從業、秘密服務、幕後工作者、靈修療癒、藝術創作',
    financeAndLove: '財帛：幕後籌備、療癒藝術或隱性資源；戀愛：緣分常帶前世宿命感、低調或不易公開的地下情緣。'
  }
};

// =========================================================================
// 【五大流年推運對照表與關鍵生命週期】
// =========================================================================
const TRANSIT_FIVE_GUIDES = [
  {
    key: 'JUPITER',
    name: '流木（約 1 年周期）',
    symbol: '♃',
    soft: '擴張、好運、旅行、豐盛、獲得成果',
    hard: '先經過時間拖延或精力調整，之後獲得成果（留意過度膨脹或樂極生悲）'
  },
  {
    key: 'SATURN',
    name: '流土（約 2.5 年周期）',
    symbol: '♄',
    soft: '責任、節制、抗壓、經過時間獲得成熟、大器晚成',
    hard: '壓力、磨難、制約、收縮，易有卑微、憂慮或匱乏感，需以時間與自律熬出成果'
  },
  {
    key: 'URANUS',
    name: '流天（約 7 年周期）',
    symbol: '♅',
    soft: '冒險／大膽、創新、改革、獨特、自主自由、創造力',
    hard: '叛逆、革命、乖張任性、我行我素、突發事件或冒險受災，需順勢調整而非硬拗'
  },
  {
    key: 'NEPTUNE',
    name: '流海（約 14 年周期）',
    symbol: '♆',
    soft: '發揮夢想、彰顯想像力、靈性昇華、慈悲、透過藝術／療癒提升感性與直覺',
    hard: '不切實際、自欺欺人、迷惑、上癮、墮落或受害妄想，需保持界線與清醒覺察'
  },
  {
    key: 'PLUTO',
    name: '流冥（約 16–18 年周期）',
    symbol: '♇',
    soft: '毀滅重生、蛻變轉化、專業掌權、危機與轉機',
    hard: '執著、被摧毀、掠奪、侵害、黑暗面或遭權威壓迫，是深層重整與重生的考驗'
  }
];

const LIFE_CYCLE_MILESTONES = [
  { minAge: 29, maxAge: 31, title: '土星回歸（約 29–30 歲）', desc: '土星繞行一圈回到本命位置，會發生一些事讓自己更成熟；責任變重，也是適合創業的時機。' },
  { minAge: 35, maxAge: 36, title: '木星回歸（約 35–36 歲）', desc: '常被忽略的週期；吃過很多苦之後，木星回歸時會覺得很歡樂、豐盛。' },
  { minAge: 36, maxAge: 41, title: '前中年危機・冥冥剋（約 36–41 歲）', desc: '約 4–5 年，毀滅重生、權威與專業的考驗；不一定會跌下來，也可能是諜對諜。需要輔助線或修行，把危機變成轉機。冥天蠍世代可能要約 38 歲才到。' },
  { minAge: 40, maxAge: 43, title: '海海剋（約 40–43 歲）', desc: '約 3–4 年，容易消沉、迷茫，最有感的是上癮傾向；不要求目的性，反而會很愉快。現在多以 40 歲作為中年的切點。' },
  { minAge: 42, maxAge: 44, title: '天天衝（約 42–44 歲）', desc: '與舊有的模式決裂；要求新求變、心態敞開，太執著會很辛苦。對保守的人來說，天天衝反而是好事。' },
  { minAge: 43, maxAge: 46, title: '土土衝（約 43–45 歲）', desc: '責任加重、職務提升；如果已經走過前面幾個週期，土土衝不算什麼，可以當作增加生命樂趣。' }
];

// =========================================================================
// 【核心天文星曆與宮位運算引擎（含凱龍星）】
// =========================================================================
const ZODIAC_SIGNS = [
  { key: 'ARIES', name: '牡羊座', symbol: '♈', element: 'fire', color: '#f87171', trait: '開創、直覺行動、勇於突破與自我主導' },
  { key: 'TAURUS', name: '金牛座', symbol: '♉', element: 'earth', color: '#34d399', trait: '務實穩健、重視感官價值、累積與安全感' },
  { key: 'GEMINI', name: '雙子座', symbol: '♊', element: 'air', color: '#facc15', trait: '好奇靈活、資訊交流、多元連結與思考表達' },
  { key: 'CANCER', name: '巨蟹座', symbol: '♋', element: 'water', color: '#60a5fa', trait: '情感滋養、保護歸屬、敏銳共情與內在根基' },
  { key: 'LEO', name: '獅子座', symbol: '♌', element: 'fire', color: '#f87171', trait: '熱情創造、自信展現、慷慨領導與舞台魅力' },
  { key: 'VIRGO', name: '處女座', symbol: '♍', element: 'earth', color: '#34d399', trait: '精準分析、務實服務、系統優化與細節追求' },
  { key: 'LIBRA', name: '天秤座', symbol: '♎', element: 'air', color: '#facc15', trait: '和諧平衡、關係美學、理性衡量與合作共贏' },
  { key: 'SCORPIO', name: '天蠍座', symbol: '♏', element: 'water', color: '#60a5fa', trait: '深度轉化、洞察真相、專注執著與資源整合' },
  { key: 'SAGITTARIUS', name: '射手座', symbol: '♐', element: 'fire', color: '#f87171', trait: '遠見探索、哲學信念、自由擴張與跨界視野' },
  { key: 'CAPRICORN', name: '摩羯座', symbol: '♑', element: 'earth', color: '#34d399', trait: '結構責任、長期目標、自律攀登與現實成就' },
  { key: 'AQUARIUS', name: '水瓶座', symbol: '♒', element: 'air', color: '#facc15', trait: '獨立革新、群體理想、前瞻思維與打破框架' },
  { key: 'PISCES', name: '雙魚座', symbol: '♓', element: 'water', color: '#60a5fa', trait: '靈感包容、慈悲消融、直覺想像與心靈連結' }
];

const HOUSE_THEMES = [
  '',
  '第 1 宮（命宮）：自我形象、行動起點、個人風格與生命動能',
  '第 2 宮（財帛宮）：正財收入、個人價值觀、物質資源與安全感',
  '第 3 宮（兄弟宮）：學習溝通、日常思維、短途交通與手足鄰里',
  '第 4 宮（田宅宮）：家庭根基、內心歸屬、房產居家與原生家庭',
  '第 5 宮（子女宮）：戀愛桃花、創意表現、才華舞台與休閒娛樂',
  '第 6 宮（奴僕宮）：日常工作、職場流程、身心健康與技能磨練',
  '第 7 宮（夫妻宮）：一對一伴侶、重要合夥、契約關係與公開互動',
  '第 8 宮（疾厄宮）：深層親密、偏財投資、心理轉化與資源共享',
  '第 9 宮（遷移宮）：高等教育、長途遠行、人生哲學與海外發展',
  '第 10 宮（官祿宮）：事業巔峰、社會地位、公眾形象與人生志業',
  '第 11 宮（福德宮）：社群人脈、團隊理想、願景規劃與貴人網絡',
  '第 12 宮（玄秘宮）：潛意識沉澱、靈性直覺、幕後籌備與身心休養'
];

const PLANET_META = [
  { key: 'SUN', name: '太陽', symbol: '☉' },
  { key: 'MOON', name: '月亮', symbol: '☽' },
  { key: 'MERCURY', name: '水星', symbol: '☿' },
  { key: 'VENUS', name: '金星', symbol: '♀' },
  { key: 'MARS', name: '火星', symbol: '♂' },
  { key: 'JUPITER', name: '木星', symbol: '♃' },
  { key: 'SATURN', name: '土星', symbol: '♄' },
  { key: 'URANUS', name: '天王星', symbol: '♅' },
  { key: 'NEPTUNE', name: '海王星', symbol: '♆' },
  { key: 'PLUTO', name: '冥王星', symbol: '♇' },
  { key: 'NODE', name: '北交點', symbol: '☊' },
  { key: 'CHIRON', name: '凱龍星', symbol: '⚷' }
];

function norm360(deg) {
  return ((deg % 360) + 360) % 360;
}

function degToRad(d) { return d * Math.PI / 180; }
function radToDeg(r) { return r * 180 / Math.PI; }

function dateToJulianDay(year, month, day, hourUTC) {
  if (month <= 2) {
    year -= 1;
    month += 12;
  }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + (hourUTC / 24.0) + B - 1524.5;
}

function solveKepler(Mdeg, e) {
  let M = degToRad(norm360(Mdeg));
  if (M > Math.PI) M -= 2 * Math.PI;
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 8; i++) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-7) break;
  }
  return E;
}

// =========================================================================
// 【時區（含歷史夏令時間）】
// 用瀏覽器內建的 IANA 時區資料庫換算，自動處理台灣 1945–1979、香港、日本、
// 韓國、美國、英國等地的夏令時間。
// =========================================================================
const CITY_TZ_MAP = {
  '台北市': 'Asia/Taipei', '新北市': 'Asia/Taipei', '基隆市': 'Asia/Taipei', '桃園市': 'Asia/Taipei',
  '新竹市': 'Asia/Taipei', '台中市': 'Asia/Taipei', '彰化縣': 'Asia/Taipei', '嘉義市': 'Asia/Taipei',
  '台南市': 'Asia/Taipei', '高雄市': 'Asia/Taipei', '屏東縣': 'Asia/Taipei', '宜蘭縣': 'Asia/Taipei',
  '花蓮縣': 'Asia/Taipei', '台東縣': 'Asia/Taipei', '澎湖縣': 'Asia/Taipei', '金門縣': 'Asia/Taipei',
  '香港': 'Asia/Hong_Kong', '東京': 'Asia/Tokyo', '首爾': 'Asia/Seoul', '新加坡': 'Asia/Singapore',
  '紐約': 'America/New_York', '洛杉磯': 'America/Los_Angeles', '倫敦': 'Europe/London'
};
// 舊資料只存了 UTC 偏移數字時的對應
const LEGACY_OFFSET_TZ = { 8: 'Asia/Taipei', 9: 'Asia/Tokyo', 0: 'Europe/London', '-5': 'America/New_York', '-8': 'America/Los_Angeles' };
// 各時區的標準時偏移（瀏覽器不支援時區換算時的備援）
const TZ_STANDARD_OFFSET = {
  'Asia/Taipei': 8, 'Asia/Hong_Kong': 8, 'Asia/Shanghai': 8, 'Asia/Singapore': 8, 'Asia/Tokyo': 9, 'Asia/Seoul': 9,
  'Europe/London': 0, 'America/New_York': -5, 'America/Los_Angeles': -8
};

const tzFormatterCache = {};
function zoneOffsetMinutes(zone, utcMs) {
  if (!tzFormatterCache[zone]) {
    tzFormatterCache[zone] = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'
    });
  }
  const parts = {};
  tzFormatterCache[zone].formatToParts(new Date(utcMs)).forEach(p => { parts[p.type] = p.value; });
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day),
    Number(parts.hour) % 24, Number(parts.minute), Number(parts.second));
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60000);
}

// 當地時間（含當年是否夏令時間）→ UTC 毫秒
function localTimeToUtcMs(y, m, d, hh, mm, zone) {
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const off1 = zoneOffsetMinutes(zone, guess);
  let utc = guess - off1 * 60000;
  const off2 = zoneOffsetMinutes(zone, utc);
  if (off2 !== off1) utc = guess - off2 * 60000;
  return utc;
}

// =========================================================================
// 【凱龍星星曆表】Swiss Ephemeris 產生，1900–2100 每 30 天一筆
// 日心 J2000 黃道座標（AU × 10000，差分編碼），以三次內插求中間值
// =========================================================================
const CHIRON_TABLE = { jd0: 2415020.5, step: 30, x: '-20882,1558,1563,1567,1571,1575,1578,1580,1583,1585,1586,1587,1589,1588,1589,1589,1589,1587,1587,1585,1584,1582,1580,1577,1575,1572,1569,1566,1562,1559,1555,1550,1547,1542,1537,1533,1528,1523,1517,1513,1506,1502,1495,1490,1483,1478,1471,1465,1459,1452,1446,1439,1432,1425,1419,1411,1404,1398,1390,1382,1376,1368,1361,1353,1345,1338,1331,1323,1315,1307,1299,1292,1284,1276,1268,1260,1252,1244,1237,1228,1220,1212,1204,1196,1187,1180,1171,1163,1156,1147,1138,1131,1122,1114,1106,1098,1089,1081,1073,1065,1056,1048,1040,1031,1024,1015,1007,998,990,982,974,965,958,949,940,933,924,916,907,900,891,883,874,866,859,850,841,834,825,817,809,800,793,784,776,768,760,751,743,735,727,719,711,702,695,686,678,670,661,654,646,637,629,622,613,605,597,588,581,573,564,557,548,541,532,524,516,509,500,492,484,476,468,460,452,444,436,427,420,412,404,396,388,380,372,364,356,348,341,332,324,317,308,301,292,285,277,269,261,254,245,238,230,222,214,206,198,191,183,175,168,160,152,144,137,129,121,113,106,98,91,83,75,68,60,53,45,37,30,22,15,7,0,-8,-15,-23,-30,-37,-46,-52,-60,-67,-75,-83,-89,-97,-105,-111,-120,-126,-134,-141,-149,-156,-163,-171,-177,-186,-192,-200,-207,-214,-222,-229,-236,-244,-251,-258,-265,-272,-280,-287,-295,-301,-309,-316,-323,-330,-338,-345,-352,-359,-367,-374,-381,-388,-395,-403,-410,-416,-425,-431,-439,-445,-453,-461,-467,-474,-482,-489,-496,-504,-510,-518,-525,-532,-539,-547,-553,-561,-568,-575,-583,-589,-597,-604,-611,-618,-626,-633,-640,-647,-654,-661,-669,-676,-683,-690,-697,-704,-712,-719,-726,-733,-740,-747,-755,-761,-769,-776,-783,-790,-797,-804,-812,-818,-826,-832,-840,-846,-854,-860,-868,-875,-881,-889,-895,-903,-909,-916,-923,-930,-937,-944,-950,-958,-964,-971,-978,-984,-991,-998,-1004,-1011,-1018,-1025,-1031,-1037,-1045,-1050,-1057,-1064,-1070,-1077,-1083,-1089,-1096,-1102,-1109,-1115,-1121,-1127,-1133,-1140,-1146,-1152,-1158,-1164,-1170,-1176,-1182,-1188,-1194,-1200,-1205,-1212,-1217,-1223,-1228,-1234,-1240,-1245,-1251,-1256,-1262,-1267,-1272,-1277,-1283,-1288,-1292,-1298,-1303,-1308,-1313,-1317,-1322,-1327,-1331,-1336,-1341,-1344,-1349,-1353,-1358,-1361,-1365,-1369,-1373,-1377,-1380,-1384,-1387,-1390,-1393,-1397,-1399,-1403,-1404,-1408,-1410,-1412,-1415,-1416,-1418,-1420,-1422,-1423,-1424,-1425,-1427,-1426,-1428,-1428,-1428,-1428,-1427,-1428,-1426,-1426,-1424,-1423,-1422,-1420,-1417,-1415,-1413,-1409,-1406,-1403,-1399,-1395,-1390,-1385,-1381,-1374,-1369,-1363,-1356,-1350,-1341,-1334,-1326,-1317,-1309,-1298,-1289,-1279,-1267,-1256,-1245,-1232,-1219,-1206,-1192,-1177,-1163,-1147,-1131,-1114,-1097,-1080,-1061,-1041,-1023,-1002,-981,-960,-938,-915,-891,-868,-844,-818,-792,-766,-739,-711,-683,-654,-625,-595,-564,-533,-502,-469,-437,-403,-370,-336,-302,-266,-232,-196,-160,-123,-88,-51,-14,24,60,97,135,172,210,246,284,321,358,394,432,467,503,539,575,609,644,678,711,745,777,809,841,871,902,931,961,989,1017,1043,1071,1095,1121,1145,1169,1192,1213,1235,1256,1276,1296,1314,1331,1350,1365,1382,1397,1411,1425,1439,1451,1463,1475,1485,1496,1505,1515,1522,1531,1538,1546,1551,1558,1563,1568,1573,1576,1581,1583,1586,1589,1591,1592,1594,1595,1595,1596,1595,1595,1595,1593,1592,1591,1589,1587,1584,1582,1580,1576,1573,1570,1566,1562,1558,1554,1550,1545,1540,1536,1531,1525,1521,1514,1510,1503,1498,1492,1486,1480,1474,1467,1461,1455,1447,1442,1434,1428,1421,1413,1407,1400,1392,1385,1378,1371,1363,1356,1348,1341,1333,1326,1318,1310,1302,1295,1287,1279,1271,1263,1255,1247,1240,1231,1223,1216,1207,1199,1191,1182,1175,1166,1159,1150,1142,1133,1126,1117,1109,1100,1093,1084,1076,1067,1059,1051,1043,1034,1026,1017,1010,1000,993,984,976,967,959,951,943,934,925,917,909,901,892,884,875,867,859,850,842,834,825,817,809,800,792,783,775,767,758,750,742,734,725,716,709,700,691,684,675,667,658,651,642,633,626,617,609,600,593,584,576,567,560,551,543,535,527,518,511,502,494,486,478,470,461,454,446,437,430,421,414,405,398,389,382,373,366,358,349,342,335,326,318,310,303,295,287,279,272,263,256,249,240,233,225,217,210,202,194,187,179,171,164,156,148,141,134,125,119,110,103,96,88,80,73,66,58,50,43,36,28,21,13,5,-1,-9,-17,-24,-32,-39,-46,-53,-62,-68,-76,-83,-91,-98,-105,-113,-120,-127,-135,-142,-150,-157,-164,-172,-178,-187,-193,-201,-208,-216,-222,-231,-237,-245,-252,-259,-267,-274,-281,-289,-296,-303,-311,-318,-325,-332,-340,-347,-355,-361,-369,-376,-384,-391,-398,-405,-413,-420,-428,-434,-442,-449,-456,-464,-471,-478,-486,-493,-500,-507,-514,-522,-529,-537,-543,-551,-558,-565,-572,-580,-587,-594,-601,-608,-615,-623,-630,-637,-644,-651,-658,-665,-673,-679,-687,-694,-701,-707,-715,-722,-729,-735,-743,-750,-757,-763,-771,-778,-784,-791,-799,-805,-812,-818,-826,-833,-839,-846,-853,-860,-866,-874,-880,-886,-894,-900,-907,-914,-920,-927,-933,-940,-947,-954,-959,-967,-973,-980,-986,-993,-999,-1005,-1013,-1018,-1025,-1032,-1038,-1044,-1050,-1057,-1064,-1069,-1076,-1082,-1089,-1094,-1101,-1107,-1113,-1120,-1125,-1132,-1137,-1144,-1150,-1155,-1162,-1167,-1174,-1179,-1185,-1191,-1197,-1203,-1208,-1214,-1219,-1226,-1230,-1237,-1241,-1247,-1253,-1258,-1263,-1269,-1273,-1279,-1284,-1289,-1294,-1299,-1304,-1309,-1314,-1318,-1323,-1327,-1332,-1336,-1341,-1345,-1349,-1353,-1358,-1361,-1365,-1369,-1373,-1376,-1379,-1383,-1386,-1390,-1392,-1395,-1398,-1401,-1403,-1406,-1407,-1410,-1412,-1414,-1415,-1417,-1418,-1420,-1420,-1421,-1422,-1422,-1423,-1422,-1423,-1422,-1421,-1421,-1419,-1418,-1417,-1415,-1412,-1411,-1408,-1405,-1402,-1398,-1395,-1391,-1386,-1382,-1377,-1371,-1366,-1359,-1354,-1346,-1339,-1332,-1324,-1315,-1307,-1297,-1288,-1278,-1267,-1256,-1245,-1233,-1220,-1208,-1194,-1180,-1165,-1151,-1134,-1119,-1102,-1085,-1067,-1049,-1029,-1010,-990,-969,-947,-926,-903,-880,-856,-831,-806,-781,-754,-728,-699,-672,-643,-614,-584,-554,-522,-492,-459,-427,-393,-361,-326,-293,-257,-223,-187,-152,-116,-79,-43,-6,30,67,104,142,178,216,252,289,327,363,399,436,471,508,542,578,612,647,681,713,747,779,811,842,873,903,932,961,989,1017,1043,1070,1095,1120,1144,1168,1190,1212,1233,1254,1274,1293,1312,1329,1346,1363,1378,1394,1408,1422,1435,1447,1459,1471,1481,1492,1501,1510,1519,1526,1534,1541,1547,1553,1559,1563,1569,1572,1576,1579,1582,1584,1587,1588,1590,1591,1591,1592,1592,1591,1591,1591,1589,1587,1586,1584,1582,1579,1577,1574,1571,1568,1564,1560,1557,1553,1548,1544,1540,1534,1530,1525,1520,1515,1509,1503,1498,1492,1487,1480,1474,1468,1462,1455,1448,1443,1435,1429,1422,1415,1408,1401,1394,1387,1379,1372,1365,1358,1350,1342,1335,1328,1319,1312,1305,1296,1289,1280,1273,1265,1257,1250,1241,1233,1225,1216,1209,1201,1192,1185,1176,1167,1160,1151,1143,1135,1126,1118,1110,1102,1093,1084,1077,1067,1060,1051,1042,1034,1026,1018,1008,1001,992,983,975,967,958,949,941,933,924,916,907,899,890,882,873,865,857,848,839,831,823,814,806,798,789,781,772,764,756,747,739,731,722,714,706,698,689,681,672,665,656,648,640,632,623,616,607,599,591,583,575,567,559,550,543,534,527,518,511,503,494,487,479,470,463,455,447,440,431,423,416,408,400,392,384,377,368,361,353,346,337,330,322,315,306,299,292,283,276,268,261,253,245,237,230,223,214,207,200,191,185,176,169,161,154,146,139,131,124,116,108,101,93,86,78,71,63,55,48,41,33,26,18,10,3,-5,-12,-19,-27,-35,-42,-49,-57,-65,-72,-79,-87,-95,-102,-109,-117,-125,-131,-140,-147,-154,-162,-169,-176,-185,-191,-199,-207,-214,-221,-229,-236,-244,-251,-258,-266,-274,-280,-289,-295,-303,-311,-317,-325,-333,-340,-347,-354,-362,-369,-377,-384,-391,-398,-406,-413,-420,-427,-435,-442,-449,-457,-463,-471,-478,-485,-493,-499,-507,-514,-521,-528,-535,-543,-549,-557,-563,-571,-578,-585,-592,-599,-606,-613,-620,-627,-634,-641,-648,-656,-662,-669,-676,-683,-690,-697,-703,-711,-718,-725,-731,-739,-745,-752,-759,-766,-773,-780,-786,-794,-800,-807,-814,-821,-827,-835,-841,-848,-855,-861,-869,-875,-882,-888,-895,-903,-908,-916,-922,-929,-935,-943,-949,-955,-962,-969,-976,-982,-988,-996,-1001,-1009,-1015,-1021,-1028,-1035,-1041,-1048,-1054,-1060,-1067,-1073,-1080,-1086,-1092,-1099,-1105,-1112,-1118,-1124,-1130,-1136,-1143,-1149,-1155,-1161,-1167,-1173,-1179,-1186,-1191,-1197,-1203,-1209,-1215,-1220,-1226,-1232,-1238,-1243,-1249,-1254,-1260,-1265,-1271,-1275,-1282,-1286,-1291,-1297,-1301,-1307,-1311,-1317,-1320,-1326,-1330,-1335,-1339,-1344,-1348,-1352,-1356,-1360,-1364,-1368,-1372,-1375,-1379,-1383,-1385,-1389,-1392,-1395,-1397,-1401,-1402,-1406,-1408,-1410,-1411,-1414,-1416,-1417,-1419,-1419,-1421,-1422,-1423,-1423,-1423,-1424,-1424,-1423,-1423,-1423,-1421,-1420,-1419,-1418,-1416,-1413,-1412,-1408,-1406,-1403,-1400,-1395,-1392,-1387,-1383,-1378,-1372,-1367,-1361,-1354,-1348,-1341,-1334,-1325,-1317,-1309,-1299,-1290,-1281,-1269,-1259,-1248,-1236,-1223,-1211,-1197,-1184,-1170,-1154,-1140,-1123,-1107,-1090,-1072,-1055,-1035,-1016,-997,-976,-954,-933,-911,-888,-864,-840,-816,-790,-764,-737,-711,-683,-654,-625,-596,-566,-536,-504,-473,-441,-408,-375,-341,-308,-273,-239,-204,-168,-133,-96,-61,-24,12,49,85,123,159,196,233,270,307,343,380,415,452,488,522,558,593,627,661,694,728,760,792,823,854,885,914,944,971,1000,1027,1054,1079,1105,1129,1152,1176,1199,1220,1241,1261,1281,1300,1318,1336,1353,1369,1384,1400,1413,1428,1440,1453,1464,1476,1486,1496,1506,1515,1523,1531,1538,1545,1552,1557,1563,1567,1572,1576,1580,1583,1586,1588,1590,1592,1593,1594,1595,1595,1595,1595,1594,1593,1592,1591,1588,1587,1585,1582,1579,1577,1573,1570,1567,1562,1559,1555,1550,1546,1541,1537,1531,1526,1522,1515,1510,1505,1499,1493,1486,1481,1475,1468,1461,1455,1449,1442,1435,1428,1421,1414,1407,1400,1392,1385,1378,1370,1363,1355,1347,1340,1332,1325,1316,1309,1300,1293,1285,1277,1268,1261,1252,1245,1236,1228,1220,1211,1203,1195,1187,1178,1170,1161,1154,1144,1137,1128,1119,1111,1103,1094,1086,1077,1069,1061,1052,1043,1035,1027,1018,1010,1001,992,985,976,967,959,951,942,933,926,916,909,900,892,883,875,867,858,850,841,834,824,817,808,800,792,784,775,767,759,750,743,734,725,718,710,701,693,685,677,669,661,652,645,636,628,620,612,605,596,587,580,572,564,556,548,540,532,524,516,508,500,492,484,476,469,460,453,444,437,429,421,413,405,398,389,382,374,366,358,350,343,335,327,319,311,303,296,288,280,273,264,257,249,241,234,226,218,210,203,194,188,179,172,163,157,148,141,133,125,118,110,102,95,86,80,71,64,56,49,41,33,25,18,11,2,-5,-12,-20,-28,-35,-43,-51,-58,-65,-74,-80,-89,-95,-103,-111,-118,-126,-133,-141,-148,-156,-163,-170,-178,-185,-193,-200,-207,-215,-222,-229,-237,-244,-252,-259,-266,-273,-281,-287,-296,-302,-310,-316,-325,-331,-339,-345,-353,-360,-368,-374,-382,-389,-396,-403,-410,-418,-425,-431,-439,-446,-453,-460,-468,-474,-482,-488,-496,-503,-510,-516,-524,-531,-539,-545,-552,-559,-566,-574,-580,-587,-595,-601,-609,-615,-623,-629,-637,-643,-651,-657,-665,-671,-679,-685,-693,-699,-707,-713,-720,-728,-734,-741,-749,-755,-762,-769,-776,-783,-790,-797,-804,-811,-817,-825,-831,-839,-845,-853,-859,-866,-873,-879,-887,-894,-900,-907,-914,-921,-928,-935,-941,-949,-955,-961,-969,-975,-982,-989,-996,-1002,-1009,-1015,-1022,-1029,-1036,-1042,-1048,-1056,-1061,-1069,-1074,-1082,-1087,-1095,-1100,-1107,-1113,-1120,-1126,-1132,-1138,-1145,-1150,-1157,-1163,-1169,-1175,-1181,-1187,-1193,-1199,-1204,-1211,-1216,-1222,-1227,-1233,-1239,-1244,-1250,-1255,-1260,-1266,-1271,-1276,-1282,-1286,-1292,-1296,-1301,-1307,-1311,-1315,-1321,-1324,-1330,-1333,-1338,-1343,-1346,-1351,-1354,-1359,-1362,-1366,-1370,-1373,-1377,-1380,-1383,-1387,-1389,-1392,-1395,-1398,-1400,-1403,-1405,-1407,-1409,-1411,-1412,-1414,-1416,-1417,-1418,-1418,-1420,-1420,-1421,-1420,-1421,-1420,-1420,-1420,-1418,-1418,-1416,-1414,-1413,-1411,-1409,-1406,-1404,-1400,-1397,-1393,-1390,-1385,-1381,-1375,-1371,-1365,-1359,-1353,-1347,-1339,-1333,-1324,-1316,-1308,-1299,-1289,-1280,-1269,-1259,-1248,-1235,-1224,-1211,-1198,-1185,-1170,-1155,-1141,-1124,-1109,-1091,-1074,-1056,-1037,-1019,-998,-978,-957,-936,-913,-890,-868,-843,-818,-793,-767,-741,-714,-686,-658,-629,-600,-569,-539,-508,-477,-444,-412,-378,-345,-312,-276,-242,-207,-172,-136,-99,-64,-27,10,46,84,121,157,195,232,269,305,343,379,416,452,488,524,559,594,629,663,697,730,763,795,827,858,889,919,948,977,1005,1033,1059,1085,1111,1136,1159,1183,1206,1227,1249,1269,1289,1308,1327,1344,1361,1377,1393,1409,1422,1436,1450,1461,1474,1484,1496,1505', y: '-100959,-852,-828,-804,-780,-756,-733,-709,-687,-663,-641,-619,-596,-574,-552,-531,-509,-488,-468,-446,-426,-406,-386,-367,-346,-328,-308,-290,-271,-252,-234,-217,-199,-181,-164,-147,-130,-114,-97,-81,-65,-49,-34,-18,-3,11,27,41,55,70,83,98,110,125,137,151,163,176,189,201,213,225,237,248,261,271,283,293,305,315,326,337,346,357,367,377,386,397,405,415,424,434,442,451,460,468,477,485,494,501,510,517,526,533,541,548,555,563,570,577,584,591,598,604,612,617,624,631,636,643,649,655,661,666,673,678,683,690,694,700,705,711,715,721,725,731,735,740,745,750,754,758,763,767,772,776,780,784,788,792,796,800,804,807,811,815,818,822,825,829,831,836,838,842,844,848,851,853,857,859,862,865,868,870,872,876,877,880,883,885,887,889,891,894,895,898,899,902,903,905,907,908,911,911,914,914,917,917,920,920,922,922,925,925,926,927,928,930,930,931,931,933,933,934,934,935,936,936,936,937,937,938,937,938,939,938,938,939,938,939,938,938,939,938,937,938,937,937,936,937,935,935,935,934,934,933,932,932,930,931,929,928,928,927,925,925,924,923,922,920,920,918,917,916,915,913,912,910,910,907,907,904,904,901,900,899,897,895,893,892,889,888,886,884,883,880,878,876,874,872,870,868,865,863,861,858,856,854,851,849,846,844,841,839,836,833,830,827,825,822,819,816,813,810,807,804,800,798,794,791,787,784,781,777,774,770,767,763,759,755,752,748,744,740,736,732,727,724,719,716,710,707,702,697,693,689,684,679,674,670,664,660,655,649,645,639,634,629,623,618,613,607,601,596,590,584,578,572,567,560,554,548,542,535,529,523,516,509,503,496,489,483,475,469,461,454,447,440,433,424,418,410,402,394,387,379,370,363,355,346,338,330,321,313,304,295,287,277,269,260,250,242,232,222,213,203,194,184,174,164,154,143,134,123,112,102,91,80,69,58,47,36,25,12,2,-11,-22,-35,-46,-59,-71,-84,-96,-109,-122,-134,-148,-161,-175,-188,-202,-215,-230,-244,-258,-272,-287,-301,-316,-332,-346,-362,-377,-392,-409,-424,-441,-456,-473,-489,-507,-522,-540,-558,-574,-592,-610,-627,-646,-663,-682,-700,-719,-738,-757,-776,-795,-814,-834,-854,-874,-894,-914,-934,-955,-975,-996,-1017,-1038,-1059,-1080,-1102,-1123,-1144,-1166,-1188,-1209,-1232,-1253,-1275,-1297,-1319,-1341,-1363,-1385,-1407,-1429,-1451,-1473,-1495,-1516,-1538,-1559,-1580,-1602,-1623,-1643,-1664,-1684,-1704,-1724,-1743,-1763,-1781,-1800,-1817,-1836,-1852,-1869,-1885,-1901,-1916,-1930,-1944,-1958,-1970,-1983,-1993,-2005,-2014,-2023,-2031,-2040,-2045,-2052,-2057,-2061,-2064,-2067,-2069,-2069,-2069,-2068,-2065,-2063,-2059,-2054,-2048,-2042,-2034,-2026,-2017,-2007,-1995,-1984,-1972,-1957,-1944,-1929,-1913,-1896,-1880,-1862,-1843,-1825,-1804,-1785,-1764,-1743,-1721,-1699,-1676,-1653,-1630,-1606,-1582,-1558,-1534,-1508,-1484,-1458,-1433,-1407,-1381,-1356,-1330,-1304,-1278,-1252,-1226,-1199,-1174,-1148,-1123,-1096,-1070,-1045,-1020,-994,-968,-944,-919,-893,-870,-844,-821,-796,-772,-749,-725,-701,-679,-656,-633,-610,-589,-566,-545,-523,-502,-480,-460,-439,-419,-399,-379,-359,-340,-321,-301,-283,-264,-247,-228,-210,-192,-176,-158,-141,-124,-108,-92,-76,-59,-44,-29,-13,1,17,31,46,60,74,88,101,115,129,142,154,168,180,193,205,217,229,241,253,264,275,287,298,308,320,330,341,350,362,371,381,391,400,410,420,429,438,447,456,464,474,482,490,499,506,515,524,530,539,546,554,562,568,576,584,590,597,604,611,618,624,630,638,643,650,655,662,668,674,679,686,690,697,702,707,713,718,723,728,733,738,743,748,753,757,762,766,771,775,779,783,788,792,796,800,803,808,811,815,818,823,825,829,833,835,839,842,846,848,851,854,857,860,863,865,868,871,873,875,878,880,883,885,886,890,891,893,895,897,899,901,902,904,906,907,909,911,912,913,915,916,917,919,920,921,922,923,924,925,926,926,928,929,929,930,931,931,932,932,933,934,934,934,935,935,935,936,936,936,936,937,936,936,937,936,937,936,936,937,935,936,936,935,934,935,934,933,933,933,932,932,931,930,930,928,929,927,927,925,925,924,923,922,922,920,919,917,917,916,914,913,912,910,909,908,907,904,904,902,900,899,897,895,894,892,890,888,887,884,883,881,878,877,875,872,870,868,866,864,861,859,856,854,851,849,847,843,841,839,835,833,830,827,824,821,818,815,812,809,805,802,799,796,792,789,785,781,779,774,771,767,763,759,756,751,748,743,740,735,731,727,722,719,714,709,705,700,696,692,686,682,677,672,668,662,658,652,647,642,637,632,627,621,615,611,604,600,593,588,582,576,571,564,559,553,546,541,534,528,521,515,509,502,496,489,483,475,469,462,455,448,441,433,427,419,412,404,397,389,382,373,366,359,350,342,334,325,318,309,301,292,283,275,266,257,248,239,230,221,211,202,193,183,173,163,153,144,133,123,112,103,91,81,71,59,49,37,26,15,3,-8,-20,-32,-43,-56,-68,-80,-93,-105,-118,-130,-144,-157,-170,-183,-197,-211,-224,-239,-252,-267,-281,-295,-311,-325,-340,-355,-371,-386,-401,-418,-433,-449,-466,-482,-498,-516,-532,-549,-566,-584,-601,-619,-637,-655,-672,-692,-709,-729,-747,-766,-785,-804,-824,-844,-863,-883,-902,-923,-944,-963,-985,-1005,-1025,-1047,-1067,-1089,-1110,-1131,-1152,-1174,-1196,-1217,-1239,-1261,-1282,-1304,-1326,-1348,-1370,-1391,-1413,-1435,-1457,-1478,-1500,-1521,-1543,-1564,-1585,-1606,-1627,-1647,-1667,-1688,-1707,-1727,-1747,-1765,-1783,-1802,-1820,-1837,-1854,-1871,-1887,-1902,-1917,-1931,-1946,-1958,-1971,-1983,-1994,-2005,-2014,-2024,-2032,-2039,-2046,-2052,-2057,-2061,-2064,-2067,-2068,-2069,-2069,-2067,-2066,-2062,-2059,-2053,-2048,-2042,-2034,-2025,-2017,-2006,-1995,-1983,-1971,-1957,-1943,-1928,-1912,-1896,-1878,-1861,-1842,-1824,-1803,-1784,-1763,-1741,-1720,-1697,-1675,-1652,-1629,-1605,-1581,-1556,-1532,-1507,-1483,-1456,-1432,-1406,-1381,-1354,-1329,-1303,-1277,-1252,-1225,-1199,-1174,-1148,-1122,-1096,-1070,-1046,-1019,-995,-969,-945,-919,-895,-870,-846,-822,-798,-774,-750,-727,-704,-681,-658,-636,-613,-591,-569,-548,-526,-505,-484,-464,-442,-423,-402,-383,-363,-343,-325,-305,-287,-268,-250,-232,-215,-196,-180,-162,-145,-128,-112,-96,-79,-64,-47,-33,-17,-2,13,28,42,57,70,85,98,113,125,139,152,164,178,190,203,214,227,239,250,263,273,285,296,307,318,329,339,349,360,370,381,390,399,410,419,428,437,447,455,465,473,482,490,499,507,515,524,531,539,547,554,562,569,577,584,591,598,605,611,619,625,631,638,644,651,656,663,668,675,680,686,691,697,703,708,713,718,723,729,733,738,743,747,752,757,761,765,770,774,779,782,786,790,795,797,802,805,809,813,816,819,823,826,830,832,836,838,842,844,848,850,853,856,858,861,864,866,868,871,874,875,878,880,882,884,887,888,891,892,894,896,898,899,901,903,905,906,907,909,911,912,913,915,916,917,918,919,921,922,922,924,925,926,926,927,929,929,929,931,931,931,933,933,933,934,934,935,935,935,936,936,936,936,937,936,937,937,937,936,937,936,937,936,936,936,935,936,934,935,934,933,933,933,932,931,931,930,929,928,928,927,926,925,924,923,922,921,920,918,918,916,915,914,912,911,909,908,907,904,904,901,900,898,897,894,893,891,889,886,885,883,881,878,876,874,872,870,867,864,862,860,857,855,852,849,847,844,841,838,835,833,829,827,823,821,817,814,811,808,804,802,797,795,791,787,784,780,777,773,770,765,762,758,755,750,746,743,738,734,730,726,722,718,713,709,704,700,696,691,686,682,677,673,667,663,658,653,648,644,638,632,628,623,617,612,607,601,595,590,585,579,573,567,562,556,549,544,538,531,526,519,513,506,500,494,486,481,473,467,460,453,446,439,432,425,417,410,403,395,388,379,373,364,356,349,340,333,324,315,308,298,291,281,273,264,255,246,236,228,218,209,199,189,180,170,160,150,139,130,119,108,98,87,76,66,54,43,32,20,9,-3,-15,-27,-39,-50,-64,-75,-89,-100,-114,-127,-139,-153,-167,-179,-194,-207,-221,-235,-249,-264,-278,-292,-308,-322,-337,-353,-367,-383,-399,-415,-430,-447,-463,-479,-495,-513,-529,-546,-563,-581,-598,-615,-634,-651,-669,-687,-706,-724,-743,-762,-781,-799,-820,-838,-858,-878,-897,-917,-938,-958,-978,-998,-1019,-1040,-1060,-1082,-1102,-1124,-1144,-1166,-1188,-1208,-1231,-1251,-1274,-1295,-1316,-1339,-1359,-1382,-1403,-1425,-1446,-1468,-1489,-1511,-1531,-1553,-1574,-1595,-1615,-1636,-1656,-1676,-1696,-1715,-1734,-1754,-1772,-1790,-1808,-1826,-1843,-1859,-1875,-1891,-1906,-1921,-1934,-1948,-1960,-1973,-1984,-1995,-2005,-2014,-2023,-2031,-2038,-2044,-2049,-2054,-2057,-2061,-2062,-2064,-2063,-2064,-2061,-2059,-2056,-2051,-2046,-2040,-2033,-2026,-2016,-2007,-1997,-1985,-1973,-1960,-1947,-1932,-1917,-1901,-1885,-1867,-1849,-1831,-1812,-1792,-1771,-1751,-1730,-1708,-1685,-1663,-1640,-1617,-1593,-1569,-1545,-1520,-1496,-1471,-1445,-1420,-1395,-1369,-1344,-1318,-1292,-1266,-1241,-1215,-1188,-1163,-1138,-1112,-1086,-1060,-1035,-1010,-985,-959,-935,-910,-885,-861,-836,-813,-788,-765,-741,-718,-694,-672,-649,-626,-605,-582,-560,-538,-518,-495,-475,-455,-433,-414,-393,-373,-354,-335,-315,-296,-278,-259,-241,-223,-205,-187,-170,-153,-136,-119,-102,-87,-70,-54,-38,-23,-7,7,23,37,52,66,81,94,108,122,135,149,162,174,188,199,213,224,237,248,261,272,283,295,305,317,328,338,348,359,370,379,389,400,408,419,428,437,446,455,464,473,481,490,498,507,514,523,530,539,546,553,561,568,576,582,590,596,603,610,617,623,630,635,642,648,654,661,665,672,677,683,689,694,699,704,710,715,719,725,730,734,739,744,748,753,757,761,766,770,775,778,782,787,790,794,798,802,805,809,812,816,819,823,826,829,832,836,839,841,845,848,850,853,857,858,862,864,867,869,871,874,877,879,881,883,886,887,890,892,893,896,898,899,902,903,905,906,908,910,912,912,915,916,917,918,920,921,923,923,925,926,926,928,929,930,930,932,932,933,934,934,935,936,936,937,937,938,938,938,939,939,939,940,939,940,939,940,940,939,940,939,939,939,939,938,938,938,937,936,936,936,935,934,933,933,932,931,931,929,929,927,926,926,924,923,922,921,920,918,917,915,914,913,911,909,909,906,905,903,901,900,898,896,894,892,891,888,887,884,882,881,878,876,873,872,869,867,864,862,860,857,855,852,849,847,845,841,839,836,834,830,828,825,822,819,816,813,809,807,803,801,797,793,791,787,784,780,777,773,769,767,762,759,755,751,747,744,740,735,732,728,723,720,715,711,707,702,699,693,690,685,680,675,671,667,661,657,652,647,642,636,632,627,622,616,611,605,601,594,589,584,578,572,566,561,554,549,542,536,531,524,517,511,505,498,492,485,478,471,464,458,450,443,436,429,421,414,406,399,391,383,375,367,360,351,343,335,326,318,309,301,292,283,274,265,256,247,238,228,219,209,199,190,180,170,160,150,139,129,119,108,97,87,75,65,54,42,31,20,8,-4,-15,-28,-39,-51,-64,-76,-89,-101,-114,-127,-140,-153,-166,-180,-193,-207,-221,-234,-249,-263,-277,-292,-306,-321,-336,-351,-366,-382,-397,-413,-429,-444,-461,-476,-494,-510,-526,-543,-561,-577,-595,-613,-630,-647,-666,-684,-702,-720,-739,-758,-777,-795,-815,-834,-854,-873,-893,-912,-933,-953,-973,-994,-1014,-1034,-1056,-1076,-1097,-1119,-1139,-1161,-1182,-1204,-1225,-1246,-1268,-1290,-1311,-1333,-1355,-1376,-1398,-1420,-1441,-1462,-1485,-1505,-1527,-1548,-1570,-1590,-1610,-1632,-1652,-1671,-1692,-1712,-1731,-1750,-1768,-1787,-1805,-1823,-1840,-1856,-1873,-1889,-1904,-1918,-1933,-1947,-1959,-1972,-1983,-1995,-2004,-2014,-2023,-2031,-2039,-2044,-2051,-2055,-2059,-2062,-2064,-2066,-2066,-2065,-2064,-2062,-2059,-2054,-2049,-2044,-2036,-2029,-2020,-2010,-2000,-1989,-1977,-1964,-1950,-1936,-1921,-1904,-1888,-1871,-1852,-1834,-1815,-1794,-1775,-1753,-1732,-1710,-1687,-1665,-1642,-1618,-1593,-1570,-1545,-1521,-1495,-1470,-1445,-1419,-1393,-1368,-1341,-1316,-1289,-1263,-1237,-1211,-1184,-1159,-1132,-1107,-1080' };
let chironDecoded = null;
function decodeChironTable() {
  const dec = (s) => { let acc = 0; return s.split(',').map(v => (acc += Number(v)) / 10000); };
  chironDecoded = { x: dec(CHIRON_TABLE.x), y: dec(CHIRON_TABLE.y) };
  return chironDecoded;
}
function chironHelioXY(jd) {
  const tb = chironDecoded || decodeChironTable();
  const f = (jd - CHIRON_TABLE.jd0) / CHIRON_TABLE.step;
  const i = Math.floor(f);
  if (i < 1 || i + 2 >= tb.x.length) return null; // 超出表格範圍
  const t = f - i;
  // 4 點拉格朗日內插
  const w = [-t * (t - 1) * (t - 2) / 6, (t + 1) * (t - 1) * (t - 2) / 2, -(t + 1) * t * (t - 2) / 2, (t + 1) * t * (t - 1) / 6];
  let x = 0, y = 0;
  for (let k = 0; k < 4; k++) { x += w[k] * tb.x[i - 1 + k]; y += w[k] * tb.y[i - 1 + k]; }
  return { x, y };
}

// =========================================================================
// 【Placidus 宮位制】高緯度（|緯度| > 66°）無解時改用 Porphyry
// =========================================================================
function computePlacidusCusps(ramcDeg, epsDeg, latDeg, ascLon, mcLon) {
  const eps = degToRad(epsDeg), phi = degToRad(latDeg);
  if (Math.abs(latDeg) >= 66) return null;
  function cuspFor(fraction, below) {
    // fraction：在半晝弧（或半夜弧）上的比例；below：地平線以下的宮位（2、3 宮）
    let lam = norm360(below ? mcLon + 180 - 90 * fraction : mcLon + 90 * fraction);
    for (let iter = 0; iter < 50; iter++) {
      const dec = Math.asin(Math.sin(eps) * Math.sin(degToRad(lam)));
      const x = -Math.tan(phi) * Math.tan(dec);
      if (Math.abs(x) > 1) return NaN;
      const sda = radToDeg(Math.acos(x));          // 半晝弧
      const ra = below
        ? ramcDeg + 180 - fraction * (180 - sda)  // 從天底往回算半夜弧
        : ramcDeg + fraction * sda;
      const raRad = degToRad(norm360(ra));
      const next = norm360(radToDeg(Math.atan2(Math.sin(raRad), Math.cos(raRad) * Math.cos(eps))));
      let diff = Math.abs(next - lam); if (diff > 180) diff = 360 - diff;
      lam = next;
      if (diff < 1e-7) break;
    }
    return lam;
  }
  const c11 = cuspFor(1 / 3, false), c12 = cuspFor(2 / 3, false);
  const c2 = cuspFor(2 / 3, true), c3 = cuspFor(1 / 3, true);
  if ([c11, c12, c2, c3].some(v => !Number.isFinite(v))) return null;
  return [
    ascLon, c2, c3, norm360(mcLon + 180), norm360(c11 + 180), norm360(c12 + 180),
    norm360(ascLon + 180), norm360(c2 + 180), norm360(c3 + 180), mcLon, c11, c12
  ];
}

// tz 可以是 IANA 時區名稱（如 'Asia/Taipei'，會自動處理歷史夏令時間），或 UTC 偏移數字
function computeAstrologyChart(dateStr, timeStr, lat, lon, tz) {
  const [y0, m0, d0] = String(dateStr).slice(0, 10).split('-').map(Number);
  const [hh, mm] = (timeStr || '12:00').split(':').map(Number);
  let y = y0, m = m0, d = d0, utcHour = hh + mm / 60.0;

  let tzUsed = tz;
  if (typeof tz === 'string') {
    try {
      const u = new Date(localTimeToUtcMs(y0, m0, d0, hh, mm, tz));
      y = u.getUTCFullYear(); m = u.getUTCMonth() + 1; d = u.getUTCDate();
      utcHour = u.getUTCHours() + u.getUTCMinutes() / 60.0;
    } catch (e) {
      tzUsed = TZ_STANDARD_OFFSET[tz] ?? 8;
      utcHour = hh + mm / 60.0 - tzUsed;
    }
  } else {
    utcHour = hh + mm / 60.0 - (Number(tz) || 0);
  }

  const jd = dateToJulianDay(y, m, d, utcHour);
  const localMs = Date.UTC(y0, m0 - 1, d0, hh, mm);
  const utcOffsetHours = Math.round((localMs - (Date.UTC(y, m - 1, d) + utcHour * 3600000)) / 60000) / 60;
  const T = (jd - 2451545.0) / 36525.0;
  const dDays = jd - 2451545.0;

  const eps = 23.4392911 - 0.0130042 * T;
  const epsRad = degToRad(eps);
  const gmst = norm360(280.46061837 + 360.98564736629 * dDays + 0.000387933 * T * T - (T * T * T) / 38710000);
  const lst = norm360(gmst + lon);
  const lstRad = degToRad(lst);
  const latRad = degToRad(lat);

  const mcLon = norm360(radToDeg(Math.atan2(Math.sin(lstRad), Math.cos(lstRad) * Math.cos(epsRad))));
  const ascLon = norm360(radToDeg(Math.atan2(
    Math.cos(lstRad),
    -(Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad))
  )));

  const icLon = norm360(mcLon + 180);
  const dscLon = norm360(ascLon + 180);
  const q1 = norm360(icLon - ascLon) / 3;
  const q2 = norm360(dscLon - icLon) / 3;
  const porphyryCusps = [
    ascLon,
    norm360(ascLon + q1),
    norm360(ascLon + 2 * q1),
    icLon,
    norm360(icLon + q2),
    norm360(icLon + 2 * q2),
    dscLon,
    norm360(dscLon + q1),
    norm360(dscLon + 2 * q1),
    mcLon,
    norm360(mcLon + q2),
    norm360(mcLon + 2 * q2)
  ];
  const placidusCusps = computePlacidusCusps(lst, eps, lat, ascLon, mcLon);
  const cusps = placidusCusps || porphyryCusps;
  const houseSystem = placidusCusps ? 'Placidus' : 'Porphyry';

  function getHouseForLongitude(plon) {
    for (let i = 0; i < 12; i++) {
      const start = cusps[i];
      const end = cusps[(i + 1) % 12];
      if (start < end) {
        if (plon >= start && plon < end) return i + 1;
      } else {
        if (plon >= start || plon < end) return i + 1;
      }
    }
    return 1;
  }

  const L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const Msun = norm360(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
  const MsunRad = degToRad(Msun);
  const Csun = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(MsunRad)
             + (0.019993 - 0.000101 * T) * Math.sin(2 * MsunRad)
             + 0.000289 * Math.sin(3 * MsunRad);
  const sunLon = norm360(L0 + Csun);

  const earthR = (1.000001018 * (1 - 0.01670863 * 0.01670863)) / (1 + 0.01670863 * Math.cos(degToRad(Msun + Csun)));
  // 行星軌道要素以 J2000 黃道為準：地球位置也換回 J2000，算完再加上歲差回到當日黃道
  const PRECESSION = 1.396971 * T;
  const earthHelioLon = norm360(sunLon + 180 - PRECESSION);
  const xe = earthR * Math.cos(degToRad(earthHelioLon));
  const ye = earthR * Math.sin(degToRad(earthHelioLon));

  const Lp = norm360(218.3164477 + 481267.88123421 * T);
  const D = norm360(297.8501921 + 445267.1114034 * T);
  const Mp = norm360(134.9633964 + 477198.8675055 * T);
  const F = norm360(93.2720950 + 483202.0175233 * T);
  const moonLon = norm360(
    Lp
    + 6.288774 * Math.sin(degToRad(Mp))
    + 1.274027 * Math.sin(degToRad(2 * D - Mp))
    + 0.658314 * Math.sin(degToRad(2 * D))
    + 0.213618 * Math.sin(degToRad(2 * Mp))
    - 0.185116 * Math.sin(degToRad(Msun))
    - 0.114332 * Math.sin(degToRad(2 * F))
    + 0.058793 * Math.sin(degToRad(2 * D - 2 * Mp))
    + 0.057066 * Math.sin(degToRad(2 * D - Msun - Mp))
    + 0.053322 * Math.sin(degToRad(2 * D + Mp))
  );

  const nodeLon = norm360(125.04452 - 1934.136261 * T);

  const orbitalElements = {
    MERCURY: { a: 0.38709893, e: 0.20563069, i: 7.00487, O: 48.33167, w: 77.45645, L: 252.25084, dL: 149472.67411175 },
    VENUS:   { a: 0.72333199, e: 0.00677323, i: 3.39471, O: 76.68069, w: 131.53298, L: 181.97973, dL: 58517.81538729 },
    MARS:    { a: 1.52366231, e: 0.09341233, i: 1.85061, O: 49.57854, w: 336.04084, L: 355.45332, dL: 19140.29934243 },
    JUPITER: { a: 5.20336301, e: 0.04839266, i: 1.30530, O: 100.55615, w: 14.75385, L: 34.40438, dL: 3034.90566064 },
    SATURN:  { a: 9.53707032, e: 0.05415060, i: 2.48446, O: 113.71504, w: 92.43194, L: 49.94432, dL: 1222.11384885 },
    URANUS:  { a: 19.19126393, e: 0.04716771, i: 0.76986, O: 74.22988, w: 170.96424, L: 313.23218, dL: 428.46699831 },
    NEPTUNE: { a: 30.06896348, e: 0.00858587, i: 1.76917, O: 131.72169, w: 44.97135, L: 304.88003, dL: 218.48620021 },
    PLUTO:   { a: 39.48168677, e: 0.24880766, i: 17.14175, O: 110.30347, w: 224.06676, L: 238.92881, dL: 145.20780515 },
    CHIRON:  { a: 13.69800000, e: 0.37910000, i: 6.93500, O: 209.33000, w: 188.76000, L: 216.31000, dL: 709.78000000 }
  };

  function calcPlanetGeocentricLon(key) {
    const el = orbitalElements[key];
    const L = norm360(el.L + el.dL * T);
    const M = norm360(L - el.w);
    const E = solveKepler(M, el.e);
    const xv = el.a * (Math.cos(E) - el.e);
    const yv = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
    const v = radToDeg(Math.atan2(yv, xv));
    const r = Math.sqrt(xv * xv + yv * yv);

    const O_rad = degToRad(el.O);
    const w_rad = degToRad(el.w - el.O);
    const i_rad = degToRad(el.i);
    const u_rad = degToRad(v) + w_rad;

    const xh = r * (Math.cos(O_rad) * Math.cos(u_rad) - Math.sin(O_rad) * Math.sin(u_rad) * Math.cos(i_rad));
    const yh = r * (Math.sin(O_rad) * Math.cos(u_rad) + Math.cos(O_rad) * Math.sin(u_rad) * Math.cos(i_rad));

    // 木星、土星互相攝動修正（加在日心經度上，再換算成地心）
    let xhc = xh, yhc = yh;
    if (key === 'JUPITER' || key === 'SATURN') {
      const Mj = degToRad(norm360(20.02 + 3034.91 * T));
      const Ms = degToRad(norm360(317.02 + 1222.11 * T));
      const sd = (x) => Math.sin(x), cd = (x) => Math.cos(x), r_ = degToRad;
      const dLon = key === 'JUPITER'
        ? (-0.332 * sd(2 * Mj - 5 * Ms - r_(67.6)) - 0.056 * sd(2 * Mj - 2 * Ms + r_(21)) + 0.042 * sd(3 * Mj - 5 * Ms + r_(21))
           - 0.036 * sd(Mj - 2 * Ms) + 0.022 * cd(Mj - Ms) + 0.023 * sd(2 * Mj - 3 * Ms + r_(52)) - 0.016 * sd(Mj - 5 * Ms - r_(69)))
        : (0.812 * sd(2 * Mj - 5 * Ms - r_(67.6)) - 0.229 * cd(2 * Mj - 4 * Ms - r_(2)) + 0.119 * sd(Mj - 2 * Ms - r_(3))
           + 0.046 * sd(2 * Mj - 6 * Ms - r_(69)) + 0.014 * sd(Mj - 3 * Ms + r_(32)));
      const rr = Math.hypot(xh, yh), hl = Math.atan2(yh, xh) + r_(dLon);
      xhc = rr * Math.cos(hl); yhc = rr * Math.sin(hl);
    }

    const lon = norm360(radToDeg(Math.atan2(yhc - ye, xhc - xe)) + PRECESSION);
    return lon;
  }

  // 凱龍星：優先用星曆表（1900–2100），超出範圍才用軌道要素估算
  function calcChironLon() {
    const h = chironHelioXY(jd);
    if (!h) return calcPlanetGeocentricLon('CHIRON');
    return norm360(radToDeg(Math.atan2(h.y - ye, h.x - xe)) + PRECESSION);
  }

  // 日月與行星：有載入 Astronomy Engine（誤差 < 1 角分）就用它，否則用內建公式
  const AE_BODIES = { SUN: 'Sun', MOON: 'Moon', MERCURY: 'Mercury', VENUS: 'Venus', MARS: 'Mars',
    JUPITER: 'Jupiter', SATURN: 'Saturn', URANUS: 'Uranus', NEPTUNE: 'Neptune', PLUTO: 'Pluto' };
  let aeTime = null;
  if (typeof Astronomy !== 'undefined') {
    try { aeTime = Astronomy.MakeTime(jd - 2451545.0); } catch (e) { aeTime = null; }
  }
  function preciseLon(key, fallbackFn) {
    if (aeTime) {
      try {
        return norm360(Astronomy.Ecliptic(Astronomy.GeoVector(AE_BODIES[key], aeTime, true)).elon);
      } catch (e) {}
    }
    return fallbackFn();
  }

  const rawLongitudes = {
    SUN: preciseLon('SUN', () => sunLon),
    MOON: preciseLon('MOON', () => moonLon),
    MERCURY: preciseLon('MERCURY', () => calcPlanetGeocentricLon('MERCURY')),
    VENUS: preciseLon('VENUS', () => calcPlanetGeocentricLon('VENUS')),
    MARS: preciseLon('MARS', () => calcPlanetGeocentricLon('MARS')),
    JUPITER: preciseLon('JUPITER', () => calcPlanetGeocentricLon('JUPITER')),
    SATURN: preciseLon('SATURN', () => calcPlanetGeocentricLon('SATURN')),
    URANUS: preciseLon('URANUS', () => calcPlanetGeocentricLon('URANUS')),
    NEPTUNE: preciseLon('NEPTUNE', () => calcPlanetGeocentricLon('NEPTUNE')),
    PLUTO: preciseLon('PLUTO', () => calcPlanetGeocentricLon('PLUTO')),
    NODE: nodeLon,
    CHIRON: calcChironLon()
  };

  const planets = PLANET_META.map(meta => {
    const lonVal = rawLongitudes[meta.key];
    const signIdx = Math.floor(lonVal / 30);
    const degInSign = lonVal % 30;
    const degInt = Math.floor(degInSign);
    const minInt = Math.floor((degInSign - degInt) * 60);
    return {
      ...meta,
      lon: lonVal,
      signIdx,
      sign: ZODIAC_SIGNS[signIdx],
      degText: `${degInt}°${String(minInt).padStart(2, '0')}'`,
      house: getHouseForLongitude(lonVal)
    };
  });

  const ascSignIdx = Math.floor(ascLon / 30);
  const mcSignIdx = Math.floor(mcLon / 30);

  return {
    asc: {
      lon: ascLon,
      signIdx: ascSignIdx,
      sign: ZODIAC_SIGNS[ascSignIdx],
      house: 1,
      degText: `${Math.floor(ascLon % 30)}°${String(Math.floor(((ascLon % 30) % 1) * 60)).padStart(2, '0')}'`
    },
    mc: {
      lon: mcLon,
      signIdx: mcSignIdx,
      sign: ZODIAC_SIGNS[mcSignIdx],
      house: 10,
      degText: `${Math.floor(mcLon % 30)}°${String(Math.floor(((mcLon % 30) % 1) * 60)).padStart(2, '0')}'`
    },
    cusps,
    houseSystem,
    utcOffsetHours,
    isDst: typeof tz === 'string' && TZ_STANDARD_OFFSET[tz] !== undefined && utcOffsetHours !== TZ_STANDARD_OFFSET[tz],
    precise: Boolean(aeTime),
    planets,
    getHouseForLongitude
  };
}


// =========================================================================
// 【多星盤管理（Supabase user_charts + 本機備援）】
// =========================================================================
// v3.9.0：星盤同步狀態的文字（切換語言時可以重畫）
let chartSyncState = null;
function setChartSyncLabel(kind, n) {
  chartSyncState = { kind, n };
  const el = document.getElementById('chartSyncLabel');
  if (!el) return;
  const T = {
    synced: L(`☁️ 已與 LINE 雲端同步（共 ${n} 份星盤）`, `☁️ Synced with LINE cloud (${n} charts)`),
    ready: L(`☁️ 雲端已就緒（目前 ${n} 份星盤）`, `☁️ Cloud ready (${n} charts)`),
    local: L('📱 本機儲存模式', '📱 Saved on this device'),
    savedCloud: L(`☁️ 已雲端儲存（共 ${n} 份星盤）`, `☁️ Saved to cloud (${n} charts)`),
    savedLocal: L(`📱 已儲存至本機（共 ${n} 份星盤）`, `📱 Saved on this device (${n} charts)`)
  };
  el.textContent = T[kind] || '';
}
const LOCAL_CHARTS_KEY = 'star_divination_user_charts_v1';
let savedCharts = [];
let currentChart = null;
let astroSubMode = 'natal';

function applyCityPreset() {
  const val = document.getElementById('cityPreset').value;
  const [lat, lon, tz] = val.split(',');
  document.getElementById('newLat').value = lat;
  document.getElementById('newLon').value = lon;
  document.getElementById('newTz').value = tz;
}

function toggleAddChartForm(forceState) {
  const form = document.getElementById('addChartForm');
  const show = typeof forceState === 'boolean' ? forceState : form.classList.contains('hidden');
  form.classList.toggle('hidden', !show);
}

async function loadSavedCharts() {
  const syncLabel = document.getElementById('chartSyncLabel');
  let loaded = [];

  if (supabaseClient && lineProfile && lineProfile.userId) {
    try {
      const { data, error } = await supabaseClient
        .from('user_charts')
        .select('*')
        .eq('line_user_id', lineProfile.userId)
        .order('created_at', { ascending: true });
      if (!error && data) {
        loaded = data;
        setChartSyncLabel('synced', loaded.length);
      }
    } catch (e) {
      console.warn('雲端載入失敗，改用本機暫存:', e);
    }
  }

  if (loaded.length === 0) {
    try {
      const raw = localStorage.getItem(LOCAL_CHARTS_KEY);
      if (raw) loaded = JSON.parse(raw);
    } catch (e) {}
    setChartSyncLabel(lineProfile ? 'ready' : 'local', loaded.length);
  }

  if (loaded.length === 0) {
    loaded = [{
      id: 'default-sample',
      profile_name: L('範例星盤（可點右上角＋新增）', 'Sample chart (tap + New chart to add yours)'),
      birth_date: '1992-08-18',
      birth_time: '14:30',
      birth_city: '台北市',
      latitude: 25.0330,
      longitude: 121.5654,
      chart_data: { tz: 8 }
    }];
  }

  savedCharts = loaded;
  renderChartSelectOptions();

  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  document.getElementById('transitDateInput').value = `${yyyy}-${mm}-${dd}`;

  currentChart = savedCharts[0];
  renderCurrentAstroView();
  renderLoveAndSynastry();
}

function renderChartSelectOptions() {
  const sel = document.getElementById('chartProfileSelect');
  sel.innerHTML = savedCharts.map((c, idx) =>
    `<option value="${idx}">${esc(c.profile_name)}${L('（', ' (')}${esc(c.birth_date)} ${esc(cityDisplayName(c.birth_city || ''))}${L('）', ')')}</option>`
  ).join('');
  document.getElementById('deleteChartBtn').disabled = savedCharts.length <= 1 && savedCharts[0].id === 'default-sample';
  renderPsChartOptions();
  renderNumChartOptions();
}

function onSelectChartProfile() {
  const idx = parseInt(document.getElementById('chartProfileSelect').value, 10);
  currentChart = savedCharts[idx];
  renderCurrentAstroView();
  renderLoveAndSynastry();
}

async function saveNewChartProfile() {
  const name = document.getElementById('newProfileName').value.trim() || '未命名星盤';
  const birthDate = document.getElementById('newBirthDate').value;
  const birthTime = document.getElementById('newBirthTime').value || '12:00';
  const lat = parseFloat(document.getElementById('newLat').value);
  const lon = parseFloat(document.getElementById('newLon').value);
  const tzid = document.getElementById('newTz').value || 'Asia/Taipei';
  const tz = TZ_STANDARD_OFFSET[tzid] ?? 8; // 標準時偏移（舊版相容用）
  const cityParts = document.getElementById('cityPreset').value.split(',');
  // 手動改過經緯度時，不沿用下拉選單的城市名稱
  const matchesPreset = Math.abs(lat - parseFloat(cityParts[0])) < 0.001 && Math.abs(lon - parseFloat(cityParts[1])) < 0.001;
  const cityName = (matchesPreset && cityParts[3]) ? cityParts[3] : L(`自訂座標（${lat.toFixed(2)}, ${lon.toFixed(2)}）`, `Custom (${lat.toFixed(2)}, ${lon.toFixed(2)})`);

  if (!birthDate || isNaN(lat) || isNaN(lon)) {
    showToast('請完整填寫出生日期與經緯度');
    return;
  }

  const computed = computeAstrologyChart(birthDate, birthTime, lat, lon, tzid);
  const newRecord = {
    line_user_id: lineProfile ? lineProfile.userId : 'guest_local',
    profile_name: name,
    birth_date: birthDate,
    birth_time: birthTime,
    birth_city: cityName,
    latitude: lat,
    longitude: lon,
    chart_data: {
      tz,
      tzid,
      sun: computed.planets[0].sign.name,
      moon: computed.planets[1].sign.name,
      asc: computed.asc.sign.name
    }
  };
  const enNameInput = document.getElementById('newEnName');
  const enName = numNormalizeEnName(enNameInput ? enNameInput.value : '');
  if (enName) newRecord.chart_data.en_name = enName;

  let insertedRow = { ...newRecord, id: 'local-' + Date.now() };

  if (supabaseClient && lineProfile && lineProfile.userId) {
    try {
      const { data, error } = await supabaseClient
        .from('user_charts')
        .insert([newRecord])
        .select()
        .single();
      if (!error && data) {
        insertedRow = data;
      }
    } catch (e) {
      console.warn('Supabase 寫入失敗，存至本機:', e);
    }
  }

  savedCharts = savedCharts.filter(c => c.id !== 'default-sample');
  savedCharts.push(insertedRow);
  try { localStorage.setItem(LOCAL_CHARTS_KEY, JSON.stringify(savedCharts)); } catch (e) { console.warn('星盤暫存寫入失敗:', e); }

  renderChartSelectOptions();
  const newIdx = savedCharts.length - 1;
  document.getElementById('chartProfileSelect').value = newIdx;
  currentChart = savedCharts[newIdx];

  document.getElementById('newProfileName').value = '';
  if (enNameInput) enNameInput.value = '';
  toggleAddChartForm(false);
  setChartSyncLabel(lineProfile ? 'savedCloud' : 'savedLocal', savedCharts.length);

  showToast(L(`已建立「${name}」的星盤`, `Chart “${name}” created`));
  renderCurrentAstroView();
  renderLoveAndSynastry();
}

// 自製確認對話框（LINE 內建瀏覽器可能擋掉 window.confirm）
function appConfirm(title, message, okLabel) {
  return new Promise(resolve => {
    const modal = document.getElementById('confirmModal');
    const okBtn = document.getElementById('confirmOkBtn');
    const cancelBtn = document.getElementById('confirmCancelBtn');
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    okBtn.textContent = okLabel || '刪除';
    const finish = (result) => {
      modal.classList.add('hidden');
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      modal.onclick = null;
      resolve(result);
    };
    okBtn.onclick = () => finish(true);
    cancelBtn.onclick = () => finish(false);
    modal.onclick = (e) => { if (e.target === modal) finish(false); };
    modal.classList.remove('hidden');
  });
}

async function deleteCurrentChart() {
  if (!currentChart || currentChart.id === 'default-sample') return;
  const target = currentChart;
  const targetName = target.profile_name;

  const ok = await appConfirm(
    '刪除星盤',
    L(`確定要刪除「${targetName}」（${target.birth_date}）的星盤嗎？刪除後無法復原。`, `Delete the chart “${targetName}” (${target.birth_date})? This can’t be undone.`),
    '確定刪除'
  );
  if (!ok) return;

  if (supabaseClient && lineProfile && lineProfile.userId && !String(target.id).startsWith('local-')) {
    try {
      const { error } = await supabaseClient.from('user_charts').delete().eq('id', target.id);
      if (error) throw error;
    } catch (e) {
      console.error('刪除雲端星盤失敗:', e);
      showToast('刪除失敗，請檢查網路後再試');
      return;
    }
  }

  savedCharts = savedCharts.filter(c => c.id !== target.id);
  try { localStorage.setItem(LOCAL_CHARTS_KEY, JSON.stringify(savedCharts)); } catch (e) { console.warn('星盤暫存寫入失敗:', e); }
  showToast(L(`已刪除「${targetName}」`, `Deleted “${targetName}”`));
  await loadSavedCharts();
}

function setAstroSubMode(mode) {
  astroSubMode = mode;
  const isTransit = mode === 'transit';
  document.getElementById('sub-natal').classList.toggle('active', !isTransit);
  document.getElementById('sub-transit').classList.toggle('active', isTransit);
  document.getElementById('sub-transit').classList.toggle('transit-mode', isTransit);

  document.getElementById('transitControls').classList.toggle('hidden', !isTransit);
  document.getElementById('transitLegend').classList.toggle('hidden', !isTransit);
  document.getElementById('natalDetailSection').classList.toggle('hidden', isTransit);
  document.getElementById('transitDetailSection').classList.toggle('hidden', !isTransit);

  renderCurrentAstroView();
}

function setQuickTransitDate(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  document.getElementById('transitDateInput').value = `${yyyy}-${mm}-${dd}`;
  renderCurrentAstroView();
}

// =========================================================================
// 【星盤 SVG 繪製、12 宮位場域展開、流年推運與生命週期】
// =========================================================================
let lastAstroShareSummary = '';

function calcAspectBetween(lon1, lon2, maxOrb) {
  let diff = Math.abs(norm360(lon1) - norm360(lon2));
  if (diff > 180) diff = 360 - diff;
  const defs = [
    { angle: 0, name: L('合相 (0°)', 'Conjunction (0°)'), type: 'conjunction', vibe: L('能量高度融合與放大啟動', 'energies fusing and amplifying each other') },
    { angle: 60, name: L('六分相 (60°)', 'Sextile (60°)'), type: 'harmonious', vibe: L('順暢機會與資源協助', 'smooth opportunities and helpful resources') },
    { angle: 90, name: L('四分相 (90°)', 'Square (90°)'), type: 'challenging', vibe: L('突破張力與行動調整考驗', 'tension that pushes for a breakthrough and a change of approach') },
    { angle: 120, name: L('三分相 (120°)', 'Trine (120°)'), type: 'harmonious', vibe: L('天賦順流與和諧推展', 'natural talent flowing and things moving forward in harmony') },
    { angle: 180, name: L('對分相 (180°)', 'Opposition (180°)'), type: 'challenging', vibe: L('外部鏡照與關係平衡抉擇', 'a mirror from outside and choices about balance in relationships') }
  ];
  for (const a of defs) {
    const orb = Math.abs(diff - a.angle);
    if (orb <= maxOrb) {
      return { ...a, orb: orb.toFixed(1) };
    }
  }
  return null;
}

// =========================================================================
// 【v3.5：靈魂占星學上課手札 — 盤面自動解讀規則】
// 規則來源：2021–2022 靈魂占星學上課手札（只取通則）
// =========================================================================
const SIGN_MODALITY = {
  ARIES: 'cardinal', CANCER: 'cardinal', LIBRA: 'cardinal', CAPRICORN: 'cardinal',
  TAURUS: 'fixed', LEO: 'fixed', SCORPIO: 'fixed', AQUARIUS: 'fixed',
  GEMINI: 'mutable', VIRGO: 'mutable', SAGITTARIUS: 'mutable', PISCES: 'mutable'
};
const MODALITY_LABEL = { cardinal: '基本', fixed: '固定', mutable: '變動' };
const ELEMENT_LABEL = { fire: '火', earth: '土', air: '風', water: '水' };

// 現代守護星（找空宮的守護星）與古典守護星（定位星，不看天海冥）
const SIGN_RULER_MODERN = {
  ARIES: 'MARS', TAURUS: 'VENUS', GEMINI: 'MERCURY', CANCER: 'MOON', LEO: 'SUN', VIRGO: 'MERCURY',
  LIBRA: 'VENUS', SCORPIO: 'PLUTO', SAGITTARIUS: 'JUPITER', CAPRICORN: 'SATURN', AQUARIUS: 'URANUS', PISCES: 'NEPTUNE'
};
const SIGN_RULER_CLASSIC = { ...SIGN_RULER_MODERN, SCORPIO: 'MARS', AQUARIUS: 'SATURN', PISCES: 'JUPITER' };

// 廟旺落陷：廟 100、旺 80、落 50（守護星座對宮）、陷 30（旺的對宮）
const DIGNITY_TABLE = {
  SUN:     { dom: ['LEO'], exalt: ['ARIES'], det: ['AQUARIUS'], fall: ['LIBRA'] },
  MOON:    { dom: ['CANCER'], exalt: ['TAURUS'], det: ['CAPRICORN'], fall: ['SCORPIO'] },
  MERCURY: { dom: ['GEMINI', 'VIRGO'], exalt: ['VIRGO'], det: ['SAGITTARIUS', 'PISCES'], fall: ['PISCES'] },
  VENUS:   { dom: ['TAURUS', 'LIBRA'], exalt: ['PISCES'], det: ['ARIES', 'SCORPIO'], fall: ['VIRGO'] },
  MARS:    { dom: ['ARIES', 'SCORPIO'], exalt: ['CAPRICORN'], det: ['LIBRA', 'TAURUS'], fall: ['CANCER'] },
  JUPITER: { dom: ['SAGITTARIUS', 'PISCES'], exalt: ['CANCER'], det: ['GEMINI', 'VIRGO'], fall: ['CAPRICORN'] },
  SATURN:  { dom: ['CAPRICORN', 'AQUARIUS'], exalt: ['LIBRA'], det: ['CANCER', 'LEO'], fall: ['ARIES'] },
  URANUS:  { dom: ['AQUARIUS'], exalt: [], det: ['LEO'], fall: [] },
  NEPTUNE: { dom: ['PISCES'], exalt: [], det: ['VIRGO'], fall: [] },
  PLUTO:   { dom: ['SCORPIO'], exalt: [], det: ['TAURUS'], fall: [] }
};
const DIGNITY_LEVELS = {
  dom:   { label: '廟', score: 100 },
  exalt: { label: '旺', score: 80 },
  det:   { label: '落', score: 50 },
  fall:  { label: '陷', score: 30 }
};
// 手札裡的說明
const DIGNITY_NOTES = {
  SUN:     { dom: '霸氣做自己', exalt: '能夠展現太陽', det: '不會那麼自我霸氣', fall: '容易以對方意見為意見' },
  MOON:    { dom: '回到自己守護的星座，情感自在', exalt: '情緒穩定', det: '情緒容易抽離、不知道情緒在哪', fall: '靈魂想經歷最困難的課題，需要滋養自己的內在' },
  VENUS:   { dom: '愛錢／愛漂亮，懂得享受', exalt: '美的最高境界是藝術，愛的最高境界是慈悲大愛', det: '比較沒耐性、不夠細緻', fall: '對愛與美要求多，需要放鬆' },
  MARS:    { dom: '有運動員的潛質，行動力強', exalt: '欲望和野心很強', det: '行動力容易猶豫或拖延', fall: '行動受情緒牽動' },
  JUPITER: { dom: '幸運加倍', exalt: '特別有貴人；滋養別人，被幫助的人會回來幫他', det: '比較難呈現宗教哲學的高度', fall: '在事業上有遠見，木星會緩和魔羯的小氣' },
  SATURN:  { dom: '責任與結構回到家', exalt: '懂得衡量責任', det: '感覺多，較難忍耐壓力', fall: '容易自我優越、不顧責任' },
  MERCURY: { dom: '思考與表達靈活', exalt: '思考精準', det: '想法較發散，需要聚焦', fall: '理性與直覺容易混在一起' }
};

function getDignity(planetKey, signKey) {
  const t = DIGNITY_TABLE[planetKey];
  if (!t) return null;
  for (const lv of ['dom', 'exalt', 'det', 'fall']) {
    if ((t[lv] || []).includes(signKey)) {
      return { level: lv, ...DIGNITY_LEVELS[lv], note: (DIGNITY_NOTES[planetKey] || {})[lv] || '' };
    }
  }
  return { level: 'peregrine', label: L('平', 'Peregrine'), score: null, note: '' };
}

// 手札的相位容許度：合 ±9、六合 ±4、四分 ±7、三合 ±8、對分 ±8；150° 取 ±2
const NOTES_ASPECTS = [
  { angle: 0,   orb: 9, name: '合相 (0°)',   type: 'conjunction' },
  { angle: 60,  orb: 4, name: '六合 (60°)',  type: 'harmonious' },
  { angle: 90,  orb: 7, name: '四分 (90°)',  type: 'challenging' },
  { angle: 120, orb: 8, name: '三合 (120°)', type: 'harmonious' },
  { angle: 150, orb: 2, name: '150°',        type: 'challenging' },
  { angle: 180, orb: 8, name: '對分 (180°)', type: 'challenging' }
];

function notesAspect(lon1, lon2, orbScale) {
  let diff = Math.abs(norm360(lon1) - norm360(lon2));
  if (diff > 180) diff = 360 - diff;
  const scale = orbScale || 1;
  for (const a of NOTES_ASPECTS) {
    const orb = Math.abs(diff - a.angle);
    if (orb <= a.orb * scale) return { ...a, orbVal: orb };
  }
  return null;
}

const PLANET_NAME = {
  SUN: '日', MOON: '月', MERCURY: '水', VENUS: '金', MARS: '火',
  JUPITER: '木', SATURN: '土', URANUS: '天', NEPTUNE: '海', PLUTO: '冥'
};

// ---------------------------------------------------------------- 格局偵測
function detectAspectPatterns(planets) {
  const ps = planets.slice(0, 10);
  const n = ps.length;
  const A = [];
  for (let i = 0; i < n; i++) {
    A[i] = [];
    for (let j = 0; j < n; j++) A[i][j] = i === j ? null : notesAspect(ps[i].lon, ps[j].lon);
  }
  const is = (i, j, angle) => A[i][j] && A[i][j].angle === angle;
  const nm = (idx) => idx.map(i => PLANET_NAME[ps[i].key]).join(LANG === 'en' ? '–' : '');
  const found = [];
  const seen = new Set();
  const add = (type, idx, extra) => {
    const key = type + ':' + [...idx].sort((a, b) => a - b).join(',');
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ type, idx, ...extra });
  };

  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) {
    if (is(a, b, 120) && is(b, c, 120) && is(a, c, 120)) {
      add('grandTrine', [a, b, c], { element: ps[a].sign.element });
    }
    const tri = [[a, b, c], [a, c, b], [b, c, a]];
    for (const [x, y, apex] of tri) {
      if (is(x, y, 180) && is(apex, x, 90) && is(apex, y, 90)) add('tSquare', [x, y, apex], { apex });
      if (is(x, y, 60) && is(apex, x, 150) && is(apex, y, 150)) add('yod', [x, y, apex], { apex });
    }
  }
  // 四點格局：兩組對分
  const opps = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (is(a, b, 180)) opps.push([a, b]);
  for (let i = 0; i < opps.length; i++) for (let j = i + 1; j < opps.length; j++) {
    const [a, c] = opps[i], [b, d] = opps[j];
    if (new Set([a, b, c, d]).size < 4) continue;
    if (is(a, b, 90) && is(b, c, 90) && is(c, d, 90) && is(d, a, 90)) {
      add('grandCross', [a, b, c, d], { modality: SIGN_MODALITY[ps[a].sign.key] });
    } else {
      const soft = (x, y) => is(x, y, 60) || is(x, y, 120);
      if (soft(a, b) && soft(b, c) && soft(c, d) && soft(d, a)) add('mysticRect', [a, b, c, d], {});
    }
  }
  // 風箏：大三角 + 一顆星與其中一角對分、與另兩角六合
  found.filter(f => f.type === 'grandTrine').forEach(gt => {
    for (let k = 0; k < n; k++) {
      if (gt.idx.includes(k)) continue;
      for (const t of gt.idx) {
        const others = gt.idx.filter(x => x !== t);
        if (is(k, t, 180) && others.every(o => is(k, o, 60))) add('kite', [...gt.idx, k], { axis: [t, k] });
      }
    }
  });

  // 大格局已包含的小格局不重複列出（大十字內的 T 三角、風箏內的大三角與神秘四角）
  const subset = (small, big) => small.every(i => big.includes(i));
  const bigOnes = found.filter(f => f.type === 'grandCross' || f.type === 'kite');
  const filtered = found.filter(f => {
    if (f.type === 'tSquare') return !bigOnes.some(b => b.type === 'grandCross' && subset(f.idx, b.idx));
    if (f.type === 'grandTrine' || f.type === 'mysticRect') return !bigOnes.some(b => b.type === 'kite' && subset(f.idx, b.idx));
    return true;
  });
  return filtered.map(f => ({ ...f, names: nm(f.idx), apexName: f.apex !== undefined ? ps[f.apex].name : '' }));
}

const PATTERN_TEXT = {
  grandTrine: (f) => L(`大三角（${f.names}，${ELEMENT_LABEL[f.element] || ''}象）：真的有修行，等同 3 個木星，水到渠成。${f.element === 'water' ? '水象大三角很能發揮情感。' : f.element === 'fire' ? '火象大三角有直覺創造與活力。' : ''}`,
    `Grand Trine (${f.names}, ${ELEMENT_LABEL[f.element] || ''}): real inner work, worth three Jupiters; things fall into place.${f.element === 'water' ? ' A water Grand Trine expresses feelings very well.' : f.element === 'fire' ? ' A fire Grand Trine brings intuitive creativity and vitality.' : ''}`),
  tSquare: (f) => L(`T 三角（${f.names}，頂點：${f.apexName}）：大器晚成。解法是先找頂點${f.apexName}的輔助相位；沒有輔助線就往頂點的對面發展。`,
    `T-Square (${f.names}, apex: ${f.apexName}): a late bloomer. The way through is to find supportive aspects to the apex ${f.apexName}; without them, grow towards the point opposite the apex.`),
  grandCross: (f) => L(`${MODALITY_LABEL[f.modality] || ''}大十字（${f.names}）：${f.modality === 'cardinal' ? '開創性強，一直想滾動做點什麼。' : f.modality === 'fixed' ? '看起來很穩，其實能量很固著，需要鬆動。' : '很忙、很浮動，需要找到重心。'}相較神秘四角，大十字比較辛苦。`,
    `${MODALITY_LABEL[f.modality] || ''} Grand Cross (${f.names}): ${f.modality === 'cardinal' ? 'very enterprising, always wanting to get something rolling.' : f.modality === 'fixed' ? 'looks steady, but the energy is stuck and needs loosening.' : 'very busy and unsettled; you need to find your centre.'} Compared with a Mystic Rectangle, a Grand Cross is harder going.`),
  mysticRect: (f) => L(`神秘四角（${f.names}）：四個頂點形成一個氣場，會互相牽制也會解套；由好角度組成，比較不會傷害自己。`,
    `Mystic Rectangle (${f.names}): the four corners form one field that both holds itself in check and releases itself; built from easy angles, it is less likely to hurt you.`),
  kite: (f) => L(`風箏（${f.names}）：大三角加上一條對分軸，關鍵是把箏尾的能量往箏頭發展，讓天賦有具體的出口。`,
    `Kite (${f.names}): a Grand Trine plus an opposition axis. The key is to move energy from the tail towards the head so your talent has a concrete outlet.`),
  yod: (f) => L(`上帝之指（${f.names}，指頭：${f.apexName}）：兩條 150° 包夾，指頭是此生要完成的地方，也隱藏著失衡；要找輔助線解套，或用時間讓它慢慢發酵。`,
    `Yod, the Finger of God (${f.names}, apex: ${f.apexName}): held between two 150° aspects, the apex is what you are here to complete in this life and also hides an imbalance. Look for supportive aspects, or give it time to mature.`)
};

// ---------------------------------------------------------------- 文字庫
const HOUSE_PEOPLE_NOTES = {
  1: '1 宮人：自我意識強、自帶魅力；婚戀要年紀大一點。',
  2: '2 宮人：重視自我價值與錢財，賺錢與守財能力強。',
  3: '3 宮人：學習、溝通、媒體與教學是人生重心。',
  4: '4 宮人：以家庭為重，家、店面或內在的根是人生核心。',
  5: '5 宮人：創造、表達、戀愛與子女是人生重心。',
  6: '6 宮人：工作與健康是人生重心，擅長服務與實作。',
  7: '7 宮人：注重伴侶與合作，一對一關係非常重要。',
  8: '8 宮人：戀情與合作容易和金錢、權力糾葛；適合研究深層議題。',
  9: '9 宮人：高等教育、遠行、國外與信仰是人生重心。',
  10: '10 宮人：事業與外在舞台很強，適合當老闆，也比較愛面子。',
  11: '11 宮人：社群與朋友是重心，容易愛上好朋友。',
  12: '12 宮人：前世業力較重，容易犧牲、隱藏自己；適合幕後、修行與療癒。'
};
const EMPTY_HOUSE_NOTES = {
  2: '財帛宮空宮：錢財不是重心，看守護星落在哪一宮就是錢的來源。',
  5: '5 宮空宮：戀愛與玩樂看宮頭守護星飛到哪裡。',
  7: '7 宮空宮：比較晚婚（36 或 40 歲後），或比較不在意婚姻，重心不在這裡。',
  10: '10 宮空宮：比較不會想要被別人看見；事業看守護星飛到哪裡。'
};
const ASC_HEALTH_NOTES = {
  ARIES: '頭部是生來的載具；工作細膩緊張時，腸道容易打結。需要效率和速度。',
  TAURUS: '要活出自己的價值，否則喉嚨、甲狀腺容易出問題；合作關係失衡會影響腎臟、皮膚。',
  GEMINI: '工作偏高難度、秘密，壓力大時私密處容易發炎。',
  CANCER: '跟情緒、安全感有關；工作失衡時影響上消化道、胃。',
  LEO: '做事心裡要開心；容易過勞、不願下班，30 歲後狀況較多。',
  VIRGO: '注重細節、要求完美，緊張會影響大腸；注意呼吸與循環。',
  LIBRA: '求平衡和諧；沒有目標、感覺失衡時容易生病（淋巴、腳）。',
  SCORPIO: '拚命三郎，富貴險中求；注意頭部、眼睛、血液與肌肉系統。',
  SAGITTARIUS: '容易不好意思說出自己的價值，注意喉嚨、甲狀腺。',
  CAPRICORN: '工作狂，注意牙齒、骨骼、膝蓋，以及肩膀、雙臂。',
  AQUARIUS: '工作常遇到情緒相關的人事物，情緒要說出來才不會傷身（胃、胸部）。',
  PISCES: '平常軟爛、工作起來就有活力；注意血液循環與心臟。'
};
const VENUS_HOUSE_NOTES = {
  1: '金 1 宮：自帶桃花。', 2: '金 2 宮：財星，懂得用美感變現。', 5: '金 5 宮：戀愛與創作很強。',
  6: '金 6 宮：容易有職場戀情（要分辨是工作人緣還是私人桃花）。', 7: '金 7 宮：伴侶緣佳，重視關係。',
  8: '金 8 宮：性魅力強，容易吸引別人投資。', 10: '金 10 宮：桃花變成事業人脈（嫁給事業）。',
  12: '金 12 宮：容易暗戀，或有不公開的戀情。'
};
const MARS_HOUSE_NOTES = {
  1: '火 1 宮：性感有魅力，但精力常被轉移去做別的事。', 4: '火 4 宮：精力用在家庭，家裡活動多。',
  6: '火 6 宮：工作上很拚，累積的怒氣要找出口。', 8: '火 8 宮：慾望強，也很會爭取資源。',
  12: '火 12 宮：很多活動在檯面下進行。'
};

// ---------------------------------------------------------------- 主分析
function analyzeChartByNotes(natal) {
  const ps = natal.planets.slice(0, 10); // 日～冥
  const byHouse = {};
  ps.forEach(p => { (byHouse[p.house] = byHouse[p.house] || []).push(p); });
  const nameList = (arr) => arr.map(p => p.name).join(L('、', ', '));
  const sections = [];

  // 1. 盤面結構
  const structure = [];
  const strong = Object.entries(byHouse).filter(([, arr]) => arr.length >= 3).map(([h, arr]) => [Number(h), arr]);
  strong.forEach(([h, arr]) => structure.push(L(`第 ${h} 宮有 ${arr.length} 顆星（${nameList(arr)}）→ 宮位逆轉人生，${HOUSE_PEOPLE_NOTES[h]}`,
    `${arr.length} planets in house ${h} (${nameList(arr)}) → this house turns your life around. ${HOUSE_PEOPLE_NOTES[h]}`)));

  const emptyHouses = [];
  for (let h = 1; h <= 12; h++) if (!byHouse[h]) emptyHouses.push(h);
  if (emptyHouses.length) {
    const details = emptyHouses.map(h => {
      const sign = ZODIAC_SIGNS[Math.floor(norm360(natal.cusps[h - 1]) / 30)];
      const ruler = natal.planets.find(p => p.key === SIGN_RULER_MODERN[sign.key]);
      return { h, sign, ruler };
    });
    structure.push(L(`空宮：${details.map(d => `${d.h} 宮（${d.sign.name}，守護星${d.ruler ? d.ruler.name + '落第 ' + d.ruler.house + ' 宮' : ''}）`).join('、')}。空宮由外圍主導，看宮頭守護星飛去哪一宮。`,
      `Empty houses: ${details.map(d => `house ${d.h} (${d.sign.name}${d.ruler ? `, ruler ${d.ruler.name} in house ${d.ruler.house}` : ''})`).join('; ')}. An empty house is run from outside: see which house its cusp ruler flies to.`));
    details.filter(d => EMPTY_HOUSE_NOTES[d.h]).forEach(d => structure.push(EMPTY_HOUSE_NOTES[d.h]));
  }

  const angles = [
    { name: L('上升點', 'the Ascendant'), lon: natal.asc.lon, pair: L('12／1 宮', 'houses 12 and 1') },
    { name: L('天底', 'the IC'), lon: natal.cusps[3], pair: L('3／4 宮', 'houses 3 and 4') },
    { name: L('下降點', 'the Descendant'), lon: norm360(natal.asc.lon + 180), pair: L('6／7 宮', 'houses 6 and 7') },
    { name: L('天頂', 'the Midheaven'), lon: natal.mc.lon, pair: L('9／10 宮', 'houses 9 and 10') }
  ];
  ps.forEach(p => angles.forEach(a => {
    let d = Math.abs(norm360(p.lon) - norm360(a.lon)); if (d > 180) d = 360 - d;
    if (d <= 4) structure.push(L(`${p.name}落在${a.name}附近（${d.toFixed(1)}°）→ 始線 ±4° 內，${a.pair}要一起看。`,
      `${p.name} is near ${a.name} (${d.toFixed(1)}°) → within ±4° of the angle, so read ${a.pair} together.`));
  }));

  const aspectCount = ps.map((p, i) => ({ p, count: ps.filter((q, j) => j !== i && notesAspect(p.lon, q.lon)).length }));
  const maxCount = Math.max(...aspectCount.map(x => x.count));
  const rulers = aspectCount.filter(x => x.count === maxCount && maxCount > 0).map(x => x.p.name);
  if (rulers.length) structure.push(L(`相位最多的星：${rulers.join('、')}（${maxCount} 個相位）→ 課題最多，也是盤上真正的主宰。`,
    `Most-aspected planet: ${rulers.join(', ')} (${maxCount} aspects) → carries the most lessons and is the true ruler of the chart.`));
  const lonely = aspectCount.filter(x => x.count === 0).map(x => x.p.name);
  if (lonely.length) structure.push(L(`孤星：${lonely.join('、')}沒有主要相位 → 能量較不彰顯，需要刻意去啟動。`,
    `Unaspected planet: ${lonely.join(', ')} has no major aspects → its energy shows less and needs to be switched on deliberately.`));

  const sun = ps[0];
  ps.slice(1, 5).forEach(p => {
    let d = Math.abs(norm360(p.lon) - norm360(sun.lon)); if (d > 180) d = 360 - d;
    if (d <= 8) structure.push(L(`日${PLANET_NAME[p.key]}合相（${d.toFixed(1)}°）→ 太陽會灼傷${p.name}，被蓋住的星不容易顯現。`,
      `Sun conjunct ${p.name} (${d.toFixed(1)}°) → the Sun burns (combusts) ${p.name}; a covered planet has trouble showing itself.`));
  });

  const east = ps.filter(p => [10, 11, 12, 1, 2, 3].includes(p.house)).length;
  const upper = ps.filter(p => p.house >= 7).length;
  if (east >= 7) structure.push(L(`行星多在左半邊（${east}/10）→ 自我導向。`, `Most planets on the left (eastern) half (${east}/10) → self-directed.`));
  if (east <= 3) structure.push(L(`行星多在右半邊（${10 - east}/10）→ 他人導向。`, `Most planets on the right (western) half (${10 - east}/10) → oriented towards others.`));
  if (upper >= 7) structure.push(L(`行星多在上半部（${upper}/10）→ 外在導向。`, `Most planets in the upper half (${upper}/10) → outwardly oriented.`));
  if (upper <= 3) structure.push(L(`行星多在下半部（${10 - upper}/10）→ 內在導向。`, `Most planets in the lower half (${10 - upper}/10) → inwardly oriented.`));

  const elem = { fire: 0, earth: 0, air: 0, water: 0 };
  const mod = { cardinal: 0, fixed: 0, mutable: 0 };
  ps.forEach(p => { elem[p.sign.element]++; mod[SIGN_MODALITY[p.sign.key]]++; });
  structure.push(L(`四元素：火 ${elem.fire}、土 ${elem.earth}、風 ${elem.air}、水 ${elem.water}；三特質：基本 ${mod.cardinal}、固定 ${mod.fixed}、變動 ${mod.mutable}。`,
    `Elements: fire ${elem.fire}, earth ${elem.earth}, air ${elem.air}, water ${elem.water}. Modalities: cardinal ${mod.cardinal}, fixed ${mod.fixed}, mutable ${mod.mutable}.`));
  const topMod = Object.entries(mod).sort((a, b) => b[1] - a[1])[0][0];
  structure.push(LANG === 'en'
    ? { cardinal: 'Mostly cardinal signs → highly creative, suited to starting a business.', fixed: 'Mostly fixed signs → steady, suited to management.', mutable: 'Mostly mutable signs → loves learning, suited to sales.' }[topMod]
    : { cardinal: '基本星座多 → 創造力強，適合創業。', fixed: '固定星座多 → 穩定，適合管理。', mutable: '變動星座多 → 喜歡學習，適合業務。' }[topMod]);
  if (elem.earth === 0) {
    const earthHouses = [2, 6, 10].filter(h => byHouse[h]);
    structure.push(L(`十大行星沒有土象 → 看 2、6、10 宮${earthHouses.length ? `（第 ${earthHouses.join('、')} 宮有星，仍有務實面）` : '（也都是空宮，看守護星）'}。`,
      `No planets in earth signs → look at houses 2, 6 and 10${earthHouses.length ? ` (house ${earthHouses.join(', ')} has planets, so there is still a practical side)` : ' (all empty too, so look at their rulers)'}.`));
  }
  sections.push({ icon: '🧭', title: L('盤面結構', 'Chart structure'), lines: structure });

  // 2. 廟旺落陷
  const dignityLines = ps.slice(0, 7).map(p => {
    const d = getDignity(p.key, p.sign.key);
    if (!d || d.level === 'peregrine') return null;
    return L(`${p.name}${p.sign.name.replace('座', '')}：${d.label}（${d.score} 分）${d.note ? '，' + d.note : ''}`,
      `${p.name} in ${p.sign.name}: ${d.label} (${d.score} points)${d.note ? ', ' + d.note : ''}`);
  }).filter(Boolean);
  const moon = ps[1], venus = ps[3];
  if (moon.sign.key === 'SCORPIO') dignityLines.push(L('月天蠍是手札中最難的課題：需要好好滋養自己的內在。', 'Moon in Scorpio is the hardest lesson in the class notes: you need to nourish your inner self well.'));
  if (venus.sign.key === 'SCORPIO') dignityLines.push(L('金天蠍是第二難的課題：愛恨分明，需要學習放下佔有。', 'Venus in Scorpio is the second-hardest lesson: love and hate run strong; learn to let go of possessiveness.'));
  if (!dignityLines.length) dignityLines.push(L('日到土七顆行星都不在廟旺落陷的位置，能量表現平均。', 'None of the seven planets from the Sun to Saturn is in domicile, exaltation, detriment or fall, so the energy is evenly expressed.'));

  // 定位星（古典守護星，不看天海冥）
  const classic = ps.slice(0, 7);
  const finalOf = (start) => {
    const visited = [];
    let cur = start;
    while (!visited.includes(cur.key)) {
      visited.push(cur.key);
      const rulerKey = SIGN_RULER_CLASSIC[cur.sign.key];
      if (rulerKey === cur.key) return cur.key;
      cur = classic.find(p => p.key === rulerKey);
    }
    return null;
  };
  const finals = new Set(classic.map(finalOf));
  if (finals.size === 1 && !finals.has(null)) {
    const fk = [...finals][0];
    const fp = classic.find(p => p.key === fk);
    dignityLines.push(L(`最終定位星：${fp.name}（落${fp.sign.name}第 ${fp.house} 宮）→ 七顆古典行星最後都歸到${fp.name}，是生命的焦點。`,
      `Final dispositor: ${fp.name} (in ${fp.sign.name}, house ${fp.house}) → all seven classical planets lead back to ${fp.name}, the focus of your life.`));
  }
  sections.push({ icon: '🏛️', title: L('廟旺落陷與定位星', 'Dignities and dispositor'), lines: dignityLines });

  // 3. 格局
  const patterns = detectAspectPatterns(natal.planets);
  const order = ['grandTrine', 'kite', 'tSquare', 'grandCross', 'mysticRect', 'yod'];
  patterns.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  const patternLines = patterns.slice(0, 6).map(f => PATTERN_TEXT[f.type](f));
  if (!patternLines.length) patternLines.push(L('沒有偵測到大三角、T 三角、大十字、上帝之指等主要格局，能量比較分散，可以從相位最多的星找重點。', 'No major patterns such as a Grand Trine, T-Square, Grand Cross or Yod were found. The energy is more spread out; start from the most-aspected planet.'));
  sections.push({ icon: '🔺', title: L('格局', 'Aspect patterns'), lines: patternLines });

  // 4. 工作金錢
  const money = [];
  const wealthHits = ps.filter(p => ['VENUS', 'JUPITER', 'PLUTO'].includes(p.key) && [2, 8].includes(p.house));
  if (wealthHits.length) {
    const hardOnWealth = wealthHits.some(w => ps.some(q => q.key !== w.key && (() => { const a = notesAspect(w.lon, q.lon); return a && [90, 180].includes(a.angle); })()));
    money.push(L(`${wealthHits.map(p => `${p.name}落${p.house}宮`).join('、')} → 2、8 宮有金木冥，叫做「錢財保證班」${hardOnWealth ? '，但有剋相，要留意錢財的波動' : ''}。金的格局數百到千萬，木千萬到億，冥億以上。`,
      `${wealthHits.map(p => `${p.name} in house ${p.house}`).join(', ')} → Venus, Jupiter or Pluto in houses 2 or 8 is the “guaranteed money” pattern${hardOnWealth ? ', but with hard aspects, so watch for swings in income' : ''}. Venus points to millions, Jupiter to tens of millions or more, Pluto to hundreds of millions.`));
  }
  if (ps.some(p => ['VENUS', 'JUPITER', 'PLUTO'].includes(p.key) && p.house === 2)) money.push(L('2 宮有金木冥：不會安於只領薪水，會想要創業。', 'Venus, Jupiter or Pluto in house 2: you won’t settle for just a salary and will want your own business.'));
  const ura = ps.find(p => p.key === 'URANUS');
  if ([1, 2, 6, 10].includes(ura.house)) money.push(L(`天王星落 ${ura.house} 宮 → 適合斜槓、兼職或自由財。`, `Uranus in house ${ura.house} → suited to side hustles, part-time work or freelance income.`));
  if (byHouse[10]) money.push(L(`10 宮有星（${nameList(byHouse[10])}）→ 做老闆的通常 10 宮有星；10 宮強也比較愛面子。`, `Planets in house 10 (${nameList(byHouse[10])}) → bosses usually have planets here; a strong 10th also cares about face.`));
  const risky8 = (byHouse[8] || []).filter(p => ['MERCURY', 'URANUS', 'NEPTUNE'].includes(p.key));
  if (risky8.length) money.push(L(`${nameList(risky8)}落 8 宮 → 手札提醒不要跟人合夥，也不要做投資理財。`, `${nameList(risky8)} in house 8 → the class notes advise against business partnerships and investing.`));
  if (byHouse[9]) money.push(L('9 宮有星 → 適合高等教育、國外或出版相關的發展。', 'Planets in house 9 → suited to higher education, working abroad or publishing.'));
  const inner = ps.slice(0, 5);
  const innerStrong = inner.filter(p => [1, 2, 6, 10].includes(p.house));
  if (innerStrong.length) money.push(L(`內行星落在工作宮位（${innerStrong.map(p => `${p.name}${p.house}宮`).join('、')}）→ 這些能量會優先在工作上展現。`,
    `Personal planets in work houses (${innerStrong.map(p => `${p.name} in ${p.house}`).join(', ')}) → these energies show up first at work.`));
  if (!money.length) money.push(L('工作宮位（1、2、6、10）沒有特別的星群，先從日月水金火的落點找擅長的領域，40 歲後再看外行星。', 'No notable planet groups in the work houses (1, 2, 6, 10). Find your strengths from where the Sun, Moon, Mercury, Venus and Mars fall; look at the outer planets after 40.'));
  sections.push({ icon: '💼', title: L('工作與金錢', 'Work and money'), lines: money });

  // 5. 戀愛婚姻
  const love = [];
  if (VENUS_HOUSE_NOTES[venus.house]) love.push(VENUS_HOUSE_NOTES[venus.house]);
  const saturn = ps[6];
  const cusp7Sign = ZODIAC_SIGNS[Math.floor(norm360(natal.cusps[6]) / 30)];
  if ([5, 7].includes(saturn.house) || cusp7Sign.key === 'CAPRICORN') {
    love.push(L(`${[5, 7].includes(saturn.house) ? `土 ${saturn.house} 宮` : '7 宮宮頭魔羯'} → 婚姻帶著責任與磨練，建議晚婚。`,
      `${[5, 7].includes(saturn.house) ? `Saturn in house ${saturn.house}` : 'Capricorn on the 7th-house cusp'} → marriage brings responsibility and tests; marrying later is advised.`));
  }
  const twelveLove = (byHouse[12] || []).filter(p => ['VENUS', 'MARS'].includes(p.key));
  if (twelveLove.length && venus.house !== 12) love.push(L(`${nameList(twelveLove)}落 12 宮 → 容易有不公開的戀情。`, `${nameList(twelveLove)} in house 12 → prone to relationships kept private.`));
  const ura7 = ps.find(p => p.key === 'URANUS');
  if (ura7.house === 7) love.push(L('天 7 宮 → 關係需要很多自由與空間。', 'Uranus in house 7 → relationships need lots of freedom and space.'));
  if (moon.sign.element === 'water') love.push(L('月亮水象 → 容易遇到心靈契合的感覺。', 'Moon in a water sign → you easily find a sense of soul connection.'));
  const venusAspects = ps.filter(q => ['SATURN', 'URANUS', 'NEPTUNE', 'PLUTO'].includes(q.key))
    .map(q => ({ q, a: notesAspect(venus.lon, q.lon) }))
    .filter(x => x.a && [0, 90, 180].includes(x.a.angle));
  if (venusAspects.length) love.push(L(`金${venusAspects.map(x => PLANET_NAME[x.q.key]).join('、金')}有 0°／90°／180° → 感情帶有業力，是來修行的課題。`,
    `Venus makes a 0°/90°/180° aspect to ${venusAspects.map(x => PLANET_NAME[x.q.key]).join(', ')} → love carries karma; it is a lesson you came to work through.`));
  love.push(L('只談戀愛看金、火、5 宮；要結婚則日、月、4 宮、10 宮都要看。更多星際戀人分析請到「💞 戀愛合盤」。', 'For dating, look at Venus, Mars and house 5; for marriage, look at the Sun, Moon and houses 4 and 10 as well. For more on your star lover type, go to “💞 Synastry”.'));
  sections.push({ icon: '💞', title: L('戀愛與婚姻', 'Love and marriage'), lines: love });

  // 6. 健康
  const health = [];
  const cusp6Sign = ZODIAC_SIGNS[Math.floor(norm360(natal.cusps[5]) / 30)];
  health.push(L(`上升${natal.asc.sign.name}、6 宮宮頭${cusp6Sign.name}：${ASC_HEALTH_NOTES[natal.asc.sign.key]}`,
    `${natal.asc.sign.name} rising, ${cusp6Sign.name} on the 6th-house cusp: ${ASC_HEALTH_NOTES[natal.asc.sign.key]}`));
  const mars = ps[4];
  health.push(L(`火星落第 ${mars.house} 宮 → 本命火星所在的地方容易發炎，也是精力最多的地方，記得找到發洩的出口。`,
    `Mars in house ${mars.house} → where natal Mars sits is prone to inflammation and is also where you have the most energy; make sure it has an outlet.`));
  if (MARS_HOUSE_NOTES[mars.house]) health.push(MARS_HOUSE_NOTES[mars.house]);
  const q150 = [];
  for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) {
    const a = notesAspect(ps[i].lon, ps[j].lon);
    if (a && a.angle === 150) q150.push(LANG === 'en' ? `${PLANET_NAME[ps[i].key]}–${PLANET_NAME[ps[j].key]}` : `${PLANET_NAME[ps[i].key]}${PLANET_NAME[ps[j].key]}`);
  }
  if (q150.length) health.push(L(`150° 相位：${q150.join('、')} → 慢慢磨損，長期累積可能影響健康，需要定期調整。`, `150° aspects: ${q150.join(', ')} → slow wear and tear; built up over time it may affect health, so adjust regularly.`));
  health.push(L('健康以 1、6 宮為主，日、月輔助：火是發炎，土是慢性病，海是過敏或上癮。本內容僅供自我覺察，身體不適請就醫。', 'Health is read mainly from houses 1 and 6, with the Sun and Moon in support: Mars is inflammation, Saturn chronic illness, Neptune allergies or addiction. This is for self-awareness only; please see a doctor if you feel unwell.'));
  sections.push({ icon: '🩺', title: L('健康', 'Health'), lines: health });

  return { sections, patterns };
}

function renderNotesInsights(natal) {
  const el = document.getElementById('natalNotesInsights');
  if (!el) return null;
  let result;
  try {
    result = analyzeChartByNotes(natal);
  } catch (e) {
    console.error('手札解讀失敗:', e);
    el.innerHTML = '';
    return null;
  }
  el.innerHTML = result.sections.map((s, i) => `
    <div class="wiki-card ${i === 0 ? 'open' : ''}">
      <div class="wiki-card-header" onclick="this.parentElement.classList.toggle('open')">
        <div><div class="wiki-card-title">${s.icon} ${s.title}</div></div>
        <div class="wiki-card-arrow">▼</div>
      </div>
      <div class="wiki-card-body">
        <ul class="wiki-ul" style="margin-top:10px;">${s.lines.map(l => `<li style="margin-bottom:4px;">${l}</li>`).join('')}</ul>
      </div>
    </div>
  `).join('');
  return result;
}

// ---------------------------------------------------------------- 流年手札補充
const TRANSIT_ORB_BY_PLANET = { JUPITER: 2, SATURN: 2, URANUS: 4, NEPTUNE: 4, PLUTO: 4 };

function transitAspectNote(tpKey, npKey, angle) {
  const hard = [0, 90, 180].includes(angle);
  const soft = [60, 120].includes(angle);
  if (angle === 150) {
    return ['URANUS', 'NEPTUNE', 'PLUTO'].includes(tpKey)
      ? L('手札：流年天海冥的 150° 比較危險，會慢慢磨損，留意身心健康。', 'Notes: a 150° from transiting Uranus, Neptune or Pluto is riskier; it wears you down slowly, so look after body and mind.')
      : L('手札：150° 是慢慢磨損；流木的 150° 還好。', 'Notes: 150° is slow wear and tear; from transiting Jupiter it is fairly mild.');
  }
  if (tpKey === 'PLUTO' && npKey === 'JUPITER' && angle === 0) return L('手札：流冥合相本命木，是流冥唯一相對好的合相。', 'Notes: transiting Pluto conjunct natal Jupiter is the only relatively good Pluto conjunction.');
  if (tpKey === 'SATURN' && npKey === 'NEPTUNE' && hard) return L('手札：流土與本命海的 0°／90°／180° 最需要留意，情緒容易低落、走不出來；多找人聊聊、維持規律作息。', 'Notes: transiting Saturn at 0°/90°/180° to natal Neptune needs the most care; moods sink easily and are hard to shake. Talk to people and keep a regular routine.');
  if (['URANUS', 'NEPTUNE', 'PLUTO'].includes(tpKey) && angle === 0) return L('手札：三王星的合相比較像課題；從內在成長來看，則是很好的轉化時機。', 'Notes: conjunctions from Uranus, Neptune or Pluto feel more like lessons; for inner growth they are a very good time to transform.');
  if (tpKey === 'JUPITER') return soft ? L('手札：流木好相位會擴張、帶來好運。', 'Notes: easy aspects from transiting Jupiter expand things and bring luck.') : L('手札：流木的硬相位也會有成果，只是要拖延或花費較多。', 'Notes: hard aspects from transiting Jupiter still bring results, just with delays or extra cost.');
  if (tpKey === 'SATURN') return soft ? L('手札：流土好相位是責任、抗壓，經過時間得到成熟，大器晚成。', 'Notes: easy aspects from transiting Saturn mean responsibility and resilience; maturity comes with time, a late bloomer.') : L('手札：流土硬相位是壓力、限制、收縮，影響至少半年；月、金被剋時容易不想社交、花錢。', 'Notes: hard aspects from transiting Saturn bring pressure, limits and contraction for at least six months; when the Moon or Venus is hit you may not feel like socialising or spending.');
  if (tpKey === 'URANUS') return soft ? L('手札：流天好相位帶來創新改革。', 'Notes: easy aspects from transiting Uranus bring innovation and reform.') : L('手札：流天硬相位是叛逆、分裂、切割，接受改變會比較輕鬆。', 'Notes: hard aspects from transiting Uranus bring rebellion, splits and cutting ties; accepting change makes it easier.');
  if (tpKey === 'NEPTUNE') return soft ? L('手札：流海只有 60°／120° 是好的，夢想、想像力與藝術可以發揮。', 'Notes: only the 60°/120° from transiting Neptune are good; dreams, imagination and art can flourish.') : L('手札：流海硬相位容易迷茫、委屈、逃避，保持清醒、留意上癮傾向。', 'Notes: hard aspects from transiting Neptune bring confusion, feeling wronged and escapism; stay clear-headed and watch for addictive tendencies.');
  if (tpKey === 'PLUTO') return soft ? L('手札：流冥好相位帶來專業、掌權與蛻變的力量。', 'Notes: easy aspects from transiting Pluto bring expertise, power and the strength to transform.') : L('手札：流冥硬相位是毀滅重生的課題，需要輔助線或修行把危機變轉機。', 'Notes: hard aspects from transiting Pluto are a lesson of death and rebirth; supportive aspects or inner practice help turn crisis into opportunity.');
  return '';
}

const TRANSIT_HOUSE_NOTES = {
  JUPITER: {
    1: '流木進 1 宮：自己擴大了，適合開創，好的運勢會帶來錢，也適合換工作。',
    2: '流木進 2 宮：適合換工作或升遷，有機會增加收入。',
    3: '流木進 3 宮：學習與交流擴大，桃花通常比較短暫。',
    4: '流木進 4 宮：家被擴大，搬家、置產或家中喜事；常見於生小孩的時期。',
    5: '流木進 5 宮：戀愛、創意、娛樂擴大；也常見於生小孩的時期。',
    6: '流木進 6 宮：工作擴大忙碌，適合換工作或升遷。',
    7: '流木進 7 宮：伴侶與合作擴大，常見於結婚的時期（正緣期需無負相位）。',
    8: '流木進 8 宮：他人財、投資、合資的機會。',
    9: '流木進 9 宮：出國、進修，往外擴張視野。',
    10: '流木進 10 宮：人生美好的時刻，絕對的吉星；事業舞台被照亮，適合換工作或升遷。',
    11: '流木進 11 宮：社群、朋友與貴人網絡擴大。',
    12: '流木進 12 宮：適合沉澱、修行，貴人在幕後。'
  },
  SATURN: {
    1: '流土進 1 宮：意識到對自己的責任，變得成熟；有好相位容易找到好工作。',
    2: '流土進 2 宮：金錢較拮据或有貸款，用錢保守；要看本命土星落在哪裡。',
    3: '流土進 3 宮：學習或手足方面的責任與磨練，慢慢學習會有所成。',
    4: '流土進 4 宮：家庭責任加重。',
    5: '流土進 5 宮：對子女的責任加重，戀愛比較辛苦。',
    6: '流土進 6 宮：工作辛苦、壓力大，注意健康。',
    7: '流土進 7 宮：有好相位時，容易遇到成熟穩定、負責任的對象。',
    8: '流土進 8 宮：資源收縮，貸款或他人財的責任；土星帶來的投資不太適合。',
    10: '流土進 10 宮：長輩注意到你，被賦予重任。',
    12: '流土進 12 宮：適合沉潛整理，壓力容易藏在潛意識裡。'
  },
  URANUS: {
    1: '流天進 1 宮：自己突然改變；要看本命天王星的性格（保守的會突然不保守）。',
    3: '流天進 3 宮：學習的宮位，帶來新的視野與想法。',
    4: '流天進 4 宮：家中變動，搬家或居家兼工作室。',
    5: '流天進 5 宮：單身容易有突然的戀情；有小孩會比較叛逆；藝術家創造更多。',
    6: '流天進 6 宮：工作上的變化與創新，可能斜槓或換跑道。',
    7: '流天進 7 宮：要更獨立、需要空間；已婚者要多經營，合夥關係可能變動；一對一諮詢會突然有客人。',
    9: '流天進 9 宮：學習的宮位，適合進修、旅行、拓展信念。',
    11: '流天進 11 宮：社群與朋友突然變動，需要自己的空間。',
    12: '流天進 12 宮：沒有力道，隱藏起來不容易察覺。'
  },
  NEPTUNE: {
    2: '流海進 2 宮：容易想助人或把錢花在夢想上，留意財務界線。',
    4: '流海進 4 宮：對家庭有理想化的期待。',
    7: '流海進 7 宮：關係容易模糊、拖棚，保持清醒與界線。',
    9: '流海進 9 宮：信仰與旅行的嚮往，留意不切實際的損耗。',
    10: '流海進 10 宮：流海不喜歡 10 宮，外在舞台容易模糊。',
    12: '流海進 12 宮：沉潛修行、靈性的好時機。'
  },
  PLUTO: {
    2: '流冥進 2 宮：自己的錢或價值觀被擴大增強；不要借錢、擴大投資。',
    4: '流冥進 4 宮：對家庭的重視、投入與控制都會加強。',
    5: '流冥進 5 宮：戀愛與子女議題變得濃烈，需要放下控制。',
    7: '流冥進 7 宮：合作時間要短、要拆帳；伴侶關係可能有權力課題，重點在療癒自己。',
    10: '流冥進 10 宮：外在權威與專業的考驗，也可能掌權。'
  }
};

function transitHouseNote(key, house) {
  const byPlanet = TRANSIT_HOUSE_NOTES[key];
  let note = byPlanet && byPlanet[house] ? byPlanet[house] : '';
  if (key === 'PLUTO' && !note) {
    note = [3, 6, 9, 12].includes(house)
      ? L(`流冥在第 ${house} 宮（變動宮位）：有輔助相位時，過程比較舒服。`, `Pluto transiting house ${house} (a cadent house): with supportive aspects the process is more comfortable.`)
      : L(`流冥在第 ${house} 宮：毀滅重生的長期課題，需要輔助線或修行把危機變轉機。`, `Pluto transiting house ${house}: a long lesson of death and rebirth; supportive aspects or inner practice help turn crisis into opportunity.`);
  }
  return note;
}

// ---------------------------------------------------------------- 合盤相位表
const SYNASTRY_CATEGORY = {
  main:    { label: '💚 愛戀主要', pairs: ['SUN-MOON', 'SUN-VENUS', 'MOON-MOON', 'MOON-VENUS', 'VENUS-VENUS', 'MOON-MARS', 'VENUS-MARS'] },
  minor:   { label: '💙 愛戀次要', pairs: ['SUN-MARS', 'MOON-MERCURY', 'MOON-JUPITER', 'VENUS-MERCURY', 'VENUS-JUPITER', 'MARS-MERCURY', 'MARS-JUPITER'] },
  lasting: { label: '❤️ 可延長結果', pairs: ['SUN-SATURN', 'SUN-PLUTO', 'MOON-SATURN', 'MOON-PLUTO', 'VENUS-SATURN', 'VENUS-PLUTO'] },
  karmic:  { label: '💜 前世業力', pairs: ['MOON-SATURN', 'MOON-NEPTUNE', 'MOON-PLUTO', 'VENUS-SATURN', 'VENUS-NEPTUNE', 'VENUS-PLUTO'] }
};
const SYNASTRY_CATEGORY_NOTE = {
  main: '愛戀關係的主要連結，相處愉悅、彼此共感。',
  minor: '愛戀的次要連結，溝通、行動與資源上互相加分。',
  lasting: '關係可以延長、有結果、可修復；要走得長遠，要看月與土冥。',
  karmic: '前世姻緣或業力情緣，會讓兩人糾葛在一起；好相位相處愉快，最怕對衝。'
};

function synastryCategories(aKey, bKey) {
  const pair1 = `${aKey}-${bKey}`, pair2 = `${bKey}-${aKey}`;
  return Object.entries(SYNASTRY_CATEGORY)
    .filter(([, c]) => c.pairs.includes(pair1) || c.pairs.includes(pair2))
    .map(([k]) => k);
}

function spreadPlanetAngles(planets) {
  const sorted = planets.map((p, idx) => ({ ...p, origIdx: idx, displayLon: p.lon }))
    .sort((a, b) => a.lon - b.lon);
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < sorted.length; i++) {
      const next = sorted[(i + 1) % sorted.length];
      let gap = norm360(next.displayLon - sorted[i].displayLon);
      if (gap < 7.5) {
        const push = (7.5 - gap) / 2;
        sorted[i].displayLon = norm360(sorted[i].displayLon - push);
        next.displayLon = norm360(next.displayLon + push);
      }
    }
  }
  return sorted;
}

function drawAstroWheelSvg(natalChart, transitChart) {
  const svg = document.getElementById('astroWheelSvg');
  if (!svg || !natalChart) return;

  const cx = 200, cy = 200;
  const rOuter = 190;
  const rSignInner = 158;
  const rTransitRing = 140;
  const rNatalRing = 114;
  const rInner = 82;
  const ascOffset = norm360(natalChart.asc.lon);

  function lonToSvgAngle(lon) {
    return degToRad(180 - norm360(norm360(lon) - ascOffset));
  }

  function polar(r, angleRad) {
    const safeR = Math.max(0, Math.min(r, 194));
    return {
      x: cx + safeR * Math.cos(angleRad),
      y: cy + safeR * Math.sin(angleRad)
    };
  }

  let html = `
    <circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="#0f1428" stroke="#f5d061" stroke-width="1.8" stroke-opacity="0.7"/>
    <circle cx="${cx}" cy="${cy}" r="${rSignInner}" fill="none" stroke="#f5d061" stroke-width="1.1" stroke-opacity="0.38"/>
    <circle cx="${cx}" cy="${cy}" r="${rInner}" fill="#14192d" stroke="#f5d061" stroke-width="1.1" stroke-opacity="0.38"/>
  `;

  for (let i = 0; i < 12; i++) {
    const startLon = i * 30;
    const midLon = startLon + 15;
    const pIn = polar(rSignInner, lonToSvgAngle(startLon));
    const pOut = polar(rOuter, lonToSvgAngle(startLon));
    html += `<line x1="${pIn.x.toFixed(1)}" y1="${pIn.y.toFixed(1)}" x2="${pOut.x.toFixed(1)}" y2="${pOut.y.toFixed(1)}" stroke="#f5d061" stroke-opacity="0.3" stroke-width="1"/>`;

    const pSym = polar((rOuter + rSignInner) / 2, lonToSvgAngle(midLon));
    const sign = ZODIAC_SIGNS[i];
    html += `<text x="${pSym.x.toFixed(1)}" y="${pSym.y.toFixed(1)}" fill="${sign.color}" font-size="16" text-anchor="middle" dominant-baseline="central">${sign.symbol}</text>`;
  }

  for (let idx = 0; idx < 12; idx++) {
    const cuspLon = norm360(natalChart.cusps[idx]);
    const a = lonToSvgAngle(cuspLon);
    const isAxis = idx === 0 || idx === 3 || idx === 6 || idx === 9;
    const p1 = polar(rInner, a);
    const p2 = polar(rSignInner, a);
    html += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${isAxis ? '#f5d061' : '#9aa3be'}" stroke-opacity="${isAxis ? '0.85' : '0.28'}" stroke-width="${isAxis ? '1.6' : '0.9'}"/>`;

    const nextCusp = norm360(natalChart.cusps[(idx + 1) % 12]);
    const span = ((nextCusp - cuspLon + 360) % 360) || 30;
    const safeSpan = (span > 0 && span < 90) ? span : 30;
    const midHouseLon = norm360(cuspLon + safeSpan / 2);
    const pNum = polar(rInner + 11, lonToSvgAngle(midHouseLon));
    html += `<text x="${pNum.x.toFixed(1)}" y="${pNum.y.toFixed(1)}" fill="#c5cee6" font-size="9.5" font-weight="600" text-anchor="middle" dominant-baseline="central">${idx + 1}</text>`;
  }

  const planetsForLines = natalChart.planets.slice(0, 10);
  const rAspect = rInner - 4;
  for (let i = 0; i < planetsForLines.length; i++) {
    for (let j = i + 1; j < planetsForLines.length; j++) {
      const asp = calcAspectBetween(planetsForLines[i].lon, planetsForLines[j].lon, 3.0);
      if (asp) {
        const p1 = polar(rAspect, lonToSvgAngle(norm360(planetsForLines[i].lon)));
        const p2 = polar(rAspect, lonToSvgAngle(norm360(planetsForLines[j].lon)));
        const isValid =
          Number.isFinite(p1.x) && Number.isFinite(p1.y) &&
          Number.isFinite(p2.x) && Number.isFinite(p2.y) &&
          Math.hypot(p1.x - cx, p1.y - cy) <= rInner &&
          Math.hypot(p2.x - cx, p2.y - cy) <= rInner;
        if (isValid) {
          const strokeCol = asp.type === 'harmonious' ? '#34d399' : (asp.type === 'challenging' ? '#f87171' : '#f5d061');
          html += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${strokeCol}" stroke-opacity="0.48" stroke-width="1.2"/>`;
        }
      }
    }
  }

  const spreadNatal = spreadPlanetAngles(natalChart.planets);
  spreadNatal.forEach(p => {
    const pos = polar(transitChart ? rNatalRing : 122, lonToSvgAngle(p.displayLon));
    const dot = polar(rInner + 2, lonToSvgAngle(p.lon));
    html += `<circle cx="${dot.x.toFixed(1)}" cy="${dot.y.toFixed(1)}" r="2.2" fill="#f5d061"/>`;
    html += `<text x="${pos.x.toFixed(1)}" y="${pos.y.toFixed(1)}" fill="#f5d061" font-size="15.5" font-weight="bold" text-anchor="middle" dominant-baseline="central">${p.symbol}</text>`;
  });

  if (transitChart) {
    const spreadTransit = spreadPlanetAngles(transitChart.planets.slice(0, 10));
    spreadTransit.forEach(p => {
      const pos = polar(rTransitRing, lonToSvgAngle(p.displayLon));
      const dot = polar(rSignInner - 2, lonToSvgAngle(p.lon));
      html += `<circle cx="${dot.x.toFixed(1)}" cy="${dot.y.toFixed(1)}" r="2.2" fill="#38bdf8"/>`;
      html += `<text x="${pos.x.toFixed(1)}" y="${pos.y.toFixed(1)}" fill="#38bdf8" font-size="14" font-weight="bold" text-anchor="middle" dominant-baseline="central">${p.symbol}</text>`;
    });
  }

  svg.innerHTML = html;
}

function toggleHouseFieldDetail(domId) {
  const el = document.getElementById(domId);
  if (el) el.classList.toggle('hidden');
}

function buildPlanetRowWithHouseDrawer(p, isTransit, natalHouseNum, extraNote) {
  const hInfo = HOUSE_FIELD_LIBRARY[natalHouseNum] || HOUSE_FIELD_LIBRARY[1];
  const detailId = `hf-${isTransit ? 't' : 'n'}-${p.key}`;
  const houseTagText = isTransit ? L(`進本命第 ${natalHouseNum} 宮 ▾`, `natal house ${natalHouseNum} ▾`) : L(`第 ${natalHouseNum} 宮 ▾`, `House ${natalHouseNum} ▾`);

  return `
    <div class="planet-item-wrap ${isTransit ? 'transit-row' : ''}">
      <div class="planet-row" onclick="toggleHouseFieldDetail('${detailId}')">
        <span class="planet-name">${getIconHtml(p.key, p.symbol, 26)}<span>${isTransit ? L('流年', 'Transit ') : ''}${p.name}</span></span>
        <span class="planet-pos">${getIconHtml(p.sign.key, p.sign.symbol, 22)}<span>${p.sign.name} ${p.degText}</span></span>
        <span class="planet-house">${houseTagText}</span>
      </div>
      <div class="house-field-detail hidden" id="${detailId}">
        ${extraNote ? `<p style="color:#d8b4fe;">📒 ${extraNote}</p>` : ''}
        <p><span class="field-tag">${hInfo.name}</span></p>
        <p><span class="field-tag">${L('關鍵字：', 'Keywords: ')}</span>${hInfo.keywords}</p>
        <p><span class="field-tag">${L('象徵場域：', 'Places: ')}</span>${hInfo.venues}</p>
        <p><span class="field-tag">${L('工作／職業：', 'Work / careers: ')}</span>${hInfo.career}</p>
        <p><span class="field-tag">${L('財帛與戀愛：', 'Money and love: ')}</span>${hInfo.financeAndLove}</p>
      </div>
    </div>
  `;
}

function calcAgeBetweenDates(birthDateStr, refDateStr) {
  const b = new Date(birthDateStr + 'T12:00:00');
  const r = new Date((refDateStr || new Date().toISOString().slice(0, 10)) + 'T12:00:00');
  if (isNaN(b.getTime()) || isNaN(r.getTime())) return null;
  let age = r.getFullYear() - b.getFullYear();
  const mDiff = r.getMonth() - b.getMonth();
  if (mDiff < 0 || (mDiff === 0 && r.getDate() < b.getDate())) age--;
  return age;
}

// 解讀快取：同一個 lookupKey 只查一次資料庫（查不到也記下來，避免重複查詢）
const astroKbCache = {};

async function fetchAstroKbNote(lookupKey, fallbackTitle, fallbackText) {
  // v3.9.2：英文模式直接用 en_data.js 的 ASTRO_KB_EN，不查資料庫
  if (LANG === 'en') {
    const e = typeof ASTRO_KB_EN !== 'undefined' ? ASTRO_KB_EN[lookupKey] : null;
    return e ? { title: e[0], text: e[1] } : { title: fallbackTitle, text: fallbackText };
  }
  if (lookupKey in astroKbCache) {
    const hit = astroKbCache[lookupKey];
    return hit ? { title: hit.title || fallbackTitle, text: hit.interpretation } : { title: fallbackTitle, text: fallbackText };
  }
  if (supabaseClient) {
    try {
      const { data } = await supabaseClient
        .from('astrology_kb')
        .select('title, interpretation')
        .eq('lookup_key', lookupKey)
        .maybeSingle();
      astroKbCache[lookupKey] = (data && data.interpretation) ? data : null;
      if (data && data.interpretation) {
        return { title: data.title || fallbackTitle, text: data.interpretation };
      }
    } catch (e) {}
  }
  return { title: fallbackTitle, text: fallbackText };
}

let astroRenderSeq = 0;

async function renderCurrentAstroView() {
  if (!currentChart) return;
  // 每次渲染編號；快速切換星盤時，較早還沒跑完的渲染結果會被丟棄
  const renderSeq = ++astroRenderSeq;
  const tz = getChartTz(currentChart);

  const natal = computeAstrologyChart(
    currentChart.birth_date,
    String(currentChart.birth_time).slice(0, 5),
    Number(currentChart.latitude),
    Number(currentChart.longitude),
    tz
  );

  let transit = null;
  const transitDate = document.getElementById('transitDateInput').value;
  if (astroSubMode === 'transit' && transitDate) {
    transit = computeAstrologyChart(
      transitDate,
      '12:00',
      Number(currentChart.latitude),
      Number(currentChart.longitude),
      tz
    );
  }

  document.getElementById('chartMetaSummary').textContent =
    `${currentChart.birth_date} ${String(currentChart.birth_time).slice(0, 5)} · ${cityDisplayName(currentChart.birth_city)}` +
    (natal.isDst ? L(' · 夏令時間', ' · daylight saving time') : '') +
    ` · ${natal.houseSystem === 'Placidus' ? L('Placidus 宮位制', 'Placidus houses') : L('Porphyry 宮位制（高緯度）', 'Porphyry houses (high latitude)')}`;

  drawAstroWheelSvg(natal, transit);

  const sunP = natal.planets[0];
  const moonP = natal.planets[1];
  const chironP = natal.planets[11];

  document.getElementById('big3Container').innerHTML = `
    <div class="big3-item">
      <div class="big3-label">${getIconHtml('SUN', '☉', 18)} ${L('太陽星座', 'Sun sign')}</div>
      <div class="big3-val">${getIconHtml(sunP.sign.key, sunP.sign.symbol, 24)} ${sunP.sign.name}</div>
    </div>
    <div class="big3-item">
      <div class="big3-label">${getIconHtml('MOON', '☽', 18)} ${L('月亮星座', 'Moon sign')}</div>
      <div class="big3-val">${getIconHtml(moonP.sign.key, moonP.sign.symbol, 24)} ${moonP.sign.name}</div>
    </div>
    <div class="big3-item">
      <div class="big3-label">${getIconHtml('ASC', '⬆', 18)} ${L('上升星座', 'Rising sign')}</div>
      <div class="big3-val">${getIconHtml(natal.asc.sign.key, natal.asc.sign.symbol, 24)} ${natal.asc.sign.name}</div>
    </div>
  `;

  if (astroSubMode === 'natal') {
    renderNotesInsights(natal);

    document.getElementById('natalPlanetList').innerHTML =
      natal.planets.map(p => buildPlanetRowWithHouseDrawer(p, false, p.house)).join('') +
      buildPlanetRowWithHouseDrawer({ key: 'ASC', name: L('上升 (ASC)', 'Ascendant (ASC)'), symbol: '⬆', sign: natal.asc.sign, degText: natal.asc.degText }, false, 1) +
      buildPlanetRowWithHouseDrawer({ key: 'MC', name: L('天頂 (MC)', 'Midheaven (MC)'), symbol: '★', sign: natal.mc.sign, degText: natal.mc.degText }, false, 10);

    const houseTitle = (h) => HOUSE_THEMES[h].split(/：|: /)[0];
    const [sunNote, moonNote, ascNote, chironNote] = await Promise.all([fetchAstroKbNote(
      `SUN_${sunP.sign.key}`,
      L(`太陽${sunP.sign.name}（落入第 ${sunP.house} 宮）`, `Sun in ${sunP.sign.name} (house ${sunP.house})`),
      L(`你的核心生命目標帶有${sunP.sign.trait}的特質，並主要透過「${houseTitle(sunP.house)}」的人生舞台展現自我價值。`,
        `Your core life purpose carries the qualities of ${sunP.sign.trait}, and you show your worth mainly on the stage of ${houseTitle(sunP.house)}.`)
    ), fetchAstroKbNote(
      `MOON_${moonP.sign.key}`,
      L(`月亮${moonP.sign.name}（落入第 ${moonP.house} 宮）`, `Moon in ${moonP.sign.name} (house ${moonP.house})`),
      L(`你的內在安全感與情緒需求偏向${moonP.sign.trait}，在「${houseTitle(moonP.house)}」領域最容易獲得心靈滋養。`,
        `Your inner security and emotional needs lean towards ${moonP.sign.trait}; you are most easily nourished in the area of ${houseTitle(moonP.house)}.`)
    ), fetchAstroKbNote(
      `ASC_${natal.asc.sign.key}`,
      L(`上升${natal.asc.sign.name}（人生面具與起點）`, `${natal.asc.sign.name} rising (your mask and starting point)`),
      L(`面對外界與新環境時，你自然展現出${natal.asc.sign.trait}的第一印象與處事節奏。`,
        `Meeting the world and new places, you naturally give a first impression and pace of ${natal.asc.sign.trait}.`)
    ), fetchAstroKbNote(
      `CHIRON_${chironP.sign.key}`,
      L(`凱龍星${chironP.sign.name}（落入第 ${chironP.house} 宮）`, `Chiron in ${chironP.sign.name} (house ${chironP.house})`),
      L(`你在「${houseTitle(chironP.house)}」領域特別容易覺察到需要自我接納與療癒的課題，透過轉化${chironP.sign.trait}的能量，能成為幫助他人的智慧鑰匙。`,
        `In the area of ${houseTitle(chironP.house)} you are especially aware of lessons in self-acceptance and healing; by transforming the energy of ${chironP.sign.trait}, it becomes a key of wisdom for helping others.`)
    )]);

    if (renderSeq !== astroRenderSeq) return; // 已切換到其他星盤，丟棄這次結果

    const readingItems = [
      { iconHtml: getIconHtml('SUN', '☉', 24), ...sunNote },
      { iconHtml: getIconHtml('MOON', '☽', 24), ...moonNote },
      { iconHtml: getIconHtml('ASC', '⬆', 24), ...ascNote },
      { iconHtml: getIconHtml('CHIRON', '⚷', 24), ...chironNote }
    ];

    document.getElementById('natalReadings').innerHTML = readingItems.map(n => `
      <div class="reading-card">
        <h4>${n.iconHtml}<span>${n.title}</span></h4>
        <p>${n.text}</p>
      </div>
    `).join('');

    lastAstroShareSummary = LANG === 'en'
      ? `【✦ Star Whispers ✦ Natal chart summary】\n` +
        `For: ${currentChart.profile_name} (${currentChart.birth_date})\n` +
        `☉ Sun: ${sunP.sign.name} (house ${sunP.house})\n` +
        `☽ Moon: ${moonP.sign.name} (house ${moonP.house})\n` +
        `⬆ Rising: ${natal.asc.sign.name}\n` +
        `⚷ Chiron: ${chironP.sign.name} (house ${chironP.house})\n` +
        `Core traits: ${sunNote.text}`
      : `【✦ 星語占卜 ✦ 本命星盤摘要】\n` +
        `對象：${currentChart.profile_name}（${currentChart.birth_date}）\n` +
        `☉ 太陽：${sunP.sign.name}（第${sunP.house}宮）\n` +
        `☽ 月亮：${moonP.sign.name}（第${moonP.house}宮）\n` +
        `⬆ 上升：${natal.asc.sign.name}\n` +
        `⚷ 凱龍：${chironP.sign.name}（第${chironP.house}宮）\n` +
        `核心特質：${sunNote.text}`;

  } else if (transit) {
    const transitAllPlanets = transit.planets;
    const natalTargets = [
      ...natal.planets.slice(0, 8),
      { key: 'ASC', name: L('上升點', 'Ascendant'), symbol: '⬆', lon: natal.asc.lon }
    ];

    const aspectHits = [];
    transitAllPlanets.slice(0, 10).forEach(tp => {
      // 手札容許度：流木、流土 ±2°，流天海冥 ±4°；外行星另外看 150° 磨損（±2°）
      const orb = TRANSIT_ORB_BY_PLANET[tp.key] || 2;
      natalTargets.forEach(np => {
        let asp = calcAspectBetween(tp.lon, np.lon, orb);
        if (!asp && TRANSIT_ORB_BY_PLANET[tp.key]) {
          let d = Math.abs(norm360(tp.lon) - norm360(np.lon));
          if (d > 180) d = 360 - d;
          if (Math.abs(d - 150) <= 2) {
            asp = { angle: 150, name: L('150° (磨損)', '150° (wear)'), type: 'challenging', vibe: L('慢慢磨損與調整', 'slow wear and adjustment'), orb: Math.abs(d - 150).toFixed(1) };
          }
        }
        if (asp) {
          aspectHits.push({ tp, np, asp, note: transitAspectNote(tp.key, np.key, asp.angle) });
        }
      });
    });

    aspectHits.sort((a, b) => parseFloat(a.asp.orb) - parseFloat(b.asp.orb));

    const aspectContainer = document.getElementById('transitAspectsList');
    if (aspectHits.length === 0) {
      aspectContainer.innerHTML = `
        <div class="reading-card transit-card">
          <h4>${L('此時段無精準大相位觸發', 'No exact major aspects in this period')}</h4>
          <p>${L('目前星象處於平穩過渡期，建議參考下方五大推運軟／硬相位與流年行星進宮位置。', 'The sky is in a calm transition. See the five outer-planet transits below, with their easy and hard aspects and the houses they are moving through.')}</p>
        </div>
      `;
    } else {
      aspectContainer.innerHTML = aspectHits.slice(0, 6).map(hit => `
        <div class="reading-card transit-card">
          <h4>
            ${getIconHtml(hit.tp.key, hit.tp.symbol, 22)}
            <span class="aspect-badge aspect-${hit.asp.type}">${hit.asp.name}</span>
            ${L(`流年${hit.tp.name} × 本命${hit.np.name}（誤差 ${hit.asp.orb}°）`, `Transit ${hit.tp.name} × natal ${hit.np.name} (orb ${hit.asp.orb}°)`)}
          </h4>
          <p>${L(`流年${hit.tp.name}位於${hit.tp.sign.name}，與你的本命${hit.np.name}形成「${hit.asp.vibe}」，是近期在相關領域做出回應的重要星象提示。`,
            `Transiting ${hit.tp.name} in ${hit.tp.sign.name} forms “${hit.asp.vibe}” with your natal ${hit.np.name}: an important sign to respond to in this area of life soon.`)}</p>
          ${hit.note ? `<p style="margin-top:4px; color:#d8b4fe;">📒 ${hit.note}</p>` : ''}
        </div>
      `).join('');
    }

    const ageAtTransit = calcAgeBetweenDates(currentChart.birth_date, transitDate);
    const activeMilestones = (typeof ageAtTransit === 'number')
      ? LIFE_CYCLE_MILESTONES.filter(m => ageAtTransit >= m.minAge - 1 && ageAtTransit <= m.maxAge + 1)
      : [];

    const cycleHtml = `
      <div class="reading-card transit-card">
        <h4>${L(`⏳ 生命週期檢視（${esc(currentChart.profile_name)} 於 ${transitDate} 約 ${ageAtTransit ?? '—'} 歲）`, `⏳ Life cycles (${esc(currentChart.profile_name)}, about ${ageAtTransit ?? '—'} on ${transitDate})`)}</h4>
        ${activeMilestones.length > 0
          ? activeMilestones.map(m => `<p style="margin-bottom:6px;"><strong style="color:var(--gold);">【${m.title}】</strong>${m.desc}</p>`).join('')
          : `<p>${L('目前年齡未落在 29–30 土星回歸、35–36 木星回歸、36–41 冥冥剋、40–43 海海剋、42–44 天天衝或 43–45 土土衝等主要關鍵週期區間內，可聚焦當下流年推運與日常節奏校準。', 'This age is outside the main life cycles (Saturn return 29–30, Jupiter return 35–36, Pluto square Pluto 36–41, Neptune square Neptune 40–43, Uranus opposite Uranus 42–44, Saturn opposite Saturn 43–45). Focus on the current transits and fine-tuning your daily rhythm.')}</p>`
        }
      </div>
      ${TRANSIT_FIVE_GUIDES.map(g => {
        const tpObj = transit.planets.find(p => p.key === g.key);
        const hNum = tpObj ? natal.getHouseForLongitude(tpObj.lon) : 1;
        const posText = tpObj ? L(`${tpObj.sign.name} ${tpObj.degText}・進本命第 ${hNum} 宮`, `${tpObj.sign.name} ${tpObj.degText} · natal house ${hNum}`) : '';
        return `
          <div class="reading-card transit-card">
            <h4>${getIconHtml(g.key, g.symbol, 22)}<span>${g.name}${L(`（${posText}）`, ` (${posText})`)}</span></h4>
            <p><span class="aspect-badge aspect-harmonious">${L('軟相位', 'Easy')}</span>${g.soft}</p>
            <p style="margin-top:4px;"><span class="aspect-badge aspect-challenging">${L('硬相位', 'Hard')}</span>${g.hard}</p>
            ${transitHouseNote(g.key, hNum) ? `<p style="margin-top:4px; color:#d8b4fe;">📒 ${transitHouseNote(g.key, hNum)}</p>` : ''}
          </div>
        `;
      }).join('')}
    `;
    document.getElementById('transitCycleCards').innerHTML = cycleHtml;

    document.getElementById('transitPlanetList').innerHTML = transitAllPlanets.map(tp => {
      const natalHouse = natal.getHouseForLongitude(tp.lon);
      return buildPlanetRowWithHouseDrawer(tp, true, natalHouse, transitHouseNote(tp.key, natalHouse));
    }).join('');

    const topHitLines = aspectHits.slice(0, 3).map(h =>
      L(`• 流年${h.tp.name} ${h.asp.name} 本命${h.np.name}（${h.asp.vibe}）`, `• Transit ${h.tp.name} ${h.asp.name} natal ${h.np.name} (${h.asp.vibe})`)
    ).join('\n') || L('• 整體星象平穩過渡，適合穩步推進既有計畫', '• A calm transition overall; a good time to move existing plans forward steadily');

    const milestoneLine = activeMilestones.length > 0
      ? L(`生命週期提醒：${activeMilestones.map(m => m.title).join('、')}\n`, `Life cycle: ${activeMilestones.map(m => m.title).join(', ')}\n`)
      : '';
    const jHouse = natal.getHouseForLongitude(transit.planets[5].lon);
    const sHouse = natal.getHouseForLongitude(transit.planets[6].lon);

    lastAstroShareSummary = LANG === 'en'
      ? `【✦ Star Whispers ✦ Transit report】\n` +
        `For: ${currentChart.profile_name} (age ${ageAtTransit ?? '—'}) | Date: ${transitDate}\n` +
        milestoneLine +
        `♃ Jupiter in natal house ${jHouse} | ♄ Saturn in natal house ${sHouse}\n` +
        `Key transits:\n${topHitLines}`
      : `【✦ 星語占卜 ✦ 流年運勢報告】\n` +
        `對象：${currentChart.profile_name}（${ageAtTransit ?? '—'}歲）｜日期：${transitDate}\n` +
        milestoneLine +
        `♃ 流木進第 ${jHouse} 宮｜♄ 流土進第 ${sHouse} 宮\n` +
        `重點流年相位：\n${topHitLines}`;
  }
}

// =========================================================================
// 【模組四：星際戀人計分（木／土／天／海／冥）與雙人配對合盤】
// =========================================================================
let lastLoveShareSummary = '';

// 回傳星盤的時區：新資料有 tzid；舊資料依出生城市或 UTC 偏移推斷（台灣出生者會自動套用歷史夏令時間）
function getChartTz(chart) {
  const cd = (chart && chart.chart_data) || {};
  if (typeof cd.tzid === 'string' && cd.tzid) return cd.tzid;
  if (chart && CITY_TZ_MAP[chart.birth_city]) return CITY_TZ_MAP[chart.birth_city];
  const off = typeof cd.tz === 'number' ? cd.tz : 8;
  return LEGACY_OFFSET_TZ[String(off)] || off;
}

function scoreAstroLovers(chartObj) {
  const pByKey = Object.fromEntries(chartObj.planets.map(p => [p.key, p]));
  const h5Sign = chartObj.cusps[4] !== undefined ? ZODIAC_SIGNS[Math.floor(chartObj.cusps[4] / 30)] : null;
  const ascSign = chartObj.asc.sign;
  const dscSign = ZODIAC_SIGNS[Math.floor(norm360(chartObj.asc.lon + 180) / 30)];

  const scores = [
    { key: 'JUPITER', name: L('木星戀人', 'Jupiter lover'), symbol: '♃', pts: 0, reasons: [], summary: L('視愛情為探索、旅程、自由與視野擴張，重視共同成長與開放空間。', 'Sees love as exploration, a journey, freedom and a wider view; values growing together and open space.') },
    { key: 'SATURN',  name: L('土星戀人', 'Saturn lover'), symbol: '♄', pts: 0, reasons: [], summary: L('重視責任、承諾、基礎與現實界線，情感偏向深厚與長遠承擔。', 'Values responsibility, commitment, foundations and real-world boundaries; love runs deep and long-term.') },
    { key: 'URANUS',  name: L('天王星戀人', 'Uranus lover'), symbol: '♅', pts: 0, reasons: [], summary: L('感情不走傳統框架，渴望獨立、新鮮感與打破世俗界線的連結。', 'Love outside the traditional mould; longs for independence, novelty and a bond that breaks social boundaries.') },
    { key: 'NEPTUNE', name: L('海王星戀人', 'Neptune lover'), symbol: '♆', pts: 0, reasons: [], summary: L('浪漫理想化、靈魂共鳴與慈悲付出，需留意現實落差與界線模糊。', 'Romantic and idealistic, seeking soul resonance and compassionate giving; watch for gaps with reality and blurred boundaries.') },
    { key: 'PLUTO',   name: L('冥王星戀人', 'Pluto lover'), symbol: '♇', pts: 0, reasons: [], summary: L('情感濃烈深沉、追求靈魂轉化與深度信任，需留意佔有與掌控張力。', 'Intense, deep feelings that seek soul transformation and profound trust; watch for possessiveness and control.') }
  ];
  const map = Object.fromEntries(scores.map(s => [s.key, s]));

  function addScore(loverKey, val, label) {
    map[loverKey].pts += val;
    map[loverKey].reasons.push(LANG === 'en' ? `${label} (+${val})` : `${label}(+${val})`);
  }

  if (ascSign.key === 'SAGITTARIUS' || h5Sign?.key === 'SAGITTARIUS' || pByKey.VENUS.sign.key === 'SAGITTARIUS' || pByKey.VENUS.house === 9) {
    addScore('JUPITER', 1, L('木星/射手/九宮特質', 'Jupiter/Sagittarius/9th-house traits'));
  }
  if (dscSign.key === 'LEO' && calcAspectBetween(norm360(chartObj.asc.lon + 180), pByKey.JUPITER.lon, 6)) {
    addScore('JUPITER', 0.5, L('下降六合木星', 'Descendant sextile Jupiter'));
  }
  if (calcAspectBetween(chartObj.asc.lon, pByKey.JUPITER.lon, 6)) {
    addScore('JUPITER', 1, L('上升木星相位', 'Ascendant–Jupiter aspect'));
  }

  if (pByKey.SATURN.house === 7 || pByKey.MOON.sign.key === 'CAPRICORN' || pByKey.SATURN.sign.key === 'CAPRICORN') {
    addScore('SATURN', 1, L('土星/摩羯/七宮連結', 'Saturn/Capricorn/7th-house link'));
  }
  if ([1, 4, 7, 10].includes(pByKey.SATURN.house)) {
    addScore('SATURN', 0.5, L(`土星落${pByKey.SATURN.house}宮`, `Saturn in house ${pByKey.SATURN.house}`));
  }

  if (ascSign.key === 'AQUARIUS' || pByKey.VENUS.sign.key === 'AQUARIUS' || [5, 7, 8].includes(pByKey.URANUS.house)) {
    addScore('URANUS', 1, L('天王/水瓶/戀愛宮位', 'Uranus/Aquarius/love houses'));
  }
  if (calcAspectBetween(pByKey.VENUS.lon, pByKey.URANUS.lon, 7)) {
    addScore('URANUS', 1, L('金星天王星相位', 'Venus–Uranus aspect'));
  }
  if (calcAspectBetween(chartObj.asc.lon, pByKey.URANUS.lon, 6)) {
    addScore('URANUS', 0.5, L('上升天王星相位', 'Ascendant–Uranus aspect'));
  }

  if ([12, 5, 7].includes(pByKey.NEPTUNE.house) || pByKey.VENUS.sign.key === 'PISCES' || pByKey.MOON.sign.key === 'PISCES') {
    addScore('NEPTUNE', 1, L('海王/雙魚/十二宮連結', 'Neptune/Pisces/12th-house link'));
  }
  if (calcAspectBetween(pByKey.VENUS.lon, pByKey.NEPTUNE.lon, 7) || calcAspectBetween(pByKey.SUN.lon, pByKey.NEPTUNE.lon, 6)) {
    addScore('NEPTUNE', 1, L('金星/太陽海王相位', 'Venus or Sun–Neptune aspect'));
  }

  if (pByKey.VENUS.sign.key === 'SCORPIO' || [5, 7, 8].includes(pByKey.PLUTO.house)) {
    addScore('PLUTO', 1, L('冥王/天蠍/慾望宮位', 'Pluto/Scorpio/desire houses'));
  }
  if (calcAspectBetween(pByKey.VENUS.lon, pByKey.PLUTO.lon, 7)) {
    addScore('PLUTO', 1, L('金星冥王星相位', 'Venus–Pluto aspect'));
  }
  if (calcAspectBetween(pByKey.MARS.lon, pByKey.PLUTO.lon, 7)) {
    addScore('PLUTO', 1, L('火星冥王星相位', 'Mars–Pluto aspect'));
  }

  scores.forEach(s => {
    if (s.pts === 0) {
      s.pts = 0.5;
      s.reasons.push(L('基礎背景能量(+0.5)', 'base energy (+0.5)'));
    }
  });

  return scores.sort((a, b) => b.pts - a.pts);
}

function renderLoveAndSynastry() {
  if (!currentChart) return;
  document.getElementById('lovePrimaryName').textContent = `${currentChart.profile_name}（${currentChart.birth_date}）`;

  const chartA = computeAstrologyChart(
    currentChart.birth_date,
    String(currentChart.birth_time).slice(0, 5),
    Number(currentChart.latitude),
    Number(currentChart.longitude),
    getChartTz(currentChart)
  );

  const scored = scoreAstroLovers(chartA);
  const topScore = scored[0].pts;

  document.getElementById('loverScoreGrid').innerHTML = scored.map(item => `
    <div class="lover-box ${item.pts === topScore ? 'top-lover' : ''}">
      <div>${getIconHtml(item.key, item.symbol, 28)}</div>
      <div class="lover-name">${item.name}</div>
      <div class="lover-pts">${L(`${item.pts} 分`, `${item.pts} pts`)}</div>
      <div class="lover-reasons">${item.reasons.slice(0, 2).join(L('、', ', '))}</div>
    </div>
  `).join('');

  document.getElementById('loverTopReadings').innerHTML = scored.slice(0, 2).map(item => `
    <div class="reading-card love-card">
      <h4>${getIconHtml(item.key, item.symbol, 22)}<span>${L(`主導傾向：${item.name}（${item.pts} 分）`, `Leading type: ${item.name} (${item.pts} pts)`)}</span></h4>
      <p>${item.summary}</p>
    </div>
  `).join('');

  const partnerSel = document.getElementById('partnerChartSelect');
  // 用星盤 id（而非清單位置）記住配對對象，刪除或新增星盤後才不會配錯人
  const prevId = partnerSel.value;
  partnerSel.innerHTML = savedCharts.map(c =>
    `<option value="${esc(String(c.id))}">${esc(c.profile_name)}（${esc(c.birth_date)}）</option>`
  ).join('');
  const stillExists = prevId && savedCharts.some(c => String(c.id) === prevId);
  if (stillExists) {
    partnerSel.value = prevId;
  } else {
    const other = savedCharts.find(c => c.id !== currentChart.id) || currentChart;
    partnerSel.value = String(other.id);
  }

  const partnerObj = savedCharts.find(c => String(c.id) === partnerSel.value) || currentChart;
  const chartB = computeAstrologyChart(
    partnerObj.birth_date,
    String(partnerObj.birth_time).slice(0, 5),
    Number(partnerObj.latitude),
    Number(partnerObj.longitude),
    getChartTz(partnerObj)
  );

  const keyPlanetsA = chartA.planets.slice(0, 11);
  const keyPlanetsB = chartB.planets.slice(0, 11);
  const synastryHits = [];

  keyPlanetsA.forEach(pa => {
    keyPlanetsB.forEach(pb => {
      const asp = calcAspectBetween(pa.lon, pb.lon, 3.5);
      if (asp) {
        synastryHits.push({ pa, pb, asp, cats: synastryCategories(pa.key, pb.key) });
      }
    });
  });
  // 手札的配對相位表：有分類的相位優先，再依誤差排序
  synastryHits.sort((a, b) => (b.cats.length > 0) - (a.cats.length > 0) || parseFloat(a.asp.orb) - parseFloat(b.asp.orb));
  const catCount = { main: 0, minor: 0, lasting: 0, karmic: 0 };
  synastryHits.forEach(h => h.cats.forEach(c => { catCount[c]++; }));

  const nodeHits = [];
  const nodeA = chartA.planets.find(p => p.key === 'NODE');
  const nodeB = chartB.planets.find(p => p.key === 'NODE');
  if (nodeA && calcAspectBetween(nodeA.lon, chartB.asc.lon, 4)) {
    nodeHits.push(L(`${esc(currentChart.profile_name)} 北交點壓近 ${esc(partnerObj.profile_name)} 上升／下降軸線，互動容易有強烈的宿命感與成長功課。`,
      `${esc(currentChart.profile_name)}’s North Node sits close to ${esc(partnerObj.profile_name)}’s Ascendant–Descendant axis: the bond can feel strongly fated and bring lessons for growth.`));
  }
  if (nodeB && calcAspectBetween(nodeB.lon, chartA.asc.lon, 4)) {
    nodeHits.push(L(`${esc(partnerObj.profile_name)} 北交點壓近 ${esc(currentChart.profile_name)} 上升／下降軸線，雙方在彼此生命方向上具有牽引作用。`,
      `${esc(partnerObj.profile_name)}’s North Node sits close to ${esc(currentChart.profile_name)}’s Ascendant–Descendant axis: you pull on each other’s life direction.`));
  }

  const venusInBHouse = chartB.getHouseForLongitude(chartA.planets[3].lon);
  const marsInBHouse = chartB.getHouseForLongitude(chartA.planets[4].lon);
  const sunInBHouse = chartB.getHouseForLongitude(chartA.planets[0].lon);

  const synastryHtml = `
    <div class="reading-card love-card">
      <h4>${L(`🔮 飛入宮位與前世因緣線索（${esc(currentChart.profile_name)} → ${esc(partnerObj.profile_name)}）`, `🔮 House overlays and past-life clues (${esc(currentChart.profile_name)} → ${esc(partnerObj.profile_name)})`)}</h4>
      <p>${L(`• 金星飛入對方第 ${venusInBHouse} 宮、火星飛入第 ${marsInBHouse} 宮、太陽飛入第 ${sunInBHouse} 宮（1/5/7/8 宮強化吸引力與關係投入，12 宮則帶隱密或前世連結感）。`,
        `• Venus falls in the other person’s house ${venusInBHouse}, Mars in house ${marsInBHouse}, the Sun in house ${sunInBHouse} (houses 1/5/7/8 boost attraction and commitment; house 12 adds a hidden or past-life feel).`)}</p>
      ${nodeHits.length > 0 ? nodeHits.map(t => `<p style="margin-top:4px;">• ${t}</p>`).join('') : `<p style="margin-top:4px;">${L('• 交點與軸線無精準重疊，重點看雙方日、月、金、火、土、冥的互動角度。', '• No exact overlap between the nodes and the angles; focus on how your Suns, Moons, Venus, Mars, Saturn and Pluto interact.')}</p>`}
    </div>
    <div class="reading-card love-card">
      <h4>${L('📒 配對相位表（上課手札）', '📒 Synastry aspect table (class notes)')}</h4>
      <p>${Object.entries(SYNASTRY_CATEGORY).map(([k, c]) => L(`${c.label} ${catCount[k]} 組`, `${c.label}: ${catCount[k]}`)).join(L('｜', ' | '))}</p>
      <p style="margin-top:4px; font-size:0.8rem; color:var(--text-muted);">${L('月、金看愛戀；要結婚看月；要走得長遠看土、冥。兩人的月同星座會很親密。', 'The Moon and Venus show romance; for marriage look at the Moon; for the long haul look at Saturn and Pluto. Two Moons in the same sign feel very close.')}</p>
    </div>
    ${synastryHits.slice(0, 8).map(h => `
      <div class="reading-card love-card">
        <h4>
          <span class="aspect-badge aspect-${h.asp.type}">${h.asp.name}</span>
          ${esc(currentChart.profile_name)} ${h.pa.name} × ${esc(partnerObj.profile_name)} ${h.pb.name}${L(`（誤差 ${h.asp.orb}°）`, ` (orb ${h.asp.orb}°)`)}
        </h4>
        ${h.cats.length ? `<p style="margin-bottom:4px;">${h.cats.map(c => `<span class="aspect-badge" style="background:rgba(244,114,182,0.16); color:#f9a8d4;">${SYNASTRY_CATEGORY[c].label}</span>`).join('')}</p>` : ''}
        <p>${L(`${h.asp.vibe}；合盤中 120°／60° 帶來順暢共鳴，90°／180° 則凸顯需要磨合與學習的差異點。`, `${h.asp.vibe}. In synastry, 120°/60° bring easy resonance, while 90°/180° highlight differences you need to work through and learn from.`)}</p>
        ${h.cats.length ? `<p style="margin-top:4px; color:#d8b4fe;">📒 ${h.cats.map(c => SYNASTRY_CATEGORY_NOTE[c]).join(L('', ' '))}</p>` : ''}
      </div>
    `).join('')}
  `;
  document.getElementById('synastryResults').innerHTML = synastryHtml;

  const topTwoText = scored.slice(0, 2).map(s => L(`${s.name}(${s.pts}分)`, `${s.name} (${s.pts} pts)`)).join(L('、', ', '));
  const topSynText = synastryHits.slice(0, 3).map(h => `• ${h.pa.name} ${h.asp.name} ${h.pb.name}${h.cats.length ? L('（', ' (') + h.cats.map(c => SYNASTRY_CATEGORY[c].label.slice(2).trim()).join(L('、', ', ')) + L('）', ')') : ''}`).join('\n') || L('• 互動相位平穩，重在日常溝通與宮位落點', '• Calm aspects between you; the focus is everyday communication and house overlays');

  lastLoveShareSummary = LANG === 'en'
    ? `【✦ Star Whispers ✦ Star lovers & synastry】\n` +
      `For: ${currentChart.profile_name} | Top types: ${topTwoText}\n` +
      `Partner: ${partnerObj.profile_name} (Venus in house ${venusInBHouse} / Mars in house ${marsInBHouse})\n` +
      `Key aspects:\n${topSynText}`
    : `【✦ 星語占卜 ✦ 星際戀人與雙人合盤】\n` +
      `分析對象：${currentChart.profile_name}｜前二傾向：${topTwoText}\n` +
      `配對對象：${partnerObj.profile_name}（金入${venusInBHouse}宮／火入${marsInBHouse}宮）\n` +
      `重點互動相位：\n${topSynText}`;
}

// =========================================================================
// 【模組二：占星骰子資料與邏輯】
// =========================================================================
const DICE_PLANETS = [
  { key: 'SUN', name: '太陽', symbol: '☉', desc: '核心目標、自我意志、顯化與舞台焦點。' },
  { key: 'MOON', name: '月亮', symbol: '☽', desc: '內在情緒、安全感需求、直覺反應與日常習慣。' },
  { key: 'MERCURY', name: '水星', symbol: '☿', desc: '溝通表達、資訊傳遞、思考邏輯與短期協調。' },
  { key: 'VENUS', name: '金星', symbol: '♀', desc: '情感和諧、價值吸引、美感偏好與合作利益。' },
  { key: 'MARS', name: '火星', symbol: '♂', desc: '行動衝勁、決斷執行、競爭突破與能量釋放。' },
  { key: 'JUPITER', name: '木星', symbol: '♃', desc: '幸運擴張、貴人機遇、樂觀信念與視野提升。' },
  { key: 'SATURN', name: '土星', symbol: '♄', desc: '現實考驗、責任結構、時間累積與界限規範。' },
  { key: 'URANUS', name: '天王星', symbol: '♅', desc: '突發轉折、打破常規、獨立創新與意外驚喜。' },
  { key: 'NEPTUNE', name: '海王星', symbol: '♆', desc: '靈感直覺、理想憧憬、模糊消融與身心沉澱。' },
  { key: 'PLUTO', name: '冥王星', symbol: '♇', desc: '深度轉化、徹底重塑、執著洞察與核心權力。' },
  { key: 'NORTH_NODE', name: '北交點', symbol: '☊', desc: '未來成長方向、靈魂課題與值得跨出的新領域。' },
  { key: 'SOUTH_NODE', name: '南交點', symbol: '☋', desc: '過往慣性模式、熟悉舒適圈與需要釋放的包袱。' },
  { key: 'CHIRON', name: '凱龍星', symbol: '⚷', desc: '內在敏感痛點的覺察、自我療癒與轉化為助人智慧的契機。' }
];

const DICE_HOUSES = [
  { num: 'Ⅰ', name: '第 1 宮（命宮）', desc: '事件直接取決於你自身的態度、行動力與第一線表現。' },
  { num: 'Ⅱ', name: '第 2 宮（財帛宮）', desc: '聚焦於實際收益、財務資源、個人價值與物質穩定度。' },
  { num: 'Ⅲ', name: '第 3 宮（兄弟宮）', desc: '關鍵在於訊息溝通、文書往來、學習調整與周邊人際互動。' },
  { num: 'Ⅳ', name: '第 4 宮（田宅宮）', desc: '核心連結家庭家人、居住環境、內心安全感與根基建立。' },
  { num: 'Ⅴ', name: '第 5 宮（子女宮）', desc: '涉及戀愛桃花、創意才華、個人表現與享受當下的熱情。' },
  { num: 'Ⅵ', name: '第 6 宮（奴僕宮）', desc: '落實在日常工作細節、職場分工、執行效率與身心健康。' },
  { num: 'Ⅶ', name: '第 7 宮（夫妻宮）', desc: '重點在於一對一關係、合作夥伴、客戶對象與雙方協議。' },
  { num: 'Ⅷ', name: '第 8 宮（疾厄宮）', desc: '牽動深層信任、資源整合、投資偏財與心理層面的轉化。' },
  { num: 'Ⅸ', name: '第 9 宮（遷移宮）', desc: '指向長遠規劃、進修深造、跨界發展或遠行外部機會。' },
  { num: 'Ⅹ', name: '第 10 宮（官祿宮）', desc: '攸關事業成就、上司評價、公開名聲與長遠職涯目標。' },
  { num: 'Ⅺ', name: '第 11 宮（福德宮）', desc: '與團隊社群、朋友人脈、共同願景及未來計畫息息相關。' },
  { num: 'Ⅻ', name: '第 12 宮（玄秘宮）', desc: '適合幕後籌備、靜心觀察、釋放壓力或處理隱藏未明之事。' }
];

let lastDiceResult = null;


// 占星骰子：手札規則（廟旺落陷判斷過度或不足、南交點追問、問法提醒）
function diceDignityText(p, s, dignity) {
  if (!dignity) return '';
  const signName = s.name.replace('座', '');
  if (dignity.level === 'dom' || dignity.level === 'exalt') {
    return L(`${p.name}${signName}是「${dignity.label}」（${dignity.score} 分）：能量可以充分發揮${dignity.note ? '，' + dignity.note : ''}。也要留意是否用力過度。`,
      `${p.name} in ${signName} is in “${dignity.label}” (${dignity.score} points): the energy can be fully expressed${dignity.note ? '; ' + dignity.note : ''}. Watch that you don’t overdo it.`);
  }
  if (dignity.level === 'det' || dignity.level === 'fall') {
    return L(`${p.name}${signName}是「${dignity.label}」（${dignity.score} 分）：能量不足或受阻${dignity.note ? '，' + dignity.note : ''}。這件事需要多一點調整與耐心。`,
      `${p.name} in ${signName} is in “${dignity.label}” (${dignity.score} points): the energy is weak or blocked${dignity.note ? '; ' + dignity.note : ''}. This matter needs a bit more adjustment and patience.`);
  }
  return L(`${p.name}${signName}不在廟旺落陷的位置，能量平穩，看你怎麼運用。`, `${p.name} in ${signName} has no special dignity: the energy is steady, and it is up to you how you use it.`);
}

function diceExtraReadingsHtml(p, s, dignity, question) {
  const cards = [];
  const dText = diceDignityText(p, s, dignity);
  if (dText) {
    cards.push(`
      <div class="reading-card">
        <h4><span>${L('⚖️ 能量狀態：', '⚖️ Energy state: ')}${dignity.level === 'peregrine' ? L('平', 'Peregrine') : dignity.label}</span></h4>
        <p>${dText}</p>
        <p style="margin-top:4px; font-size:0.8rem; color:var(--text-muted);">${L('📒 骰子沒有正逆位，用廟旺落陷判斷行星發展到什麼狀態：過度或不足。', '📒 Dice have no upright or reversed; dignity shows how far the planet’s energy has developed: too much or too little.')}</p>
      </div>
    `);
  }
  if (p.key === 'SOUTH_NODE') {
    cards.push(`
      <div class="reading-card">
        <h4><span>${L('🔁 擲出南交點', '🔁 You rolled the South Node')}</span></h4>
        <p>${L('啟動了過去的什麼。建議繼續追問：「這件事對我的幫助是什麼？」', 'Something from the past has been switched on. Try asking next: “How does this help me?”')}</p>
      </div>
    `);
  }
  if (question && (/(會不會|是不是|是否|能不能|可不可以|有沒有|要不要|嗎[？?]?$)/.test(question) || /^\s*(will|is|are|am|do|does|did|can|could|should|would|has|have)\b/i.test(question))) {
    cards.push(`
      <div class="reading-card">
        <h4><span>${L('💡 問法小提醒', '💡 A tip on asking')}</span></h4>
        <p>${L('占星骰子沒有「是否」的答案，只有「如何」。可以改問：「如何被完成？」「如何才能做到？」「他對我感覺如何？」', 'Astro dice don’t answer “yes or no”, only “how”. Try asking instead: “How will this get done?” “How can I make it happen?” “How does he feel about me?”')}</p>
      </div>
    `);
  }
  return cards.join('');
}

function rollAstroDice() {
  const btn = document.getElementById('rollBtn');
  const diceEls = ['die-planet', 'die-sign', 'die-house'].map(id => document.getElementById(id));
  btn.disabled = true;
  diceEls.forEach(el => el.classList.add('rolling'));

  setTimeout(() => {
    diceEls.forEach(el => el.classList.remove('rolling'));
    btn.disabled = false;

    const p = DICE_PLANETS[Math.floor(Math.random() * DICE_PLANETS.length)];
    const s = ZODIAC_SIGNS[Math.floor(Math.random() * ZODIAC_SIGNS.length)];
    const h = DICE_HOUSES[Math.floor(Math.random() * DICE_HOUSES.length)];

    const q = document.getElementById('diceQuestion').value.trim();
    lastDiceResult = { question: q, planet: p, sign: s, house: h, dignity: getDignity(p.key, s.key) };
    renderDiceResult(lastDiceResult);
    document.getElementById('diceResultBox').classList.remove('hidden');
    revealResult(document.getElementById('diceResultBox'));
  }, 650);
}

// v3.10.0：畫出骰子結果（切換語言時用同一組骰子重畫）
function renderDiceResult(r) {
  const { planet: p, sign: s, house: h, question: q } = r;
  // 能量狀態的文字跟著語言走，所以每次重畫都重新算
  r.dignity = getDignity(p.key, s.key);
  document.getElementById('sym-planet').innerHTML = getIconHtml(p.key, p.symbol, 46);
  document.getElementById('name-planet').textContent = p.name;
  document.getElementById('sym-sign').innerHTML = getIconHtml(s.key, s.symbol, 46);
  document.getElementById('name-sign').textContent = s.name;
  document.getElementById('sym-house').textContent = h.num;
  document.getElementById('name-house').textContent = h.name;
  document.getElementById('diceReadings').innerHTML = `
      <div class="reading-card">
        <h4>${getIconHtml(p.key, p.symbol, 24)}<span>${L('行星能量：', 'Planet energy: ')}${p.name}</span></h4>
        <p>${p.desc}</p>
      </div>
      <div class="reading-card">
        <h4>${getIconHtml(s.key, s.symbol, 24)}<span>${L('表現方式：', 'How it shows up: ')}${s.name}</span></h4>
        <p>${L(`事情將以「${s.trait}」的方式呈現與推進。`, `Things will unfold and move forward through ${s.trait}.`)}</p>
      </div>
      <div class="reading-card">
        <h4><span>${h.num} ${L('發生領域：', 'Area of life: ')}${h.name}</span></h4>
        <p>${h.desc}</p>
      </div>
      ${diceExtraReadingsHtml(p, s, r.dignity, esc(q))}
    `;
}

// =========================================================================
// 【模組三：多牌卡占卜室 (v3.1) — Lightbox 大圖＋講義深度解讀＋實戰牌陣】
// =========================================================================
const MAJOR_ARCANA = [
  { id: 0, name: '愚者', icon: '🃏', is_major: true, up: '純真起點、勇敢冒險、無畏探索新旅程', rev: '盲目衝動、缺乏規劃、過度天真' },
  { id: 1, name: '魔術師', icon: '🪄', is_major: true, up: '資源齊備、主動創造、掌握溝通與行動主動權', rev: '能力分散、猶豫未決、溝通誤導' },
  { id: 2, name: '女祭司', icon: '🌙', is_major: true, up: '靜心直覺、內在智慧、觀察局勢而不急於表態', rev: '情緒壓抑、過度多疑、忽略內心聲音' },
  { id: 3, name: '皇后', icon: '👑', is_major: true, up: '豐盛滋養、創造力綻放、關係和諧與享受成果', rev: '過度依賴、停滯怠惰、感情索求無度' },
  { id: 4, name: '皇帝', icon: '🏛️', is_major: true, up: '建立秩序、理性決策、穩定掌控與責任擔當', rev: '過度控制、固執己見、缺乏彈性' },
  { id: 5, name: '教皇', icon: '🔑', is_major: true, up: '遵循正統、貴人指點、制度規範與精神傳承', rev: '打破傳統、思想受限、盲從教條' },
  { id: 6, name: '戀人', icon: '💞', is_major: true, up: '真誠契合、重要選擇、價值觀一致的合作夥伴', rev: '關係失衡、猶豫不決、價值觀分歧' },
  { id: 7, name: '戰車', icon: '🛡️', is_major: true, up: '意志堅定、克服阻力、快速推進並贏得勝利', rev: '方向失控、急躁冒進、內在衝突' },
  { id: 8, name: '力量', icon: '🦁', is_major: true, up: '以柔克剛、內在勇氣、耐心馴服困境與自信', rev: '自我懷疑、失去耐心、情緒失控' },
  { id: 9, name: '隱者', icon: '🕯️', is_major: true, up: '獨處沉思、尋求真相、階段性退居幕後整理', rev: '孤立封閉、逃避現實、過度鑽牛角尖' },
  { id: 10, name: '命運之輪', icon: '🎡', is_major: true, up: '契機轉動、順勢而為、好運循環與關鍵轉折', rev: '時機未到、抗拒改變、重複舊有循環' },
  { id: 11, name: '正義', icon: '⚖️', is_major: true, up: '公平裁決、因果平衡、理性評估與契約落實', rev: '偏頗失衡、逃避責任、標準不一' },
  { id: 12, name: '倒吊人', icon: '⏳', is_major: true, up: '換位思考、暫時等待、以退為進的視角轉換', rev: '無謂犧牲、僵持停滯、不願放手' },
  { id: 13, name: '死神', icon: '🦋', is_major: true, up: '徹底結束舊局、斷捨離、迎接全新階段重生', rev: '抗拒告別、拖延轉型、執著於過去' },
  { id: 14, name: '節制', icon: '🏺', is_major: true, up: '協調融合、循序漸進、身心平衡與耐心溝通', rev: '失衡極端、缺乏節制、溝通步調不一' },
  { id: 15, name: '惡魔', icon: '⛓️', is_major: true, up: '強烈渴望、物質誘惑、看清束縛自己的執念', rev: '掙脫枷鎖、覺醒獨立、擺脫不良依賴' },
  { id: 16, name: '高塔', icon: '⚡', is_major: true, up: '突發劇變、打破假象、重建更穩固的基礎', rev: '勉強維持現狀、延遲危機、內部震盪' },
  { id: 17, name: '星星', icon: '⭐', is_major: true, up: '希望療癒、靈感湧現、平靜信任未來方向', rev: '信心動搖、期待落空、過度理想化' },
  { id: 18, name: '月亮', icon: '🌊', is_major: true, up: '潛意識浮現、敏銳直覺、在迷霧中保持覺察', rev: '迷霧漸散、真相浮現、釋放內心不安' },
  { id: 19, name: '太陽', icon: '☀️', is_major: true, up: '光明成功、坦率活力、清晰明確的好消息', rev: '短暫陰霾、過度樂觀、能量略顯疲乏' },
  { id: 20, name: '審判', icon: '📯', is_major: true, up: '關鍵覺醒、過去努力獲得回應、做出明確決定', rev: '猶豫逃避、自我批判、錯失召喚時機' },
  { id: 21, name: '世界', icon: '🌍', is_major: true, up: '圓滿達成、階段整合、跨越門檻邁向新高度', rev: '尚差臨門一腳、未竟全功、缺乏收尾' }
];

const SUITS = [
  { key: 'WANDS', name: '權杖', icon: '🔥', domain: '行動熱情與事業推進' },
  { key: 'CUPS', name: '聖杯', icon: '🏆', domain: '情感交流與內心感受' },
  { key: 'SWORDS', name: '寶劍', icon: '⚔️', domain: '思維決斷與溝通挑戰' },
  { key: 'PENTACLES', name: '錢幣', icon: '🪙', domain: '務實財務與工作成果' }
];

const RANKS = [
  { r: '王牌', up: '全新機會與能量萌芽', rev: '延遲啟動或資源分散' },
  { r: '二', up: '平衡選擇與初步規劃', rev: '猶豫不決或協調失衡' },
  { r: '三', up: '團隊合作與階段擴展', rev: '步調不一或溝通阻礙' },
  { r: '四', up: '穩固基礎與暫時休憩', rev: '過度保守或僵化停滯' },
  { r: '五', up: '競爭磨合與調整考驗', rev: '衝突緩和與走出低潮' },
  { r: '六', up: '順暢推進與和諧回饋', rev: '付出與回報暫時失衡' },
  { r: '七', up: '堅持立場與策略評估', rev: '防備過重或方向動搖' },
  { r: '八', up: '專注投入與快速進展', rev: '重複內耗或進度受阻' },
  { r: '九', up: '接近成熟與獨立自信', rev: '壓力緊繃或過度防禦' },
  { r: '十', up: '圓滿收成與責任承擔', rev: '負擔過重或需要釋放' },
  { r: '侍者', up: '好奇學習與新消息傳來', rev: '經驗不足或訊息延誤' },
  { r: '騎士', up: '積極奔赴與明確行動力', rev: '衝動魯莽或方向偏離' },
  { r: '皇后', up: '成熟滋養與穩定掌控力', rev: '情緒波動或過度操心' },
  { r: '國王', up: '專業領導與全局決策力', rev: '固執專斷或失去彈性' }
];

const FULL_TAROT_DECK = [
  ...MAJOR_ARCANA.map(c => ({
    deck_id: 'waite',
    card_id: c.id,
    name: c.name,
    name_en: '',
    category: '大阿爾克那',
    is_major: true,
    icon: c.icon,
    core_meaning: c.up,
    reversed_meaning: c.rev,
    details: null
  })),
  ...SUITS.flatMap((s, sIdx) =>
    RANKS.map((rk, rIdx) => ({
      deck_id: 'waite',
      card_id: 22 + sIdx * 14 + rIdx,
      name: `${s.name}${rk.r}`,
      name_en: '',
      category: s.name,
      is_major: false,
      icon: s.icon,
      core_meaning: `在「${s.domain}」層面展現${rk.up}。`,
      reversed_meaning: `在「${s.domain}」層面需留意${rk.rev}。`,
      details: null
    }))
  )
];


// =========================================================================
// 【🃏 偉特塔羅：英文版（v3.9.1）】
// 英文模式下，偉特牌名依花色＋等級（或大牌編號）換成英文，牌義用下面的英文版。
// Supabase 牌庫裡的詳細解讀（元素／家庭／感情／事業／提醒）等使用者匯出資料後再補上英文。
// =========================================================================
const WAITE_MAJOR_NAMES_EN = ['The Fool', 'The Magician', 'The High Priestess', 'The Empress', 'The Emperor', 'The Hierophant', 'The Lovers', 'The Chariot', 'Strength', 'The Hermit', 'Wheel of Fortune', 'Justice', 'The Hanged Man', 'Death', 'Temperance', 'The Devil', 'The Tower', 'The Star', 'The Moon', 'The Sun', 'Judgement', 'The World'];
const MAJOR_ARCANA_EN = [
  { up: 'An innocent beginning, brave adventure, fearlessly exploring a new journey', rev: 'Blind impulse, lack of planning, being too naive' },
  { up: 'Resources at hand, active creation, taking the lead in communication and action', rev: 'Scattered abilities, indecision, misleading communication' },
  { up: 'Quiet intuition, inner wisdom, watching the situation without rushing to take a stand', rev: 'Suppressed emotions, too much suspicion, ignoring your inner voice' },
  { up: 'Abundance and nurture, creativity in bloom, harmony in relationships and enjoying the fruits', rev: 'Over-dependence, stagnation and idleness, endless emotional demands' },
  { up: 'Building order, rational decisions, steady control and taking responsibility', rev: 'Too much control, stubbornness, lack of flexibility' },
  { up: 'Following tradition, guidance from a mentor, rules and spiritual heritage', rev: 'Breaking tradition, limited thinking, blindly following dogma' },
  { up: 'A sincere match, an important choice, a partner who shares your values', rev: 'An unbalanced relationship, indecision, clashing values' },
  { up: 'Firm will, overcoming resistance, pushing ahead fast and winning', rev: 'Losing direction, rushing recklessly, inner conflict' },
  { up: 'Gentleness overcoming force, inner courage, patiently taming difficulties with confidence', rev: 'Self-doubt, losing patience, emotions out of control' },
  { up: 'Quiet reflection, seeking the truth, stepping back for a while to sort things out', rev: 'Isolation, escaping reality, overthinking' },
  { up: 'The wheel turns, going with the flow, a lucky cycle and a key turning point', rev: 'The time isn’t right, resisting change, repeating old cycles' },
  { up: 'A fair judgment, cause and effect in balance, rational assessment and keeping agreements', rev: 'Bias and imbalance, avoiding responsibility, double standards' },
  { up: 'Seeing from another angle, waiting for now, stepping back to move forward', rev: 'Pointless sacrifice, deadlock, unwilling to let go' },
  { up: 'A complete ending of the old, clearing out, welcoming rebirth into a new stage', rev: 'Resisting goodbyes, delaying change, clinging to the past' },
  { up: 'Blending and harmony, step-by-step progress, balance of body and mind, patient communication', rev: 'Imbalance and extremes, lack of moderation, out of step in communication' },
  { up: 'Strong desire, material temptation, seeing the attachments that bind you', rev: 'Breaking the chains, awakening and independence, leaving unhealthy dependence' },
  { up: 'Sudden upheaval, shattering illusions, rebuilding on firmer ground', rev: 'Barely holding things together, delaying a crisis, inner shake-up' },
  { up: 'Hope and healing, inspiration flowing, calm trust in the future', rev: 'Shaken confidence, dashed expectations, too idealistic' },
  { up: 'The unconscious surfacing, sharp intuition, staying aware in the fog', rev: 'The fog lifting, the truth coming out, releasing inner unease' },
  { up: 'Bright success, openness and vitality, clear good news', rev: 'A brief cloud, over-optimism, energy a little drained' },
  { up: 'A key awakening, past efforts answered, making a clear decision', rev: 'Hesitation and avoidance, self-criticism, missing the call' },
  { up: 'Fulfilment, integrating a stage, crossing a threshold to a new level', rev: 'One last step to go, unfinished business, lack of closure' }
];
const WAITE_SUIT_EN = {
  W: { name: 'Wands', domain: 'action, passion and career progress' },
  C: { name: 'Cups', domain: 'feelings and the inner heart' },
  S: { name: 'Swords', domain: 'thinking, decisions and communication challenges' },
  P: { name: 'Pentacles', domain: 'practical money matters and work results' }
};
const WAITE_RANK_EN = {
  A: { r: 'Ace', up: 'a new opportunity and energy sprouting', rev: 'a delayed start or scattered resources' },
  2: { r: 'Two', up: 'balanced choices and early planning', rev: 'indecision or poor coordination' },
  3: { r: 'Three', up: 'teamwork and expansion', rev: 'being out of step or blocked communication' },
  4: { r: 'Four', up: 'a solid base and a brief rest', rev: 'being too cautious or stuck' },
  5: { r: 'Five', up: 'competition, friction and testing adjustments', rev: 'conflict easing and coming out of a low' },
  6: { r: 'Six', up: 'smooth progress and harmonious returns', rev: 'giving and receiving temporarily out of balance' },
  7: { r: 'Seven', up: 'holding your ground and weighing strategy', rev: 'being too guarded or wavering' },
  8: { r: 'Eight', up: 'focused effort and fast progress', rev: 'going in circles or progress blocked' },
  9: { r: 'Nine', up: 'nearing maturity and independent confidence', rev: 'tension or over-defensiveness' },
  10: { r: 'Ten', up: 'a full harvest and taking on responsibility', rev: 'too heavy a load, needing release' },
  P: { r: 'Page', up: 'curious learning and news arriving', rev: 'inexperience or delayed news' },
  N: { r: 'Knight', up: 'eager pursuit and clear action', rev: 'recklessness or going off course' },
  Q: { r: 'Queen', up: 'mature nurturing and steady control', rev: 'emotional ups and downs or worrying too much' },
  K: { r: 'King', up: 'professional leadership and big-picture decisions', rev: 'stubborn rule or losing flexibility' }
};

// 偉特牌代號 → card_id（Supabase 和內建牌庫的編號規則相同：22 起依序為權杖、聖杯、寶劍、金幣，各 14 張：王牌、二～十、侍者、騎士、皇后、國王）
function waiteKeyToId(key) {
  if (!key) return null;
  if (key[0] === 'M') return Number(key.slice(1));
  const suit = { W: 0, C: 1, S: 2, P: 3 }[key[0]];
  const rank = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'P', 'N', 'Q', 'K'].indexOf(key.slice(1));
  return suit === undefined || rank < 0 ? null : 22 + suit * 14 + rank;
}

// 把偉特牌（Supabase 或內建）換成英文版；只在英文模式使用
function waiteCardEn(card) {
  const key = cardSignalKey(card);
  if (!key) return card;
  // v3.9.2：有完整英文牌義（en_data.js 的 WAITE_EN）就用它
  const full = typeof WAITE_EN !== 'undefined' ? WAITE_EN[waiteKeyToId(key)] : null;
  if (full) {
    const isMajor = key[0] === 'M';
    const details = { astro: full[6], love: full[4], work: full[5] };
    if (full[3]) details.home = full[3];
    if (full[7]) details.advice = full[7];
    return Object.assign({}, card, {
      name: full[0], name_en: '',
      category: isMajor ? 'Major Arcana' : WAITE_SUIT_EN[key[0]].name,
      core_meaning: full[1], reversed_meaning: full[2], details
    });
  }
  let name, up, rev, category;
  if (key[0] === 'M') {
    const n = Number(key.slice(1));
    name = WAITE_MAJOR_NAMES_EN[n] || card.name;
    up = MAJOR_ARCANA_EN[n] ? MAJOR_ARCANA_EN[n].up : card.core_meaning;
    rev = MAJOR_ARCANA_EN[n] ? MAJOR_ARCANA_EN[n].rev : card.reversed_meaning;
    category = 'Major Arcana';
  } else {
    const s = WAITE_SUIT_EN[key[0]];
    const rk = WAITE_RANK_EN[key.slice(1)];
    if (!s || !rk) return card;
    name = `${rk.r} of ${s.name}`;
    up = `In ${s.domain}: ${rk.up}.`;
    rev = `In ${s.domain}, watch out for ${rk.rev}.`;
    category = s.name;
  }
  return Object.assign({}, card, { name, name_en: '', category, core_meaning: up, reversed_meaning: rev, details: null });
}

// 個性＆靈魂牌：關鍵字、外在個性、靈魂課題
const PS_MAJOR_TEXT_EN = {
  0: { keyword: 'Free adventure', personality: 'Innocent and open, unbound by frameworks; you love to set off on a whim and embrace the unknown.', soul: 'Learn to trust the flow of life and take each step bravely with a beginner’s heart.' },
  1: { keyword: 'Creating and manifesting', personality: 'Clever, nimble and expressive; good at pulling resources together to turn ideas into reality.', soul: 'Learn to focus your will and use your gifts for meaningful creation.' },
  2: { keyword: 'Intuitive wisdom', personality: 'Quiet, perceptive and observant, with a rich inner world; you don’t take sides easily.', soul: 'Learn to trust your intuition and inner voice, and find answers in stillness.' },
  3: { keyword: 'Abundance and nurture', personality: 'Warm, accepting and with a sense of beauty; you enjoy life and love caring for others.', soul: 'Learn to nourish and care for yourself as well as others.' },
  4: { keyword: 'Order and responsibility', personality: 'Practical, steady and principled; good at building structure and taking responsibility.', soul: 'Learn to protect others with steady strength rather than trading control for security.' },
  5: { keyword: 'Tradition and belief', personality: 'You value rules and values, love to learn and are suited to teaching others.', soul: 'Learn to find beliefs of your own and inspire those around you with wisdom.' },
  6: { keyword: 'Relationship choices', personality: 'Affectionate and longing for a true match; you often choose between relationships and values.', soul: 'Learn to choose by your heart and stay whole within love.' },
  7: { keyword: 'Willpower moving forward', personality: 'Clear goals and strong drive; you push on even against resistance.', soul: 'Learn to master inner conflict so will and feeling move forward together.' },
  8: { keyword: 'Gentle strength', personality: 'Soft outside and strong inside, patient, able to defuse conflict gently.', soul: 'Learn to face inner fears and instincts with compassion and courage.' },
  9: { keyword: 'Looking within for truth', personality: 'You like solitude and thinking and seek the truth, with the air of a sage.', soul: 'Learn to find your inner lamp in solitude and be willing to light the way for others.' },
  10: { keyword: 'Riding the turns', personality: 'Many ups, downs and turning points; adaptable, and you often meet key opportunities.', soul: 'Learn to accept the cycles of change and see a bigger plan as the wheel turns.' },
  11: { keyword: 'Balance and fairness', personality: 'Rational, objective and fair-minded; you weigh things carefully before deciding.', soul: 'Learn to take responsibility for your choices and find balance in cause and effect.' },
  12: { keyword: 'Seeing from another side', personality: 'Willing to wait and give; you often see things from a different angle.', soul: 'Learn to surrender and let go, gaining a new view in the pause.' },
  13: { keyword: 'Transformation and rebirth', personality: 'You have been through many endings and new starts and are very resilient.', soul: 'Learn to clear out and bravely say goodbye to old patterns to welcome new life.' },
  14: { keyword: 'Harmony and blending', personality: 'A good coordinator with a steady pace, able to find the middle way between opposites.', soul: 'Learn to integrate the different sides of yourself and balance body and mind.' },
  15: { keyword: 'Awareness of desire', personality: 'Charismatic and ambitious, with strong desires for material and emotional things.', soul: 'Learn to see the attachments that bind you and regain freedom from dependence.' },
  16: { keyword: 'Breakthrough and rebuilding', personality: 'Direct and willing to shatter illusions; your life often has sudden turns.', soul: 'Learn to rebuild a truer, firmer foundation after upheaval.' },
  17: { keyword: 'Hope and healing', personality: 'Idealistic, gentle and optimistic; you bring others hope and inspiration.', soul: 'Learn to keep believing after loss and become a healing light for others.' },
  18: { keyword: 'Unconscious intuition', personality: 'Very sensitive and imaginative, with noticeable emotional ups and downs.', soul: 'Learn to pass through inner fog and unease and trust your feelings.' },
  19: { keyword: 'Light and joy', personality: 'Cheerful, warm, confident and lively, with a natural infectious energy.', soul: 'Learn to let your true self shine while warming those around you.' },
  20: { keyword: 'Awakening call', personality: 'A sense of mission; you often make major decisions at key moments.', soul: 'Learn to answer your inner call, forgive the past and move into a new stage.' },
  21: { keyword: 'Wholeness and integration', personality: 'Broad-minded and seeking completeness; good at seeing things through to the end.', soul: 'Learn to integrate your life experience and cross the threshold to a higher level.' }
};
const PS_ROLE_EN = { '個性牌': 'Personality card', '靈魂牌': 'Soul card', '隱藏牌': 'Hidden card', '個性牌＝靈魂牌': 'Personality = Soul card' };
function psRoleLabel(role) { return L(role, PS_ROLE_EN[role] || role); }
function psText(num) { return LANG === 'en' ? PS_MAJOR_TEXT_EN[num] : PS_MAJOR_TEXT[num]; }

// 牌義整理（工作篇／感情篇）的標籤
const CARD_SIGNAL_LABEL_EN = {
  '加薪': 'Raise', '升職': 'Promotion', '意外之財': 'Windfall', '小人': 'Someone working against you', '貴人': 'Helpful person',
  '出差': 'Business trip', '出國': 'Going abroad', '離職／轉職': 'Leaving / changing jobs', '失業': 'Losing your job',
  '減薪、破財': 'Pay cut / losing money', '有新工作': 'New job', '突然倒閉／被資遣': 'Sudden closure / being laid off', '欺騙': 'Deception',
  '新戀情': 'New romance', '特殊愛': 'Special love', '曖昧': 'Flirting / undefined', '地下情': 'Secret affair', '結婚': 'Marriage',
  '懷孕': 'Pregnancy', '離婚': 'Divorce', '分手': 'Break-up', '三角戀': 'Love triangle', '一夜情': 'One-night stand', '欺騙感情': 'Deception in love'
};
const CARD_SIGNAL_NOTE_EN = { '性': 'sexual', '精神、柏拉圖之愛': 'spiritual, platonic love', '用情深': 'deep feelings', '心靈': 'of the heart' };
const COURT_LOVE_MEANING_EN = { S: 'only thinking about it, no action yet', W: 'taking action', C: 'wants a relationship', P: 'practical considerations' };
const SUIT_LABEL_EN = { S: 'Swords', W: 'Wands', C: 'Cups', P: 'Pentacles' };

// 6 副牌卡擴充架構設定（目前啟用 osho_zen 與 waite，其餘預留擴充）
// =========================================================================
// 【v3.6.5 守護天使指引卡】44 張（Daily Guidance from Your Angels）
// 每張：[中文名, 英文名, 天使訊息（濃縮改寫）, 課堂補充, 工作, 感情, 健康, 學業]
// 圖片放在 GitHub 的 angel/ 資料夾：01.jpg～44.jpg（依下面順序）
// =========================================================================
const ANGEL_RAW = [
  ["接受", "Acceptance", "用愛與包容看待自己和別人，關係就會被療癒。想批評時，改成為對方祝福。", "不要試圖控制或改變別人；放下強求，反而更平靜地得到想要的（或更好的）", "接受工作上任何的安排，把工作的困難交給天使。", "接受目前的感情狀況，或接受對方真實的樣貌。", "接受身體現在狀況，若生病接受目前的醫療方式。", "接受目前學習的狀況，若成績不理想也學習接受，可以請求天使協助。"],
  ["請求", "ASK", "天使尊重你的自由意志，所以要你開口請求。不論點子、勇氣、金錢或健康，大小事都可以請祂們幫忙。", "與其抱怨不如請求支援；也可以請身邊的人幫忙，或授權、聘請別人協助", "請求天使協助工作上所有的事。", "請求天使協助目前感情的困難，讓感情更順利。", "請求天使協助目前的身體不適處，獲得改善。", "請求天使協助學業上的阻礙，使學業進步。"],
  ["果決", "Assertiveness", "你覺得受委屈，是因為還沒把需求說清楚。請天使給你勇氣，溫柔而直接地說出真心話。", "直接面對問題；用坦誠與愛處理衝突；這是靈性成長的機會", "下定決心工作要如何做？或者換工作。", "下定決心對這段感情要如何做比較好。", "下定決心好好照顧身體或專心看醫生醫病。", "下定決心好好讀書，專心準備課業或考試。"],
  ["對自己誠實", "Be Honest with Yourself", "天使溫和地提醒：你在迴避自己真正的感受。誠實面對雖然需要改變，卻是最健康的做法。", "信任自己的感覺，即使別人不認同；不要把自己的力量交到別人手上", "誠實面對工作上的問題，天使會協助你。", "誠實面對感情上的問題，天使會協助你改善。", "誠實面對健康上的問題，天使會幫助你找回健康。", "誠實面對學業上的問題，天使會協助你學業進步。"],
  ["隱藏的祝福", "Blessing in Disguise", "眼前的困難其實是祈求的一部分回應，失去的會被更好的取代。不必害怕未來。", "一扇門關上，另一扇門打開；放下對結果的控制，選擇信任", "工作上所有的狀況，天使都會給予隱藏的祝福。", "感情上所有的狀況，天使都會給予隱藏的祝福。", "健康上所有的狀況，天使都會給予隱藏的祝福。", "學業上所有的狀況，天使都會給予隱藏的祝福。"],
  ["改變方向", "Change in Direction", "你的心意改變了，人生正轉往更好的方向。這段轉換期，天使會一路保護與引導。", "新的階段與新計畫正在醞釀；也可能與懷孕、生產或領養有關", "可以換新工作，或者可以轉換單位，或做不一樣性質的工作。", "可以換對象，或者改變和對方溝通的模式。", "可以換醫生治療，或者轉換新健康生活模式。", "可以轉系、轉校，或者改變新的讀書方法。"],
  ["孩童", "Child", "這件事與孩子有關：可能是你的孩子、想要孩子，或是你自己的內在孩童，他們都需要愛與陪伴。", "人生使命可能與幫助孩童有關；像小孩一樣單純，照顧內在孩童", "適合做孩童相關的工作。", "談感情時內心像小孩，比較純真或不成熟。", "照顧自己的內在孩童。若健康有狀況，可能與童年的創傷有關。", "適合讀和孩童相關的科系，如幼教系。"],
  ["淨化與排毒", "Cleanse & Detoxify", "你的身心變得更敏感，天使請你減少咖啡因、酒精、糖等刺激，清理身體與環境的能量。", "可請大天使拉斐爾協助戒除癮頭、大天使麥可清理低頻能量；遠離有害的關係", "清理工作環境及工作帶來的負面能量。", "清理感情中彼此帶來的負面能量。", "清理環境，以保持好能量。或者淨化身體，運用一些排毒的方法。", "清理讀書的環境，及同學間帶來的負面能量。"],
  ["創新計畫", "Creative Project", "你的靈魂需要創作的出口，寫作、音樂、手作、繪畫都好，重點是讓內在的藝術家自由發揮。", "開始一直拖延的有意義計畫，或去上一堂創意課程", "在工作之餘學習創意有關的課程，或者工作上開始一些創新計畫。", "彼此一起學習創意課程，增加彼此感情交流。", "做一些創新活動，或運動，讓身心平衡開心。", "參與一些自己喜愛的社團，或學習一些創意課程，來添增學習動力。"],
  ["邱比特", "Cupid", "天使看見你對愛的渴望。先喚醒自己對生命的愛，自然會吸引並體驗更多浪漫。", "讓生活多些浪漫美好；把感情的傷痛交給天使；清楚決定自己在感情上要什麼", "做自己喜愛的工作。", "先愛自己，等待新戀情。有對象者，二人已被愛神擁抱，好好相愛。", "好好愛自己，照顧自己的健康。", "所有的心思都在想談戀愛，不想讀書。"],
  ["白日夢", "Daydream", "多做白日夢能幫你接收靈感。放鬆、不強求，把冒出來的想法記下來。", "接受新機會、允許自己作大夢；和自己或別人腦力激盪", "想像工作如自己預期般的成功順利。", "想像已遇到自己的適合對象。", "想像自己很健康、平安。", "想像自己學業很好，一切all pass。"],
  ["能量工作", "Energy Work", "你會從靈氣、氣功等能量療癒中受益，人生使命也可能與能量工作有關。", "你對能量很敏感，要常清理自己與居家的能量；觀想白光或紫光保護自己", "適合從事和能量相關的工作。", "清理彼此間的負能量，讓雙方有好能量相處。", "有敏感體質，需清理身上的負能量，身體才會健康。", "可以去學習能量相關的課程，培養第二專長。"],
  ["企業家", "Entrepreneur", "你很適合為自己工作，想法、動力與自律都具備了，只差放下自我懷疑。", "創業的判斷沒錯；可以先用下班時間經營，再慢慢淡出目前的工作", "適合自己創業。", "目前不須要花時間在感情上，多花時間在自己的事業。", "全心投入在新的事業上，身體也會好。", "現在學習的科目或專業，是對未來創業所做的準備。"],
  ["家庭", "Family", "這個問題與家人有關：可能需要療癒某段家庭關係，或多一些家庭相聚的時間。", "家中可能有新成員；朋友如家人；原諒家人（包括自己）來解除舊模式", "可能做家庭企業的工作。", "想結婚和組織家庭。", "健康不好可能是受家族某人影響，或是家族遺傳疾病。", "是父母要求去讀的科系，或者為未來接家族企業而去讀的科系。"],
  ["專心服務", "Focus on Service", "別擔心收入或別人的眼光，把重心放在你能怎麼貢獻，用天賦服務他人，需求自然會被滿足。", "把金錢顧慮交給天使；遵從內在指引；緊張時就專心服務", "專心在現在工作，好好努力。", "專心在一段感情上，好好經營。", "專心治療疾病，或專心好好保健身體。", "專心讀書，心無旁鶩。"],
  ["新鮮空氣", "Fresh Air", "你在室內待太久了，身體與靈魂都需要新鮮空氣。打開窗、走到戶外親近大自然。", "戶外運動、曬太陽、親近樹木；也為陳腐的狀況或關係注入新鮮空氣", "暫放下工作，到戶外走走，轉換新能量。", "和伴侶到戶外走走，讓彼此感情更好。若無對象，自己到大自然放鬆一下。", "做做戶外運動或到大自然中吸收新鮮空氣，讓身體更好。", "暫放下學業，到戶外呼吸新鮮空氣，再回來讀書。"],
  ["施與受", "Giving & Receiving", "你在付出與接受之間失衡了。付出太多會覺得被利用，接受太多會內疚，試著回到平衡。", "關係中有付出也要有接受；這個狀況可能與男女能量的平衡有關", "在工作上要找到施與受平衡，工作才會順利。", "在感情上要施與受平衡，感情才能長久。", "要讓身心放鬆、平衡，身體才會健康。", "在學業要努力學習，定時複習功課，學業才會進步。"],
  ["就去做吧！", "Go for It", "你的祈禱已被聽見，繼續走在目前的路上，結果會是好的。", "不要遲疑，現在就是對的時機；你的點子是上天的啟發", "工作上想做的事就會去，會有好結果。", "想要去告白或主動追求對方，感情會有好結果。", "想對健康有益的事就去做，身體會有幫助。", "想要轉學、休學、轉系、考研究所等，自己在學業想如何做對自己比較好，就去做，會有好結果。"],
  ["使自己扎根", "Ground Yourself", "你的注意力飄得太高、和大地失去連結了。赤腳踩地、吃根莖類食物，讓自己落地。", "花時間園藝；調整飲食與生活習慣；說話與做事都要務實", "腳踏實地在工作上，認真負責去做。", "要以務實面去看待感情。", "調整飲食習慣，多吃大地的食物，光腳踩地接地氣。", "在學業一步一腳印的認真學習，才會有收穫。"],
  ["要有信心", "Have Confidence", "你做得到！完成任務所需的一切你都具備了，就算還不清楚怎麼做，也會一路被引導。", "活在當下，一次專注一步；把擔心交給天使", "對自己的工作要有信心。", "對自己的感情要有信心，並信任對方。", "對身體健康要有信心。", "對學業要有信心。"],
  ["心輪", "Heart Chakra", "答案就在你的心裡。越敞開心，越能感受愛、喜悅與平靜。", "觀想粉紅色光包圍心輪、佩戴粉晶；也要照顧心血管健康；好好真心交談", "問自己的內心想要什麼樣的工作？工作要如何表現？", "問自己的內心想要什麼樣的感情和對象？", "注意心血管疾病。", "問自己的內心在學業要達到什麼標準和程度？或者適不適合繼續讀書？"],
  ["純真", "Innocence", "這件事裡每個人本質上都是清白的。放下愧疚與批判，看見彼此內在的善。", "參考別人的觀點；原諒自己、放下遺憾；爭執可能源自誤會", "在工作上保持初衷，若對工作上人事物不滿意，釋放負面情緒，並交託給天使。", "保持當初相愛的那份純真之心。", "回到純真的本心，身體也會健康。", "保持當初來學習的心，遇到挫折不要放棄。"],
  ["喜悅", "Joy", "喜悅是最高頻率的能量，力量來自專注在喜悅上，它會為你吸引想要的未來。", "選擇帶來最多喜悅的做法；想像願望已實現的快樂感覺", "在工作上保持喜悅的心情，工作就會順利。", "保持喜悅的心情在任何感情上。", "保持喜悅的心情，身體也會好。", "保持喜悅的心情去學習，學習效果比較好。"],
  ["相吸定律", "Law of Attraction", "念頭會吸引同類的事。抱怨與擔心只會招來更多問題，每天想像事情已經圓滿解決。", "想著渴望而非擔心；能量提升後，會自然遠離低頻的關係與情境", "在工作想好的事情會發生，如升官、加薪等。", "想感情一切順心，感情也會變好。", "想自己身體很健康，也會平安無事。", "想自己的學業成績好，考上好學校等，都會夢想成真。"],
  ["放下你的過去", "Let Your Past Go", "過去的包袱讓你停滯、重複同樣的模式。保留學到的功課，其餘的放下。", "原諒傷害你的人，也原諒自己；最糟的已經過去", "放下過去在工作上遭受的挫折、不順心。", "放下過去感情和眷戀。", "放下所有過去的糾結，健康就沒問題。", "放下過去在學業上的挫折、壓力。"],
  ["人生使命", "Life Purpose", "不必辛苦尋找人生使命。專心把快樂帶給自己與他人，順著天分與熱情走就對了。", "把金錢或事業的顧慮交給天使；你正走在人生使命的道路上", "現在做的工作和自己的人生使命有關。", "暫時放下感情，專注在自己的人生使命上。", "專注在自己的人生使命上，身體健康就會好。", "現在所學習的課業，和自己的人生使命有關。"],
  ["聆聽", "Listen", "天使有話要對你說，請少說多聽。讓頭腦安靜下來，信任祈禱已被聽見。", "避開吵雜環境、關掉電視；你的聽覺正在變得更敏銳", "讓自己安靜下來聆聽自己對工作的渴望？", "聆聽內在的自己對感情的想法？", "聆聽內在的自己，如何照顧好身體？", "聆聽內在的自己，如何能讀好書？"],
  ["新夥伴", "New Partner", "一位新夥伴已經（或即將）出現，回應你的祈求，可能在事業、友誼或感情上。", "可能是靈魂伴侶；讓別人協助你、請教專家；也可能出現新寵物", "在工作上最近可能會有新主管、新同事進來公司。", "最近遇到的對象是自己的靈魂伴侶。", "最近有人介紹好醫生或好的健康方式。", "最近會認識新同學、新朋友。"],
  ["留意徵兆", "Notice the Signs", "最近反覆出現的羽毛、錢幣、蝴蝶等徵兆是真的，天使用它們告訴你祂們就在身邊。", "心愛的往生者在對你說「我愛你」；跟著徵兆走，它證實你在正確的路上", "留意工作上的任何狀況。", "留意自己感情的狀況。", "留意自己的健康狀況。", "留意自己的學業狀況。"],
  ["海洋", "The Ocean", "你和海洋有特別的連結，花點時間親近大海，它會療癒並啟發你。", "泡海鹽浴、多喝水；也可以學潛水、划船等海上活動", "工作休息一下、多喝水，或請特休去海邊走走。", "去海邊走走，舒緩心情，對自己的感情有幫助。", "去海邊走走或度假，讓身體放鬆一下，或者多喝水。", "暫時放下學業，去海邊走走，放鬆心情，再回來讀書會比較有效率。"],
  ["原諒的機會", "Opportunity to Forgive", "你厭倦了重複的負面模式。透過原諒釋放舊的怨恨，原諒不等於認同對方的行為。", "不責怪自己或別人；放下怒氣後，新的解決方法就會出現", "在工作上若對主管或同事不諒解，先原諒自己的過錯，其他交給天使處理。", "若對伴侶不諒解，給對方一次機會原諒他。", "若心中長期對一些人、事、物不諒解，要學習原諒，不然會影響自己的健康。", "若在學業遇到挫折或考不好，要原諒自己，再給自己一次改善的機會。"],
  ["大好時機", "Perfect Timing", "機會的大門已經打開，現在正是實現靈感的時機，不要再拖延。", "現在就採取行動、做出決定；過去的阻礙只是時機未到", "若要換工作是大好的時機，或任何工作上要改變都是對的時機。", "若有新感情，現在是大好時機，好好把握。", "現在是調理身體的好時機。", "現在學業上所做的任何決定都是好時機，可以勇敢去做。"],
  ["玩樂", "Play", "你最近太努力、太操心了，該放下工作去玩一下，玩樂會讓你回來時更有能量。", "把對玩樂的罪惡感交給天使；選單純好玩、不比輸贏的活動", "帶著玩樂的心情工作，或暫放工作去玩樂一下。", "帶著玩樂的心情談感情，不祈求有未來。對方對感情可能抱著玩玩的心態。", "放開心去玩樂一下，身體也會好。", "放下學業，開心去玩樂一下，再回來讀書。"],
  ["關係", "Relationship", "你正進入關係中更好的階段，像走出森林迎向陽光，只需要再堅持一下。", "信任你對這段關係的感覺；關係會有好的轉變（也可能是良性的結束）", "工作上的人際關係會變好。", "在感情上的關係也會漸入佳境。", "健康的問題，可能來自關係上的課題。", "在學校和同學的關係也慢慢變好。"],
  ["放手與臣服", "Release & Surrender", "你一直想靠自己解決，先放手臣服吧。臣服不是放棄，而是不再掙扎，信任更高的智慧。", "不必擔心祈求會怎麼被回應；放下掌控，避免關係中的權力鬥爭", "工作上所有問題，都交託給神或天使。", "感情上所有問題或擔憂，全交託給天使處理。", "健康有任何問題，除了看醫生外，其餘都交託給天使。", "學業上所有的問題，都交託給天使處理。"],
  ["犒賞自己", "Reward Yourself", "你最近付出太多，該犒賞自己了，用有意義的方式好好疼愛自己。", "今天休個假、奢侈一次；欣賞自己所做的一切", "最近工作太辛苦或有好表現，犒賞自己一下。", "最近感情付出太多，現在來好好犒賞自己。", "在健康上最近有好好保養身體、運動、吃好的食物。", "最近成績不錯，好好來犒賞自己。"],
  ["眼中盡是愛", "See Only Love", "越過表面的錯誤與誤會，只看見每個人心中的愛，狀況就會以意想不到的方式被療癒。", "看見別人內在的天使；把憤怒、傷痛與評判交給天使", "用愛的眼光看著自己工作、主管、同事。", "用愛的眼光看著所愛的人。", "用愛的眼光看待自己的身體、愛自己。", "用愛的眼光看著自己的學業、老師、同學。"],
  ["富足", "Shower of Abundance", "你對財務的祈求已被聽見。把對金錢的擔憂交給天使，聽從直覺，財務就會改善。", "撿到錢幣是天使的訊息；可能有意外之財；富足也包括時間與機會", "最近有好的工作機會或被加薪。", "最近在感情有新的想法去面對，或者遇到有錢的新對象。", "內在豐盛，身體健康。", "現在好好讀書，未來會找到薪水不錯的工作。"],
  ["穩定的發展", "Steady Progress", "你正在穩定地進步，別苛求自己和別人比較，看看自己已經走了多遠。", "即使覺得進度慢，你也在對的路上；欣賞自己", "目前的工作穩定發展。", "目前的感情穩定發展。若沒對象，可能會遇到穩定的對象。", "健康沒問題，各方面都很穩定。", "學業穩定進步中。"],
  ["不需要擔心", "There's Nothing to Worry About", "真的沒什麼好擔心的。擔憂會招來不想要的事，把它交給天使吧。", "狀況比你想像的好得多，會有好的結果", "工作一切順利，不用擔心。", "感情一切順心，不用擔心。", "健康很好，不用擔心。", "學業很順利，不用擔心。"],
  ["該是離開的時候", "Time to Go", "你心裡早就知道該離開了，只是因為忠誠與恐懼而猶豫。結束也是新的開始。", "一個週期要結束了；可請大天使麥可帶來勇氣", "可以換工作，或者離開工作上的負面情況，請天使處理。", "可以離開這段感情，或者離開感情傷痛，把傷痛交給天使。", "離開對疾病的負面想法，其餘交給天使處理。", "可以轉學、學系、畢業，或者在學業遇到困擾交給天使。"],
  ["可靠的指引", "Trustworthy Guidance", "你剛得到的點子真實可靠，是祈求的答案，可以安心開始進行。", "不用擔心細節，進行中會自然就緒；去做吧", "在工作上天使會給你可靠的指引，該如何做？", "在感情上天使會給你可靠的指引，如何去處理？", "在健康上天使會給你可靠的指引，該如何維護健康？或生病找哪個醫生？", "在學業上天使會給你可靠的指引，該如何學習，成績會比較好？"],
  ["婚禮", "Wedding", "婚姻這個主題與你的問題有關，近期可能有婚禮，或是重溫目前婚姻中的承諾。", "可能收到感情或事業上的提議；或在婚禮場合遇見重要的人", "適合做和婚禮相關的工作。", "可能有結婚的打算，或者遇到一個適合結婚的對象。", "對自己的健康負責。", "適合讀婚禮相關的科系。"],
  ["你渴望什麼？", "What Do You Desire", "你一直在等外在的訊號，但答案在你心裡：先決定自己真正想要什麼，事情才會轉變。", "用肯定語與正面觀想；釐清渴望，放下罪惡感與恐懼", "在工作上你渴望什麼？才是你要的工作。", "在感情上你渴望什麼？想要什麼樣的感情。", "在健康上你渴望什麼？讓自己的身體更健康。", "在學業上你渴望什麼？達成什麼樣的學習目標。"]
];

const ANGEL_DECK = ANGEL_RAW.map(([name, en, msg, tip, work, love, health, study], i) => ({
  deck_id: 'angel', card_id: i + 1, name, name_en: en, category: '', is_major: false,
  icon: `angel/${String(i + 1).padStart(2, '0')}.jpg`,
  core_meaning: msg,
  reversed_meaning: '',
  details: { tip, work, love, health, study }
}));

// =========================================================================
// 【👼 守護天使卡：英文版（v3.9.1）】順序和 ANGEL_RAW 相同
// 每張：[天使訊息, 課堂補充, 工作, 感情, 健康, 學業]；牌名用 ANGEL_RAW 第 2 欄的英文名
// 文字是把中文版的濃縮改寫再翻成英文，不是卡片原文
// =========================================================================
const ANGEL_EN = [
  ['See yourself and others with love and acceptance, and relationships will heal. When you feel like criticizing, send a blessing instead.', 'Don’t try to control or change others; let go of forcing things and you will get what you want (or better) more peacefully', 'Accept whatever is happening at work, and hand the difficulties over to the angels.', 'Accept your love life as it is now, or accept the other person as they really are.', 'Accept your body as it is now; if you are ill, accept your current treatment.', 'Accept where you are in your studies; even if your grades aren’t ideal, learn to accept it and ask the angels for help.'],
  ['The angels respect your free will, so they need you to ask. Ideas, courage, money or health — big or small, you can ask them for help with anything.', 'Ask for support instead of complaining; you can also ask people around you, delegate, or hire help', 'Ask the angels to help with everything at work.', 'Ask the angels to help with the difficulties in your love life so things go more smoothly.', 'Ask the angels to help ease whatever is troubling your body.', 'Ask the angels to help with obstacles in your studies so you can improve.'],
  ['You feel wronged because you haven’t made your needs clear yet. Ask the angels for courage to speak your truth, gently and directly.', 'Face the problem directly; handle conflict with honesty and love; this is a chance for spiritual growth', 'Decide how you want to handle your work — or whether to change jobs.', 'Decide what is best to do about this relationship.', 'Decide to take good care of your body, or to see a doctor and focus on treatment.', 'Decide to study properly and focus on your coursework or exams.'],
  ['The angels gently remind you that you are avoiding your true feelings. Being honest may mean change, but it is the healthiest path.', 'Trust your own feelings even if others disagree; don’t hand your power to someone else', 'Be honest about the problems at work, and the angels will help you.', 'Be honest about the problems in your relationship, and the angels will help you improve things.', 'Be honest about your health problems, and the angels will help you get well.', 'Be honest about the problems in your studies, and the angels will help you improve.'],
  ['The difficulty in front of you is actually part of the answer to your prayers; what you lost will be replaced by something better. There is no need to fear the future.', 'When one door closes another opens; let go of controlling the outcome and choose trust', 'The angels are bringing a hidden blessing in every situation at work.', 'The angels are bringing a hidden blessing in every situation in your love life.', 'The angels are bringing a hidden blessing in every health situation.', 'The angels are bringing a hidden blessing in every situation in your studies.'],
  ['Your heart has changed, and your life is turning in a better direction. The angels will protect and guide you through this transition.', 'A new phase and new plans are taking shape; it may also relate to pregnancy, birth or adoption', 'You can change jobs, move to another department, or do a different kind of work.', 'You can change partners, or change the way you communicate with each other.', 'You can see a different doctor, or move to a new, healthier lifestyle.', 'You can change majors or schools, or try a new way of studying.'],
  ['This is about children: perhaps your own child, wanting a child, or your own inner child — all of them need love and companionship.', 'Your life purpose may involve helping children; be simple like a child and look after your inner child', 'Work involving children suits you.', 'You are like a child in love: innocent, or not yet mature.', 'Look after your inner child; if there is a health issue, it may be linked to childhood hurts.', 'Fields related to children, such as early childhood education, suit you.'],
  ['Your body and mind have become more sensitive. The angels ask you to cut down on caffeine, alcohol, sugar and other stimulants, and to clear the energy of your body and home.', 'You can ask Archangel Raphael to help release cravings and Archangel Michael to clear low energy; step away from harmful relationships', 'Clear your workplace and the negative energy work brings.', 'Clear the negative energy you bring to each other in the relationship.', 'Clear your surroundings to keep the energy good, or cleanse your body with some detox methods.', 'Clear your study space and any negative energy from classmates.'],
  ['Your soul needs a creative outlet — writing, music, crafts or painting are all fine. What matters is letting your inner artist play freely.', 'Start the meaningful project you keep putting off, or take a creative class', 'Take a creative class outside work, or start some new creative projects at work.', 'Take a creative class together to deepen your connection.', 'Do something creative or some exercise to keep body and mind balanced and happy.', 'Join a club you love or take a creative class to boost your motivation to learn.'],
  ['The angels see your longing for love. First awaken your own love of life, and you will naturally attract and experience more romance.', 'Bring more romance and beauty into daily life; give heartbreak to the angels; decide clearly what you want in love', 'Do work that you love.', 'Love yourself first and wait for new love. If you are with someone, Cupid has already embraced you both — love each other well.', 'Love yourself and take care of your health.', 'Your mind is all on romance, not on studying.'],
  ['Daydreaming helps you receive inspiration. Relax, don’t force anything, and write down the ideas that come.', 'Welcome new opportunities and let yourself dream big; brainstorm alone or with others', 'Imagine your work going as successfully and smoothly as you hope.', 'Imagine you have already met the right person for you.', 'Imagine yourself healthy and well.', 'Imagine yourself doing well in your studies and passing everything.'],
  ['You will benefit from energy healing such as Reiki or qigong, and your life purpose may involve energy work.', 'You are very sensitive to energy, so clear yourself and your home often; picture white or violet light protecting you', 'Work involving energy suits you.', 'Clear the negative energy between you so you can be together with good energy.', 'You are sensitive and need to clear negative energy from your body to stay healthy.', 'You can take energy-related classes to build a second skill.'],
  ['Working for yourself suits you well. You have the ideas, the drive and the discipline; all that is left is to drop your self-doubt.', 'Your instinct to start a business is right; you can begin in your spare time and gradually move away from your current job', 'Starting your own business suits you.', 'You don’t need to spend time on romance right now; put more time into your own career.', 'Throw yourself into your new venture, and your health will be good too.', 'What you are studying now is preparation for starting your own business in the future.'],
  ['This question is about family: a family relationship may need healing, or you may need more time together as a family.', 'A new family member may arrive; friends can be like family; forgive family members (and yourself) to break old patterns', 'You may work in a family business.', 'You want to marry and start a family.', 'Poor health may be influenced by someone in the family, or may be hereditary.', 'You are studying a subject your parents asked you to, or one that prepares you to take over the family business.'],
  ['Don’t worry about income or what others think; focus on how you can contribute. Use your gifts to serve others, and your needs will be met.', 'Give money worries to the angels; follow your inner guidance; when you feel anxious, focus on service', 'Focus on your current job and work hard.', 'Focus on one relationship and nurture it well.', 'Focus on treating your illness, or on taking good care of your body.', 'Focus on your studies without distraction.'],
  ['You have been indoors too long; your body and soul need fresh air. Open a window, go outside and get close to nature.', 'Exercise outdoors, get some sun, spend time near trees; also bring fresh air into stale situations or relationships', 'Put work aside for a while and go for a walk outside to refresh your energy.', 'Go outside with your partner to bring you closer. If you are single, go relax in nature on your own.', 'Exercise outdoors or breathe fresh air in nature to feel better physically.', 'Put your studies aside for a while, get some fresh air, then come back to your books.'],
  ['Giving and receiving are out of balance. Give too much and you feel used; receive too much and you feel guilty — try to return to balance.', 'A relationship needs both giving and receiving; this may relate to the balance of masculine and feminine energy', 'Find a balance between giving and receiving at work, and work will go smoothly.', 'Keep giving and receiving in balance, and your relationship will last.', 'Relax and balance body and mind to stay healthy.', 'Study hard and review regularly, and your studies will improve.'],
  ['Your prayers have been heard. Keep going on your current path, and the outcome will be good.', 'Don’t hesitate — now is the right time; your idea is divinely inspired', 'Go ahead with what you want to do at work; it will turn out well.', 'If you want to confess your feelings or pursue someone, go for it; it will turn out well.', 'Do whatever is good for your health; your body will benefit.', 'Whether it is transferring, taking a break, changing majors or applying for graduate school, do what you feel is best for you; it will turn out well.'],
  ['Your attention has drifted too high and lost touch with the earth. Walk barefoot on the ground and eat root vegetables to ground yourself.', 'Spend time gardening; adjust your diet and habits; be practical in what you say and do', 'Keep your feet on the ground at work and do things responsibly.', 'Look at your relationship practically.', 'Adjust your diet, eat more food from the earth, and walk barefoot to ground yourself.', 'Study step by step and with care, and you will see results.'],
  ['You can do it! You already have everything you need to complete this; even if you don’t yet know how, you will be guided along the way.', 'Live in the present and focus on one step at a time; give your worries to the angels', 'Have confidence in your work.', 'Have confidence in your relationship, and trust the other person.', 'Have confidence in your health.', 'Have confidence in your studies.'],
  ['The answer is in your heart. The more you open it, the more love, joy and peace you will feel.', 'Picture pink light around your heart chakra or wear rose quartz; look after your heart health too; have heartfelt conversations', 'Ask your heart what kind of work you want and how you want to perform.', 'Ask your heart what kind of relationship and partner you want.', 'Watch your cardiovascular health.', 'Ask your heart what standard you want to reach in your studies, or whether to keep studying.'],
  ['Everyone in this situation is innocent at heart. Let go of guilt and judgment, and see the goodness in each other.', 'Consider other people’s views; forgive yourself and let go of regrets; arguments may come from misunderstandings', 'Keep your original intention at work; if you are unhappy with people or things there, release the negative feelings and hand them to the angels.', 'Keep the innocent heart you had when you first fell in love.', 'Return to your innocent, original heart, and your body will be healthy too.', 'Keep the heart you had when you began learning, and don’t give up when you hit setbacks.'],
  ['Joy is the highest-frequency energy. Your power comes from focusing on joy, and it will attract the future you want.', 'Choose the option that brings the most joy; imagine the happy feeling of your wish already coming true', 'Stay joyful at work and things will go smoothly.', 'Bring a joyful heart to any relationship.', 'Stay joyful and your body will be well too.', 'Learn with a joyful heart and you will learn better.'],
  ['Thoughts attract things like themselves. Complaining and worrying only bring more problems; picture the situation already resolved every day.', 'Think about what you desire, not what you fear; as your energy rises, you will naturally move away from low-energy relationships and situations', 'Good things you imagine at work will happen, such as a promotion or a raise.', 'Picture your love life going well, and it will improve.', 'Picture yourself healthy, and you will be safe and well.', 'Picture good grades and getting into a good school, and your dreams will come true.'],
  ['Baggage from the past is keeping you stuck and repeating the same patterns. Keep the lessons you learned and let the rest go.', 'Forgive those who hurt you, and forgive yourself; the worst is over', 'Let go of past setbacks and frustrations at work.', 'Let go of past relationships and lingering attachments.', 'Let go of all past knots, and your health will be fine.', 'Let go of past setbacks and pressure in your studies.'],
  ['There is no need to struggle to find your life purpose. Focus on bringing happiness to yourself and others, and follow your talents and passions.', 'Give money or career worries to the angels; you are already on the path of your life purpose', 'Your current work is connected to your life purpose.', 'Put romance aside for now and focus on your life purpose.', 'Focus on your life purpose, and your health will improve.', 'What you are studying now is connected to your life purpose.'],
  ['The angels have something to tell you — talk less and listen more. Quiet your mind and trust that your prayers have been heard.', 'Avoid noisy places and turn off the TV; your hearing is becoming more sensitive', 'Get quiet and listen to what you really want from your work.', 'Listen to what your inner self thinks about love.', 'Listen to your inner self about how to take care of your body.', 'Listen to your inner self about how to study well.'],
  ['A new partner has arrived (or is about to) in answer to your prayers, perhaps in work, friendship or love.', 'It may be a soulmate; let others help you and consult experts; a new pet may also appear', 'A new manager or colleague may join your workplace soon.', 'The person you met recently is a soulmate.', 'Someone may soon recommend a good doctor or a good way to stay healthy.', 'You will soon meet new classmates and friends.'],
  ['The feathers, coins, butterflies and other signs you keep seeing are real; the angels are using them to tell you they are near.', 'A loved one who has passed is saying “I love you”; follow the signs — they confirm you are on the right path', 'Pay attention to everything happening at work.', 'Pay attention to how your love life is going.', 'Pay attention to your health.', 'Pay attention to how your studies are going.'],
  ['You have a special connection with the ocean. Spend some time by the sea; it will heal and inspire you.', 'Take sea-salt baths and drink plenty of water; you could also learn diving, rowing or other water activities', 'Take a break from work, drink more water, or take a day off to go to the beach.', 'Go for a walk by the sea to ease your mind; it will help your relationship.', 'Go to the beach or take a holiday to relax your body, or drink more water.', 'Put your studies aside for a while, go to the beach and relax, then come back and study more effectively.'],
  ['You are tired of repeating negative patterns. Release old resentment through forgiveness; forgiving doesn’t mean approving of what someone did.', 'Don’t blame yourself or others; once you let go of anger, new solutions will appear', 'If you resent a manager or colleague, first forgive your own mistakes and hand the rest to the angels.', 'If you resent your partner, give them a chance and forgive them.', 'If you have long held resentment toward people or things, learn to forgive, or it will affect your health.', 'If you had setbacks or did badly in an exam, forgive yourself and give yourself another chance to improve.'],
  ['The door of opportunity is open. Now is the time to act on your inspiration — don’t delay any longer.', 'Take action and decide now; past obstacles were only because the time wasn’t right', 'If you want to change jobs, now is the perfect time; any change at work is well timed.', 'If there is a new relationship, now is the perfect time — make the most of it.', 'Now is a good time to look after your body.', 'Any decision you make about your studies now is well timed; go ahead bravely.'],
  ['You have been working and worrying too hard lately. It is time to put work down and play; playing will bring you back with more energy.', 'Give your guilt about playing to the angels; choose activities that are simply fun, with no winning or losing', 'Work with a playful spirit, or put work aside and have some fun.', 'Approach love playfully without asking for a future; the other person may only be in it for fun.', 'Go and have fun with an open heart; your body will be better for it.', 'Put your studies down, go have fun, then come back to your books.'],
  ['You are entering a better phase of your relationship, like walking out of a forest into sunlight; just hold on a little longer.', 'Trust your feelings about this relationship; it will change for the better (or end in a healthy way)', 'Relationships with people at work will improve.', 'Your relationship will keep getting better.', 'Health issues may come from lessons in your relationships.', 'Your relationships with classmates are slowly improving too.'],
  ['You have been trying to solve this on your own; let go and surrender first. Surrender isn’t giving up — it is no longer struggling, and trusting a higher wisdom.', 'Don’t worry about how your prayers will be answered; let go of control and avoid power struggles in relationships', 'Hand all your work problems to God or the angels.', 'Hand every problem or worry in your love life to the angels.', 'For any health problem, see a doctor, and hand everything else to the angels.', 'Hand all your study problems to the angels.'],
  ['You have been giving so much lately — it is time to reward yourself and treat yourself well in a meaningful way.', 'Take a day off today and indulge yourself once; appreciate everything you have done', 'You have worked hard or done well lately; give yourself a reward.', 'You have given a lot in love lately; now treat yourself well.', 'You have been looking after your body well with exercise and good food.', 'Your grades have been good lately; give yourself a treat.'],
  ['Look past surface mistakes and misunderstandings and see only the love in each person’s heart, and the situation will heal in unexpected ways.', 'See the angel inside others; give anger, hurt and judgment to the angels', 'Look at your work, your boss and your colleagues with loving eyes.', 'Look at the one you love with loving eyes.', 'Look at your body with loving eyes and love yourself.', 'Look at your studies, teachers and classmates with loving eyes.'],
  ['Your prayers about money have been heard. Give your money worries to the angels, follow your intuition, and your finances will improve.', 'Finding coins is a message from the angels; unexpected money may come; abundance also includes time and opportunities', 'A good job opportunity or a raise may come soon.', 'You may approach love with new ideas, or meet a new, well-off partner.', 'Inner abundance brings good health.', 'Study well now, and you will find a well-paid job in the future.'],
  ['You are making steady progress. Don’t push yourself to compare with others; look at how far you have already come.', 'Even if progress feels slow, you are on the right path; appreciate yourself', 'Your work is developing steadily.', 'Your relationship is developing steadily. If you are single, you may meet someone steady.', 'Your health is fine and everything is stable.', 'Your studies are steadily improving.'],
  ['There really is nothing to worry about. Worry attracts what you don’t want; hand it over to the angels.', 'The situation is much better than you think, and it will turn out well', 'Work is going well; no need to worry.', 'Your love life is going well; no need to worry.', 'Your health is good; no need to worry.', 'Your studies are going smoothly; no need to worry.'],
  ['You have known for a while that it is time to leave, but loyalty and fear keep you hesitating. An ending is also a new beginning.', 'A cycle is ending; you can ask Archangel Michael for courage', 'You can change jobs or leave a negative situation at work; ask the angels to handle it.', 'You can leave this relationship or leave the heartache behind; give the pain to the angels.', 'Leave behind negative thoughts about illness and hand the rest to the angels.', 'You can change schools or majors, or graduate; hand any study troubles to the angels.'],
  ['The idea you just received is real and reliable — it is the answer to your prayers, and you can start with confidence.', 'Don’t worry about the details; they will fall into place as you go — go for it', 'The angels will give you reliable guidance on what to do at work.', 'The angels will give you reliable guidance on how to handle your love life.', 'The angels will give you reliable guidance on staying healthy, or which doctor to see if you are ill.', 'The angels will give you reliable guidance on how to study for better results.'],
  ['Marriage is connected to your question: there may be a wedding soon, or a renewal of the commitment in your current marriage.', 'You may receive an offer in love or work, or meet someone important at a wedding', 'Wedding-related work suits you.', 'You may be planning to marry, or meet someone suitable to marry.', 'Take responsibility for your own health.', 'Studying something wedding-related suits you.'],
  ['You have been waiting for a sign from outside, but the answer is in your heart: first decide what you truly want, and things will change.', 'Use affirmations and positive visualization; clarify your desires and let go of guilt and fear', 'What do you long for at work? That is the work you really want.', 'What do you long for in love? What kind of relationship do you want?', 'What do you long for in your health? Help your body become healthier.', 'What do you long for in your studies? What learning goals do you want to reach?']
];

const ANGEL_DECK_EN = ANGEL_RAW.map((row, i) => {
  const e = ANGEL_EN[i];
  return Object.assign({}, ANGEL_DECK[i], { name: row[1], name_en: '', core_meaning: e[0], details: { tip: e[1], work: e[2], love: e[3], health: e[4], study: e[5] } });
});

const ANGEL_TOPICS = [
  { key: 'all', label: '整體' },
  { key: 'work', label: '💼 工作' },
  { key: 'love', label: '💞 感情' },
  { key: 'health', label: '🌿 健康' },
  { key: 'study', label: '📚 學業' }
];

const ANGEL_TOPIC_LABEL_ZH = { work: '💼 工作', love: '💞 感情', health: '🌿 健康', study: '📚 學業' };
const ANGEL_TOPIC_LABEL_EN = { work: '💼 Work', love: '💞 Love', health: '🌿 Health', study: '📚 Study' };
// v3.10.0 修正：一打開就是英文時，天使卡的面向標籤也要是英文
let ANGEL_TOPIC_LABEL = LANG === 'en' ? ANGEL_TOPIC_LABEL_EN : ANGEL_TOPIC_LABEL_ZH;

function currentAngelTopic() {
  const r = lightboxResult || lastTarotResult;
  return (r && r.angelTopic) || 'all';
}

// 傳到 LINE 時：選了面向就附上該面向的解讀
function angelTopicLine(card) {
  const t = currentAngelTopic();
  if (t === 'all' || !card || !card.details || !card.details[t]) return '';
  return L(`（${ANGEL_TOPIC_LABEL[t].replace(/^\S+\s/, '')}）${card.details[t]}`, `(${ANGEL_TOPIC_LABEL[t].replace(/^\S+\s/, '')}) ${card.details[t]}`);
}

const DECK_CONFIGS = [
  {
    id: 'angel',
    label: '👼 守護天使卡',
    badge: '44 張・天使指引',
    desc: '守護天使指引卡：工作、感情、健康、學業四個面向的天使訊息',
    enabled: true,
    allowReversed: false,
    defaultSymbol: '👼',
    spreads: [
      { id: 'angel_1', name: '一張牌（今日訊息・天使今天要讓我知道什麼）', count: 1, positions: ['天使的訊息'], ratioMode: null },
      { id: 'angel_3', name: '三張牌（問題・建議・結果）', count: 3, positions: ['問題', '建議', '結果'], ratioMode: null }
    ]
  },  {
    id: 'osho_zen',
    label: '🧘 奧修禪塔羅',
    badge: '79 張實圖・無逆位',
    desc: '聚焦當下覺察與內在禪意（含工作／感情／健康解讀）',
    enabled: true,
    allowReversed: false,
    defaultSymbol: '🪷',
    spreads: [
      {
        id: 'osho_1',
        name: '單張洞見（1 張・今日覺察）',
        count: 1,
        positions: ['當下核心洞見'],
        ratioMode: null
      },
      {
        id: 'osho_4',
        name: '能量流向（4 張・現況與流動）',
        count: 4,
        positions: ['現況能量', '內在阻礙', '覺察建議', '流動方向'],
        ratioMode: null
      },
      {
        id: 'osho_5_rel',
        name: '關係牌陣（5 張・含主牌比例）',
        count: 5,
        positions: ['我的狀態', '對方狀態', '關係現況', '共同課題', '未來走向'],
        ratioMode: 'standard'
      },
      {
        id: 'osho_5_prob',
        name: '問題牌陣（5 張・含主牌比例）',
        count: 5,
        positions: ['問題核心', '隱藏因素', '內在資源', '行動建議', '可能結果'],
        ratioMode: 'standard'
      }
    ]
  },
  {
    id: 'waite',
    label: '🃏 偉特塔羅',
    badge: '78 張實圖・正逆位',
    desc: '經典偉特講義全副牌庫，支援正逆位與實戰牌陣',
    enabled: true,
    allowReversed: true,
    defaultSymbol: '🃏',
    spreads: [
      {
        id: 'waite_1',
        name: '單張指引（1 張・今日運勢 / 抉擇）',
        count: 1,
        positions: ['核心指引'],
        ratioMode: null
      },
      {
        id: 'waite_3',
        name: '聖三角牌陣（3 張・過去・現在・未來｜含主牌比例）',
        count: 3,
        positions: ['過去成因', '現在處境', '未來趨勢'],
        ratioMode: 'triangle3'
      },
      {
        id: 'waite_4',
        name: '四元素陣（4 張・現況・行動・阻力・結果）',
        count: 4,
        positions: ['現況核心', '建議行動', '潛在阻力', '最終結果'],
        ratioMode: null
      },
      {
        id: 'waite_7_mirror',
        name: '鏡子牌陣（7 張・雙方看法與關係期望）',
        count: 7,
        positions: ['我對對方的看法', '對方對我的看法', '我對關係的看法', '對方對關係的看法', '我期望的未來', '對方期望的未來', '關係建議'],
        ratioMode: 'highlight'
      },
      {
        id: 'waite_7_choice',
        name: '二擇一牌陣（7 張・選擇 A/B 狀態與結果）',
        count: 7,
        positions: ['自己的狀態', '選擇 A 的狀態', '選擇 B 的狀態', '選擇 A 的結果', '選擇 B 的結果', '對方／環境狀態', '綜合建議'],
        ratioMode: 'highlight'
      },
      {
        id: 'waite_8_prob',
        name: '機率測算牌陣（8 張・愛／復合／曖昧／新工作 20%～100%）',
        count: 8,
        positions: ['問題核心', '內在狀況', '外在狀況', '實際狀況', '可能結果', '自己的狀態', '對方／目標狀態', '行動建議'],
        ratioMode: 'prob5of8'
      }
    ]
  },
  {
    id: 'intuitive',
    label: '✨ 直覺塔羅',
    badge: '78 張實圖・無逆位',
    desc: '增進意識的工具：看見當下的狀態，信任自己的直覺（主牌依托特塔羅名稱）',
    enabled: true,
    allowReversed: false,
    defaultSymbol: '✨',
    spreads: [
      { id: 'intu_1', name: '單張牌（今日靜心・任何小問題）', count: 1, positions: ['今日靜心'], ratioMode: null },
      { id: 'intu_work', name: '工作能量（過去・現在・未來・建議）', count: 4, positions: ['過去', '現在', '未來', '建議'], ratioMode: null },
      { id: 'intu_mind', name: '頭腦想法（過去・現在・未來・建議）', count: 4, positions: ['過去', '現在', '未來', '建議'], ratioMode: null },
      { id: 'intu_love', name: '感情狀況（過去・現在・未來・建議）', count: 4, positions: ['過去', '現在', '未來', '建議'], ratioMode: null },
      { id: 'intu_q3', name: '問題牌陣（3 張・含主牌影響比例）', count: 3, positions: [], ratioMode: null },
      { id: 'intu_q15', name: '問題牌陣展開式（15 張・內外在與基礎）', count: 15, positions: [], ratioMode: null },
      { id: 'intu_rel4', name: '關係牌陣（4 張・含緣分比例）', count: 4, positions: [], ratioMode: null },
      { id: 'intu_rel20', name: '關係牌陣展開式（20 張・雙方內外在）', count: 20, positions: [], ratioMode: null },
      { id: 'intu_chakra', name: '能量中心牌陣（7 脈輪・抽到主牌為止）', count: 7, positions: [], ratioMode: null },
      { id: 'intu_life13', name: '目前生活解讀法（13 張・三層次解讀）', count: 13, positions: [], ratioMode: null }
    ]
  }
];

// =========================================================================
// 【🌐 牌卡設定英文版（v3.9.0；v3.9.1 補上天使卡、奧修、偉特的牌陣）】只換顯示文字
// =========================================================================
const DECK_CONFIGS_EN = {
  angel: {
    label: '👼 Guardian Angel Cards', badge: '44 cards・angel guidance', desc: 'Guardian angel guidance cards: messages for work, love, health and study',
    spreads: {
      angel_1: { name: 'One card (today’s message・what the angels want you to know)', positions: ['Angel message'] },
      angel_3: { name: 'Three cards (question・advice・outcome)', positions: ['Question', 'Advice', 'Outcome'] }
    }
  },
  osho_zen: {
    label: '🧘 Osho Zen Tarot', badge: '79 card images・no reversals', desc: 'Focused on present-moment awareness and inner Zen (with work / love / health readings)',
    spreads: {
      osho_1: { name: 'Single insight (1 card・today’s awareness)', positions: ['Core insight now'] },
      osho_4: { name: 'Energy flow (4 cards・situation and flow)', positions: ['Current energy', 'Inner block', 'Awareness advice', 'Direction of flow'] },
      osho_5_rel: { name: 'Relationship spread (5 cards・with major ratio)', positions: ['My state', 'Their state', 'The relationship now', 'Shared lesson', 'Where it is heading'] },
      osho_5_prob: { name: 'Problem spread (5 cards・with major ratio)', positions: ['Core of the problem', 'Hidden factor', 'Inner resources', 'Advice for action', 'Possible outcome'] }
    }
  },
  waite: {
    label: '🃏 Rider-Waite Tarot', badge: '78 card images・upright & reversed', desc: 'The full classic Waite deck from the class notes, with reversals and practical spreads',
    spreads: {
      waite_1: { name: 'Single guidance (1 card・today’s luck / a choice)', positions: ['Core guidance'] },
      waite_3: { name: 'Holy triangle (3 cards・past・present・future｜with major ratio)', positions: ['Past causes', 'Present situation', 'Future trend'] },
      waite_4: { name: 'Four elements (4 cards・situation・action・obstacle・outcome)', positions: ['Core of the situation', 'Suggested action', 'Hidden obstacle', 'Final outcome'] },
      waite_7_mirror: { name: 'Mirror spread (7 cards・how you see each other and the relationship)', positions: ['How I see them', 'How they see me', 'How I see the relationship', 'How they see the relationship', 'The future I hope for', 'The future they hope for', 'Advice for the relationship'] },
      waite_7_choice: { name: 'Two choices (7 cards・state and outcome of A / B)', positions: ['My state', 'State of choice A', 'State of choice B', 'Outcome of choice A', 'Outcome of choice B', 'Other person / environment', 'Overall advice'] },
      waite_8_prob: { name: 'Probability spread (8 cards・love / reunion / flirting / new job 20%–100%)', positions: ['Core of the question', 'Inner situation', 'Outer situation', 'Actual situation', 'Possible outcome', 'My state', 'Their / the target’s state', 'Advice for action'] }
    }
  },
  intuitive: {
    label: '✨ Intuitive Tarot', badge: '78 card images・no reversals',
    desc: 'A tool for growing awareness: see where you are now and trust your intuition (majors use Thoth tarot names)',
    spreads: {
      intu_1: { name: 'Single card (today’s meditation・any small question)', positions: ['Today’s meditation'] },
      intu_work: { name: 'Work energy (past・present・future・advice)', positions: ['Past', 'Present', 'Future', 'Advice'] },
      intu_mind: { name: 'Your mind (past・present・future・advice)', positions: ['Past', 'Present', 'Future', 'Advice'] },
      intu_love: { name: 'Love life (past・present・future・advice)', positions: ['Past', 'Present', 'Future', 'Advice'] },
      intu_q3: { name: 'Question spread (3 cards・with major-card influence)' },
      intu_q15: { name: 'Expanded question spread (15 cards・inner, outer and foundation)' },
      intu_rel4: { name: 'Relationship spread (4 cards・with bond strength)' },
      intu_rel20: { name: 'Expanded relationship spread (20 cards・both sides inner and outer)' },
      intu_chakra: { name: 'Energy centre spread (7 chakras・draw until a major)' },
      intu_life13: { name: 'Current life reading (13 cards・three layers)' }
    }
  }
};
const DECK_CONFIGS_ZH = DECK_CONFIGS.map(d => ({
  label: d.label, badge: d.badge, desc: d.desc,
  spreads: d.spreads.map(sp => ({ name: sp.name, positions: sp.positions.slice() }))
}));

function applyDeckConfigLang() {
  DECK_CONFIGS.forEach((d, i) => {
    const zh = DECK_CONFIGS_ZH[i];
    const en = LANG === 'en' ? DECK_CONFIGS_EN[d.id] : null;
    d.label = (en && en.label) || zh.label;
    d.badge = (en && en.badge) || zh.badge;
    d.desc = (en && en.desc) || zh.desc;
    d.spreads.forEach((sp, k) => {
      const e = en && en.spreads && en.spreads[sp.id];
      sp.name = (e && e.name) || zh.spreads[k].name;
      sp.positions = (e && e.positions) || zh.spreads[k].positions.slice();
    });
  });
}
applyDeckConfigLang();

let currentDeckId = 'osho_zen';
const deckCardsCache = {};
let lastTarotResult = null;

function getCurrentDeckConfig() {
  return DECK_CONFIGS.find(d => d.id === currentDeckId) || DECK_CONFIGS[0];
}

function initMultiDeckRoom() {
  renderDeckSwitcher();
  selectDeck(currentDeckId);
}

function renderDeckSwitcher() {
  const el = document.getElementById('deckSwitcher');
  if (!el) return;
  el.innerHTML = DECK_CONFIGS.map(d => {
    if (!d.enabled) {
      return `<button class="deck-btn coming-soon" onclick="showToast('${d.label} ${L('牌庫建置中，敬請期待 ✨', 'coming soon ✨')}')">${d.label}${L('（預定）', ' (soon)')}</button>`;
    }
    return `<button class="deck-btn ${d.id === currentDeckId ? 'active' : ''}" onclick="selectDeck('${d.id}')">${d.label}</button>`;
  }).join('');
}

// v3.6.6：把下拉選單改成按鈕（選單仍保留在背後，程式照樣讀取它的值）
function renderChoiceChips(selectId) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  let box = document.getElementById(selectId + 'Chips');
  if (!box) {
    box = document.createElement('div');
    box.id = selectId + 'Chips';
    box.className = 'choice-chips';
    box.setAttribute('role', 'radiogroup');
    sel.insertAdjacentElement('afterend', box);
  }
  sel.classList.add('visually-hidden-select');
  box.innerHTML = Array.from(sel.options).map(o => {
    const m = /^(.*?)\s*[（(](.*)[）)]$/.exec(o.text);
    const title = m ? m[1] : o.text;
    const sub = m ? m[2] : '';
    const on = o.value === sel.value;
    return `<button type="button" class="choice-chip ${on ? 'active' : ''}" role="radio" aria-checked="${on}" data-value="${esc(o.value)}" onclick="pickChoiceChip('${selectId}', this.dataset.value)">
      <span class="choice-chip-title">${esc(title)}</span>${sub ? `<span class="choice-chip-sub">${esc(sub)}</span>` : ''}
    </button>`;
  }).join('');
}

function pickChoiceChip(selectId, value) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  sel.value = value;
  sel.dispatchEvent(new Event('change'));
  renderChoiceChips(selectId);
}

function selectDeck(deckId) {
  const cfg = DECK_CONFIGS.find(d => d.id === deckId && d.enabled);
  if (!cfg) return;
  currentDeckId = deckId;
  renderDeckSwitcher();

  document.getElementById('deckMetaBar').innerHTML = `
    <span><strong style="color:var(--gold);">${cfg.label}</strong> · ${cfg.desc}</span>
    <span style="color:var(--cyan); font-weight:600;">${cfg.badge}</span>
  `;

  const spreadSel = document.getElementById('tarotSpread');
  spreadSel.innerHTML = cfg.spreads.map((sp, idx) =>
    `<option value="${sp.id}" ${idx === 0 ? 'selected' : ''}>${sp.name}</option>`
  ).join('');
  renderChoiceChips('tarotSpread');
  renderChoiceChips('angelTopic');

  document.getElementById('tarotGrid').innerHTML = '';
  document.getElementById('tarotResultBox').classList.add('hidden');
  lastTarotResult = null;

  // v3.2：「個性＆靈魂牌」只在偉特塔羅顯示，切換牌組時回到牌陣模式
  document.getElementById('waiteSubTabs').classList.toggle('hidden', deckId !== 'waite');
  const angelBox = document.getElementById('angelTopicBox');
  if (angelBox) angelBox.classList.toggle('hidden', deckId !== 'angel');
  const intuBox = document.getElementById('intuitiveHintBox');
  if (intuBox) intuBox.classList.toggle('hidden', deckId !== 'intuitive');
  setWaiteSubMode('spread');
}

async function fetchDeckCards(deckId) {
  if (deckId === 'angel') return ANGEL_DECK;
  if (deckId === 'intuitive') return typeof INTUITIVE_DECK !== 'undefined' ? INTUITIVE_DECK : [];
  if (deckCardsCache[deckId] && deckCardsCache[deckId].length > 0) {
    return deckCardsCache[deckId];
  }

  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient
        .from('divination_cards')
        .select('deck_id, card_id, name, name_en, category, is_major, icon, core_meaning, reversed_meaning, details')
        .eq('deck_id', deckId)
        .order('card_id', { ascending: true });

      if (!error && data && data.length > 0) {
        deckCardsCache[deckId] = data;
        return data;
      }
    } catch (err) {
      console.warn(`讀取 divination_cards (${deckId}) 失敗:`, err);
    }
  }

  if (deckId === 'waite') {
    deckCardsCache.waite = FULL_TAROT_DECK;
    return FULL_TAROT_DECK;
  }

  return [];
}

function handleCardImgFallback(imgEl, fallbackSymbol) {
  const wrap = imgEl && imgEl.parentElement;
  if (!wrap) return;
  const div = document.createElement('div');
  div.className = 'tarot-art';
  div.textContent = fallbackSymbol || '🃏';
  wrap.replaceWith(div);
}

function renderCardVisualHtml(card, defaultSymbol) {
  const iconVal = (card.icon || '').trim();
  const isImagePath = /\.(png|jpe?g|webp|gif|svg)$/i.test(iconVal) || iconVal.startsWith('images/') || iconVal.startsWith('osho/') || iconVal.startsWith('waite/') || iconVal.startsWith('http');
  if (isImagePath) {
    const safeFallback = (defaultSymbol || '🪷').replace(/'/g, '');
    return `
      <div class="tarot-card-img-wrap">
        <img src="${iconVal}" alt="${card.name}" class="tarot-card-img" loading="lazy" decoding="async" onerror="handleCardImgFallback(this, '${safeFallback}')" />
      </div>
    `;
  }
  return `<div class="tarot-art">${iconVal || defaultSymbol || '🃏'}</div>`;
}

function renderCardDetailsHtml(deckId, card) {
  if (!card || !card.details || typeof card.details !== 'object') return '';
  if (deckId === 'intuitive') return typeof intuitiveDetailsHtml === 'function' ? intuitiveDetailsHtml(card) : '';
  const d = card.details;
  const rows = [];

  if (deckId === 'osho_zen') {
    if (d.work) rows.push(`<div class="osho-dim-row"><strong>${L('💼 工作：', '💼 Work: ')}</strong>${d.work}</div>`);
    if (d.love) rows.push(`<div class="osho-dim-row"><strong>${L('💞 感情：', '💞 Love: ')}</strong>${d.love}</div>`);
    if (d.health) rows.push(`<div class="osho-dim-row"><strong>${L('🌿 健康：', '🌿 Health: ')}</strong>${d.health}</div>`);
  } else if (deckId === 'angel') {
    const t = currentAngelTopic();
    const keys = t === 'all' ? ['work', 'love', 'health', 'study'] : [t];
    keys.forEach(k => { if (d[k]) rows.push(`<div class="osho-dim-row"><strong>${ANGEL_TOPIC_LABEL[k]}${L('：', ': ')}</strong>${d[k]}</div>`); });
    if (d.tip) rows.push(`<div class="osho-dim-row"><strong>${L('🪽 課堂補充：', '🪽 Class notes: ')}</strong>${d.tip}</div>`);
  } else if (deckId === 'waite') {
    if (d.astro) rows.push(`<div class="osho-dim-row"><strong>${L('✨ 元素／占星：', '✨ Element / astrology: ')}</strong>${d.astro}</div>`);
    if (d.home) rows.push(`<div class="osho-dim-row"><strong>${L('🏠 家庭：', '🏠 Home: ')}</strong>${d.home}</div>`);
    if (d.love) rows.push(`<div class="osho-dim-row"><strong>${L('💞 感情：', '💞 Love: ')}</strong>${d.love}</div>`);
    if (d.work) rows.push(`<div class="osho-dim-row"><strong>${L('💼 事業與金錢：', '💼 Career and money: ')}</strong>${d.work}</div>`);
    if (d.advice) rows.push(`<div class="osho-dim-row"><strong>${L('💡 核心提醒：', '💡 Key reminder: ')}</strong>${d.advice}</div>`);
  }

  return rows.length > 0 ? `<div class="osho-dim-box">${rows.join('')}</div>` : '';
}

function buildMajorRatioBanner(spread, drawn) {
  if (!spread.ratioMode) return null;

  if (spread.ratioMode === 'triangle3') {
    const majorCount = drawn.filter(d => Boolean(d.card.is_major)).length;
    const pctMap = { 0: 0, 1: 30, 2: 60, 3: 100 };
    const pct = pctMap[majorCount] ?? 0;
    const insight = majorCount === 0
      ? L('未出現主牌，代表此事目前屬於日常過渡過程，可透過當下心態與行動靈活調整。', 'No major cards: this is an everyday transition for now, and you can adjust flexibly through your attitude and actions.')
      : L(`聖三角主牌影響度達 ${pct}%，代表此事具有重要的階段意義與深層課題。`, `Major card influence in the holy triangle is ${pct}%: this matters a lot at this stage and carries a deeper lesson.`);
    return {
      summaryText: L(`主牌 ${majorCount}/3 張（${pct}% 影響）`, `Majors ${majorCount}/3 (${pct}% influence)`),
      html: `
        <div class="major-ratio-banner">
          <div class="major-ratio-title">${L(`✨ 聖三角主牌影響比例：${majorCount} / 3 張（${pct}%）`, `✨ Holy triangle major influence: ${majorCount} / 3 (${pct}%)`)}</div>
          <div style="color:#dce1f0;">${insight}</div>
        </div>
      `
    };
  }

  if (spread.ratioMode === 'prob5of8') {
    const coreFive = drawn.slice(0, 5);
    const majorCount = coreFive.filter(d => Boolean(d.card.is_major)).length;
    const pct = majorCount * 20;
    const insight = majorCount === 0
      ? L('前 5 張核心位置未出現主牌（0%），代表目前緣分或機會尚未成熟，建議先觀望並參考第 8 張建議牌調整方向。', 'No major cards in the 5 core positions (0%): the connection or opportunity isn’t ripe yet. Wait and see, and use card 8’s advice to adjust your direction.')
      : L(`前 5 張核心位置出現 ${majorCount} 張主牌，對應成功／發展機率約 ${pct}%（可搭配第 6～8 張雙方狀態與行動建議綜合解讀）。`, `${majorCount} major card${majorCount > 1 ? 's' : ''} in the 5 core positions: a chance of success / development of about ${pct}% (read together with cards 6–8 for both sides and advice).`);
    return {
      summaryText: L(`核心 5 張主牌 ${majorCount}/5（約 ${pct}% 機率）`, `Core majors ${majorCount}/5 (about ${pct}%)`),
      html: `
        <div class="major-ratio-banner">
          <div class="major-ratio-title">${L(`🎯 機率測算（1～5 號位主牌比例）：${majorCount} / 5 張（${pct}%）`, `🎯 Probability (majors in positions 1–5): ${majorCount} / 5 (${pct}%)`)}</div>
          <div style="color:#dce1f0;">${insight}</div>
        </div>
      `
    };
  }

  if (spread.ratioMode === 'highlight') {
    const majorItems = drawn.filter(d => Boolean(d.card.is_major));
    const posNames = majorItems.map(d => L(`「${d.position}」`, `“${d.position}”`)).join(L('、', ', '));
    const insight = majorItems.length === 0
      ? L('主牌未出現在任何位置上，代表目前只是階段性的過渡過程，尚未定局。', 'No major cards in any position: this is just a transitional phase and nothing is settled yet.')
      : L(`主牌落在 ${posNames}，代表這些位置對整件事的影響力最重，請優先聚焦解讀。`, `Major cards fall in ${posNames}: these positions carry the most weight, so read them first.`);
    return {
      summaryText: majorItems.length > 0 ? L(`主牌重點：${posNames}`, `Key majors: ${posNames}`) : L('無主牌（過渡過程）', 'No majors (transition)'),
      html: `
        <div class="major-ratio-banner">
          <div class="major-ratio-title">${L(`✨ 主牌影響位置檢視（共 ${majorItems.length} 張主牌）`, `✨ Where the major cards fall (${majorItems.length} major${majorItems.length === 1 ? '' : 's'})`)}</div>
          <div style="color:#dce1f0;">${insight}</div>
        </div>
      `
    };
  }

  // standard (奧修 5 張關係／問題牌陣)
  const total = drawn.length;
  const majorCount = drawn.filter(d => Boolean(d.card.is_major)).length;
  const pct = Math.round((majorCount / total) * 100);
  let insight = '';
  if (pct >= 60) {
    insight = L('主牌比例偏高（≥ 60%），代表此事牽動深層靈魂課題、重大轉折或命運級的覺察，建議放慢腳步深度看待。', 'A high share of major cards (≥ 60%): this touches deep soul lessons, a major turning point or fateful awareness. Slow down and look at it deeply.');
  } else if (pct >= 40) {
    insight = L('主牌與副牌能量交織，既有內在核心課題的推動，也包含當下日常行動可調整的空間。', 'Major and minor energies are interwoven: a core inner lesson is pushing, but there is also room to adjust through everyday actions.');
  } else {
    insight = L('以副牌日常能量為主，重點在於當下的心境轉換、具體溝通與務實行動調整。', 'Mostly everyday minor-card energy: focus on shifting your mindset, concrete communication and practical adjustments.');
  }
  return {
    summaryText: L(`主牌 ${majorCount}/${total} 張（${pct}%）`, `Majors ${majorCount}/${total} (${pct}%)`),
    html: `
      <div class="major-ratio-banner">
        <div class="major-ratio-title">${L(`✨ 主牌影響比例：${majorCount} / ${total} 張（${pct}%）`, `✨ Major card influence: ${majorCount} / ${total} (${pct}%)`)}</div>
        <div style="color:#dce1f0;">${insight}</div>
      </div>
    `
  };
}

// =========================================================================
// 【牌陣陣型（守護天使卡、奧修禪塔羅、偉特塔羅）】v3.8.2
// 座標單位＝一張牌的寬度；每個位置的順序和該牌陣 positions 的順序相同。
// 直覺塔羅的陣型在 intuitive.js（照講義排法）。
// =========================================================================
const TB_COL = 1.25;   // 左右間距
const TB_ROW = 2.32;   // 上下間距（牌高 1.6 ＋ 位置名稱）
const TAROT_LAYOUTS = {
  angel_3: { cardH: 1.46, slots: [[0, 0], [TB_COL, 0], [TB_COL * 2, 0]] },
  // 能量流向：現況 → 流動方向由左到右，覺察建議在上、內在阻礙在下
  osho_4: { slots: [[0, TB_ROW * 0.5], [TB_COL, TB_ROW], [TB_COL, 0], [TB_COL * 2, TB_ROW * 0.5]] },
  // 關係：我在左、對方在右、關係現況在中間，共同課題在下、未來走向在上
  osho_5_rel: { slots: [[0, TB_ROW], [TB_COL * 2, TB_ROW], [TB_COL, TB_ROW], [TB_COL, TB_ROW * 2], [TB_COL, 0]] },
  // 問題：十字，問題核心在中間，隱藏因素在下、內在資源在左、行動建議在右、可能結果在上
  osho_5_prob: { slots: [[TB_COL, TB_ROW], [TB_COL, TB_ROW * 2], [0, TB_ROW], [TB_COL * 2, TB_ROW], [TB_COL, 0]] },
  // 聖三角：過去（左下）→ 現在（上）→ 未來（右下）
  waite_3: { slots: [[0, TB_ROW * 0.6], [TB_COL, 0], [TB_COL * 2, TB_ROW * 0.6]] },
  // 四元素：現況在左、建議行動在上、潛在阻力在下、最終結果在右
  waite_4: { slots: [[0, TB_ROW * 0.5], [TB_COL, 0], [TB_COL, TB_ROW], [TB_COL * 2, TB_ROW * 0.5]] },
  // 鏡子：左欄是我、右欄是對方，關係建議在中間
  waite_7_mirror: { slots: [[0, 0], [TB_COL * 2, 0], [0, TB_ROW], [TB_COL * 2, TB_ROW], [0, TB_ROW * 2], [TB_COL * 2, TB_ROW * 2], [TB_COL, TB_ROW]] },
  // 二擇一：自己在下方中間，A 往左上、B 往右上；對方／環境在左下、綜合建議在右下
  waite_7_choice: { slots: [[TB_COL, TB_ROW * 2], [TB_COL * 0.5, TB_ROW], [TB_COL * 1.5, TB_ROW], [0, 0], [TB_COL * 2, 0], [0, TB_ROW * 2], [TB_COL * 2, TB_ROW * 2]] },
  // 機率測算：1～5 排成十字（核心、內在左、外在右、實際下、結果上），6～8 在右側一欄
  waite_8_prob: { slots: [[TB_COL, TB_ROW], [0, TB_ROW], [TB_COL * 2, TB_ROW], [TB_COL, TB_ROW * 2], [TB_COL, 0], [TB_COL * 3.3, 0], [TB_COL * 3.3, TB_ROW], [TB_COL * 3.3, TB_ROW * 2]] }
};

// opts（v3.11.0，日誌用）：avail 可用寬度、open(i) 點牌時執行的程式、tip 是否顯示說明
function tarotBoardHtml(layout, drawn, cfg, opts) {
  opts = opts || {};
  const open = opts.open || (i => `openCardLightbox(${i})`);
  const cardH = layout.cardH || 1.6;
  const PAD = 0.14;
  let W = 0, H = 0;
  layout.slots.forEach(([x, y]) => { W = Math.max(W, x + 1 + PAD * 2); H = Math.max(H, y + cardH + 0.62); });
  const host = document.getElementById('tarotGrid');
  const avail = opts.avail || Math.max(280, ((host && host.clientWidth) || 340) - 6);
  const unit = Math.max(52, Math.min(96, Math.floor(avail / W)));
  const u = v => `${(v * unit).toFixed(1)}px`;
  const tiles = drawn.map((item, i) => {
    const p = layout.slots[i];
    if (!p) return '';
    const c = item.card;
    const x = p[0] + PAD;
    const iconVal = String(c.icon || '').trim();
    const isImg = /\.(png|jpe?g|webp|gif|svg)$/i.test(iconVal) || /^(images|osho|waite|angel|intuitive)\//.test(iconVal) || iconVal.startsWith('http');
    const fallback = esc(cfg.defaultSymbol || '🃏');
    const face = isImg
      ? `<img src="${esc(iconVal)}" alt="${esc(c.name)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'intu-slot-fallback',textContent:'${fallback}'}))" />`
      : `<span class="intu-slot-fallback big">${esc(iconVal || cfg.defaultSymbol || '🃏')}</span>`;
    const cls = ['intu-slot', 'tb-slot', c.is_major ? 'major' : '', item.isReversed ? 'reversed' : ''].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" style="left:${u(x)};top:${u(p[1])};width:${u(1)};height:${u(cardH)};" onclick="${open(i)}" title="${esc(item.position)}：${esc(c.name)}">
        ${face}<span class="intu-badge">${i + 1}</span>${item.isReversed ? `<span class="tb-rev">${L('逆', 'R')}</span>` : ''}
      </button>
      <div class="intu-slot-cap" style="left:${u(x - 0.12)};top:${u(p[1] + cardH + 0.05)};width:${u(1.24)};">${esc(item.position)}</div>`;
  }).join('');
  const scroll = W * unit > avail + 1;
  return `
    <div class="intu-board-wrap" style="grid-column:1/-1;">
      ${opts.tip === false ? '' : `<div class="intu-board-tip">${L('👆 依牌陣陣型排列，點牌看大圖與解讀', '👆 Cards are laid out in the spread shape; tap a card for the image and reading')}${scroll ? L('；可以左右滑動', '; swipe sideways to see more') : ''}</div>`}
      <div class="intu-board-scroll">
        <div class="intu-board" style="width:${u(W)};height:${u(H)};">${tiles}</div>
      </div>
    </div>`;
}

async function drawTarotCards() {
  const cfg = getCurrentDeckConfig();
  const spreadId = document.getElementById('tarotSpread').value;
  const spread = cfg.spreads.find(s => s.id === spreadId) || cfg.spreads[0];
  const question = document.getElementById('tarotQuestion').value.trim();
  const btn = document.getElementById('drawTarotBtn');

  btn.disabled = true;
  btn.textContent = L('洗牌並讀取牌庫中...', 'Shuffling and loading the deck...');

  try {
    const cards = await fetchDeckCards(cfg.id);
    if (!cards || cards.length < spread.count) {
      showToast(L(`無法讀取「${cfg.label}」牌庫，請確認網路或 Supabase 資料表`, `Couldn’t load the “${cfg.label}” deck. Please check your connection.`));
      return;
    }

    // ✨ 直覺塔羅有自己的牌陣邏輯（展開式、脈輪抽到主牌為止、目前生活三層次）
    if (cfg.id === 'intuitive') {
      drawIntuitiveCards(cfg, spread, question);
      revealResult(document.getElementById('tarotGrid'));
      return;
    }

    const deckCopy = [...cards];
    for (let i = deckCopy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deckCopy[i], deckCopy[j]] = [deckCopy[j], deckCopy[i]];
    }

    const drawn = deckCopy.slice(0, spread.count).map((card, idx) => ({
      position: spread.positions[idx],
      card,
      isReversed: cfg.allowReversed ? (Math.random() < 0.45) : false
    }));

    // 偉特塔羅若使用內建備援且有 tarot_kb，補充自訂解讀
    if (cfg.id === 'waite' && supabaseClient && cards === FULL_TAROT_DECK) {
      try {
        const ids = drawn.map(d => d.card.card_id);
        const { data } = await supabaseClient
          .from('tarot_kb')
          .select('card_id, upright_meaning, reversed_meaning')
          .in('card_id', ids);
        if (data && data.length > 0) {
          const map = Object.fromEntries(data.map(r => [r.card_id, r]));
          drawn.forEach(d => {
            if (map[d.card.card_id]) {
              d.card.core_meaning = map[d.card.card_id].upright_meaning || d.card.core_meaning;
              d.card.reversed_meaning = map[d.card.card_id].reversed_meaning || d.card.reversed_meaning;
            }
          });
        }
      } catch (e) {}
    }

    const angelTopicEl = document.getElementById('angelTopic');
    const angelTopic = cfg.id === 'angel' && angelTopicEl ? angelTopicEl.value : 'all';
    // v3.9.1：記下原始（中文）牌與位置編號，切換語言時可以用同樣的牌重畫
    const rawDrawn = drawn.map((d, i) => ({ posIdx: i, card: d.card, isReversed: d.isReversed }));
    renderStandardTarotResult(cfg, spread, rawDrawn, question, angelTopic);
    revealResult(document.getElementById('tarotGrid'));
  } finally {
    btn.disabled = false;
    btn.textContent = L('洗牌並抽出牌卡', 'Shuffle and draw');
  }
}

// 把牌換成目前語言的版本（天使卡、偉特、奧修都有英文；奧修和偉特的英文在 en_data.js）
function localizeTarotCard(deckId, card) {
  if (LANG !== 'en' || !card) return card;
  if (deckId === 'angel' && card.card_id >= 1 && ANGEL_DECK_EN[card.card_id - 1]) return ANGEL_DECK_EN[card.card_id - 1];
  if (deckId === 'waite') return waiteCardEn(card);
  if (deckId === 'osho_zen' && typeof oshoCardEn === 'function') return oshoCardEn(card);
  return card;
}

function renderStandardTarotResult(cfg, spread, rawDrawn, question, angelTopic) {
    const drawn = rawDrawn.map(d => ({ position: spread.positions[d.posIdx], card: localizeTarotCard(cfg.id, d.card), isReversed: d.isReversed }));
    const ratioInfo = buildMajorRatioBanner(spread, drawn);
    const angelTopicName = angelTopic !== 'all' ? `・${ANGEL_TOPIC_LABEL[angelTopic].replace(/^\S+\s/, '')}` : '';

    lastTarotResult = {
      angelTopic,
      deckId: cfg.id,
      deckLabel: cfg.label,
      allowReversed: cfg.allowReversed,
      spreadId: spread.id,
      spreadName: spread.name + angelTopicName,
      question,
      majorRatioText: ratioInfo ? ratioInfo.summaryText : '',
      drawn,
      rawDrawn
    };

    document.getElementById('tarotGrid').innerHTML = drawn.map((item, idx) => {
      const isMajor = Boolean(item.card.is_major);
      let pillHtml = '';
      if (cfg.allowReversed) {
        pillHtml = `<div class="tarot-orient">${item.isReversed ? L('逆位', 'Reversed') : L('正位', 'Upright')}${isMajor ? L('・主牌', '・Major') : ''}</div>`;
      } else if (isMajor) {
        pillHtml = `<div class="tarot-orient major-pill">${L('✦ 主牌', '✦ Major')}</div>`;
      } else if (item.card.category) {
        pillHtml = `<div class="tarot-orient">${item.card.category}</div>`;
      }

      return `
        <div class="tarot-card revealed ${item.isReversed ? 'reversed' : ''} ${isMajor ? 'is-major-card' : ''}" onclick="openCardLightbox(${idx})" title="${L('點擊放大檢視完整解讀', 'Tap to see the full reading')}">
          <div class="tarot-pos">${item.position}</div>
          ${renderCardVisualHtml(item.card, cfg.defaultSymbol)}
          <div class="tarot-title">${item.card.name}</div>
          ${item.card.name_en ? `<div class="tarot-subtitle">${item.card.name_en}</div>` : ''}
          ${pillHtml}
          <div style="font-size:0.68rem; color:var(--text-muted); margin-top:4px;">${L('🔍 點擊放大', '🔍 Tap to enlarge')}</div>
        </div>
      `;
    }).join('');

    document.getElementById('tarotResultTitle').textContent = L(`✦ ${cfg.label}・${spread.name.split('（')[0]}解讀`, `✦ ${cfg.label}・${spread.name.split(' (')[0].split('（')[0].replace(/ reading$/i, '')} reading`);
    document.getElementById('tarotMajorRatioBox').innerHTML = ratioInfo ? ratioInfo.html : '';

    // v3.8.4：下面只列簡短目錄，完整解讀在放大卡片裡（可以上一張／下一張翻閱）
    renderTarotSummaryList();

    // v3.8.2：依牌陣陣型排列牌面（沒有設定陣型的牌陣維持原本的格狀排列）
    if (TAROT_LAYOUTS[spread.id]) {
      document.getElementById('tarotGrid').innerHTML = tarotBoardHtml(TAROT_LAYOUTS[spread.id], drawn, cfg);
    }

    document.getElementById('tarotResultBox').classList.remove('hidden');
}

// =========================================================================
// 【v3.6.2 偉特牌義整理：工作篇／感情篇】放大頁顯示「這張牌代表的事」
// 寫法：大牌 M0～M21；小牌 = 花色(W 權杖 / C 聖杯 / S 寶劍 / P 金幣) + 等級(A,2～10,P 侍者,N 騎士,Q 皇后,K 國王)
// 後面加 r = 逆位；W* 等 = 該花色任何人物牌（正位）；括號內是補充說明
// =========================================================================
const CARD_SIGNALS = {
  work: [
    ['💰', '加薪', 'PA'],
    ['📈', '升職', 'M5 M20 W4'],
    ['🎁', '意外之財', 'M15'],
    ['⚠️', '小人', 'M1r M6r SQr SPr S5 S7r WQr WNr WPr W5r CQr CNr CPr PQr'],
    ['🤝', '貴人', 'M3 M5 WK WQ CQ CK CP PK PQ PP'],
    ['🧳', '出差', 'M10 M21 WN W3 W8 PN'],
    ['✈️', '出國', 'M10 M21 S6 WN W3 W8 CN PN'],
    ['🚪', '離職／轉職', 'M6r M10 M13 M15r M16 M20 M21 W8 C3r C8 P8r'],
    ['📉', '失業', 'PNr PPr P3r P5'],
    ['💸', '減薪、破財', 'PAr'],
    ['🌱', '有新工作', 'M19 WA PA P3 P5r'],
    ['🏚️', '突然倒閉／被資遣', 'M16 M13'],
    ['🎭', '欺騙', 'M1r M18 SQr SPr S5 WQr WPr W5r W6r W10r CKr CQr CNr C2r PKr P9r']
  ],
  love: [
    ['💘', '新戀情', 'M5 M6 CP CN CA C2 C10 W4'],
    ['✨', '特殊愛', 'M15(性) M17(精神、柏拉圖之愛) SA(用情深)'],
    ['💭', '曖昧', 'M0 M1 M2 M3 M4 M5 M6 M15 M17(心靈) M19 W4 CA C2 C3 C6 C9 C10 P9 P10 S* W* C* P*'],
    ['🌙', '地下情', 'M0r M3r M5r M6r M15r M19r W4r CAr C2r CQr CNr CPr'],
    ['💍', '結婚', 'M3 M5 M15 M19 W4 C2 C10 P10'],
    ['👶', '懷孕', 'M3 CQ CP C3 C9 CA CN M15'],
    ['📄', '離婚', 'M3r M5r M15r M19r M20r W4r C2r C10r P10r'],
    ['💔', '分手', 'M13 M10 M21 M5r M6r M15r W4r C2r'],
    ['🔺', '三角戀', 'C3'],
    ['🌃', '一夜情', 'M15 C3r C9r WNr CNr'],
    ['🎭', '欺騙感情', 'M1r M18 SQr SPr WQr WPr CKr CQr CNr C2r PKr P9r']
  ]
};

// 感情篇：人物牌（宮廷牌）依花色代表的意義
const COURT_LOVE_MEANING = { S: '只有想法，尚未行動', W: '付諸行動', C: '想談感情', P: '現實考量' };
const SUIT_LABEL = { S: '寶劍', W: '權杖', C: '聖杯', P: '金幣' };

// 把牌卡轉成代號（大牌用編號，小牌解析花色與等級）
function cardSignalKey(card) {
  if (!card) return null;
  if (card.is_major) return 'M' + Number(card.card_id != null ? card.card_id : card.id);
  const s = `${card.name || ''} ${card.name_en || ''} ${card.category || ''}`;
  let suit = null;
  if (/權杖|Wand/i.test(s)) suit = 'W';
  else if (/聖杯|Cup/i.test(s)) suit = 'C';
  else if (/寶劍|Sword/i.test(s)) suit = 'S';
  else if (/錢幣|金幣|星幣|Pentacle|Coin/i.test(s)) suit = 'P';
  if (!suit) return null;
  const name = `${card.name || ''} ${card.name_en || ''}`;
  const rankMap = [
    [/侍者|侍從|Page/i, 'P'], [/騎士|Knight/i, 'N'], [/皇后|王后|Queen/i, 'Q'], [/國王|King/i, 'K'],
    [/王牌|Ace|[一1](?![0-9])/i, 'A'],
    [/十|10|Ten\b/i, '10'], [/九|9|Nine/i, '9'], [/八|8|Eight/i, '8'], [/七|7|Seven/i, '7'],
    [/六|6|Six/i, '6'], [/五|5|Five/i, '5'], [/四|4|Four/i, '4'], [/三|3|Three/i, '3'], [/二|2|Two/i, '2']
  ];
  for (const [re, r] of rankMap) if (re.test(name)) return suit + r;
  return null;
}

function cardSignals(card, isReversed) {
  const key = cardSignalKey(card);
  if (!key) return { work: [], love: [] };
  const isCourt = /^[WCSP][PNQK]$/.test(key);
  const out = { work: [], love: [] };
  ['work', 'love'].forEach(topic => {
    CARD_SIGNALS[topic].forEach(([icon, label, specs]) => {
      specs.split(' ').forEach(spec => {
        const m = /^([A-Z0-9*]+?)(r?)(?:\((.+)\))?$/.exec(spec);
        if (!m) return;
        const [, code, rev, note] = m;
        if (Boolean(rev) !== Boolean(isReversed)) return;
        const hit = code === key || (code.length === 2 && code[1] === '*' && isCourt && key[0] === code[0]);
        if (hit && !out[topic].some(x => x.label === label)) out[topic].push({ icon, label, note: note || '' });
      });
    });
  });
  return out;
}

function sigLabel(label) { return L(label, CARD_SIGNAL_LABEL_EN[label] || label); }

function cardSignalsHtml(card, isReversed, allowReversed) {
  const key = cardSignalKey(card);
  if (!key) return '';
  const fmt = list => list.length
    ? list.map(x => `<span class="signal-chip">${x.icon} ${sigLabel(x.label)}${x.note ? L(`（${x.note}）`, ` (${CARD_SIGNAL_NOTE_EN[x.note] || x.note})`) : ''}</span>`).join('')
    : `<span class="signal-none">${L('沒有特別代表的事', 'Nothing in particular')}</span>`;
  const cur = cardSignals(card, isReversed);
  const orient = allowReversed ? (isReversed ? L('逆位', 'reversed') : L('正位', 'upright')) : '';
  const isCourt = /^[WCSP][PNQK]$/.test(key);
  // 表上沒有列到這張牌（這個方向）時，整個牌義整理區塊都不顯示
  if (!cur.work.length && !cur.love.length && !isCourt) return '';
  const rows = [];
  const oTag = orient ? L(`（${orient}）`, ` (${orient})`) : '';
  if (cur.work.length) rows.push(`<div class="osho-dim-row"><strong>${L('💼 工作篇', '💼 Work')}${oTag}${L('：', ': ')}</strong>${fmt(cur.work)}</div>`);
  if (cur.love.length) rows.push(`<div class="osho-dim-row"><strong>${L('💞 感情篇', '💞 Love')}${oTag}${L('：', ': ')}</strong>${fmt(cur.love)}</div>`);
  if (isCourt) {
    rows.push(`<div class="osho-dim-row"><strong>${L('👤 人物牌（感情）：', '👤 Court card (love): ')}</strong>${L(`${SUIT_LABEL[key[0]]}人物＝${COURT_LOVE_MEANING[key[0]]}`, `${SUIT_LABEL_EN[key[0]]} court = ${COURT_LOVE_MEANING_EN[key[0]]}`)}</div>`);
  }
  if (allowReversed) {
    const other = cardSignals(card, !isReversed);
    const otherList = [...other.work.map(x => `${x.icon} ${sigLabel(x.label)}`), ...other.love.map(x => `${x.icon} ${sigLabel(x.label)}${x.note ? L(`（${x.note}）`, ` (${CARD_SIGNAL_NOTE_EN[x.note] || x.note})`) : ''}`)];
    if (otherList.length) rows.push(`<div class="osho-dim-row signal-other"><strong>${isReversed ? L('正位時代表：', 'When upright: ') : L('逆位時代表：', 'When reversed: ')}</strong>${otherList.join(L('、', ', '))}</div>`);
  }
  return `<div class="signal-box"><div class="signal-title">${L('📋 牌義整理：這張牌可能代表的事', '📋 What this card may point to')}</div>${rows.join('')}</div>`;
}

let lightboxIdx = null;
// v3.11.0：放大檢視可以顯示「目前抽的牌」或「日誌裡的舊紀錄」
let lightboxResult = null;

// 解牌順序（直覺塔羅會依講義順序設定 readOrder；其他牌組照抽牌順序）
function tarotReadOrder(r) {
  if (r && Array.isArray(r.readOrder) && r.readOrder.length) return r.readOrder;
  return r ? r.drawn.map((_, i) => i) : [];
}

function tarotOrientTag(r, c, isReversed) {
  if (r.allowReversed) return `${isReversed ? L('逆位', 'Reversed') : L('正位', 'Upright')}${c.is_major ? L('・✦ 主牌', '・✦ Major') : ''}`;
  if (c.is_major) return L('✦ 主牌', '✦ Major');
  if (c.is_hard) return L('難題牌', 'Hard card');
  return '';
}

function tarotKeyLine(r, item) {
  const c = item.card;
  if (r.deckId === 'intuitive') {
    const d = c.details || {};
    return clipText(d.theme ? `${d.theme}｜${d.essence}` : d.essence, 34);
  }
  const text = (r.allowReversed && item.isReversed) ? (c.reversed_meaning || c.core_meaning) : c.core_meaning;
  return clipText(String(text || '').replace(/<[^>]+>/g, ''), 34);
}

function renderTarotSummaryList() {
  const r = lastTarotResult;
  const box = document.getElementById('tarotReadings');
  if (!r || !box) return;
  const sections = (r.readSections && r.readSections.length) ? r.readSections : [{ title: '', items: tarotReadOrder(r) }];
  const order = tarotReadOrder(r);
  const row = i => {
    const item = r.drawn[i];
    if (!item) return '';
    const c = item.card;
    const tag = tarotOrientTag(r, c, item.isReversed);
    const tagCls = (tag.includes('逆位') || tag === '難題牌') ? 'warn' : (tag.includes('主牌') ? 'major' : '');
    // 位置名稱本身有編號（例如「13 綜觀」「1-2 內在影響」）就用它當圓圈號碼，避免和解牌順序搞混
    const m = /^(\d+(?:-\d+)?)\s*(.*)$/.exec(item.position);
    const no = m ? m[1] : String(order.indexOf(i) + 1);
    const posText = m ? m[2] : item.position;
    return `
      <button type="button" class="tr-row${c.is_major ? ' major' : ''}" onclick="openCardLightbox(${i})">
        <span class="tr-no${no.length > 2 ? ' wide' : ''}">${esc(no)}</span>
        <span class="tr-main">
          <span class="tr-pos">${esc(posText)}</span>
          <span class="tr-name">${esc(c.name)}${tag ? `<span class="tr-tag ${tagCls}">${esc(tag)}</span>` : ''}</span>
          <span class="tr-key">${esc(tarotKeyLine(r, item))}</span>
        </span>
        <span class="tr-go">›</span>
      </button>`;
  };
  box.innerHTML = `<div class="tr-tip">👆 點任一列或上面的牌，打開完整解讀；大卡片裡可以按「下一張」一路看下去</div>` +
    sections.map(sec =>
      (sec.title ? `<div class="intu-layer-head">${sec.dot !== undefined ? `<span class="intu-chakra-dot c${sec.dot}"></span>` : ''}${esc(sec.title)}</div>` : '') +
      (sec.hint ? `<div class="intu-layer-hint">${esc(sec.hint)}</div>` : '') +
      sec.items.map(row).join('')
    ).join('');
}

function updateLightboxNav() {
  const nav = document.getElementById('lightboxNav');
  if (!nav || !lightboxResult) return;
  const order = tarotReadOrder(lightboxResult);
  const pos = order.indexOf(lightboxIdx);
  nav.classList.toggle('hidden', order.length < 2 || pos < 0);
  document.getElementById('lbCounter').textContent = `${pos + 1} / ${order.length}`;
  document.getElementById('lbPrev').disabled = pos <= 0;
  document.getElementById('lbNext').disabled = pos >= order.length - 1;
}

function stepCardLightbox(delta) {
  if (!lightboxResult || lightboxIdx === null) return;
  const order = tarotReadOrder(lightboxResult);
  const pos = order.indexOf(lightboxIdx) + delta;
  if (pos < 0 || pos >= order.length) return;
  openCardLightbox(order[pos], lightboxResult);
}

function openCardLightbox(idx, result) {
  const R = result || lastTarotResult;
  if (!R || !R.drawn[idx]) return;
  lightboxResult = R;
  lightboxIdx = idx;
  const item = R.drawn[idx];
  const c = item.card;
  const cfg = DECK_CONFIGS.find(d => d.id === R.deckId) || getCurrentDeckConfig();

  document.getElementById('lightboxPosTitle').textContent = `【${item.position}】${R.deckLabel}`;

  const iconVal = (c.icon || '').trim();
  const isImagePath = /\.(png|jpe?g|webp|gif|svg)$/i.test(iconVal) || iconVal.startsWith('images/') || iconVal.startsWith('osho/') || iconVal.startsWith('waite/') || iconVal.startsWith('http');
  const safeFallback = (cfg.defaultSymbol || '🪷').replace(/'/g, '');

  document.getElementById('lightboxVisual').innerHTML = isImagePath
    ? `
      <div class="card-lightbox-img-wrap">
        <img src="${iconVal}" alt="${c.name}" class="card-lightbox-img ${item.isReversed ? 'reversed' : ''}" onerror="handleCardImgFallback(this, '${safeFallback}')" />
      </div>
    `
    : `<div class="tarot-art" style="font-size:4rem; ${item.isReversed ? 'transform:rotate(180deg);' : ''}">${iconVal || safeFallback}</div>`;

  const orientTag = R.allowReversed
    ? `（${item.isReversed ? L('逆位', 'Reversed') : L('正位', 'Upright')}${c.is_major ? L('・✦ 主牌', '・✦ Major') : ''}）`
    : (c.is_major ? L('（✦ 主牌）', '（✦ Major）') : (c.category ? `（${c.category}）` : ''));

  document.getElementById('lightboxCardName').textContent = `${c.name}${orientTag}`;
  document.getElementById('lightboxCardSub').textContent = c.name_en || '';

  const mainText = (R.allowReversed && item.isReversed)
    ? (c.reversed_meaning || c.core_meaning || '')
    : (c.core_meaning || '');

  const signalHtml = R.deckId === 'waite' ? cardSignalsHtml(c, item.isReversed, R.allowReversed) : '';
  if (R.deckId === 'intuitive' && typeof intuitiveLightboxBody === 'function') {
    document.getElementById('lightboxBody').innerHTML = intuitiveLightboxBody(c);
  } else {
    document.getElementById('lightboxBody').innerHTML = `<p>${mainText}</p>${signalHtml}${renderCardDetailsHtml(R.deckId, c)}`;
  }
  document.getElementById('cardLightboxModal').classList.remove('hidden');
  const lbBox = document.querySelector('#cardLightboxModal .card-lightbox-box');
  if (lbBox) lbBox.scrollTop = 0;
  updateLightboxNav();
}

function closeCardLightbox() {
  document.getElementById('cardLightboxModal').classList.add('hidden');
  lightboxResult = null;
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeCardLightbox();
  const open = !document.getElementById('cardLightboxModal').classList.contains('hidden');
  if (open && e.key === 'ArrowRight') stepCardLightbox(1);
  if (open && e.key === 'ArrowLeft') stepCardLightbox(-1);
});

// 放大卡片：手機左右滑動切換上一張／下一張
(function () {
  let sx = null, sy = null;
  document.addEventListener('touchstart', e => {
    if (!e.target.closest || !e.target.closest('#cardLightboxModal .card-lightbox-box')) { sx = null; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) stepCardLightbox(dx < 0 ? 1 : -1);
  }, { passive: true });
})();

// =========================================================================
// 【LINE 聊天室結果回傳（相容多牌卡格式）】
// =========================================================================

// =========================================================================
// 【LINE 圖文訊息（Flex Message）】骰子、塔羅、個性＆靈魂牌附上圖片
// LINE 規定圖片必須是 https、JPEG 或 PNG、最大 1024×1024、10MB 以內；
// 不符合的圖片改顯示符號。整則被 LINE 拒收時，自動改傳文字版。
// =========================================================================
const FLEX_COLORS = { bg: '#14192d', gold: '#f5d061', text: '#f0f2f8', soft: '#c9d0e6', muted: '#9aa3be', red: '#fca5a5' };

function lineImageUrl(path) {
  const p = String(path || '').trim();
  if (!/\.(jpe?g|png)(\?.*)?$/i.test(p)) return null;
  try {
    const u = new URL(p, window.location.href);
    return u.protocol === 'https:' ? u.href : null;
  } catch (e) {
    return null;
  }
}

function clipText(t, max) {
  const s = String(t || '').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

// Flex 文字元件不能是空字串：空的就不放
function flexText(text, opts) {
  const t = clipText(text, (opts && opts.max) || 300);
  if (!t) return null;
  const o = Object.assign({ type: 'text', text: t, wrap: true, size: 'sm', color: FLEX_COLORS.soft }, opts || {});
  delete o.max;
  return o;
}

function flexBox(contents, opts) {
  return Object.assign({ type: 'box', layout: 'vertical', contents: contents.filter(Boolean) }, opts || {});
}

function flexBubble(bodyContents, heroUrl, size) {
  const bubble = {
    type: 'bubble',
    size: size || 'kilo',
    body: flexBox(bodyContents, { spacing: 'sm', paddingAll: '14px', backgroundColor: FLEX_COLORS.bg })
  };
  if (heroUrl) {
    bubble.hero = { type: 'image', url: heroUrl, size: 'full', aspectRatio: '2:3', aspectMode: 'cover', backgroundColor: '#0d1224' };
  }
  return bubble;
}

function flexSummaryBubble(title, lines) {
  return flexBubble([
    flexText(L('✦ 星語占卜 ✦', '✦ Star Whispers ✦'), { size: 'xs', color: FLEX_COLORS.muted }),
    flexText(title, { size: 'lg', weight: 'bold', color: FLEX_COLORS.gold }),
    { type: 'separator', margin: 'md', color: '#2a3152' },
    ...lines.map(l => flexText(l, { margin: 'sm' }))
  ]);
}

function flexCardBubble(posLabel, cardTitle, tagText, meaning, iconPath, isReversed, extraLines) {
  const img = lineImageUrl(iconPath);
  const raw = String(iconPath || '').trim();
  const emoji = (!raw || /[\/.]/.test(raw)) ? '🃏' : Array.from(raw).slice(0, 2).join('');
  const symbol = img ? null : flexText(emoji, { size: '5xl', align: 'center', color: FLEX_COLORS.gold, wrap: false });
  return flexBubble([
    symbol,
    flexText(posLabel, { size: 'xs', weight: 'bold', color: FLEX_COLORS.gold }),
    flexText(cardTitle, { size: 'md', weight: 'bold', color: FLEX_COLORS.text }),
    tagText ? flexText(tagText, { size: 'xs', color: isReversed ? FLEX_COLORS.red : FLEX_COLORS.muted }) : null,
    flexText(meaning, { max: 160, margin: 'sm' }),
    ...(extraLines || []).map(l => flexText(l, { max: 120, size: 'xs', margin: 'sm' }))
  ], img);
}

function buildTarotFlex(r) {
  const cards = r.drawn.map(d => {
    const c = d.card;
    const tag = r.allowReversed
      ? `${d.isReversed ? L('🔄 逆位', '🔄 Reversed') : L('正位', 'Upright')}${c.is_major ? L('・✦ 主牌', '・✦ Major') : ''}`
      : (c.is_major ? L('✦ 主牌', '✦ Major') : (c.category || ''));
    const meaning = (r.allowReversed && d.isReversed) ? (c.reversed_meaning || c.core_meaning) : c.core_meaning;
    const extra = r.deckId === 'angel' ? angelTopicLine(c) : '';
    return flexCardBubble(d.position, c.name, tag, meaning, c.icon, d.isReversed, extra ? [extra] : []);
  });
  const summary = flexSummaryBubble(r.deckLabel.replace(/^\S+\s/, ''), [
    `${L('牌陣：', 'Spread: ')}${r.spreadName}`,
    r.question ? `${L('問題：', 'Question: ')}${r.question}` : null,
    r.majorRatioText || null,
    r.drawn.length > 11 ? L(`共 ${r.drawn.length} 張，這裡只放前 11 張，完整解讀請開啟星語占卜`, `${r.drawn.length} cards; only the first 11 are shown here. Open Star Whispers for the full reading.`) : null,
    L('👉 往左滑看每一張牌', '👉 Swipe left to see each card')
  ].filter(Boolean));
  return {
    type: 'flex',
    altText: clipText(`${L('✦ 星語占卜 ✦', '✦ Star Whispers ✦')} ${r.deckLabel}：${r.drawn.map(d => d.card.name).join(L('、', ', '))}`, 300),
    contents: { type: 'carousel', contents: [summary, ...cards].slice(0, 12) }
  };
}

function buildPsFlex(r) {
  const cards = r.cards.map(c => flexCardBubble(
    c.role, `${c.id}・${c.name}`, `✦ ${c.keyword}`,
    c.roleKey === '靈魂牌' ? c.soul : (c.roleKey === '隱藏牌' ? L(`人生反覆出現的轉折與循環。${c.soul}`, `Recurring turning points and cycles in life. ${c.soul}`) : c.personality),
    c.icon, false,
    c.roleKey === '個性牌＝靈魂牌' ? [`${L('靈魂課題：', 'Soul lesson: ')}${c.soul}`] : []
  ));
  const summary = flexSummaryBubble(L('個性＆靈魂塔羅', 'Personality & Soul Tarot'), [`${L('生日：', 'Born: ')}${r.birthDate}`, `${L('計算：', 'Calculation: ')}${r.formulaText}`, L('👉 往左滑看你的牌', '👉 Swipe left to see your cards')]);
  return {
    type: 'flex',
    altText: clipText(L(`✦ 星語占卜 ✦ 個性＆靈魂塔羅：${r.cards.map(c => c.name).join('、')}`, `✦ Star Whispers ✦ Personality & Soul Tarot: ${r.cards.map(c => c.name).join(', ')}`), 300),
    contents: { type: 'carousel', contents: [summary, ...cards] }
  };
}

function buildDiceFlex(r) {
  function iconColumn(label, key, symbol, name) {
    const img = lineImageUrl(CUSTOM_ICON_MAP[key]);
    return flexBox([
      flexText(label, { size: 'xxs', color: FLEX_COLORS.muted, align: 'center', wrap: false }),
      img
        ? { type: 'image', url: img, size: 'xs', aspectRatio: '1:1', aspectMode: 'cover', margin: 'sm' }
        : flexText(symbol, { size: 'xxl', align: 'center', color: FLEX_COLORS.gold, wrap: false, margin: 'sm' }),
      flexText(name, { size: 'xs', weight: 'bold', align: 'center', color: FLEX_COLORS.text, margin: 'sm' })
    ], { flex: 1 });
  }
  const bubble = flexBubble([
    flexText(L('✦ 星語占卜 ✦ 占星骰子', '✦ Star Whispers ✦ Astro Dice'), { size: 'sm', weight: 'bold', color: FLEX_COLORS.gold }),
    r.question ? flexText(`${L('問題：', 'Question: ')}${r.question}`, { size: 'xs', color: FLEX_COLORS.muted }) : null,
    flexBox([
      iconColumn(L('行星', 'Planet'), r.planet.key, r.planet.symbol, r.planet.name),
      iconColumn(L('星座', 'Sign'), r.sign.key, r.sign.symbol, r.sign.name),
      flexBox([
        flexText(L('宮位', 'House'), { size: 'xxs', color: FLEX_COLORS.muted, align: 'center', wrap: false }),
        flexText(r.house.num, { size: 'xxl', align: 'center', color: FLEX_COLORS.gold, wrap: false, margin: 'sm' }),
        flexText(r.house.name.replace(/（.*）| \(.*\)/, ''), { size: 'xs', weight: 'bold', align: 'center', color: FLEX_COLORS.text, margin: 'sm' })
      ], { flex: 1 })
    ], { layout: 'horizontal', spacing: 'sm', margin: 'md' }),
    { type: 'separator', margin: 'md', color: '#2a3152' },
    flexText(L(`${r.planet.name}：${r.planet.desc}`, `${r.planet.name}: ${r.planet.desc}`), { margin: 'md' }),
    flexText(L(`${r.sign.name}：以「${r.sign.trait}」的方式呈現`, `${r.sign.name}: shows up through ${r.sign.trait}`), { margin: 'sm' }),
    flexText(L(`${r.house.name}：${r.house.desc}`, `${r.house.name}: ${r.house.desc}`), { margin: 'sm' }),
    (r.dignity && r.dignity.level !== 'peregrine')
      ? flexText(L(`⚖️ 能量狀態：${r.planet.name}${r.sign.name.replace('座', '')}「${r.dignity.label}」（${r.dignity.score} 分）`, `⚖️ Energy state: ${r.planet.name} in ${r.sign.name}, “${r.dignity.label}” (${r.dignity.score} points)`), { margin: 'md', color: FLEX_COLORS.gold, size: 'xs' })
      : null,
    r.planet.key === 'SOUTH_NODE' ? flexText(L('🔁 南交點：啟動了過去的什麼，可以再追問「對我的幫助是什麼」。', '🔁 South Node: something from the past has been switched on; you can ask next, “How does this help me?”'), { margin: 'sm', size: 'xs' }) : null
  ], null, 'mega');
  return {
    type: 'flex',
    altText: clipText(L(`✦ 星語占卜 ✦ 占星骰子：${r.planet.name}＋${r.sign.name}＋${r.house.name}`, `✦ Star Whispers ✦ Astro Dice: ${r.planet.name} + ${r.sign.name} + ${r.house.name}`), 300),
    contents: bubble
  };
}

function buildShareFlex(type) {
  try {
    if (type === 'tarot' && lastTarotResult) return buildTarotFlex(lastTarotResult);
    if (type === 'ps' && lastPsResult) return buildPsFlex(lastPsResult);
    if (type === 'dice' && lastDiceResult) return buildDiceFlex(lastDiceResult);
    if (type === 'numerology' && lastNumResult) return buildNumFlex(lastNumResult);
  } catch (e) {
    console.warn('建立圖文訊息失敗，改傳文字:', e);
  }
  return null;
}


// =========================================================================
// 【傳送按鈕：依開啟的位置顯示會傳到哪裡 ＋ 分享給好友】
// liff.sendMessages 會傳到「打開本系統的那個聊天室」；
// liff.shareTargetPicker 讓使用者自己挑好友或群組。
// =========================================================================
let shareSetupCache = null;

function getShareSetup() {
  if (shareSetupCache) return shareSetupCache;
  let inClient = false, ctxType = 'none', canPick = false;
  try {
    if (typeof liff !== 'undefined') {
      inClient = liff.isInClient();
      const ctx = typeof liff.getContext === 'function' ? liff.getContext() : null;
      ctxType = (ctx && ctx.type) || 'unknown';
      canPick = typeof liff.isApiAvailable === 'function' && liff.isApiAvailable('shareTargetPicker');
    }
  } catch (e) {}
  const LABELS = {
    group: L('傳送至目前的群組', 'Sent to this group'),
    room: L('傳送至目前的群組', 'Sent to this group'),
    square_chat: L('傳送至目前的社群聊天室', 'Sent to this community chat'),
    utou: L('傳送至目前的一對一聊天室', 'Sent to this chat'),
    unknown: L('傳送至 LINE 聊天室', 'Sent to LINE chat')  // 取不到開啟位置時，沿用原本的行為
  };
  const canSend = inClient && Boolean(LABELS[ctxType]);
  shareSetupCache = {
    canSend,
    canPick,
    ctxType,
    label: canSend ? LABELS[ctxType] : L('複製結果文字', 'Copied the result text')
  };
  return shareSetupCache;
}

function setupShareButtons() {
  shareSetupCache = null;
  const setup = getShareSetup();
  document.querySelectorAll('button.line-share-btn[onclick^="shareToLine("]').forEach(btn => {
    const type = (btn.getAttribute('onclick').match(/shareToLine\('(\w+)'/) || [])[1];
    if (!type || btn.dataset.shareReady) return;
    btn.dataset.shareReady = '1';
    btn.textContent = (setup.canSend ? '📤 ' : '📋 ') + setup.label;
    if (setup.canPick) {
      const pick = document.createElement('button');
      pick.className = 'line-share-btn line-share-alt';
      pick.textContent = '👥 分享給好友';
      pick.onclick = () => shareToLine(type, 'picker');
      btn.insertAdjacentElement('afterend', pick);
    }
  });
}

// v3.10.0：用記住的登入快速開啟時，LINE 可能還在背景初始化；分享前最多等 5 秒
function waitLiffReady() {
  return Promise.race([liffReady, new Promise(r => setTimeout(() => r(false), 5000))]);
}

async function shareViaPicker(type, text) {
  await waitLiffReady();
  if (!getShareSetup().canPick) {
    showToast('目前無法使用「分享給好友」');
    return;
  }
  const safeText = text.length > 4990 ? text.slice(0, 4980) + '\n…（內容過長已截斷）' : text;
  const attempts = [];
  const flexMsg = buildShareFlex(type);
  if (flexMsg) attempts.push([flexMsg]);
  attempts.push([{ type: 'text', text: safeText }]);
  for (const msgs of attempts) {
    try {
      const res = await liff.shareTargetPicker(msgs, { isMultiple: true });
      showToast(res ? '已分享給好友 ✦' : '已取消分享');
      return;
    } catch (err) {
      console.warn('分享給好友失敗，改試文字版:', err);
    }
  }
  showToast('分享失敗，請稍後再試');
}

async function shareToLine(type, mode) {
  let text = '';
  if (type === 'astro') {
    text = lastAstroShareSummary;
  } else if (type === 'love') {
    text = lastLoveShareSummary;
  } else if (type === 'dice' && lastDiceResult) {
    const d = lastDiceResult;
    const qLine = d.question ? `${L('問題：', 'Question: ')}${d.question}\n` : '';
    text =
      L(`【✦ 星語占卜 ✦ 占星骰子】\n`, `【✦ Star Whispers ✦ Astro Dice】\n`) +
      qLine +
      L(`結果：${d.planet.symbol}${d.planet.name} ＋ ${d.sign.symbol}${d.sign.name} ＋ ${d.house.name}\n`, `Result: ${d.planet.symbol}${d.planet.name} + ${d.sign.symbol}${d.sign.name} + ${d.house.name}\n`) +
      `${L('提示：', 'Hint: ')}${d.planet.desc}` +
      (d.dignity && d.dignity.level !== 'peregrine'
        ? L(`\n能量狀態：${d.planet.name}${d.sign.name.replace('座', '')}「${d.dignity.label}」（${d.dignity.score} 分）`, `\nEnergy state: ${d.planet.name} in ${d.sign.name}, “${d.dignity.label}” (${d.dignity.score} points)`)
        : '');
  } else if (type === 'tarot' && lastTarotResult) {
    const qLine = lastTarotResult.question ? `${L('問題：', 'Question: ')}${lastTarotResult.question}\n` : '';
    const ratioLine = lastTarotResult.majorRatioText ? `${lastTarotResult.majorRatioText}\n` : '';
    const lines = lastTarotResult.drawn.map(d => {
      const tag = lastTarotResult.allowReversed
        ? `（${d.isReversed ? L('逆位', 'Reversed') : L('正位', 'Upright')}）`
        : (d.card.is_major ? L('（主牌）', '（Major）') : '');
      const meaning = (lastTarotResult.allowReversed && d.isReversed)
        ? (d.card.reversed_meaning || d.card.core_meaning)
        : d.card.core_meaning;
      const extra = lastTarotResult.deckId === 'angel' ? angelTopicLine(d.card) : '';
      return `• ${d.position}：${d.card.name}${tag} — ${meaning}${extra ? `\n  ${extra}` : ''}`;
    }).join('\n');
    text = `【${L('✦ 星語占卜 ✦', '✦ Star Whispers ✦')} ${lastTarotResult.deckLabel}】\n${L('牌陣：', 'Spread: ')}${lastTarotResult.spreadName}\n${qLine}${ratioLine}${lines}`;
  } else if (type === 'ps' && lastPsResult) {
    const lines = lastPsResult.cards.map(c =>
      `• ${c.role}：${c.id} ${c.name} — ${c.keyword}`
    ).join('\n');
    text =
      L('【✦ 星語占卜 ✦ 個性＆靈魂塔羅】\n', '【✦ Star Whispers ✦ Personality & Soul Tarot】\n') +
      `${L('生日：', 'Born: ')}${lastPsResult.birthDate}\n` +
      `${L('計算：', 'Calculation: ')}${lastPsResult.formulaText}\n` +
      lines;
  } else if (type === 'numerology' && lastNumResult) {
    text = numShareText(lastNumResult);
  }

  if (!text) {
    showToast('請先完成占卜，再傳送結果');
    return;
  }
  if (mode === 'picker') {
    await shareViaPicker(type, text);
    return;
  }
  await waitLiffReady();

  if (getShareSetup().canSend) {
    // 先試著傳圖文版；LINE 拒收（例如圖片不符規定）就改傳文字版
    const flexMsg = buildShareFlex(type);
    if (flexMsg) {
      try {
        await liff.sendMessages([flexMsg]);
        showToast(L(`已${getShareSetup().label}（圖文版）`, `${getShareSetup().label} (card version)`));
        return;
      } catch (err) {
        console.warn('圖文訊息被拒收，改傳文字版:', err);
      }
    }
    try {
      // LINE 單則文字訊息上限 5000 字，過長時截斷
      const safeText = text.length > 4990 ? text.slice(0, 4980) + '\n…（內容過長已截斷）' : text;
      await liff.sendMessages([{ type: 'text', text: safeText }]);
      showToast(L(`已${getShareSetup().label}`, getShareSetup().label));
    } catch (err) {
      console.error(err);
      showToast('傳送失敗，請確認已授權 chat_message.write');
    }
  } else {
    try {
      await navigator.clipboard.writeText(text);
      showToast('已複製占卜結果，可以貼到任何聊天室');
    } catch (e) {
      showToast('請在手機 LINE 中開啟以使用一鍵回傳');
    }
  }
}

// =========================================================================
// 【模組五：靈魂占星學知識百科（Supabase astro_knowledge_base）】
// =========================================================================
const WIKI_CATEGORIES = [
  { key: 'all', label: '全部', en: 'All' },
  { key: 'core_rules', label: '解盤心法', en: 'Reading basics' },
  { key: 'planets', label: '行星與虛點', en: 'Planets & points' },
  { key: 'zodiac_elements', label: '星座與元素', en: 'Signs & elements' },
  { key: 'houses', label: '十二宮位', en: 'Houses' },
  { key: 'aspect_patterns', label: '相位與格局', en: 'Aspects & patterns' },
  { key: 'transit_crises', label: '流年與危機', en: 'Transits & crises' },
  { key: 'topic_guides', label: '專題諮詢', en: 'Topic guides' },
  { key: 'moon_electional', label: '月亮擇日', en: 'Moon electional' }
];

// v3.9.2：英文模式把百科條目換成 en_data.js 的英文版（依 slug 對應）
function wikiLocalize(item) {
  if (LANG !== 'en' || typeof WIKI_EN === 'undefined' || !item) return item;
  const e = WIKI_EN[item.slug];
  if (!e) return item;
  const m = Object.assign({}, typeof WIKI_META_EN !== 'undefined' ? WIKI_META_EN[item.slug] : null);
  if (item.metadata && item.metadata.dignity) m.dignity = item.metadata.dignity;
  return Object.assign({}, item, {
    title: e.t, summary: e.s, content: e.c,
    sub_category: (typeof WIKI_SUBCAT_EN !== 'undefined' && WIKI_SUBCAT_EN[item.sub_category]) || item.sub_category,
    tags: (item.tags || []).map(t => (typeof WIKI_TAG_EN !== 'undefined' && WIKI_TAG_EN[t]) || t),
    metadata: m
  });
}
function wikiSubKey(k) { return LANG === 'en' && typeof WIKI_SUBKEY_EN !== 'undefined' ? (WIKI_SUBKEY_EN[k] || k) : k; }

const WIKI_FIELD_LABELS = {
  key_points: '核心重點',
  rules: '實戰規則',
  quadrants: '四象限分布',
  dispositor: '定位星法則',
  planet_states: '行星狀態',
  keywords: '關鍵字',
  age_period: '對應年齡／週期',
  aspect_rule: '相位與解讀法則',
  retrograde_effect: '逆行影響',
  points: '虛點與小行星',
  modalities: '三種特質',
  elements: '四元素特質',
  opposite_signs: '對宮法則',
  team_synergy: '團隊互補',
  house_a: '對宮 A',
  house_b: '對宮 B',
  key_rules: '關鍵論斷',
  evolution_rule: '相位演化階梯',
  aspects: '相位容許度與特質',
  patterns: '格局解析',
  three_phases: '流年三階段',
  general_rules: '流年總則',
  cycles: '生命週期',
  phenomena: '常見現象',
  solutions: '破解心法',
  retrogrades: '逆行避雷清單',
  planet_symptoms: '行星對應病症',
  aspect_warning: '相位警訊',
  synastry_rules: '合盤規則',
  midpoint_rules: '中點論與組合盤',
  relocation: '地運占星（移居改運）',
  astro_dice: '占星骰子規則',
  lunar_cycle: '月亮週期與月空亡',
  business_by_sign: '十二星座開業對照表'
};

let wikiCache = [];
let wikiLoaded = false;
let wikiActiveCat = 'all';
let wikiKeyword = '';

let wikiLoading = false;
async function loadAstroWiki() {
  if (wikiLoaded || wikiLoading) return;
  const listEl = document.getElementById('wikiCardList');
  if (!supabaseClient) {
    listEl.innerHTML = L('Supabase 尚未連線，無法載入百科。', 'Not connected to the database, so the wiki can’t load.');
    return;
  }

  wikiLoading = true;
  listEl.innerHTML = `<div style="text-align:center; padding:16px; color:var(--text-muted);">${L('⏳ 載入百科中...', '⏳ Loading the wiki...')}</div>`;
  try {
    const { data, error } = await supabaseClient
      .from('astro_knowledge_base')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error) throw error;
    wikiCache = data || [];
    wikiLoaded = true;
    renderWikiCatTabs();
    renderWikiCards();
  } catch (err) {
    console.error('載入占星百科失敗:', err);
    // v3.10.0：加上「重試」按鈕，不用整頁重新整理
    listEl.innerHTML = `<div style="text-align:center; padding:16px;">${L('載入失敗，可能是網路不穩。', 'Couldn’t load; the connection may be unstable.')}<br /><button class="secondary-btn" style="margin-top:10px;" onclick="loadAstroWiki()">${L('🔄 重試', '🔄 Try again')}</button></div>`;
  } finally {
    wikiLoading = false;
  }
}

function selectWikiCategory(catKey) {
  wikiActiveCat = catKey;
  renderWikiCatTabs();
  renderWikiCards();
}

function onWikiSearchInput(val) {
  wikiKeyword = val.trim().toLowerCase();
  renderWikiCards();
}

function renderWikiCatTabs() {
  const tabsEl = document.getElementById('wikiCatTabs');
  tabsEl.innerHTML = WIKI_CATEGORIES.map(c => `
    <button class="wiki-cat-btn ${c.key === wikiActiveCat ? 'active' : ''}" onclick="selectWikiCategory('${c.key}')">
      ${L(c.label, c.en)}
    </button>
  `).join('');
}

function renderWikiMeta(meta) {
  if (!meta || typeof meta !== 'object') return '';
  const lines = [];
  const en = LANG === 'en';
  if (meta.gov_metaphor) lines.push(`${L('部會比喻：', 'Ministry metaphor: ')}${meta.gov_metaphor}`);
  if (meta.cycle_per_sign) lines.push(`${L('過宮週期：', 'Time per sign: ')}${meta.cycle_per_sign}`);
  if (meta.transit_orb) lines.push(`${L('流年容許度：', 'Transit orb: ')}${meta.transit_orb}`);
  if (meta.dignity) {
    const dStr = Object.entries(meta.dignity)
      .filter(([, arr]) => Array.isArray(arr) && arr.length > 0)
      .map(([k, arr]) => en
        ? `${WIKI_DIGNITY_EN[k] || k} (${arr.map(x => SIGN_ZH_EN[x] || x).join(', ')})`
        : `${k}（${arr.join('、')}）`)
      .join(' ｜ ');
    if (dStr) lines.push(`${L('廟旺落陷：', 'Dignity: ')}${dStr}`);
  }
  if (lines.length === 0) return '';
  return `<div class="wiki-subbox" style="color:var(--gold); margin-top:10px;">${lines.join('<br>')}</div>`;
}

// 依 _order 欄位排列物件的鍵（jsonb 會打亂順序）；_order 本身不顯示
function orderedEntries(obj) {
  if (!obj || typeof obj !== 'object') return [];
  const keys = Object.keys(obj).filter(k => k !== '_order');
  if (Array.isArray(obj._order)) {
    const ordered = obj._order.filter(k => keys.includes(k));
    keys.forEach(k => { if (!ordered.includes(k)) ordered.push(k); });
    return ordered.map(k => [k, obj[k]]);
  }
  return keys.map(k => [k, obj[k]]);
}

function renderWikiJsonContent(obj) {
  if (!obj || typeof obj !== 'object') return '';
  return orderedEntries(obj).map(([key, val]) => {
    const label = (LANG === 'en' && typeof WIKI_FIELD_LABELS_EN !== 'undefined' ? WIKI_FIELD_LABELS_EN[key] : WIKI_FIELD_LABELS[key]) || key;
    const SEP = L('：', ': ');
    const JOIN = L('、', ', ');
    let innerHtml = '';

    if (typeof val === 'string' || typeof val === 'number') {
      innerHtml = `<div>${val}</div>`;
    } else if (Array.isArray(val)) {
      if (val.every(v => typeof v === 'string')) {
        innerHtml = `<ul class="wiki-ul">${val.map(v => `<li>${v}</li>`).join('')}</ul>`;
      } else {
        innerHtml = val.map(item => {
          if (typeof item !== 'object') return `<div>${item}</div>`;
          const rows = orderedEntries(item)
            .map(([k, iv]) => `<strong style="color:var(--cyan);">${wikiSubKey(k)}${SEP}</strong>${Array.isArray(iv) ? iv.join(JOIN) : iv}`)
            .join('<br>');
          return `<div class="wiki-subbox">${rows}</div>`;
        }).join('');
      }
    } else if (typeof val === 'object') {
      const rows = orderedEntries(val)
        .map(([k, iv]) => `<strong style="color:var(--cyan);">${wikiSubKey(k)}${SEP}</strong>${Array.isArray(iv) ? iv.join(JOIN) : iv}`)
        .join('<br>');
      innerHtml = `<div class="wiki-subbox">${rows}</div>`;
    }

    return `
      <div class="wiki-block">
        <div class="wiki-block-title">${label}</div>
        ${innerHtml}
      </div>
    `;
  }).join('');
}

function renderWikiCards() {
  const listEl = document.getElementById('wikiCardList');
  const countEl = document.getElementById('wikiCountBadge');

  const filtered = wikiCache.map(wikiLocalize).filter(item => {
    if (wikiActiveCat !== 'all' && item.category !== wikiActiveCat) return false;
    if (!wikiKeyword) return true;
    const haystack = [
      item.title,
      item.summary,
      item.sub_category,
      ...(item.tags || []),
      JSON.stringify(item.content || {})
    ].join(' ').toLowerCase();
    return haystack.includes(wikiKeyword);
  });

  countEl.textContent = L(`共 ${filtered.length} 條`, `${filtered.length} entries`);
  listEl.style.textAlign = 'left';
  listEl.style.padding = '0';

  if (filtered.length === 0) {
    listEl.innerHTML = `<div style="text-align:center; padding:18px; color:var(--text-muted);">${L(`找不到符合「${esc(wikiKeyword)}」的百科條目。`, `No wiki entries match “${esc(wikiKeyword)}”.`)}</div>`;
    return;
  }

  let html = '';
  let lastSub = '';
  filtered.forEach(item => {
    if (item.sub_category !== lastSub) {
      html += `<div class="wiki-group-label">✦ ${item.sub_category}</div>`;
      lastSub = item.sub_category;
    }
    const tagsHtml = (item.tags || []).map(t => `<span class="wiki-tag">#${t}</span>`).join('');
    html += `
      <div class="wiki-card" id="wiki-card-${item.slug}">
        <div class="wiki-card-header" onclick="this.parentElement.classList.toggle('open')">
          <div>
            <div class="wiki-card-title">${item.title}</div>
            <div class="wiki-card-summary">${item.summary}</div>
          </div>
          <div class="wiki-card-arrow">▼</div>
        </div>
        <div class="wiki-card-body">
          ${renderWikiMeta(item.metadata)}
          ${renderWikiJsonContent(item.content)}
          <div class="wiki-tags">${tagsHtml}</div>
        </div>
      </div>
    `;
  });

  listEl.innerHTML = html;
}

// =========================================================================
// 【模組六：每日占卜與心情月曆（v3.11.0 起全部只存在手機本機，可匯出／匯入備份）】
// =========================================================================
const LOCAL_MOODS_KEY = 'star_divination_moods_v1';
const LOCAL_LOGS_KEY = 'star_divination_logs_v1';
const MOOD_EMOJIS = { 1: '😫', 2: '😕', 3: '😐', 4: '🙂', 5: '🤩' };

let journalYear = new Date().getFullYear();
let journalMonth = new Date().getMonth(); // 0-11
let selectedDateStr = getLocalDateStr(new Date());
let selectedMoodScore = 3;
let monthMoodsMap = {};
let monthLogsMap = {};

function getLocalDateStr(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getJournalUserId() {
  return (lineProfile && lineProfile.userId) ? lineProfile.userId : 'guest_local';
}

// v3.11.0 起只用來「搬移以前存在雲端的舊日誌」，不會再寫入新資料
function canUseCloudJournal() {
  return Boolean(supabaseClient && lineProfile && lineProfile.userId);
}

// v3.11.0：日誌（占卜紀錄、心情分數、隨筆）全部只存在這支手機，不再上傳到版主的資料庫
function readLocalLogs() {
  try { const v = JSON.parse(localStorage.getItem(LOCAL_LOGS_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
function readLocalMoods() {
  try { const v = JSON.parse(localStorage.getItem(LOCAL_MOODS_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; }
}
// 寫入失敗（手機空間不足）時回傳 false
function writeLocalJournal(logs, moods) {
  try {
    if (logs) localStorage.setItem(LOCAL_LOGS_KEY, JSON.stringify(logs));
    if (moods) localStorage.setItem(LOCAL_MOODS_KEY, JSON.stringify(moods));
    return true;
  } catch (e) {
    console.warn('日誌寫入手機失敗:', e);
    showToast(L('手機的儲存空間不足，請先匯出備份並刪除一些舊紀錄', 'Not enough storage on this device. Export a backup and delete some old entries first.'));
    return false;
  }
}

async function saveDivinationLog(type) {
  const todayStr = getLocalDateStr(new Date());
  let record = null;

  if (type === 'dice' && lastDiceResult) {
    const d = lastDiceResult;
    record = {
      log_date: todayStr,
      type: 'dice',
      question: d.question || '',
      summary: `${d.planet.symbol}${d.planet.name} ＋ ${d.sign.symbol}${d.sign.name} ＋ ${d.house.name}`,
      result_data: { planet: d.planet.key, sign: d.sign.key, house: d.house.num }
    };
  } else if (type === 'tarot' && lastTarotResult) {
    const cardsText = lastTarotResult.drawn.map(d => {
      const tag = lastTarotResult.allowReversed
        ? `(${d.isReversed ? L('逆', 'R') : L('正', 'U')})`
        : (d.card.is_major ? L('(主牌)', '(Major)') : '');
      return `${d.position}：${d.card.name}${tag}`;
    }).join('｜');
    const ratioSuffix = lastTarotResult.majorRatioText ? `｜${lastTarotResult.majorRatioText}` : '';
    record = {
      log_date: todayStr,
      type: 'tarot',
      question: lastTarotResult.question || '',
      summary: `【${lastTarotResult.deckLabel}】${cardsText}${ratioSuffix}`,
      // 只留精簡資料（牌名、位置、正逆位），手機空間才不會被塞滿
      result_data: {
        deck: lastTarotResult.deckId,
        spread: lastTarotResult.spreadId,
        allowReversed: Boolean(lastTarotResult.allowReversed),
        angelTopic: lastTarotResult.angelTopic || 'all',
        readOrder: Array.isArray(lastTarotResult.readOrder) ? lastTarotResult.readOrder : undefined,
        cards: lastTarotResult.drawn.map(d => ({
          id: d.card.card_id,
          position: d.position,
          name: d.card.name,
          reversed: Boolean(d.isReversed),
          major: Boolean(d.card.is_major),
          hard: Boolean(d.card.is_hard),
          img: d.card.icon || '',
          // 直覺塔羅排陣型要用的資訊
          group: d.group || undefined,
          chakra: typeof d.chakra === 'number' ? d.chakra : undefined,
          process: d.processCard ? true : undefined
        }))
      }
    };
  } else if (type === 'numerology' && lastNumResult) {
    const r = lastNumResult;
    const py = r.personalYear.current;
    const parts = [`${L('生日', 'Born')} ${r.dateStr}`, `${L('生命道路', 'Life Path')} ${r.lifePathLabel}`];
    if (r.name) parts.push(`${L('個性', 'Personality')} ${r.name.personalityLabel}`, `${L('靈魂', 'Soul')} ${r.name.soulLabel}`, `${L('表現', 'Expression')} ${r.name.expressionLabel}`, `${L('成熟', 'Maturity')} ${r.name.maturity}`);
    parts.push(`${L('制約', 'Conditioning')} ${r.conditioning}`, `${L('個人年', 'Personal Year')} ${py.py}`, `Key ${py.key}`);
    record = {
      log_date: todayStr,
      type: 'numerology',
      question: r.name ? r.name.raw.toUpperCase() : '',
      summary: `${L('【生命靈數】', '【Numerology】')}${parts.join('｜')}`,
      result_data: { dateStr: r.dateStr, name: r.name ? r.name.raw : '', lifePath: r.lifePathLabel, conditioning: r.conditioning, personalYear: py.py, key: py.key }
    };
  }

  if (!record) {
    showToast(L('請先完成占卜再儲存', 'Do a reading first, then save it'));
    return;
  }

  const savedItem = { ...record, id: 'local-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), created_at: new Date().toISOString() };
  const localLogs = readLocalLogs();
  localLogs.unshift(savedItem);
  if (!writeLocalJournal(localLogs, null)) return;
  scheduleJournalSync();

  showToast(vaultEnabledHere()
    ? L('已儲存至今日占卜日誌 📅（加密同步中）', 'Saved to today’s journal 📅 (syncing encrypted)')
    : L('已儲存至今日占卜日誌 📅（只存在這支手機）', 'Saved to today’s journal 📅 (on this device only)'));
}

function changeJournalMonth(delta) {
  journalMonth += delta;
  if (journalMonth < 0) {
    journalMonth = 11;
    journalYear -= 1;
  } else if (journalMonth > 11) {
    journalMonth = 0;
    journalYear += 1;
  }
  loadJournalMonth();
}

// v3.11.0：以前存在雲端的日誌，第一次打開時自動搬到這支手機（每個 LINE 帳號只搬一次）
// 版主會在 2027-01 左右清空雲端的日誌資料表，之後這段可以拿掉。
const JOURNAL_MIGRATED_PREFIX = 'star_journal_cloud_migrated_';
let journalMigrationPromise = null;
function migrateCloudJournalOnce() {
  if (journalMigrationPromise) return journalMigrationPromise;
  journalMigrationPromise = (async () => {
    if (!canUseCloudJournal()) return;
    const uid = getJournalUserId();
    let flag = null;
    try { flag = localStorage.getItem(JOURNAL_MIGRATED_PREFIX + uid); } catch (e) {}
    if (flag) return;
    try {
      const [lRes, mRes] = await Promise.all([
        supabaseClient.from('divination_logs').select('id, log_date, type, question, summary, created_at').eq('line_user_id', uid),
        supabaseClient.from('daily_moods').select('log_date, mood_score').eq('line_user_id', uid)
      ]);
      if (lRes.error) throw lRes.error;
      if (mRes.error) throw mRes.error;
      const moods = {};
      (mRes.data || []).forEach(m => { moods[m.log_date] = { log_date: m.log_date, mood_score: m.mood_score, note: '' }; });
      const res = mergeJournalData(lRes.data || [], moods);
      if (!res) return;  // 寫入失敗，下次再試
      try { localStorage.setItem(JOURNAL_MIGRATED_PREFIX + uid, new Date().toISOString()); } catch (e) {}
      if (res.logs || res.moods) {
        showToast(L(`已把雲端的 ${res.logs} 筆占卜紀錄、${res.moods} 天心情搬到這支手機`, `Moved ${res.logs} readings and ${res.moods} mood days from the cloud to this device`));
      }
    } catch (err) {
      console.warn('搬移雲端日誌失敗，下次再試:', err);
      journalMigrationPromise = null;
    }
  })();
  return journalMigrationPromise;
}

async function loadJournalMonth(opts) {
  const startStr = `${journalYear}-${String(journalMonth + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(journalYear, journalMonth + 1, 0).getDate();
  const endStr = `${journalYear}-${String(journalMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  document.getElementById('calMonthTitle').textContent = L(`${journalYear} 年 ${journalMonth + 1} 月`, `${['January','February','March','April','May','June','July','August','September','October','November','December'][journalMonth]} ${journalYear}`);
  const syncEl = document.getElementById('calSyncStatus');

  await migrateCloudJournalOnce();
  if (vaultState === 'unknown') await vaultCheckState();

  const allLocalMoods = readLocalMoods();
  const allLocalLogs = readLocalLogs();
  updateVaultStatus();
  updateBackupHint();

  monthMoodsMap = {};
  Object.values(allLocalMoods).forEach(m => {
    if (m && m.log_date >= startStr && m.log_date <= endStr) monthMoodsMap[m.log_date] = m;
  });

  monthLogsMap = {};
  allLocalLogs.filter(l => l && l.log_date >= startStr && l.log_date <= endStr).forEach(l => {
    if (!monthLogsMap[l.log_date]) monthLogsMap[l.log_date] = [];
    monthLogsMap[l.log_date].push(l);
  });

  renderJournalCalendar();
  selectJournalDate(selectedDateStr);
  if (!opts || !opts.fromSync) scheduleJournalSync(0);
}

function renderJournalCalendar() {
  const grid = document.getElementById('calGrid');
  const firstWeekday = new Date(journalYear, journalMonth, 1).getDay();
  const daysInMonth = new Date(journalYear, journalMonth + 1, 0).getDate();
  const todayStr = getLocalDateStr(new Date());

  const moodScores = Object.values(monthMoodsMap).map(m => Number(m.mood_score)).filter(Boolean);
  const avgEl = document.getElementById('calAvgMood');
  avgEl.textContent = moodScores.length > 0
    ? L(`本月平均心情：${(moodScores.reduce((a, b) => a + b, 0) / moodScores.length).toFixed(1)} 分`, `Average mood this month: ${(moodScores.reduce((a, b) => a + b, 0) / moodScores.length).toFixed(1)}`)
    : L('本月尚無心情評分', 'No mood ratings this month');

  let html = '';
  for (let i = 0; i < firstWeekday; i++) {
    html += `<div class="cal-day empty"></div>`;
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${journalYear}-${String(journalMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const mood = monthMoodsMap[dateStr];
    const logs = monthLogsMap[dateStr] || [];
    const hasDice = logs.some(l => l.type === 'dice');
    const hasTarot = logs.some(l => l.type === 'tarot');
    const hasNum = logs.some(l => l.type === 'numerology');

    const marks = [
      mood ? MOOD_EMOJIS[mood.mood_score] : '',
      hasDice ? '🎲' : '',
      hasTarot ? '🃏' : '',
      hasNum ? '🔢' : ''
    ].filter(Boolean).join('');

    const classes = [
      'cal-day',
      dateStr === todayStr ? 'today' : '',
      dateStr === selectedDateStr ? 'selected' : ''
    ].filter(Boolean).join(' ');

    html += `
      <div class="${classes}" onclick="selectJournalDate('${dateStr}')">
        <div class="cal-day-num">${d}</div>
        <div class="cal-day-marks">${marks}</div>
      </div>
    `;
  }

  grid.innerHTML = html;
}

function selectJournalDate(dateStr) {
  selectedDateStr = dateStr;
  renderJournalCalendar();

  document.getElementById('selectedDateTitle').textContent = L(`📅 ${dateStr} 心情與占卜紀錄`, `📅 ${dateStr} mood and readings`);
  const mood = monthMoodsMap[dateStr];
  pickMoodScore(mood ? Number(mood.mood_score) : 3);
  document.getElementById('journalNoteInput').value = mood ? (mood.note || '') : '';

  const logs = monthLogsMap[dateStr] || [];
  const listEl = document.getElementById('dayDivinationList');
  listEl.innerHTML = logs.length === 0
    ? `<div class="jl-empty">${L('這天還沒有儲存占卜紀錄。', 'No readings saved for this day.')}</div>`
    : logs.map(journalLogCardHtml).join('');
}

// =========================================================================
// 【v3.11.0 日誌卡片：牌組＋結果，牌卡有縮圖，點了可以放大看完整解讀】
// =========================================================================
const JOURNAL_IMG_RE = /^(angel|osho|waite|intuitive)\/[\w-]+\.(jpe?g|png|webp)$/i;

function journalTimeText(l) {
  const d = new Date(l.created_at);
  return isNaN(d) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function journalDeckInfo(l) {
  const rd = l.result_data || {};
  const cfg = rd.deck ? DECK_CONFIGS.find(d => d.id === rd.deck) : null;
  if (cfg) return { label: cfg.label, symbol: cfg.defaultSymbol || '🃏', id: cfg.id };
  // 舊紀錄沒有牌組代號：從摘要開頭的【…】取
  const m = /^【([^】]+)】/.exec(l.summary || '');
  return { label: m ? m[1] : L('🃏 牌卡占卜', '🃏 Tarot'), symbol: '🃏', id: '' };
}

function journalHeadHtml(l, title, cls) {
  const t = journalTimeText(l);
  return `
    <div class="jl-head">
      <span class="jl-badge ${cls}">${esc(title)}</span>
      ${t ? `<span class="jl-time">${t}</span>` : ''}
      <button class="log-del-btn" onclick="event.stopPropagation(); deleteDivinationLog('${l.id}')">${L('刪除', 'Delete')}</button>
    </div>
    ${l.question ? `<div class="jl-question">❓ ${esc(l.question)}</div>` : ''}`;
}

function journalLogCardHtml(l) {
  const rd = l.result_data || {};

  if (l.type === 'tarot') {
    const deck = journalDeckInfo(l);
    const cards = Array.isArray(rd.cards) ? rd.cards : [];
    const canOpen = cards.length && cards.every(c => c && c.id !== undefined && c.id !== null);
    const board = canOpen ? journalBoardHtml(l, rd, cards) : '';
    const body = board ? board + `<div class="jl-hint">${L('👆 點牌卡可以放大看完整解讀', '👆 Tap a card to see the full reading')}</div>` : cards.length
      ? `<div class="jl-thumbs">${cards.map((c, i) => {
          const img = JOURNAL_IMG_RE.test(String(c.img || '')) ? c.img : '';
          const tag = rd.allowReversed ? (c.reversed ? L('逆', 'R') : L('正', 'U')) : (c.major ? '✦' : '');
          const inner = img
            ? `<img src="${img}" alt="${esc(c.name)}" loading="lazy" class="${c.reversed ? 'reversed' : ''}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'jl-thumb-sym',textContent:'${deck.symbol}'}))" />`
            : `<span class="jl-thumb-sym">${deck.symbol}</span>`;
          return `
            <button type="button" class="jl-thumb" ${canOpen ? `onclick="openJournalCard('${l.id}', ${i})"` : 'disabled'}>
              <span class="jl-thumb-img">${inner}${tag ? `<span class="jl-thumb-tag${c.reversed ? ' warn' : ''}">${esc(tag)}</span>` : ''}</span>
              <span class="jl-thumb-pos">${esc(String(c.position || '').replace(/^\d+(?:-\d+)?\s*/, ''))}</span>
              <span class="jl-thumb-name">${esc(c.name)}</span>
            </button>`;
        }).join('')}</div>
        ${canOpen ? `<div class="jl-hint">${L('👆 點牌卡可以放大看完整解讀', '👆 Tap a card to see the full reading')}</div>` : ''}`
      : `<div class="jl-summary">${esc(String(l.summary || '').replace(/^【[^】]+】/, '').split('｜').join(' ・ '))}</div>`;
    return `<div class="jl-card jl-tarot">${journalHeadHtml(l, deck.label, 'tarot')}${body}</div>`;
  }

  if (l.type === 'dice') {
    const p = rd.planet ? DICE_PLANETS.find(x => x.key === rd.planet) : null;
    const sg = rd.sign ? ZODIAC_SIGNS.find(x => x.key === rd.sign) : null;
    const h = rd.house ? DICE_HOUSES.find(x => x.num === rd.house) : null;
    const body = (p && sg && h)
      ? `<div class="jl-dice">
          <div class="jl-die">${getIconHtml(p.key, p.symbol, 34)}<span>${esc(p.name)}</span></div>
          <div class="jl-plus">＋</div>
          <div class="jl-die">${getIconHtml(sg.key, sg.symbol, 34)}<span>${esc(sg.name)}</span></div>
          <div class="jl-plus">＋</div>
          <div class="jl-die"><span class="jl-house-num">${h.num}</span><span>${esc(h.name.replace(/（.*）| \(.*\)/, ''))}</span></div>
        </div>
        <details class="jl-more"><summary>${L('看解讀', 'Show reading')}</summary>
          <p><strong>${esc(p.name)}</strong>${L('：', ': ')}${esc(p.desc)}</p>
          <p><strong>${esc(sg.name)}</strong>${L(`：以「${sg.trait}」的方式呈現`, `: shows up through ${sg.trait}`)}</p>
          <p><strong>${esc(h.name)}</strong>${L('：', ': ')}${esc(h.desc)}</p>
        </details>`
      : `<div class="jl-summary">${esc(l.summary)}</div>`;
    return `<div class="jl-card jl-dice-card">${journalHeadHtml(l, L('🎲 占星骰子', '🎲 Astro Dice'), 'dice')}${body}</div>`;
  }

  // 生命靈數：把摘要拆成小標籤
  const chips = String(l.summary || '').replace(/^【[^】]+】/, '').split('｜').filter(Boolean)
    .map(t => `<span class="jl-chip">${esc(t)}</span>`).join('');
  return `<div class="jl-card jl-num">${journalHeadHtml(l, L('🔢 生命靈數', '🔢 Numerology'), 'num')}<div class="jl-chips">${chips}</div></div>`;
}

// v3.11.0：日誌也用牌陣陣型排列（和抽牌時一樣）；沒有陣型的牌陣回傳空字串，改用一排縮圖
function journalBoardHtml(l, rd, cards) {
  const cfg = DECK_CONFIGS.find(d => d.id === rd.deck);
  if (!cfg || !rd.spread) return '';
  const drawn = cards.map(c => ({
    position: String(c.position || ''),
    isReversed: Boolean(c.reversed),
    group: c.group || '',
    chakra: c.chakra,
    processCard: Boolean(c.process),
    card: { name: String(c.name || ''), icon: JOURNAL_IMG_RE.test(String(c.img || '')) ? c.img : '', is_major: Boolean(c.major), is_hard: Boolean(c.hard) }
  }));
  const listEl = document.getElementById('dayDivinationList');
  const avail = Math.max(260, ((listEl && listEl.clientWidth) || 340) - 30);
  const open = i => `openJournalCard('${l.id}', ${i})`;
  try {
    if (cfg.id === 'intuitive' && typeof intuitiveBoardHtml === 'function') {
      if (rd.spread === 'intu_chakra' && drawn.some(d => typeof d.chakra !== 'number')) return '';
      return intuitiveBoardHtml(rd.spread, drawn, { avail, open, tip: false });
    }
    if (TAROT_LAYOUTS[rd.spread]) return tarotBoardHtml(TAROT_LAYOUTS[rd.spread], drawn, cfg, { avail, open, tip: false });
  } catch (e) {
    console.warn('日誌牌陣排列失敗，改用縮圖:', e);
  }
  return '';
}

// 點日誌裡的牌：把那次的牌重新組回來，用同一個放大檢視顯示
async function openJournalCard(logId, idx) {
  const l = readLocalLogs().find(x => String(x.id) === String(logId));
  const rd = l && l.result_data;
  if (!rd || !Array.isArray(rd.cards)) return;
  const cfg = DECK_CONFIGS.find(d => d.id === rd.deck);
  if (!cfg) return;
  let deckCards = [];
  try { deckCards = await fetchDeckCards(cfg.id); } catch (e) {}
  const byId = new Map((deckCards || []).map(c => [String(c.card_id), c]));
  const drawn = rd.cards.map(c => {
    const card = byId.get(String(c.id));
    return card ? { position: c.position, card: localizeTarotCard(cfg.id, card), isReversed: Boolean(c.reversed) } : null;
  });
  if (drawn.some(d => !d)) {
    showToast(L('牌庫暫時讀不到，請檢查網路後再試', 'Couldn’t load the deck. Check your connection and try again.'));
    return;
  }
  openCardLightbox(idx, {
    deckId: cfg.id,
    deckLabel: cfg.label,
    allowReversed: Boolean(rd.allowReversed),
    angelTopic: rd.angelTopic || 'all',
    readOrder: Array.isArray(rd.readOrder) && rd.readOrder.length === drawn.length ? rd.readOrder : undefined,
    drawn
  });
}

function pickMoodScore(score) {
  selectedMoodScore = score;
  document.querySelectorAll('#moodPicker .mood-btn').forEach(btn => {
    btn.classList.toggle('selected', Number(btn.dataset.score) === score);
  });
}

async function saveDailyMood() {
  const note = document.getElementById('journalNoteInput').value.trim();
  const localRecord = { log_date: selectedDateStr, mood_score: selectedMoodScore, note, updated_at: new Date().toISOString() };

  const localMoods = readLocalMoods();
  localMoods[selectedDateStr] = localRecord;
  if (!writeLocalJournal(null, localMoods)) return;

  monthMoodsMap[selectedDateStr] = localRecord;
  renderJournalCalendar();
  scheduleJournalSync();
  showToast(vaultEnabledHere()
    ? L(`已儲存 ${selectedDateStr} 紀錄（🔐 加密同步中）`, `Saved ${selectedDateStr} (🔐 syncing encrypted)`)
    : L(`已儲存 ${selectedDateStr} 紀錄（只存在這支手機 🔒）`, `Saved ${selectedDateStr} (on this device only 🔒)`));
}

async function deleteDivinationLog(id) {
  const ok = await appConfirm(L('刪除占卜紀錄', 'Delete reading'), L('確定要刪除這筆占卜紀錄嗎？刪除後無法復原。', 'Delete this reading? This can’t be undone.'), L('確定刪除', 'Delete'));
  if (!ok) return;

  // 以前存在雲端的舊紀錄：順便把雲端那份也刪掉（失敗也沒關係，版主之後會整批清空）
  if (canUseCloudJournal() && !String(id).startsWith('local-')) {
    supabaseClient.from('divination_logs').delete().eq('id', id).then(() => {}, () => {});
  }

  const localLogs = readLocalLogs().filter(l => String(l.id) !== String(id));
  if (!writeLocalJournal(localLogs, null)) return;
  addJournalTombstone(id);
  scheduleJournalSync();

  if (monthLogsMap[selectedDateStr]) {
    monthLogsMap[selectedDateStr] = monthLogsMap[selectedDateStr].filter(l => String(l.id) !== String(id));
  }
  selectJournalDate(selectedDateStr);
  showToast(L('已刪除該筆占卜紀錄', 'Reading deleted'));
}

// =========================================================================
// 【v3.11.0 日誌備份：匯出／匯入】
// 日誌只存在手機，換手機或清除 LINE 資料前要先匯出。
// 備份檔是 JSON：{ app, version, exported_at, logs: [...], moods: { 日期: {...} } }
// =========================================================================
const JOURNAL_BACKUP_APP = 'star-whispers-journal';
const LAST_EXPORT_KEY = 'star_journal_last_export';

function buildJournalBackup() {
  return {
    app: JOURNAL_BACKUP_APP,
    version: 1,
    exported_at: new Date().toISOString(),
    logs: readLocalLogs(),
    moods: readLocalMoods(),
    numPeople: readNumPeople()
  };
}

function journalBackupFileName() {
  return `star-journal-backup-${getLocalDateStr(new Date())}.json`;
}

function markExported() {
  try { localStorage.setItem(LAST_EXPORT_KEY, new Date().toISOString()); } catch (e) {}
  updateBackupHint();
}

function updateBackupHint() {
  const el = document.getElementById('journalBackupHint');
  if (!el) return;
  let last = null;
  try { last = localStorage.getItem(LAST_EXPORT_KEY); } catch (e) {}
  const count = readLocalLogs().length + Object.keys(readLocalMoods()).length;
  if (!count) { el.textContent = ''; return; }
  el.textContent = last
    ? L(`上次備份：${getLocalDateStr(new Date(last))}`, `Last backup: ${getLocalDateStr(new Date(last))}`)
    : L('⚠️ 還沒備份過，換手機前記得先匯出', '⚠️ No backup yet. Export before you change phones.');
}

function openJournalBackup() {
  const box = document.getElementById('journalImportText');
  if (box) box.value = '';
  const logs = readLocalLogs().length;
  const moods = Object.keys(readLocalMoods()).length;
  document.getElementById('journalBackupStats').textContent =
    L(`這支手機目前有 ${logs} 筆占卜紀錄、${moods} 天心情紀錄。`, `This device has ${logs} readings and ${moods} days of mood entries.`);
  document.getElementById('journalBackupModal').classList.remove('hidden');
}

function closeJournalBackup() {
  document.getElementById('journalBackupModal').classList.add('hidden');
}

// 匯出成檔案：手機支援就跳出分享選單（可選「儲存到雲端硬碟」），不支援就直接下載
async function exportJournalFile() {
  const text = JSON.stringify(buildJournalBackup());
  const name = journalBackupFileName();
  try {
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
      markExported();
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;  // 使用者自己取消
    console.warn('分享檔案失敗，改用下載:', e);
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    markExported();
    showToast(L('已下載備份檔；如果沒看到檔案，請改用「複製備份文字」', 'Backup downloaded. If you can’t find it, use “Copy backup text” instead.'));
  } catch (e) {
    showToast(L('這個瀏覽器不能存檔，請改用「複製備份文字」', 'This browser can’t save files. Use “Copy backup text” instead.'));
  }
}

// LINE 內建瀏覽器有時不能存檔：改成複製文字，貼到記事本、Google 文件或傳給自己
async function copyJournalText() {
  const text = JSON.stringify(buildJournalBackup());
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {}
  if (!ok) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }
  if (ok) {
    markExported();
    showToast(L('已複製！請貼到記事本、Google 文件或 LINE 的 Keep 保存', 'Copied! Paste it into Notes, Google Docs or LINE Keep to keep it safe.'));
  } else {
    showToast(L('複製失敗，請改用「存成檔案」', 'Copy failed. Use “Save as a file” instead.'));
  }
}

function importJournalFromFile(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) { showToast(L('檔案太大，不是日誌備份檔', 'That file is too large to be a journal backup')); return; }
  const reader = new FileReader();
  reader.onload = () => importJournalText(String(reader.result || ''));
  reader.onerror = () => showToast(L('讀取檔案失敗', 'Couldn’t read the file'));
  reader.readAsText(file);
}

function importJournalFromPaste() {
  const text = document.getElementById('journalImportText').value.trim();
  if (!text) { showToast(L('請先貼上備份文字', 'Paste the backup text first')); return; }
  importJournalText(text);
}

function importJournalText(text) {
  let data = null;
  try { data = JSON.parse(text); } catch (e) {}
  if (!data || data.app !== JOURNAL_BACKUP_APP || !Array.isArray(data.logs)) {
    showToast(L('這不是星語占卜的日誌備份，請確認檔案或文字是否完整', 'This isn’t a Star Whispers journal backup. Check that the file or text is complete.'));
    return;
  }
  const res = mergeJournalData(data.logs, data.moods || {});
  if (!res) return;
  // 生命靈數「算過的人」
  if (data.numPeople && typeof data.numPeople === 'object') {
    const obj = readNumPeople();
    Object.values(data.numPeople).forEach(v => {
      if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(String(v.date || ''))) return;
      const name = numNormalizeEnName(String(v.name || '').slice(0, 80));
      if (!name || !numParseName(name)) return;
      const k = `${v.date}|${name}`;
      if (!obj[k]) obj[k] = { date: v.date, name, used_at: String(v.used_at || '').slice(0, 40) };
    });
    writeNumPeople(obj);
    renderNumChartOptions();
  }
  scheduleJournalSync();
  closeJournalBackup();
  loadJournalMonth();
  showToast(L(`匯入完成：新增 ${res.logs} 筆占卜紀錄、${res.moods} 天心情（重複的會自動略過）`, `Import done: added ${res.logs} readings and ${res.moods} mood days (duplicates skipped)`));
}

// 把外來的日誌（匯入或雲端搬移）合併進手機：已經有的不覆蓋，只補上沒有的
const JOURNAL_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function cleanText(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
function mergeJournalData(incomingLogs, incomingMoods) {
  const logs = readLocalLogs();
  const moods = readLocalMoods();
  const seenIds = new Set(logs.map(l => String(l.id)));
  const seenKeys = new Set(logs.map(l => `${l.created_at}|${l.summary}`));
  let addedLogs = 0, addedMoods = 0;

  (Array.isArray(incomingLogs) ? incomingLogs : []).forEach(raw => {
    if (!raw || typeof raw !== 'object') return;
    const type = ['dice', 'tarot', 'numerology'].includes(raw.type) ? raw.type : null;
    const logDate = JOURNAL_DATE_RE.test(String(raw.log_date || '')) ? raw.log_date : null;
    if (!type || !logDate) return;
    // id 只允許英數與 -_，避免奇怪的內容被放進按鈕裡
    const id = /^[\w-]{1,80}$/.test(String(raw.id || '')) ? String(raw.id) : 'local-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    const item = {
      id,
      log_date: logDate,
      type,
      question: cleanText(raw.question, 500),
      summary: cleanText(raw.summary, 3000),
      created_at: cleanText(raw.created_at, 40) || `${logDate}T12:00:00.000Z`
    };
    if (raw.result_data && typeof raw.result_data === 'object' && JSON.stringify(raw.result_data).length < 4000) item.result_data = raw.result_data;
    const key = `${item.created_at}|${item.summary}`;
    if (seenIds.has(item.id) || seenKeys.has(key)) return;
    seenIds.add(item.id); seenKeys.add(key);
    logs.push(item);
    addedLogs++;
  });

  Object.values(incomingMoods && typeof incomingMoods === 'object' ? incomingMoods : {}).forEach(raw => {
    if (!raw || !JOURNAL_DATE_RE.test(String(raw.log_date || ''))) return;
    const score = Math.round(Number(raw.mood_score));
    if (!(score >= 1 && score <= 5)) return;
    const note = cleanText(raw.note, 5000);
    const cur = moods[raw.log_date];
    if (!cur) {
      moods[raw.log_date] = { log_date: raw.log_date, mood_score: score, note };
      addedMoods++;
    } else if (!cur.note && note) {
      cur.note = note;  // 手機上這天沒寫隨筆，就補上備份裡的
    }
  });

  logs.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  if (!writeLocalJournal(logs, moods)) return null;
  return { logs: addedLogs, moods: addedMoods };
}

// =========================================================================
// 【v3.11.0 日誌加密同步】
// 日誌在裝置上用「日誌密碼」加密（PBKDF2 → AES-GCM 256），只把亂碼存到 Supabase 的
// journal_vault（每人一列）。密碼不會離開裝置，版主看不到內容。
// ・這台裝置記住金鑰：存在 IndexedDB（不能匯出的 CryptoKey），不用每次輸入密碼。
// ・同步＝讀雲端 → 解密 → 和手機合併 → 加密 → 寫回（版本號 rev 對不上就重來）。
// ・合併規則：占卜紀錄取聯集；刪除會留「刪除記號」避免被別台裝置加回來；
//   同一天的心情以較晚修改的為準（updated_at）。
// ・忘記密碼：重設後用這台裝置的日誌和新密碼覆蓋雲端；其他裝置要輸入新密碼。
// =========================================================================
const VAULT_KDF_ITER = 250000;
const JOURNAL_DELETED_KEY = 'star_journal_deleted_v1';
const VAULT_LAST_SYNC_KEY = 'star_vault_last_sync';
let vaultKeyCache = null;       // { userId, key, salt }
let vaultSyncTimer = null;
let vaultSyncing = null;
let vaultDirty = false;        // 同步進行中又有新變更：做完之後再補同步一次
let vaultRetryTimer = null;
let vaultRetryN = 0;
let vaultLastAuto = 0;
let vaultState = 'unknown';     // unknown | off | locked | on | error | unsupported

function vaultSupported() {
  return Boolean(window.crypto && crypto.subtle && window.indexedDB && window.TextEncoder);
}
function vaultEnabledHere() {
  return Boolean(vaultKeyCache && vaultKeyCache.userId === getJournalUserId());
}

// ---- 小工具 ----
function b64(buf) {
  const bytes = new Uint8Array(buf); let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function unb64(str) {
  const bin = atob(str); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function vaultIdb(mode, fn) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('star_vault', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('keys');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('keys', mode);
      const out = fn(tx.objectStore('keys'));
      tx.oncomplete = () => { db.close(); resolve(out && 'result' in out ? out.result : undefined); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}
async function vaultLoadKey() {
  const uid = getJournalUserId();
  if (vaultKeyCache && vaultKeyCache.userId === uid) return vaultKeyCache;
  vaultKeyCache = null;
  if (!vaultSupported() || uid === 'guest_local') return null;
  try {
    const rec = await vaultIdb('readonly', st => st.get(uid));
    if (rec && rec.key && rec.salt) vaultKeyCache = { userId: uid, key: rec.key, salt: rec.salt };
  } catch (e) { console.warn('讀取日誌金鑰失敗:', e); }
  return vaultKeyCache;
}
async function vaultSaveKey(key, salt) {
  const uid = getJournalUserId();
  vaultKeyCache = { userId: uid, key, salt };
  try { await vaultIdb('readwrite', st => st.put({ key, salt }, uid)); } catch (e) { console.warn('儲存日誌金鑰失敗（這次開啟期間仍可同步）:', e); }
}
async function vaultForgetKey() {
  const uid = getJournalUserId();
  vaultKeyCache = null;
  try { await vaultIdb('readwrite', st => st.delete(uid)); } catch (e) {}
}
async function vaultDeriveKey(password, saltB64, iter) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: unb64(saltB64), iterations: iter || VAULT_KDF_ITER, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function vaultEncrypt(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
  return { iv: b64(iv), ciphertext: b64(ct) };
}
async function vaultDecrypt(key, ivB64, ctB64) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(ivB64) }, key, unb64(ctB64));
  return JSON.parse(new TextDecoder().decode(pt));
}
async function vaultFetchRow() {
  const { data, error } = await supabaseClient.from('journal_vault')
    .select('salt, iv, ciphertext, kdf_iter, rev, updated_at')
    .eq('line_user_id', getJournalUserId())
    .maybeSingle();
  if (error) throw error;
  return data || null;
}
async function vaultPut(salt, enc, expectedRev, force) {
  const { data, error } = await supabaseClient.rpc('journal_vault_put', {
    p_salt: salt, p_iv: enc.iv, p_ciphertext: enc.ciphertext, p_kdf_iter: VAULT_KDF_ITER,
    p_expected_rev: expectedRev || 0, p_force: Boolean(force)
  });
  if (error) throw error;
  return data || {};
}

// ---- 刪除記號 ----
function readTombstones() {
  try { const v = JSON.parse(localStorage.getItem(JOURNAL_DELETED_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; }
}
function addJournalTombstone(id) {
  const t = readTombstones();
  t[String(id)] = new Date().toISOString();
  try { localStorage.setItem(JOURNAL_DELETED_KEY, JSON.stringify(t)); } catch (e) {}
}

// ---- 合併（手機＋雲端）----
function journalSnapshot() {
  return { v: 1, logs: readLocalLogs(), moods: readLocalMoods(), deleted: readTombstones(), numPeople: readNumPeople() };
}
function mergeJournalSnapshots(a, b) {
  const deleted = Object.assign({}, a.deleted || {});
  Object.entries(b.deleted || {}).forEach(([id, ts]) => { if (!deleted[id] || deleted[id] < ts) deleted[id] = ts; });
  // 刪除記號保留一年
  const cutoff = new Date(Date.now() - 366 * 86400000).toISOString();
  Object.keys(deleted).forEach(id => { if (deleted[id] < cutoff) delete deleted[id]; });

  const byId = new Map();
  [].concat(a.logs || [], b.logs || []).forEach(l => {
    if (!l || !l.id || deleted[String(l.id)]) return;
    if (!byId.has(String(l.id))) byId.set(String(l.id), l);
  });
  const logs = [...byId.values()].sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));

  const moods = {};
  [a.moods || {}, b.moods || {}].forEach(src => Object.values(src).forEach(m => {
    if (!m || !m.log_date) return;
    const cur = moods[m.log_date];
    if (!cur || String(m.updated_at || '') > String(cur.updated_at || '')) moods[m.log_date] = m;
  }));
  // 生命靈數「算過的人」：聯集，刪除記號是 np:<key>，同一人取較晚使用的
  const numPeople = {};
  [a.numPeople || {}, b.numPeople || {}].forEach(src => Object.entries(src).forEach(([k, v]) => {
    if (!v || !v.date || !v.name || deleted['np:' + k]) return;
    if (!numPeople[k] || String(v.used_at || '') > String(numPeople[k].used_at || '')) numPeople[k] = v;
  }));
  return { v: 1, logs, moods, deleted, numPeople };
}
function snapshotKey(snap) {
  const moods = Object.keys(snap.moods || {}).sort().map(k => [k, snap.moods[k].mood_score, snap.moods[k].note, snap.moods[k].updated_at || '']);
  const people = Object.keys(snap.numPeople || {}).sort().map(k => [k, snap.numPeople[k].used_at || '']);
  return JSON.stringify([(snap.logs || []).map(l => l.id).sort(), moods, Object.keys(snap.deleted || {}).sort(), people]);
}

// ---- 同步 ----
function scheduleJournalSync(delay) {
  if (!vaultEnabledHere()) return;
  if (vaultSyncing) vaultDirty = true;
  clearTimeout(vaultSyncTimer);
  vaultSyncTimer = setTimeout(() => { syncJournalVault(); }, delay === undefined ? 1200 : delay);
}

async function syncJournalVault() {
  if (vaultSyncing) return vaultSyncing;
  vaultSyncing = (async () => {
    const kc = await vaultLoadKey();
    if (!kc || !canUseCloudJournal()) return false;
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const row = await vaultFetchRow();
        const local = journalSnapshot();
        let remote = { v: 1, logs: [], moods: {}, deleted: {} };
        if (row) {
          if (row.salt !== kc.salt) { await vaultLostKey(); return false; }
          try { remote = await vaultDecrypt(kc.key, row.iv, row.ciphertext); }
          catch (e) { await vaultLostKey(); return false; }
        }
        const merged = mergeJournalSnapshots(local, remote);
        // 先更新手機上的資料
        if (snapshotKey(merged) !== snapshotKey(local)) {
          if (!writeLocalJournal(merged.logs, merged.moods)) return false;
          try { localStorage.setItem(JOURNAL_DELETED_KEY, JSON.stringify(merged.deleted)); } catch (e) {}
          writeNumPeople(merged.numPeople || {});
          if (typeof renderNumChartOptions === 'function') renderNumChartOptions();
          if (document.getElementById('panel-journal').classList.contains('active')) loadJournalMonth({ fromSync: true });
        }
        // 雲端和合併結果一樣就不用寫
        if (row && snapshotKey(merged) === snapshotKey(remote)) { vaultMarkSynced(); return true; }
        const enc = await vaultEncrypt(kc.key, merged);
        const res = await vaultPut(kc.salt, enc, row ? row.rev : 0, false);
        if (res.status === 'ok') { vaultMarkSynced(); return true; }
        if (res.status !== 'conflict') throw new Error(res.status || 'unknown');
        // 別台裝置剛寫過：重新讀取合併
      }
      throw new Error('conflict');
    } catch (e) {
      console.warn('日誌同步失敗:', e);
      vaultState = 'error';
      updateVaultStatus();
      // 網路暫時不通時自動重試（30 秒、2 分鐘、5 分鐘，共三次）
      if (vaultRetryN < 3) {
        const wait = [30000, 120000, 300000][vaultRetryN++];
        clearTimeout(vaultRetryTimer);
        vaultRetryTimer = setTimeout(() => { if (vaultEnabledHere()) syncJournalVault(); }, wait);
      }
      return false;
    }
  })();
  try { return await vaultSyncing; }
  finally {
    vaultSyncing = null;
    if (vaultDirty) { vaultDirty = false; scheduleJournalSync(300); }
  }
}

// 回到畫面、網路恢復時，自動把另一台裝置的變更拉下來（30 秒內不重複）
function autoPullJournalVault(force) {
  if (!vaultEnabledHere() || vaultSyncing) return;
  if (!force && Date.now() - vaultLastAuto < 30000) return;
  vaultLastAuto = Date.now();
  scheduleJournalSync(400);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') autoPullJournalVault(false); });
window.addEventListener('online', () => { vaultRetryN = 0; autoPullJournalVault(true); });

function vaultMarkSynced() {
  vaultRetryN = 0;
  vaultState = 'on';
  try { localStorage.setItem(VAULT_LAST_SYNC_KEY, new Date().toISOString()); } catch (e) {}
  updateVaultStatus();
}

// 雲端的密碼在別台裝置重設過：這台的金鑰打不開了
async function vaultLostKey() {
  await vaultForgetKey();
  vaultState = 'locked';
  updateVaultStatus();
  showToast(L('日誌密碼已在其他裝置變更，請重新輸入密碼才能繼續同步', 'The journal password was changed on another device. Enter it again to keep syncing.'));
}

function updateVaultStatus() {
  const el = document.getElementById('calSyncStatus');
  const btn = document.getElementById('vaultBtn');
  if (!el) return;
  const on = vaultEnabledHere();
  let last = null;
  try { last = localStorage.getItem(VAULT_LAST_SYNC_KEY); } catch (e) {}
  const t = last ? new Date(last) : null;
  const tText = t ? `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}` : '';
  if (on && vaultState === 'error') el.textContent = L('⚠️ 加密同步暫時失敗，稍後會再試', '⚠️ Encrypted sync failed for now; will retry');
  else if (on) el.textContent = L(`🔐 已加密同步${tText ? `（${tText}）` : ''}・版主看不到`, `🔐 Encrypted sync on${tText ? ` (${tText})` : ''} · private`);
  else if (vaultState === 'locked') el.textContent = L('🔐 這個帳號有加密同步，請輸入日誌密碼', '🔐 Encrypted sync is on for this account; enter your journal password');
  else el.textContent = L('📱 日誌只存在這支手機（🔒 版主看不到）', '📱 Journal stays on this device (🔒 private)');
  if (btn) btn.textContent = on ? L('🔐 同步設定', '🔐 Sync settings') : L('☁️ 開啟加密同步', '☁️ Turn on encrypted sync');
  // 隨筆標題旁的說明跟著同步狀態變
  const scope = document.getElementById('journalNoteScope');
  if (scope) scope.textContent = on ? L('（🔐 加密同步，版主看不到）', '(🔐 encrypted sync, private)') : L('（🔒 只存在這支手機）', '(🔒 stays on this device)');
  const note = document.getElementById('journalNoteInput');
  if (note) note.placeholder = on
    ? L('寫下今天的心情、發生的事或占卜後的靈感（加密後同步到你的其他裝置）...', 'Write about your mood, what happened, or insights from a reading (encrypted and synced to your other devices)...')
    : L('寫下今天的心情、發生的事或占卜後的靈感（只會保存在您自己的裝置上）...', 'Write about your mood, what happened, or insights from a reading (saved on your device only)...');
}

// 打開日誌頁時：看看這台裝置有沒有金鑰、雲端有沒有資料
async function vaultCheckState() {
  if (!vaultSupported()) { vaultState = 'unsupported'; updateVaultStatus(); return; }
  const kc = await vaultLoadKey();
  if (kc) { if (vaultState === 'unknown') vaultState = 'on'; updateVaultStatus(); return; }
  if (!canUseCloudJournal()) { vaultState = 'off'; updateVaultStatus(); return; }
  try {
    const row = await vaultFetchRow();
    vaultState = row ? 'locked' : 'off';
  } catch (e) { vaultState = 'off'; }
  updateVaultStatus();
}

// ---- 設定畫面 ----
function vaultView(name) {
  ['vaultViewSetup', 'vaultViewUnlock', 'vaultViewOn', 'vaultViewReset'].forEach(id => {
    document.getElementById(id).classList.toggle('hidden', id !== name);
  });
  document.querySelectorAll('#vaultModal input[type=password]').forEach(i => { i.value = ''; });
  document.getElementById('vaultMsg').textContent = '';
}

async function openVaultModal() {
  if (!vaultSupported()) {
    showToast(L('這個瀏覽器不支援加密同步，請更新 LINE 或手機系統', 'This browser doesn’t support encrypted sync. Please update LINE or your phone.'));
    return;
  }
  if (!canUseCloudJournal()) { showToast(L('請先登入後再開啟同步', 'Please log in first')); return; }
  document.getElementById('vaultModal').classList.remove('hidden');
  const kc = await vaultLoadKey();
  if (kc) {
    let last = null; try { last = localStorage.getItem(VAULT_LAST_SYNC_KEY); } catch (e) {}
    document.getElementById('vaultLastSync').textContent = last
      ? L(`上次同步：${getLocalDateStr(new Date(last))} ${new Date(last).toTimeString().slice(0, 5)}`, `Last sync: ${getLocalDateStr(new Date(last))} ${new Date(last).toTimeString().slice(0, 5)}`)
      : '';
    vaultView('vaultViewOn');
    return;
  }
  vaultView('vaultViewSetup');
  document.getElementById('vaultMsg').textContent = L('檢查中…', 'Checking…');
  try {
    const row = await vaultFetchRow();
    vaultView(row ? 'vaultViewUnlock' : 'vaultViewSetup');
  } catch (e) {
    document.getElementById('vaultMsg').textContent = L('連不上雲端，請檢查網路後再試', 'Couldn’t reach the cloud. Check your connection.');
  }
}

function closeVaultModal() {
  document.getElementById('vaultModal').classList.add('hidden');
}

function vaultBusy(on, text) {
  document.querySelectorAll('#vaultModal button').forEach(b => { b.disabled = on; });
  document.getElementById('vaultMsg').textContent = text || '';
}

function readNewPassword(id1, id2) {
  const pw = document.getElementById(id1).value;
  const pw2 = document.getElementById(id2).value;
  if (pw.length < 6) { document.getElementById('vaultMsg').textContent = L('密碼至少 6 個字', 'The password needs at least 6 characters'); return null; }
  if (pw !== pw2) { document.getElementById('vaultMsg').textContent = L('兩次輸入的密碼不一樣', 'The two passwords don’t match'); return null; }
  return pw;
}

// 第一次開啟：設定密碼，把這台裝置的日誌加密上傳
async function vaultSetup() {
  const pw = readNewPassword('vaultNewPw', 'vaultNewPw2');
  if (!pw) return;
  vaultBusy(true, L('加密中…', 'Encrypting…'));
  try {
    const row = await vaultFetchRow();
    if (row) { vaultBusy(false); vaultView('vaultViewUnlock'); document.getElementById('vaultMsg').textContent = L('這個帳號已經在別的裝置開啟過，請輸入當時設的密碼', 'Sync was already turned on from another device. Enter that password.'); return; }
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const key = await vaultDeriveKey(pw, salt);
    const enc = await vaultEncrypt(key, journalSnapshot());
    const res = await vaultPut(salt, enc, 0, false);
    if (res.status !== 'ok') throw new Error(res.status);
    await vaultSaveKey(key, salt);
    vaultMarkSynced();
    vaultBusy(false);
    closeVaultModal();
    showToast(L('🔐 加密同步已開啟！在其他裝置輸入同一組密碼就能看到日誌', '🔐 Encrypted sync is on! Enter the same password on your other devices to see your journal.'));
  } catch (e) {
    console.warn(e);
    vaultBusy(false, L('開啟失敗，請檢查網路後再試', 'Couldn’t turn it on. Check your connection and try again.'));
  }
}

// 其他裝置：輸入密碼解開雲端日誌，和這台合併
async function vaultUnlock() {
  const pw = document.getElementById('vaultPw').value;
  if (!pw) return;
  vaultBusy(true, L('解鎖中…', 'Unlocking…'));
  try {
    const row = await vaultFetchRow();
    if (!row) { vaultBusy(false); vaultView('vaultViewSetup'); return; }
    const key = await vaultDeriveKey(pw, row.salt, row.kdf_iter);
    try { await vaultDecrypt(key, row.iv, row.ciphertext); }
    catch (e) { vaultBusy(false, L('密碼不對，請再試一次', 'Wrong password. Please try again.')); return; }
    await vaultSaveKey(key, row.salt);
    const ok = await syncJournalVault();
    vaultBusy(false);
    if (!ok) { document.getElementById('vaultMsg').textContent = L('同步失敗，請稍後再試', 'Sync failed. Please try again later.'); return; }
    closeVaultModal();
    loadJournalMonth();
    showToast(L('🔐 已解鎖，日誌已和其他裝置同步', '🔐 Unlocked. Your journal is now synced with your other devices.'));
  } catch (e) {
    console.warn(e);
    vaultBusy(false, L('連不上雲端，請檢查網路後再試', 'Couldn’t reach the cloud. Check your connection.'));
  }
}

async function vaultSyncNow() {
  vaultBusy(true, L('同步中…', 'Syncing…'));
  const ok = await syncJournalVault();
  vaultBusy(false, ok ? L('✅ 同步完成', '✅ Synced') : L('同步失敗，請稍後再試', 'Sync failed. Please try again later.'));
  if (ok) loadJournalMonth();
}

// 這台裝置不再同步（手機上的日誌留著，雲端那份也留著）
async function vaultTurnOffHere() {
  const ok = await appConfirm(L('停用這台裝置的同步', 'Stop syncing on this device'),
    L('這台裝置會忘記日誌密碼，之後的紀錄只存在這裡。已經同步的日誌不會刪除，其他裝置照常同步。', 'This device will forget the journal password and new entries will stay here only. Nothing is deleted, and your other devices keep syncing.'),
    L('停用', 'Stop syncing'));
  if (!ok) return;
  await vaultForgetKey();
  vaultState = 'locked';
  updateVaultStatus();
  closeVaultModal();
}

// 忘記密碼：用新密碼和這台裝置的日誌覆蓋雲端
async function vaultReset() {
  const pw = readNewPassword('vaultResetPw', 'vaultResetPw2');
  if (!pw) return;
  const ok = await appConfirm(L('重設日誌密碼', 'Reset journal password'),
    L('雲端的加密日誌會換成「這台裝置上的日誌」，只在其他裝置上的紀錄要到那台裝置輸入新密碼後才會合併回來。確定重設嗎？', 'The encrypted journal in the cloud will be replaced with the journal on this device. Entries that exist only on other devices will merge back after you enter the new password there. Reset now?'),
    L('重設', 'Reset'));
  if (!ok) return;
  vaultBusy(true, L('重新加密中…', 'Re-encrypting…'));
  try {
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const key = await vaultDeriveKey(pw, salt);
    const enc = await vaultEncrypt(key, journalSnapshot());
    const res = await vaultPut(salt, enc, 0, true);
    if (res.status !== 'ok') throw new Error(res.status);
    await vaultSaveKey(key, salt);
    vaultMarkSynced();
    vaultBusy(false);
    closeVaultModal();
    showToast(L('🔐 已重設日誌密碼', '🔐 Journal password reset'));
  } catch (e) {
    console.warn(e);
    vaultBusy(false, L('重設失敗，請檢查網路後再試', 'Reset failed. Check your connection and try again.'));
  }
}

// =========================================================================
// 【版主手機審核介面：連點標題 5 下開啟，支援一鍵 Blocked / Approved】
// =========================================================================
let brandTapCount = 0;
let brandTapTimer = null;

function onBrandTitleTap() {
  brandTapCount += 1;
  clearTimeout(brandTapTimer);
  brandTapTimer = setTimeout(() => { brandTapCount = 0; }, 2500);

  if (brandTapCount >= 5) {
    brandTapCount = 0;
    // 版主身分由伺服器依 LINE 帳號判斷（line_users.is_admin），不再使用 PIN 碼
    if (isAdminUser) {
      openAdminModal();
    } else {
      showToast('此帳號沒有版主權限');
    }
  }
}

function openAdminModal() {
  document.getElementById('adminModal').classList.remove('hidden');
  setAdminTab('members');
}

function setAdminTab(tab) {
  const isInvites = tab === 'invites';
  document.getElementById('adminTabMembers').classList.toggle('active', !isInvites);
  document.getElementById('adminTabInvites').classList.toggle('active', isInvites);
  document.getElementById('adminMembersSection').classList.toggle('hidden', isInvites);
  document.getElementById('adminInvitesSection').classList.toggle('hidden', !isInvites);
  if (isInvites) loadInviteList(); else loadAdminUserList();
}

function closeAdminModal() {
  document.getElementById('adminModal').classList.add('hidden');
}

async function loadAdminUserList() {
  const listEl = document.getElementById('adminUserList');
  if (!supabaseClient) {
    listEl.innerHTML = 'Supabase 尚未連線。';
    return;
  }

  listEl.innerHTML = '⏳ 載入綁定名單中...';
  try {
    const { data, error } = await supabaseClient.rpc('app_admin_list');

    if (error) throw error;
    if (!data || data.length === 0) {
      listEl.innerHTML = '目前尚無任何 LINE 綁定帳號。';
      return;
    }

    const statusMap = {
      approved: { text: L('已開通', 'Active'), cls: 'status-approved' },
      blocked:  { text: L('已停用', 'Blocked'), cls: 'status-blocked' },
      pending:  { text: L('待審核', 'Pending'), cls: 'status-pending' }
    };

    listEl.innerHTML = data.map(u => {
      const st = statusMap[u.status] || statusMap.pending;
      const isBlocked = u.status === 'blocked';
      const lastLogin = u.last_login_at ? u.last_login_at.slice(0, 10) : '—';
      const safeId = /^[A-Za-z0-9_-]+$/.test(u.line_user_id) ? u.line_user_id : '';
      const adminTag = u.is_admin ? `<span class="status-pill status-pending">版主</span>` : '';

      return `
        <div class="admin-user-item">
          <div class="admin-user-left">
            <img src="${esc(u.picture_url || 'icons/earth.jpg')}" class="admin-user-avatar" onerror="this.onerror=null; this.src='icons/earth.jpg'" />
            <div class="admin-user-info">
              <div class="admin-user-name">
                ${esc(u.real_name || L('未填稱呼', 'No name'))}
                <span class="status-pill ${st.cls}">${st.text}</span>${adminTag}
              </div>
              <div class="admin-user-sub" style="color:var(--gold);">
                ${L('備註：', 'Note: ')}${u.member_label ? esc(u.member_label) : `<span style="color:var(--text-muted);">${L('（未填）', '(none)')}</span>`}
                ${safeId ? `<button class="log-del-btn" style="color:var(--cyan);" onclick="toggleLabelEditor('${safeId}')">${L('✏️ 修改', '✏️ Edit')}</button>` : ''}
              </div>
              <div class="admin-user-sub">LINE：${esc(u.display_name || '—')} · ${u.invite_code ? `${L('綁定碼', 'Code')} ${esc(u.invite_code)} · ` : ''}${lastLogin}</div>
              ${safeId ? `
              <div id="labelEditor-${safeId}" class="hidden" style="margin-top:6px; display:flex; gap:6px;">
                <input type="text" id="labelInput-${safeId}" value="${esc(u.member_label || '')}" maxlength="40" placeholder="${L('例：王小美', 'e.g. Jane')}" style="margin-bottom:0; padding:7px 9px;" />
                <button class="secondary-btn" onclick="saveMemberLabel('${safeId}')">${L('儲存', 'Save')}</button>
              </div>` : ''}
            </div>
          </div>
          <div>
            ${(u.is_admin || !safeId) ? '' : isBlocked
              ? `<button class="btn-approve" onclick="updateUserStatus('${safeId}', 'approved')">${L('✅ 恢復開通', '✅ Re-enable')}</button>`
              : `<button class="btn-block" onclick="updateUserStatus('${safeId}', 'blocked')">${L('🚫 停用 (Blocked)', '🚫 Block')}</button>`
            }
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    console.error('載入名單失敗:', err);
    listEl.innerHTML = String(err && err.message).includes('not_admin')
      ? '此帳號沒有版主權限。'
      : '載入名單失敗，請稍後再試。';
  }
}

async function updateUserStatus(lineUserId, newStatus) {
  if (!supabaseClient) return;
  try {
    const { error } = await supabaseClient.rpc('app_admin_set_status', {
      p_line_user_id: lineUserId,
      p_status: newStatus
    });

    if (error) throw error;
    showToast(newStatus === 'blocked' ? '已停用該帳號 (Blocked)' : '已恢復開通該帳號');
    loadAdminUserList();
  } catch (err) {
    console.error('更新帳號狀態失敗:', err);
    const msg = String(err && err.message);
    showToast(msg.includes('cannot_block_self') ? '不能停用自己的版主帳號'
      : msg.includes('not_admin') ? '此帳號沒有版主權限'
      : '狀態更新失敗，請稍後再試');
  }
}


// ---------- 會員備註 ----------
function toggleLabelEditor(lineUserId) {
  const el = document.getElementById('labelEditor-' + lineUserId);
  if (el) el.classList.toggle('hidden');
}

async function saveMemberLabel(lineUserId) {
  const input = document.getElementById('labelInput-' + lineUserId);
  if (!input || !supabaseClient) return;
  try {
    const { error } = await supabaseClient.rpc('app_admin_set_label', {
      p_line_user_id: lineUserId,
      p_label: input.value.trim()
    });
    if (error) throw error;
    showToast('已更新備註');
    loadAdminUserList();
  } catch (err) {
    console.error('更新備註失敗:', err);
    showToast('備註更新失敗，請稍後再試');
  }
}

// ---------- 個人綁定碼 ----------
async function createInviteCode() {
  const input = document.getElementById('inviteLabelInput');
  const btn = document.getElementById('createInviteBtn');
  const label = input.value.trim();
  if (!label) {
    showToast('請先輸入這組碼要給誰');
    input.focus();
    return;
  }
  btn.disabled = true;
  try {
    const { data, error } = await supabaseClient.rpc('app_admin_create_invite', { p_label: label });
    if (error) throw error;
    const liffUrl = `https://liff.line.me/${CONFIG.LIFF_ID}`;
    document.getElementById('inviteResultLabel').textContent = data.label;
    document.getElementById('inviteResultCode').textContent = data.code;
    document.getElementById('inviteResultMessage').value =
      L(`✦ 星語占卜 ✦ 你的專屬綁定碼：${data.code}\n\n` +
      `請點這個連結開啟系統：\n${liffUrl}\n\n` +
      `第一次開啟時輸入稱呼和這組綁定碼即可開通（這組碼只能使用一次）。`,
      `✦ Star Whispers ✦ Your personal access code: ${data.code}\n\n` +
      `Open the app with this link:\n${liffUrl}\n\n` +
      `The first time you open it, enter your name and this code to activate (the code works only once).`);
    document.getElementById('inviteResultBox').classList.remove('hidden');
    input.value = '';
    loadInviteList();
  } catch (err) {
    console.error('產生綁定碼失敗:', err);
    showToast(String(err && err.message).includes('not_admin') ? '此帳號沒有版主權限' : '產生失敗，請稍後再試');
  } finally {
    btn.disabled = false;
  }
}

async function copyInviteMessage() {
  const box = document.getElementById('inviteResultMessage');
  try {
    await navigator.clipboard.writeText(box.value);
    showToast('已複製！到 LINE 貼上傳給對方');
  } catch (e) {
    // LINE 內建瀏覽器有時不允許自動複製：改為選取文字，讓使用者長按複製
    box.focus();
    box.select();
    showToast('請長按上方文字框，選「拷貝」');
  }
}

async function loadInviteList() {
  const listEl = document.getElementById('inviteList');
  if (!supabaseClient) return;
  listEl.innerHTML = '⏳ 載入中...';
  try {
    const { data, error } = await supabaseClient.rpc('app_admin_list_invites');
    if (error) throw error;
    if (!data || data.length === 0) {
      listEl.innerHTML = '還沒有產生過綁定碼。';
      return;
    }
    listEl.innerHTML = data.map(i => {
      const created = i.created_at ? String(i.created_at).slice(0, 10) : '';
      let state;
      if (i.revoked) state = `<span class="status-pill status-blocked">${L('已作廢', 'Revoked')}</span>`;
      else if (i.used_at) state = `<span class="status-pill status-approved">${L('已綁定', 'Used')}</span> <span style="font-size:0.74rem;">${esc(i.used_by_name || '')}・${String(i.used_at).slice(0, 10)}</span>`;
      else state = `<span class="status-pill status-pending">${L('未使用', 'Unused')}</span>`;
      const safeCode = /^[A-Z0-9]+$/.test(i.code) ? i.code : '';
      const canRevoke = !i.revoked && !i.used_at && safeCode;
      return `
        <div class="admin-user-item">
          <div class="admin-user-info">
            <div class="admin-user-name">${esc(i.label)} <span style="color:var(--gold); letter-spacing:1px;">${esc(i.code)}</span></div>
            <div class="admin-user-sub">${state} · ${L('建立於', 'created')} ${created}</div>
          </div>
          ${canRevoke ? `<button class="btn-block" onclick="revokeInviteCode('${safeCode}', this)">${L('作廢', 'Revoke')}</button>` : ''}
        </div>
      `;
    }).join('');
  } catch (err) {
    console.error('載入綁定碼失敗:', err);
    listEl.innerHTML = '載入失敗，請稍後再試。';
  }
}

async function revokeInviteCode(code, btnEl) {
  const label = btnEl ? btnEl.closest('.admin-user-item').querySelector('.admin-user-name').textContent.trim() : code;
  const ok = await appConfirm(L('作廢綁定碼', 'Revoke code'), L(`確定要作廢「${label}」嗎？作廢後這組碼就不能用來綁定了。`, `Revoke “${label}”? The code can no longer be used after this.`), L('確定作廢', 'Revoke'));
  if (!ok) return;
  try {
    const { error } = await supabaseClient.rpc('app_admin_revoke_invite', { p_code: code });
    if (error) throw error;
    showToast('已作廢');
    loadInviteList();
  } catch (err) {
    console.error('作廢失敗:', err);
    showToast('作廢失敗，請稍後再試');
  }
}

// =========================================================================
// 【v3.2：偉特塔羅「個性＆靈魂牌」計算器】
// 計算法（Mary K. Greer 法）：月 + 日 + 西元年 → 各位數相加 → 大於 22 再相加
//   • 22 → 個性牌 0 愚者，靈魂牌 4 皇帝
//   • 19 → 個性牌 19 太陽，隱藏牌 10 命運之輪，靈魂牌 1 魔術師
//   • 10～21 → 個性牌為該數，靈魂牌為兩位數相加
//   • 1～9 → 個性牌與靈魂牌為同一張
// =========================================================================
const PS_MAJOR_TEXT = {
  0:  { keyword: '自由冒險', personality: '天真開放、不受框架拘束，喜歡說走就走、擁抱未知。', soul: '學習信任生命之流，以初心勇敢踏出每一步。' },
  1:  { keyword: '創造顯化', personality: '聰明靈巧、表達力強，擅長整合資源讓想法落地。', soul: '學習專注意志，把天賦真正運用在有意義的創造上。' },
  2:  { keyword: '直覺智慧', personality: '安靜敏銳、觀察入微，內在世界豐富，不輕易表態。', soul: '學習信任直覺與內在聲音，在沉靜中找到答案。' },
  3:  { keyword: '豐盛滋養', personality: '溫暖包容、富有美感，享受生活並樂於照顧他人。', soul: '學習在滋養他人的同時，也好好滋養與愛護自己。' },
  4:  { keyword: '秩序責任', personality: '務實穩重、有原則，擅長建立結構與承擔責任。', soul: '學習以穩定力量守護他人，而非以控制換取安全感。' },
  5:  { keyword: '傳承信念', personality: '重視規範與價值觀，樂於學習、也適合教導他人。', soul: '學習找到屬於自己的信念，並以智慧啟發身邊的人。' },
  6:  { keyword: '關係選擇', personality: '重感情、渴望契合，常在關係與價值觀之間做選擇。', soul: '學習忠於內心做選擇，在愛中保持完整的自己。' },
  7:  { keyword: '意志前進', personality: '目標明確、行動力強，遇到阻力也會堅持衝刺。', soul: '學習駕馭內在矛盾，讓意志與情感同步前行。' },
  8:  { keyword: '柔性力量', personality: '外柔內剛、有耐心，能以溫和方式化解衝突。', soul: '學習以慈悲與勇氣面對內在的恐懼與本能。' },
  9:  { keyword: '內省求真', personality: '喜歡獨處思考、追求真理，帶有智者氣質。', soul: '學習從獨處中找到內在明燈，並願意照亮他人。' },
  10: { keyword: '順勢轉機', personality: '人生起伏與轉折多，適應力強，常遇關鍵契機。', soul: '學習接受變化的循環，在轉動中看見更大的安排。' },
  11: { keyword: '平衡公正', personality: '理性客觀、重視公平，做決定前會仔細衡量。', soul: '學習為自己的選擇負責，在因果之中找到平衡。' },
  12: { keyword: '換位覺察', personality: '願意等待與付出，常以不同角度看待事情。', soul: '學習臣服與放下，在暫停中獲得新的視野。' },
  13: { keyword: '轉化重生', personality: '經歷多次人生階段的結束與重來，蛻變力強。', soul: '學習斷捨離，勇敢告別舊有模式迎接新生。' },
  14: { keyword: '調和融合', personality: '善於協調、步調穩定，能在對立之間找到中道。', soul: '學習整合內在的不同面向，達到身心平衡。' },
  15: { keyword: '慾望覺察', personality: '充滿魅力與企圖心，對物質與情感有強烈渴望。', soul: '學習看清束縛自己的執念，從依賴中重獲自由。' },
  16: { keyword: '突破重建', personality: '直率、敢於打破假象，人生常有突發轉折。', soul: '學習在劇變後重建更真實、更穩固的根基。' },
  17: { keyword: '希望療癒', personality: '理想主義、溫柔樂觀，帶給他人希望與靈感。', soul: '學習在失落後依然相信，成為他人的療癒之光。' },
  18: { keyword: '潛意識直覺', personality: '感受力強、想像力豐富，情緒起伏較明顯。', soul: '學習穿越內在迷霧與不安，信任自己的感受。' },
  19: { keyword: '光明喜悅', personality: '開朗熱情、自信有活力，天生帶有感染力。', soul: '學習讓真我發光，同時溫暖照亮身邊的人。' },
  20: { keyword: '覺醒召喚', personality: '有使命感，常在關鍵時刻做出重大決定。', soul: '學習回應內在召喚，原諒過去並邁向新階段。' },
  21: { keyword: '圓滿整合', personality: '視野寬廣、追求完整，擅長把事情做到收尾。', soul: '學習整合人生經驗，跨越門檻邁向更高層次。' }
};

let waiteSubMode = 'spread';
let lastPsResult = null;
const psCardsData = [];

function setWaiteSubMode(mode) {
  waiteSubMode = mode === 'ps' ? 'ps' : 'spread';
  const isPs = waiteSubMode === 'ps';
  document.getElementById('sub-waite-spread').classList.toggle('active', !isPs);
  document.getElementById('sub-waite-ps').classList.toggle('active', isPs);
  document.getElementById('tarotSpreadSection').classList.toggle('hidden', isPs);
  document.getElementById('waitePsSection').classList.toggle('hidden', !isPs);
  if (isPs) {
    document.getElementById('tarotResultBox').classList.add('hidden');
    if (lastPsResult) document.getElementById('psResultBox').classList.remove('hidden');
  } else {
    document.getElementById('psResultBox').classList.add('hidden');
    if (lastTarotResult) document.getElementById('tarotResultBox').classList.remove('hidden');
  }
}

function renderPsChartOptions() {
  const sel = document.getElementById('psChartSelect');
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = `<option value="">${L('— 不帶入，手動輸入 —', '— Enter manually —')}</option>` +
    savedCharts.map((c, idx) =>
      `<option value="${idx}">${esc(c.profile_name)}（${esc(c.birth_date)}）</option>`
    ).join('');
  if (prev && savedCharts[parseInt(prev, 10)]) sel.value = prev;
}

function onSelectPsChart() {
  const val = document.getElementById('psChartSelect').value;
  if (val === '') return;
  const chart = savedCharts[parseInt(val, 10)];
  if (chart && chart.birth_date) {
    document.getElementById('psBirthDate').value = String(chart.birth_date).slice(0, 10);
  }
}

function digitSum(n) {
  return String(Math.abs(n)).split('').reduce((a, b) => a + Number(b), 0);
}

function computePersonalitySoul(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const total = m + d + y;
  let n = digitSum(total);
  const steps = [`${m} + ${d} + ${y} = ${total}`, `${String(total).split('').join(' + ')} = ${n}`];
  while (n > 22) {
    const next = digitSum(n);
    steps.push(`${String(n).split('').join(' + ')} = ${next}`);
    n = next;
  }

  // 回傳 [{ role, num }]，num 為大阿爾克那編號 0–21
  if (n === 22) {
    return { steps, base: n, cards: [{ role: '個性牌', num: 0 }, { role: '靈魂牌', num: 4 }],
             note: L('總數 22 對應 0 號愚者，22 再化減為 2 + 2 = 4（皇帝）作為靈魂牌。', 'A total of 22 corresponds to card 0, The Fool; 22 reduces to 2 + 2 = 4 (The Emperor) as the soul card.') };
  }
  if (n === 19) {
    return { steps, base: n, cards: [{ role: '個性牌', num: 19 }, { role: '隱藏牌', num: 10 }, { role: '靈魂牌', num: 1 }],
             note: L('19 → 1 + 9 = 10 → 1 + 0 = 1，因此會得到三張牌：太陽、命運之輪（隱藏牌）、魔術師。', '19 → 1 + 9 = 10 → 1 + 0 = 1, so you get three cards: The Sun, Wheel of Fortune (hidden card) and The Magician.') };
  }
  if (n >= 10) {
    const soul = digitSum(n);
    return { steps, base: n, cards: [{ role: '個性牌', num: n }, { role: '靈魂牌', num: soul }],
             note: L(`個性牌為 ${n}，再化減為 ${String(n).split('').join(' + ')} = ${soul} 作為靈魂牌。`, `Your personality card is ${n}; it reduces to ${String(n).split('').join(' + ')} = ${soul}, your soul card.`) };
  }
  return { steps, base: n, cards: [{ role: '個性牌＝靈魂牌', num: n }],
           note: L(`總數為個位數 ${n}，個性牌與靈魂牌是同一張，代表你的外在個性與靈魂課題高度一致。`, `The total is the single digit ${n}, so your personality and soul cards are the same: your outer personality and soul lesson are closely aligned.`) };
}

async function calculatePersonalitySoulCards() {
  const dateStr = document.getElementById('psBirthDate').value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    showToast(L('請先輸入完整的出生年月日', 'Please enter your full date of birth'));
    return;
  }
  const btn = document.getElementById('calcPsBtn');
  btn.disabled = true;

  try {
    const result = computePersonalitySoul(dateStr);

    // 有 Supabase 偉特牌庫就用實圖與解讀，否則用內建資料
    let waiteCards = [];
    try { waiteCards = await fetchDeckCards('waite'); } catch (e) {}

    psCardsData.length = 0;
    result.cards.forEach(c => {
      const base = MAJOR_ARCANA[c.num];
      const dbCard = (waiteCards || []).find(w => Boolean(w.is_major) && Number(w.card_id) === c.num);
      const text = psText(c.num);
      const en = LANG === 'en';
      psCardsData.push({
        roleKey: c.role,
        role: psRoleLabel(c.role),
        id: c.num,
        name: en ? WAITE_MAJOR_NAMES_EN[c.num] : ((dbCard && dbCard.name) || base.name),
        name_en: en ? '' : ((dbCard && dbCard.name_en) || ''),
        icon: (dbCard && dbCard.icon) || base.icon,
        keyword: text.keyword,
        personality: text.personality,
        soul: text.soul,
        core: en ? (typeof WAITE_EN !== 'undefined' && WAITE_EN[c.num] ? WAITE_EN[c.num][1] : MAJOR_ARCANA_EN[c.num].up) : ((dbCard && dbCard.core_meaning) || base.up),
        details: en ? (dbCard ? waiteCardEn(Object.assign({}, dbCard)).details : null) : (dbCard ? dbCard.details : null)
      });
    });

    lastPsResult = {
      birthDate: dateStr,
      formulaText: result.steps.join(' → '),
      cards: psCardsData.map(c => ({ roleKey: c.roleKey, role: c.role, id: c.id, name: c.name, keyword: c.keyword, icon: c.icon, personality: c.personality, soul: c.soul }))
    };

    document.getElementById('psFormulaBox').innerHTML = `
      <div class="major-ratio-banner">
        <div class="major-ratio-title">${L('🔢 計算過程', '🔢 Calculation')}（${esc(dateStr)}）</div>
        <div style="color:#dce1f0;">${result.steps.map(esc).join('<br>')}</div>
        <div style="color:var(--text-muted); margin-top:6px; font-size:0.8rem;">${result.note}</div>
      </div>
    `;

    document.getElementById('psCardGrid').innerHTML = psCardsData.map((c, idx) => `
      <div class="tarot-card revealed is-major-card" onclick="openPsLightbox(${idx})" title="${L('點擊放大檢視完整解讀', 'Tap to see the full reading')}">
        <div class="tarot-pos">${c.role}</div>
        ${renderCardVisualHtml({ icon: c.icon, name: c.name }, '🃏')}
        <div class="tarot-title">${c.id}・${c.name}</div>
        ${c.name_en ? `<div class="tarot-subtitle">${c.name_en}</div>` : ''}
        <div class="tarot-orient major-pill">✦ ${c.keyword}</div>
        <div style="font-size:0.68rem; color:var(--text-muted); margin-top:4px;">${L('🔍 點擊放大', '🔍 Tap to enlarge')}</div>
      </div>
    `).join('');

    document.getElementById('psReadings').innerHTML = psCardsData.map(c => {
      let body = '';
      const P_ = L('外在個性：', 'Outer personality: ');
      const S_ = L('靈魂課題：', 'Soul lesson: ');
      if (c.roleKey === '個性牌') {
        body = `<p><strong style="color:var(--gold);">${P_}</strong>${c.personality}</p>`;
      } else if (c.roleKey === '靈魂牌') {
        body = `<p><strong style="color:var(--gold);">${S_}</strong>${c.soul}</p>`;
      } else if (c.roleKey === '隱藏牌') {
        body = `<p><strong style="color:var(--gold);">${L('隱藏課題：', 'Hidden lesson: ')}</strong>${L('人生中反覆出現的轉折與循環，提醒你在變化中看見機會。', 'Turning points and cycles that keep recurring in your life, reminding you to see the opportunity in change. ')}${c.soul}</p>`;
      } else {
        body = `<p><strong style="color:var(--gold);">${P_}</strong>${c.personality}</p>
                <p style="margin-top:4px;"><strong style="color:var(--gold);">${S_}</strong>${c.soul}</p>`;
      }
      return `
        <div class="reading-card">
          <h4>【${c.role}】${c.id}・${c.name}（${c.keyword}）</h4>
          ${body}
          ${renderCardDetailsHtml('waite', c)}
        </div>
      `;
    }).join('');

    document.getElementById('psResultBox').classList.remove('hidden');
  } finally {
    btn.disabled = false;
  }
}

function openPsLightbox(idx) {
  const c = psCardsData[idx];
  if (!c) return;
  document.getElementById('lightboxPosTitle').textContent = `【${c.role}】${L('🃏 偉特塔羅', '🃏 Rider-Waite Tarot')}`;
  document.getElementById('lightboxVisual').innerHTML = renderCardVisualHtml({ icon: c.icon, name: c.name }, '🃏')
    .replace('tarot-card-img-wrap', 'card-lightbox-img-wrap')
    .replace('tarot-card-img', 'card-lightbox-img');
  document.getElementById('lightboxCardName').textContent = `${c.id}・${c.name}（${c.keyword}）`;
  document.getElementById('lightboxCardSub').textContent = c.name_en || '';
  document.getElementById('lightboxBody').innerHTML = `
    <p><strong style="color:var(--gold);">${L('牌義：', 'Meaning: ')}</strong>${c.core}</p>
    <p style="margin-top:6px;"><strong style="color:var(--gold);">${L('外在個性：', 'Outer personality: ')}</strong>${c.personality}</p>
    <p style="margin-top:6px;"><strong style="color:var(--gold);">${L('靈魂課題：', 'Soul lesson: ')}</strong>${c.soul}</p>
    ${cardSignalsHtml({ is_major: true, card_id: c.id, name: c.name }, false, false)}
    ${renderCardDetailsHtml('waite', c)}
  `;
  document.getElementById('cardLightboxModal').classList.remove('hidden');
}

// 啟動初始化
// 登入連線 12 小時後失效：頁面放著很久再回來時，自動重新整理以重新登入
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && lastLoginAt && Date.now() - lastLoginAt > 6 * 3600 * 1000) {
    window.location.reload();
  }
});

window.__APP_READY__ = true;
initMultiDeckRoom();
initLiff();

// =========================================================================
// 【🔢 生命靈數：解讀資料（依 Lynn 生命靈數講義濃縮改寫）】
// =========================================================================

// 生命道路：天賦／生命課題／特質／正面／負面（講義「天賦和生命的課題」）
let NUM_LIFE_PATH = {
  1: { gift: '天生的領頭者，有開創力、能獨立作業', lesson: '學會放低身段、謙虛，尊重別人', theme: '創造與自信', plus: '最有原創性的開創者', minus: '容易過度沉迷、鑽牛角尖' },
  2: { gift: '擅長分工合作，能分辨細微差異', lesson: '練習獨立、有耐心，培養同理心', theme: '合作與平衡', plus: '天生的協調者、外交家', minus: '容易和別人互相依賴' },
  3: { gift: '有創意，有說話與表達的天分', lesson: '腳踏實地、多聽別人意見，說出內心真正的感受', theme: '表達與創意', plus: '有感染力的表達者', minus: '情緒起伏大，時而亢奮時而低落' },
  4: { gift: '做事能力強，懂得建立架構與制度', lesson: '安全感要從內心建立，而不是靠物質', theme: '穩定與安全', plus: '最可靠的實做者', minus: '缺乏安全感' },
  5: { gift: '愛冒險，有推廣、銷售的天分', lesson: '拿出勇氣，善用自由開創更好的人生', theme: '自由與冒險', plus: '勇於探索的冒險家', minus: '容易被恐懼困住' },
  6: { gift: '會照顧人，也有療癒他人的能力', lesson: '先愛自己，照顧好自己的內在小孩', theme: '責任與接納', plus: '溫暖的照顧者', minus: '要求完美、容易挑剔' },
  7: { gift: '擅長研究調查，追根究柢找出真相', lesson: '追求真理，也願意接受事實', theme: '單獨與智慧', plus: '深入鑽研的學者', minus: '容易多疑、想太多' },
  8: { gift: '務實、組織力強，有生意頭腦', lesson: '誠實面對自己，也誠實對待別人', theme: '金錢與力量', plus: '有魄力的領導者', minus: '容易消極、怕失敗' },
  9: { gift: '想像力豐富，喜歡服務別人、帶給人快樂', lesson: '從夢想回到現實，發揮專長服務大眾', theme: '正直與慈悲', plus: '有大愛的助人者', minus: '容易過度投入、太狂熱' }
};

// 數字肯定宣言（改寫成可以每天對自己說的話）
let NUM_AFFIRMATION = {
  1: '我是獨立的個體，我喜歡現在的自己，也因此有自信。',
  2: '面對生命中發生的任何事，我都能溫柔、開放、不設防地回應，不反彈也不崩潰。',
  3: '用有創意的方式表達自己，讓我感到喜悅。',
  4: '事情本來就是它該有的樣子，我如實接受、如實體驗。',
  5: '我充滿活力，扎根在自己的能量裡，人生是一連串片刻的冒險。',
  6: '唯有先愛自己、為自己真實的感受負責，我才能無條件地愛別人。',
  7: '人生是一場要去體驗的奧秘，不是一道要解開的題目；允許自己「不知道」，我才能真正感受當下。',
  8: '我有力量在這個世界上實現我真正想要的。',
  9: '我能在生命中信任，也能放手。'
};

// 前世類型（生命道路判斷）
let NUM_PAST_LIFE = {
  master22: { title: '師父（22/4）', text: '前世透過在人群中實際磨練，內在長出智慧而成為師父。今生也有能力成為別人學習的榜樣。' },
  master11: { title: '大師（11/2）', text: '前世透過直覺與靈感幫助別人。今生直覺敏銳，適合用直覺與靈性的方式助人。' },
  master33: { title: '大師（33/6）', text: '前世透過「心」找到真實的自己，進而服務大眾。今生容易從照顧家人的小愛，走向服務群眾的大愛。' },
  seeker7: { title: '修行者（7）', text: '帶著修行者的品質而來，傾向自己摸索、自創修行的方法。' },
  seeker9: { title: '修行者（9）', text: '帶著修行者的品質而來，傾向跟隨師父的傳承來修行。' },
  ordinary: { title: '普通人', text: '前世沒有特別修行，是一般人的生命狀態，今生專心走好自己的生命道路即可。' }
};
let NUM_PAST_LIFE_NOTE = '修行者、大師、師父來到世上，通常是要做一些對人類社會有意義的事。';

// 業力數（生命道路、個性、靈魂驅策力出現 13/4、14/5、16/7 時）
let NUM_KARMIC = {
  13: '前世有很多話說不出口，像被困在身體裡一樣鬱悶。今生身體上的磨練較多，也常無法把真實想法說出來，比較勞碌。',
  14: '前世充滿恐懼、退縮，非常沒有安全感。今生容易擔心焦慮，閒不下來，可能同時做兩份以上的工作。',
  16: '前世在感情或家庭上吃了很多苦，也容易胡思亂想，最後可能獨自一人或去修行。今生談感情比較困難，甚至害怕談感情，感情或家庭的考驗較多。'
};
let NUM_KARMIC_NOTE = '業力數來自前世，藏在潛意識裡運作，約 36 歲之後有機會轉變。';
let NUM_LATE_BLOOMER = '大器晚成數：走中老年運，比較晚熟，越往後越好。';

// 循環數字（隱藏特質）
let NUM_CYCLE_TEXT = {
  2: '帶桃花，貴人多',
  6: '有家庭責任感，重視美感',
  7: '有潛在的修行者品質',
  8: '帶財（偏財）',
  9: '有潛在的修行者品質',
  '11/2': '有潛在的大師品質',
  '22/4': '有潛在的師父品質'
};

// 高峰數字（潛能）／挑戰數字（阻礙）
let NUM_PINNACLE = {
  1: '做自己；適合創業或當主管',
  2: '帶桃花、貴人多；容易早婚',
  3: '有創造力，敢說出想法',
  4: '安穩踏實、務實，重視身體',
  5: '愛自由、愛冒險；可能分隔兩地、到外地或國外讀書工作，也較容易分居',
  6: '有道德責任感，以家庭為重、重感情；容易早婚',
  7: '想要獨處、修行、學習，智慧開啟；適合走專業，需要獨立空間',
  8: '愛賺錢、財運旺；適合創業或當主管',
  9: '有大愛；適合藝術、修行、當志工'
};
let NUM_CHALLENGE = {
  0: '最好命的組合，這段時間沒有特別大的挑戰或功課',
  1: '自己是最大的敵人，容易沒信心',
  2: '人際關係的課題；容易遇到小人或爛桃花',
  3: '容易憂鬱或煩躁、悶在心裡；口舌是非，不擅溝通',
  4: '身體小毛病；沒安全感，容易擔心緊張',
  5: '莫名的恐懼、焦慮，容易恐慌；生活中小變動多',
  6: '道德責任感的課題；感情問題多、家庭功課重，可能不想結婚',
  7: '容易懷疑、批判、憤世嫉俗；學東西只有三分鐘熱度',
  8: '容易漏財，不適合投資或創業'
};

// 制約數字（7 歲前形成的存活模式）
let NUM_CONDITIONING = {
  1: { topic: '自尊心', pattern: '想證明自己可以、要求完美、愛面子、固執', heal: '接納自己' },
  2: { topic: '依賴', pattern: '看人臉色、順從，希望被愛', heal: '說出自己要什麼，獨立、不怕受傷' },
  3: { topic: '表達', pattern: '能量耗在不真實的表達上；有點叛逆、愛講話，可能是開心果，也可能悶悶的；穿著誇張引人注意', heal: '真實表達自己想要的' },
  4: { topic: '安全感', pattern: '容易生病、焦慮、保守，很會保護自己；只和少數好友往來', heal: '從小多運動、回到身體，學會信任自己' },
  5: { topic: '恐懼', pattern: '用誇張來掩飾恐懼；調皮、停不下來、活力旺盛、跳 tone，適合國外或體制外學校', heal: '多活動發洩精力，給予自由的環境' },
  6: { topic: '批判', pattern: '乖小孩，做不好就有罪惡感；容易碎念、認命，容易被家庭或感情情緒勒索', heal: '傾聽內心、愛自己、為自己負責' },
  7: { topic: '想知道', pattern: '聰明、重細節、喜歡獨處，天才型、愛問為什麼；怕自己變笨，常活在自己的世界', heal: '多體驗生活，讓腦袋安靜下來' },
  8: { topic: '控制', pattern: '想成功、怕失敗，掌控慾強；只做有把握的事、喜歡指揮別人、愛錢', heal: '不害怕失敗' },
  9: { topic: '對自己慈悲', pattern: '犧牲奉獻、有藝術特質，體諒別人，喜歡被需要的感覺、熱心服務', heal: '傾聽自己的感覺' }
};
let NUM_CONDITIONING_GROUP = {
  1: '1、8 的孩子在第一階段就容易被看見、被交付重任；1、7 自主性高。',
  2: '2、4、6、9 的孩子比較好帶，但 2 要看心情。',
  3: '3、5、7 的孩子比較難帶。',
  4: '2、4、6、9 的孩子比較好帶；4、6 長大後最不常換工作。',
  5: '3、5、7 的孩子比較難帶。',
  6: '2、4、6、9 的孩子比較好帶；4、6 長大後最不常換工作。',
  7: '3、5、7 的孩子比較難帶；1、7 自主性高。',
  8: '1、8 的孩子在第一階段就容易被看見、被交付重任。',
  9: '2、4、6、9 的孩子比較好帶。'
};

// 個人年（流年運勢）
let NUM_PERSONAL_YEAR = {
  1: { topic: '新開始、播種', plain: '可能有新工作或新戀情；想要有自己的時間與空間；功課是獨立。', learn: '走向新方向，成為獨立的個體；也和父親或男性的關係有關。' },
  2: { topic: '順流、感覺與需求', plain: '桃花旺、容易戀愛、遇到正緣或想結婚；貴人和小人都會出現；功課是人際關係。', learn: '耐心順著生命的流動；也和母親或女性的連結有關。' },
  3: { topic: '擴展、享受自己', plain: '工作運旺、做事有動力，容易表達想法；也容易有口角是非；功課是工作與合作。', learn: '在工作上發揮創意、展現自己，換個新形象。' },
  4: { topic: '面對現實、安全感', plain: '運勢較弱，要留意身體、多運動保養；功課是健康。', learn: '回到現實與身體，如實接受發生的事。' },
  5: { topic: '自由、自發、面對恐懼', plain: '生命可能有大轉變，例如換工作或新戀情；適合旅行；功課是冒險與變動。', learn: '敢冒險、擁抱改變，有勇氣走出恐懼。' },
  6: { topic: '愛與責任', plain: '桃花旺、想結婚或有懷孕的可能；對家庭感情有責任，也可能是關係結束、重新開始的一年；功課是家庭與責任。', learn: '回到心，先愛自己；關係可能建立，也可能破碎。' },
  7: { topic: '沉潛、靜心、單獨', plain: '喜歡獨處，適合學新技能；容易胡思亂想，運勢較弱；功課是單獨與靜心。', learn: '深入探索內在、尋找自己，是休息或學習的時候。' },
  8: { topic: '金錢與權力', plain: '財運旺、有升遷機會，可以創業；但金錢可能大起大落；功課是金錢。', learn: '能量高昂，適合賺錢、投資、買房；學習放掉控制，找回自己的力量。' },
  9: { topic: '完成與放下', plain: '舊的結束、新的開始；以前的人事物可能回來考驗你，容易覺得混亂；前八年有努力，這年就是收成。', learn: '信任與放手，適合斷捨離；久未聯絡的人事物會再出現。' }
};
let NUM_PERSONAL_YEAR_TAGS = [
  { nums: [1, 3, 5, 8], text: '適合創業、換工作' },
  { nums: [3, 8], text: '有升遷、轉職、加薪機會' },
  { nums: [3, 7, 8], text: '考運好（7 最好）' },
  { nums: [2, 6], text: '正緣與桃花旺' },
  { nums: [2, 4, 6, 7], text: '不宜換工作' },
  { nums: [4, 7, 9], text: '運勢較弱（4 最弱）' }
];

// 鑰匙 Key（個人年＋制約數字）
let NUM_KEY = {
  1: '回到自己身上，做自己、對自己有信心，發揮獨立自主的能力。',
  2: '透過人來學習：多和人群接觸，不要只活在自己的世界，也接受自己現在的狀態。',
  3: '學會表達、透過溝通呈現自己；開心過日子，做喜歡的事來發揮創造力。',
  4: '透過身體務實地做事，多和身體、和大自然連結。',
  5: '勇敢嘗試新事物、接受挑戰；越動越順，順著流走。',
  6: '在感情裡先學會愛自己，才能平衡地付出與接受；為自己負責，練習無條件的愛。',
  7: '多靜心、給自己獨處的空間，修心、學習新技能。',
  8: '不要過度控制，相信自己有能力達成想要的，想要的都能得到。',
  9: '信任一切的發生，學會放手，發揮慈悲與大愛。'
};

// 個性（外在面具，可視為上升星座）
let NUM_PERSONALITY = {
  1: { type: '大男人／大女人型', text: '獨立做自己、做事有計畫，有獨創性、追求完美；愛面子、固執，對自己和別人都要求高，不喜歡被管。別想改變 1 號的人。',
       combos: { 10: '大器晚成，像小孩一樣固執', 19: '大男人，但內心善良', 28: '大男人，在意別人的想法，內心想掌控', 37: '有點搞怪、有創意，內心有智慧，說話犀利' } },
  2: { type: '溫柔配合型', text: '喜歡配合別人、重視協調；容易太聽別人而失去自己，優柔寡斷、依賴，常常出神，沒什麼主見。',
       combos: { 20: '大器晚成，較沒主見、依賴，很在意別人看法', 11: '大師型：直覺強、人緣好，有時獨立有時依賴，配不配合要看心情' } },
  3: { type: '時而開心時而悶的怪咖型', text: '有才華、有理想，喜歡打扮得與眾不同、吸引目光；愛說話、愛表現，想開心過日子；有時誇張、口是心非，有時又把自己封閉起來。',
       combos: { 30: '大器晚成，最叛逆、創意十足，愛講話又悶騷', 12: '有主見但內心在意別人，表達力強，偶爾憂鬱、叛逆', 21: '在意別人的想法，表達力強，有叛逆特質，容易憂鬱或躁鬱' } },
  4: { type: '保守務實型', text: '做事有秩序、規律、小心謹慎，重視標準流程；容易困在自己的框架裡，沒安全感、怕事情沒做好、容易緊張。',
       combos: { 40: '大器晚成，很務實，較沒安全感、易緊張', 13: '個性較苦悶，常有話說不出口，容易往負面想', 22: '有師父的品質，透過人來學習、很有智慧，可以成為別人的榜樣', 31: '務實又有創造力，做事可靠，敢表達但容易焦慮' } },
  5: { type: '愛冒險／自由型', text: '好奇心重，不喜歡被綁住，希望生命豐富多彩；重視感官享受，跟各種人都能往來，想到就會真的去做。',
       combos: { 50: '大器晚成，憑感覺做事、不在意別人，敢冒險但心不定', 14: '常有莫名的恐懼，內心沒安全感，容易退縮', 23: '容易人來瘋、受別人影響，活潑外向、看場合說話', 32: '隨心所欲、喜歡冒險，但仍有小恐懼', 41: '在安全範圍內冒險，容易擔心、往負面想' } },
  6: { type: '新好男人／新好女人型', text: '是個好人，重是非對錯，喜歡照顧人；重家庭、有責任感、想成家，喜歡美的事物；對熟的人會碎碎念。',
       combos: { 60: '大器晚成，非常有責任感、顧家專情，道德感強', 15: '會扛起家庭責任，道德批判力強，專情', 24: '在意家人和伴侶的想法，願意付出，內心渴望被愛', 33: '有大師的品質，透過心表達自己，從家庭小愛走向群眾大愛', 42: '對家庭感情較沒安全感，受傳統觀念影響，不太敢改變', 51: '看心情為家人付出，常給家人或伴侶驚喜' } },
  7: { type: '聰明思考型', text: '頭腦型、有計畫、聰明，喜歡靜心，不太愛社交；喜歡學習但常三分鐘熱度，愛辯解、愛問為什麼，是最難搞定的一型。',
       combos: { 70: '大器晚成，很愛問為什麼、愛學習但容易三分鐘熱度', 16: '感情較不順，容易往負面想或說出負面的話', 25: '在意別人想法，聰明反應快，吵架時據理力爭', 34: '想法天馬行空，有創意、點子多', 43: '想法保守，有話藏心裡，不喜歡溝通', 52: '想法和說法多變，想得多做得少', 61: '重家庭感情，感情不順時容易怪罪別人' } },
  8: { type: '老闆／控制型', text: '組織管理者、生意人，只做有把握的事；喜歡掌控，也愛名牌、愛花錢。',
       combos: { 80: '大器晚成，想賺錢也愛花錢，怕失敗', 17: '能力強、組織管理強，靠自己賺錢，掌控慾強', 26: '會替人著想，容易和別人合作賺錢', 35: '靠口才、創意或投資賺錢，點子多、喜歡創業', 44: '賺錢方式保守，在熟悉的領域工作', 53: '喜歡海外或多方投資，膽子大，可能創立另類事業', 62: '可能經營家族事業，對家人慷慨，用人偏好熟人', 71: '靠專業賺錢，投資前會先研究' } },
  9: { type: '帥哥美女／藝術型', text: '有大愛、重感覺、不看重金錢，容易和人相處；像宗教家或藝術家，有時是爛好人。',
       combos: { 90: '大器晚成，非常慈悲有大愛，有時很戲劇化', 18: '有主見、掌控力強，但對人有大愛', 27: '在意別人、內心會批判，但仍會為人付出', 36: '有創意的藝術或宗教型，會表演', 45: '在安全熟悉的環境裡付出', 54: '看心情對人好，想付出就付出', 63: '對家人或伴侶無私付出', 72: '在修行團體中全心付出、不求回報', 81: '可能靠宗教或藝術賺錢、成為領袖，喜歡被愛戴' } }
};

// 靈魂驅策力（內在最深的渴望，可視為月亮／金星）
let NUM_SOUL = {
  1: { text: '想成為自己生命的主導者、能自主；容易被大男人／大女人型吸引。', minus: '太想證明自己',
       combos: {} },
  2: { text: '內在是協調者、和平者；喜歡溫和的人，例如暖男或小鳥依人型。', minus: '常配合別人而失去自己、依賴他人',
       combos: { 11: '內在有大師的品質，喜歡直覺強又有智慧的對象' } },
  3: { text: '想找能一起笑、一起哭的人；容易被有才華、叛逆或悶騷的人吸引。靈魂本身就有點難搞，較容易花心。', minus: '容易幻想、做白日夢',
       combos: {} },
  4: { text: '想學會「活在當下」，靈魂需要安全感；喜歡務實型的對象。', minus: '沒安全感',
       combos: { 13: '容易找困難的對象來修行', 22: '喜歡成熟有智慧的對象' } },
  5: { text: '渴望內在的自由，喜歡活潑外向的人，容易有遠距離或異國戀；關係不會太黏，被控制太多就會想離開；內心深處怕被困住。', minus: '恐懼',
       combos: { 14: '對伴侶容易沒安全感，對感情有恐懼' } },
  6: { text: '心容易覺得空空的，需要回到心感覺自己；想要被愛、被照顧，付出時帶著期待；喜歡好爸爸／好媽媽型，功課是學習無條件的愛。', minus: '容易碎碎念、內在批判',
       combos: { 15: '怕失去對象，因此帶著期待', 33: '內在很有愛也會表達出來，會找有智慧的暖男或賢妻良母型' } },
  7: { text: '深深渴望被了解，常問「我這輩子來做什麼」，被懂了才覺得被愛；喜歡專業、聰明理性、有智慧的人。', minus: '容易胡思亂想',
       combos: { 16: '前世在感情或家庭吃過苦，內在很苦但不表現出來；容易遇到困難的對象，或在感情中成為悲情主角' } },
  8: { text: '內在很想要力量、掌控力強；容易被有權或有錢的人吸引。', minus: '落入控制',
       combos: { 44: '保守型的掌控者', 17: '自我掌控力強' } },
  9: { text: '有大愛、心腸軟，關係較開放；喜歡有藝術氣質、外型好、包容的人。', minus: '對人太好、不會說不',
       combos: { 18: '喜歡有能力、有錢，外表也不錯的對象' } }
};

// 表現數字（做事的型態與專長，可視為水星／火星／木星）
let NUM_EXPRESSION = {
  1: { text: '獨立作業、不喜歡聽命於人，喜歡找新方法，追求完美、有獨創性。', minus: '太過自信、過度要求完美', jobs: '發明、專利、創意或專案經理、主管、老闆',
       combos: {} },
  2: { text: '擅長協調與合作，是很好的配合者，貴人多。', minus: '依賴別人的想法、沒主見、效率較低；容易受人影響，不適合當顧問', jobs: '與人相關的工作：秘書、櫃台、助理、特助、客服、外交或和平組織',
       combos: { 11: '適合直覺或身心靈相關的工作' } },
  3: { text: '有創意、表達能力強、反應快，外語能力好，適合以口為業。', minus: '在乎表面、談話流於膚淺', jobs: '設計、公關、主持、翻譯口譯、業務與銷售、行銷企劃、記者編輯、顧問講師、自媒體',
       combos: { 12: '口才好，容易自嗨', 21: '看人說話，在意別人想法' } },
  4: { text: '有秩序、建構能力強，喜歡穩定、吃苦耐勞，比較不喜歡和人接觸的工作。', minus: '沒安全感、不知變通、固執、懶惰', jobs: '農業園藝、按摩、公務員、行政總務、倉管品管、手作',
       combos: { 13: '工作很辛苦，卻越苦越起勁', 31: '工作認真，也比較敢表達想法', 22: '可能在專業領域成為師父級的達人，也適合修行' } },
  5: { text: '多元、有挑戰性、變動大，可能同時做好幾份工作，常換工作，適合在外地或國外發展。', minus: '一次跨太多行業', jobs: '空服、旅遊導遊、運輸、外勤業務、接案自由業、舞蹈瑜珈健身、外商',
       combos: { 14: '喜歡有挑戰、有難度的工作，越苦越起勁', 23: '喜歡和人有關的挑戰性工作', 32: '喜歡有創意又有挑戰的工作', 41: '在穩定環境中做有變化的工作' } },
  6: { text: '很會照顧人、有耐心、願意付出。', minus: '不負責任、挑剔、碎念，難拒絕別人的要求', jobs: '社工、護理、心理、看護、中小學教師、保母、服務業、美髮美容服飾等美的產業',
       combos: { 15: '會把分內工作做好', 24: '配合主管同事、為人付出的工作', 42: '在穩定環境中認真工作', 51: '在變動環境中任勞任怨', 33: '容易在工作中成為大師或身心靈老師，做對社會有意義的事，責任感極強' } },
  7: { text: '喜歡學習、愛問為什麼，但容易三分鐘熱度。', minus: '想太多、考慮太多', jobs: '專業工作：律師、醫師、會計師、大學教授、工程師、研究、專科護理師',
       combos: { 16: '在專業領域中以自己為主，和主管同事相處較難', 25: '在專業中會替人著想，適合與人相關的研究', 34: '很會講也很會問，適合創意研究', 43: '比較悶、重安全感，能專心研究', 52: '講求變化、懂變通，適合有挑戰性的研究', 61: '重服務、以人為主，適合家庭感情方面的研究' } },
  8: { text: '適合管理組織、與錢有關的工作，老闆型。', minus: '對權力和錢有恐懼', jobs: '老闆、管理者、生意人、銀行金融財務、證券、會計、諮詢顧問、創業',
       combos: { 17: '喜歡自己當老闆，較獨斷', 26: '會組織專業人才來管理，替人著想', 35: '創意管理，喜歡挑戰新興行業', 44: '喜歡在大公司穩定往上爬到主管', 53: '企圖心強，喜歡挑戰高薪或投資', 62: '責任制管理，以服務大眾為主', 71: '專業型管理' } },
  9: { text: '重理想、有大愛，能同理別人，適合宗教或藝術領域。', minus: '心理上付出太多、容易當爛好人', jobs: '保險、演藝、慈善、宗教、藝術創作、音樂、經紀人',
       combos: { 18: '自己創業又服務大眾，例如身心靈中心', 27: '與人有關的藝術、宗教或保險工作', 36: '創意型的藝術、音樂或演藝工作', 45: '在穩定環境中服務大眾', 54: '自由業，做好玩的事，企圖心不強', 63: '基金會、志工等服務大眾的工作', 72: '專業的服務大眾工作', 81: '藝術或宗教的管理工作' } }
};

// 成熟數字（約 36 歲開始展現，可視為土星）
let NUM_MATURITY = {
  1: '接受自己、更有自信與獨立，可能創業當老闆。',
  2: '更相信自己的感覺，喜歡和人群相處、做與人有關的工作；貴人與桃花變多，直覺敏銳、懂得合作。',
  3: '更會享受生命、開心過日子，愛說話、愛表達，靠口才和創意發揮。',
  4: '越來越有安全感，穩定務實，重視身體。',
  5: '更敢冒險、嘗試新事物，順著流走；可能到外地或國外發展、旅行，或走自由業。',
  6: '更重視心靈感受，願意不求回報地付出，有責任感、回歸家庭；適合美的產業、服務業或身心靈老師。',
  7: '走向靜心、單獨與智慧，專業性更強，可能獨自修行、自創修行方法。',
  8: '企圖心越來越強、更清楚自己要什麼，愛賺錢，可能創業或當主管老闆。',
  9: '更信任自己、學會放手，可能投入宗教藝術、志工或大眾修行。'
};
let NUM_WORK_STYLE = [
  { nums: [1, 8], text: '有企圖心，適合當主管或老闆' },
  { nums: [2, 4, 6, 9], text: '企圖心不強、配合度高，是很好的助手' },
  { nums: [4, 6], text: '最吃苦耐勞，待得最久' },
  { nums: [3, 5], text: '業務型，口才好' },
  { nums: [7], text: '走專業' },
  { nums: [5], text: '最常換工作，較不穩定' },
  { nums: [1, 4, 8], text: '越老越認真工作' }
];

// 業的圖表：數字出現 0 次 → 今生要學的主題
let NUM_KARMA_THEME = {
  1: '獨立、做自己', 2: '人際關係、接受自己', 3: '溝通、創造力', 4: '安全感、注意身體', 5: '冒險、面對恐懼',
  6: '負責任、無條件的付出', 7: '單獨、智慧', 8: '金錢、力量', 9: '放手、對自己慈悲'
};

// 業的圖表：各數字出現 1～9 次（8 另有賺錢與創業方式表）
let NUM_KARMA_COUNT = {
  1: ['獨立做自己', '透過別人的肯定做自己', '愛表現、愛講話地做自己', '有安全感地做自己', '越自由越能做自己', '透過家庭或感情肯定自己', '透過修行做自己', '透過找到自己的力量做自己', '透過服務大眾做自己'],
  2: ['自己肯定自己，自己決定和誰交朋友', '人緣好', '和人溝通順暢', '和人在一起就有安全感', '和人相處自在', '重視家族情感', '適合修行團體', '人際關係偏重金錢利益', '適合志工團體'],
  3: ['自成一格的表達方式', '會配合對方溝通', '在團體或小組中產生創造力', '保守型的溝通', '表達誇張', '表達偏向道德、傳統', '常用靈性的語言', '常用金錢商業的語言', '說話很佛系'],
  4: ['自己給自己安全感', '別人給的安全感', '群體給的安全感', '全方位的安全感', '因恐懼而沒安全感，只在安全範圍內自由', '家庭感情穩定就有安全感', '專心修行就有安全感', '有錢、有存款就有安全感', '服務大眾就有安全感'],
  5: ['獨自冒險；恐懼來自自己', '結伴冒險；因為人而產生恐懼', '喜歡三人以上一起冒險；恐懼來自別人', '在安全範圍內冒險；恐懼來自沒安全感', '超大的冒險，也有超大的恐懼', '和家人一起行動旅遊；恐懼來自家庭', '嘗試另類修行；修得不好就恐懼', '勇於玩金錢遊戲；損財就恐懼', '用另類方式服務大眾；不被需要就恐懼'],
  6: ['為自己付出、負責', '為別人付出、負責', '為團體付出、負責', '為安全感付出、負責', '不想負責', '為家人付出、負責', '為修行付出、負責', '為投資或金錢付出、負責', '為大眾付出、負責'],
  7: ['自己給自己空間，靠自己開啟智慧', '在人群中保留自己的空間，透過人群開啟智慧', '在自己的獨處空間裡產生創造力', '在安全的空間裡產生智慧', '另類修行（不固定或移動式）', '透過家庭或感情修行', '用自己的體悟自創修行', '透過金錢或現實修行', '透過服務大眾修行'],
  9: ['對自己慈悲，放下對自己的執著', '透過別人放下執著', '放下對團體的需要', '放下對安全感的執著', '放下恐懼', '放下對家庭或感情的執著', '放下頭腦的執著', '放下對金錢或現實的執著', '放下對服務大眾、被大眾需要的執著']
};
let NUM_KARMA_EIGHT = [
  { money: '容易漏財', biz: '不適合創業' },
  { money: '靠自己賺', biz: '獨資' },
  { money: '靠人賺錢，別人會給錢', biz: '兩人合夥' },
  { money: '靠口才，或創作、創意設計賺錢', biz: '三人合夥' },
  { money: '穩定財，例如公家機關', biz: '不適合創業' },
  { money: '自由業、業務、導遊、接案，收入較不穩定', biz: '個人工作室，不一定要創業' },
  { money: '教學、服務業', biz: '不適合創業' },
  { money: '靠專業賺錢', biz: '不適合創業' },
  { money: '投資，用錢滾錢', biz: '自己當老闆，或被公司請去當 CEO' },
  { money: '演藝、藝術、宗教服務', biz: '不適合創業' }
];

// 性情氣質（頭腦 1+8、情緒 2+3+6、身體 4+5、直覺 7+9 的出現次數）
let NUM_TEMPERAMENT = {
  mind: { label: '🧠 頭腦', sub: '1、8', rows: ['煩惱來得快去得快', '容易困在自己的想法裡', '想法容易受別人影響', '點子和想法很多', '容易卡住、不知變通（沒安全感）', '跳 tone，像活在另一個時空', '想法受家庭、道德或感情影響', '總在找答案、問為什麼', '常想著怎麼賺錢', '常想著怎麼拯救人類與世界'] },
  emotion: { label: '💗 情緒', sub: '2、3、6', rows: ['情緒穩定，不太起伏', '受自己的情緒影響', '受別人的情緒影響', '溝通不良時容易有情緒', '內在沒安全感時容易有情緒', '情緒起伏很大', '受家庭或感情影響', '找不到答案時有情緒', '失去控制、或為錢煩惱時有情緒', '被群眾誤解時有情緒'] },
  physical: { label: '🌿 身體', sub: '4、5', rows: ['身體大致無恙', '身體狀況多半是自己引起的', '容易被別人的負面能量影響', '溝通不良或憂鬱煩躁時影響身體', '沒安全感時影響身體', '莫名的恐懼擔心影響身體', '家庭責任或情傷影響身體', '想太多、沒有真正去學習時影響身體', '沒錢時影響身體', '覺得沒人需要自己時影響身體'] },
  intuitive: { label: '✨ 直覺', sub: '7、9', rows: ['靈光一現型', '自己就有管道和天線', '透過人產生靈感', '透過溝通、集思廣益產生靈感', '身體好、有安全感時才有靈感', '靈感來自四面八方', '感情家庭穩定時直覺最準', '透過修行、向師父學習開啟直覺', '在金錢運用上特別有直覺', '清楚自己的使命與界線時直覺最準'] }
};

// 合盤速配指數（從自己的靈魂驅策力配對對方）
let NUM_MATCH_RULES = [
  { field: 'soul', label: '靈魂驅策力', exact: 100, digit: 95, kind: '靈魂伴侶' },
  { field: 'life', label: '生命道路', exact: 85, digit: 80, kind: '學習伴侶' },
  { field: 'personality', label: '個性', exact: 75, digit: 70, kind: '互補伴侶' }
];

// =========================================================================
// 【🔢 生命靈數：計算（照「生命靈數.xlsx」work 工作表的公式）】
// 欄位對照：K=sum、L=life_path、N/O/P=循環數字、S/V/Y/AB=高峰、T/W/Z/AC=挑戰、
// AD=制約、AE=個人年、AF=key、AJ=個性、AL=靈魂驅策力、AN=表現數字、AO=成熟數字、
// AQ～AY=業的圖表 1～9 出現次數、AZ～BC=性情氣質（頭腦・情緒・身體・直覺）。
// Excel 的兩處限制在這裡已修正：①總和只有個位數時，Excel 的 LEFT+RIGHT 會把它加兩次；
// ②個人年固定用 2024（宇宙年 8），這裡改用當年度。
// =========================================================================

// =========================================================================
// 【🔢 生命靈數：英文版解讀資料（v3.9.0）】結構和中文版 NUM_* 完全相同
// =========================================================================
const NUM_EN = {
  LIFE_PATH: {
    1: { gift: 'A natural leader with pioneering drive who can work independently', lesson: 'Learn humility and respect for others', theme: 'Creation and confidence', plus: 'The most original pioneer', minus: 'Can become obsessive and fixated' },
    2: { gift: 'Good at teamwork and at noticing subtle differences', lesson: 'Become independent and patient, and grow compassion', theme: 'Cooperation and balance', plus: 'A natural mediator and diplomat', minus: 'Prone to co-dependence' },
    3: { gift: 'Creative, with a gift for speaking and expression', lesson: 'Stay grounded, listen to others, and say what you truly feel', theme: 'Expression and creativity', plus: 'An inspiring communicator', minus: 'Big mood swings, from high to low' },
    4: { gift: 'Capable and hard-working; good at building structures and systems', lesson: 'Build security from within, not from material things', theme: 'Stability and security', plus: 'The most reliable doer', minus: 'Insecure' },
    5: { gift: 'Loves adventure; a gift for promotion and sales', lesson: 'Find courage and use freedom to create a better life', theme: 'Freedom and adventure', plus: 'A daring explorer', minus: 'Easily trapped by fear' },
    6: { gift: 'Caring, with the ability to nurture and heal others', lesson: 'Love yourself first and look after your inner child', theme: 'Responsibility and acceptance', plus: 'A warm caretaker', minus: 'Perfectionist and critical' },
    7: { gift: 'Skilled at research and investigation, digging for the truth', lesson: 'Seek the truth and be willing to accept the facts', theme: 'Aloneness and wisdom', plus: 'A deep scholar', minus: 'Suspicious and overthinking' },
    8: { gift: 'Practical, highly organized, with a head for business', lesson: 'Be honest with yourself and with others', theme: 'Money and power', plus: 'A bold leader', minus: 'Negative and afraid of failure' },
    9: { gift: 'Rich imagination; enjoys serving and bringing joy to others', lesson: 'Come back from dreams to reality and use your talents to serve', theme: 'Integrity and compassion', plus: 'A big-hearted helper', minus: 'Can become over-zealous' }
  },
  AFFIRMATION: {
    1: 'I am my own person. I like who I am, and that gives me confidence.',
    2: 'Whatever happens in my life, I can respond gently, openly and without defenses, without pushing back or falling apart.',
    3: 'Expressing myself creatively brings me joy.',
    4: 'Things are as they need to be. I accept and experience what is.',
    5: 'I am full of life and rooted in my own energy; my life is an adventure, one moment after another.',
    6: 'Only by loving myself and taking responsibility for my true feelings can I love others unconditionally.',
    7: 'My life is a mystery to experience, not a problem to solve. When I allow myself not to know, I can truly feel the present.',
    8: 'I have the power to create what I truly want in this world.',
    9: 'I can trust in life, and I can let go.'
  },
  PAST_LIFE: {
    master22: { title: 'Master Teacher (22/4)', text: 'In a past life you became a teacher through real-world practice among people, growing inner wisdom. In this life you can again be a model others learn from.' },
    master11: { title: 'Master (11/2)', text: 'In a past life you helped others through intuition and inspiration. In this life your intuition is sharp, and you are suited to helping others in intuitive and spiritual ways.' },
    master33: { title: 'Master (33/6)', text: 'In a past life you found your true self through the heart and went on to serve others. In this life you tend to grow from loving your family to serving the wider world.' },
    seeker7: { title: 'Seeker (7)', text: 'You come with the qualities of a spiritual seeker and tend to find, or invent, your own way of practice.' },
    seeker9: { title: 'Seeker (9)', text: 'You come with the qualities of a spiritual seeker and tend to practise within a teacher’s lineage.' },
    ordinary: { title: 'Ordinary soul', text: 'You did not follow a particular spiritual path in your past life. In this life, simply walk your own Life Path well.' }
  },
  PAST_LIFE_NOTE: 'Seekers, Masters and Master Teachers usually come into the world to do something meaningful for humanity.',
  KARMIC: {
    13: 'In a past life there was much you could not say, as if trapped in your own body. In this life the body faces more trials, and it is often hard to express your true thoughts; life can feel laborious.',
    14: 'A past life full of fear, withdrawal and deep insecurity. In this life you worry easily, find it hard to sit still, and may hold two or more jobs at once.',
    16: 'A past life of hardship in love or family, with much brooding; it may have ended alone or in spiritual retreat. In this life relationships feel harder, even frightening, and love or family bring more trials.'
  },
  KARMIC_NOTE: 'Karmic debt numbers come from past lives and work in the subconscious; they have a chance to change after about age 36.',
  LATE_BLOOMER: 'Late bloomer: your luck comes in middle and later life. You mature slowly, and things get better with time.',
  CYCLE_TEXT: {
    2: 'Attracts romance and helpful people',
    6: 'A strong sense of family responsibility and an eye for beauty',
    7: 'Hidden qualities of a spiritual seeker',
    8: 'Attracts money (windfalls)',
    9: 'Hidden qualities of a spiritual seeker',
    '11/2': 'Hidden qualities of a Master',
    '22/4': 'Hidden qualities of a Master Teacher'
  },
  PINNACLE: {
    1: 'Being yourself; suited to starting a business or leading',
    2: 'Romance and helpful people; tends to marry early',
    3: 'Creative and willing to speak your mind',
    4: 'Stable, grounded and practical; values the body',
    5: 'Loves freedom and adventure; may live apart from loved ones or study and work far away or abroad; separation is more likely',
    6: 'A sense of moral responsibility; family-centred and loving; tends to marry early',
    7: 'Wants solitude, practice and learning; wisdom opens; suited to a profession; needs your own space',
    8: 'Loves earning; strong money luck; suited to business or leadership',
    9: 'Big-hearted love; suited to art, spiritual practice or volunteering'
  },
  CHALLENGE: {
    0: 'The luckiest combination: no major challenge or lesson in this period',
    1: 'You are your own worst enemy; lack of confidence',
    2: 'Relationship issues; people who work against you or unhealthy romances',
    3: 'Depression or restlessness, bottling things up; gossip and arguments; difficulty communicating',
    4: 'Minor health problems; insecurity, worry and nervousness',
    5: 'Unexplained fears and anxiety, panic; many small changes in life',
    6: 'Lessons in moral responsibility; many relationship problems and heavy family lessons; may not want to marry',
    7: 'Suspicious, critical and cynical; learning things only in short bursts',
    8: 'Money slips away; not suited to investing or starting a business'
  },
  CONDITIONING: {
    1: { topic: 'Self-esteem', pattern: 'Needs to prove you can do it, demands perfection, saves face, stubborn', heal: 'Accept yourself' },
    2: { topic: 'Dependence', pattern: 'Reads others’ moods, goes along with them, hopes to be loved', heal: 'Say what you want; be independent and unafraid of getting hurt' },
    3: { topic: 'Expression', pattern: 'Energy is spent on expression that isn’t true to yourself; a little rebellious, talkative, maybe the joker or maybe sulky; flamboyant clothes to get attention', heal: 'Express what you truly want' },
    4: { topic: 'Security', pattern: 'Gets sick easily, anxious, cautious, very self-protective; only a few close friends', heal: 'Exercise from an early age, come back to the body, learn to trust yourself' },
    5: { topic: 'Fear', pattern: 'Hides fear behind exaggeration; mischievous, restless, full of energy, unpredictable; suits international or alternative schools', heal: 'Plenty of activity to burn off energy, and a free environment' },
    6: { topic: 'Judgment', pattern: 'The good child who feels guilty when things go wrong; nags, resigns yourself, easily emotionally blackmailed by family or partners', heal: 'Listen to your heart, love yourself, take responsibility for yourself' },
    7: { topic: 'Needing to know', pattern: 'Clever, detail-oriented, likes being alone, a genius type who asks “why?”; afraid of seeming stupid; lives in your own world', heal: 'Experience life and let the mind be quiet' },
    8: { topic: 'Control', pattern: 'Wants success and fears failure; very controlling; only does what you can master; tells others what to do; loves money', heal: 'Don’t be afraid of failure' },
    9: { topic: 'Compassion for yourself', pattern: 'Self-sacrificing and artistic; understanding of others; likes being needed; eager to serve', heal: 'Listen to your own feelings' }
  },
  CONDITIONING_GROUP: {
    1: 'Children with 1 or 8 are noticed early and given responsibility in the first stage; 1 and 7 are very self-directed.',
    2: 'Children with 2, 4, 6 or 9 are easier to raise, though a 2 depends on mood.',
    3: 'Children with 3, 5 or 7 are harder to raise.',
    4: 'Children with 2, 4, 6 or 9 are easier to raise; 4 and 6 are the least likely to change jobs as adults.',
    5: 'Children with 3, 5 or 7 are harder to raise.',
    6: 'Children with 2, 4, 6 or 9 are easier to raise; 4 and 6 are the least likely to change jobs as adults.',
    7: 'Children with 3, 5 or 7 are harder to raise; 1 and 7 are very self-directed.',
    8: 'Children with 1 or 8 are noticed early and given responsibility in the first stage.',
    9: 'Children with 2, 4, 6 or 9 are easier to raise.'
  },
  PERSONAL_YEAR: {
    1: { topic: 'New beginnings, planting seeds', plain: 'Possibly a new job or a new romance; you want time and space of your own; the lesson is independence.', learn: 'Head in a new direction and become your own person; also about your relationship with your father or with men.' },
    2: { topic: 'Going with the flow; feelings and needs', plain: 'Romance is strong; easy to fall in love, meet “the one” or think about marriage; both helpful people and difficult people appear; the lesson is relationships.', learn: 'Patiently follow the flow of life; also about your connection with your mother or with women.' },
    3: { topic: 'Expanding and enjoying yourself', plain: 'Strong career luck and motivation, easy to express your ideas; arguments and gossip are also more likely; the lesson is work and cooperation.', learn: 'Bring creativity to your work, show yourself, try a new image.' },
    4: { topic: 'Facing reality; security', plain: 'A weaker year: look after your health, exercise and rest; the lesson is health.', learn: 'Come back to reality and to the body, and accept what happens as it is.' },
    5: { topic: 'Freedom, spontaneity, facing fear', plain: 'Life may change a lot, such as a new job or a new relationship; good for travel; the lesson is adventure and change.', learn: 'Dare to take risks, embrace change and have the courage to step out of fear.' },
    6: { topic: 'Love and responsibility', plain: 'Romance is strong; thoughts of marriage or pregnancy; responsibility for family and love, or a year when a relationship ends and starts anew; the lesson is family and responsibility.', learn: 'Come back to the heart and love yourself first; relationships may form or break.' },
    7: { topic: 'Going within, meditation, solitude', plain: 'You enjoy being alone; good for learning new skills; prone to overthinking; a weaker year; the lesson is solitude and meditation.', learn: 'Explore your inner self and search for who you are; a time to rest or study.' },
    8: { topic: 'Money and power', plain: 'Strong money luck and chances of promotion; good for starting a business; but money may rise and fall sharply; the lesson is money.', learn: 'High energy, good for earning, investing or buying property; learn to let go of control and reclaim your power.' },
    9: { topic: 'Completion and letting go', plain: 'Old things end and new ones begin; people and things from the past may return to test you, and life can feel chaotic; if you worked hard in the previous eight years, this is harvest time.', learn: 'Trust and let go; a good time to declutter; people and things you haven’t seen for a long time reappear.' }
  },
  PERSONAL_YEAR_TAGS: [
    { nums: [1, 3, 5, 8], text: 'Good for starting a business or changing jobs' },
    { nums: [3, 8], text: 'Chances of promotion, a new role or a raise' },
    { nums: [3, 7, 8], text: 'Good for exams (7 is best)' },
    { nums: [2, 6], text: 'Strong romance; meeting “the one”' },
    { nums: [2, 4, 6, 7], text: 'Not a good time to change jobs' },
    { nums: [4, 7, 9], text: 'A weaker year (4 is weakest)' }
  ],
  KEY: {
    1: 'Come back to yourself: be yourself, believe in yourself and use your independence.',
    2: 'Learn through people: connect with others, don’t live only in your own world, and accept where you are.',
    3: 'Learn to express yourself and show it through communication; enjoy life and be creative doing what you love.',
    4: 'Work practically through the body; connect more with your body and with nature.',
    5: 'Be brave and try new things; take on challenges; the more you move, the smoother it goes. Go with the flow.',
    6: 'In love, learn to love yourself first so giving and receiving stay in balance; take responsibility for yourself and practise unconditional love.',
    7: 'Meditate more, give yourself space to be alone, cultivate your inner life and learn new skills.',
    8: 'Don’t over-control; trust that you can achieve what you want. What you want can be yours.',
    9: 'Trust everything that happens, learn to let go, and live with compassion and big-hearted love.'
  },
  PERSONALITY: {
    1: { type: 'The strong, independent type', text: 'Independent and true to yourself, a planner, original and a perfectionist; proud, stubborn, demanding of yourself and others, and dislikes being told what to do. Don’t try to change a 1.',
         combos: { 10: 'A late bloomer, stubborn like a child', 19: 'Strong-willed but kind at heart', 28: 'Strong-willed, cares what others think, controlling inside', 37: 'Quirky and creative, wise inside, sharp-tongued' } },
    2: { type: 'The gentle, accommodating type', text: 'Likes to go along with others and keep the peace; may listen to others so much you lose yourself; indecisive, dependent, often absent-minded, without strong opinions.',
         combos: { 20: 'A late bloomer: fewer opinions, dependent, very concerned with what others think', 11: 'The master type: strongly intuitive and well liked; sometimes independent, sometimes dependent; whether you go along depends on your mood' } },
    3: { type: 'The sometimes cheerful, sometimes sulky original', text: 'Talented and idealistic; likes to dress differently and catch the eye; talkative, loves to perform and wants a happy life; sometimes exaggerates or says what you don’t mean, and sometimes shuts yourself away.',
         combos: { 30: 'A late bloomer: the most rebellious, very creative, talkative yet secretly passionate', 12: 'Opinionated but cares about others inside; expressive; occasionally moody or rebellious', 21: 'Cares what others think; expressive and a little rebellious; prone to depression or mood swings' } },
    4: { type: 'The conservative, practical type', text: 'Orderly, regular, careful and practical, values procedures; can get stuck in your own box; insecure, worried about getting things wrong, nervous.',
         combos: { 40: 'A late bloomer: very practical, insecure, easily nervous', 13: 'A heavier personality; often can’t say what you mean; tends to think negatively', 22: 'Has the quality of a Master Teacher: learns through people, wise, a role model for others', 31: 'Practical and creative, reliable, willing to speak up but prone to anxiety' } },
    5: { type: 'The adventurous, free type', text: 'Very curious, hates being tied down, wants a rich and colourful life; enjoys sensual pleasures, can mix with all kinds of people, and actually does what comes to mind.',
         combos: { 50: 'A late bloomer: follows feelings, doesn’t care what others think, adventurous but restless', 14: 'Often has unexplained fears; insecure inside; tends to withdraw', 23: 'Easily carried away and influenced by others; lively, outgoing, adapts to the crowd', 32: 'Does as you please and loves adventure, though small fears remain', 41: 'Takes risks within safe limits; worries easily and tends to think negatively' } },
    6: { type: 'The good-partner type', text: 'A good person who cares about right and wrong and loves to look after others; family-oriented and responsible, wants to settle down, loves beautiful things; nags the people you’re close to.',
         combos: { 60: 'A late bloomer: very responsible, devoted to family, faithful, strong moral sense', 15: 'Takes on family responsibilities, strong moral judgment, faithful', 24: 'Cares what family and partner think, willing to give, longs to be loved', 33: 'Has the quality of a Master: expresses yourself through the heart and grows from family love to love for the world', 42: 'Insecure about family and love; shaped by tradition; afraid to change', 51: 'Gives to family when in the mood; often surprises family or partner' } },
    7: { type: 'The clever thinker', text: 'A head type: organized, clever, enjoys meditation, not very social; loves learning but often only in short bursts; loves to argue and ask “why?”, the hardest type to pin down.',
         combos: { 70: 'A late bloomer: always asking why; loves learning but loses interest quickly', 16: 'Love life tends to be rocky; prone to negative thoughts or words', 25: 'Cares what others think; clever and quick; argues your case in a fight', 34: 'Imaginative ideas, creative, full of ideas', 43: 'Conservative ideas; keeps things inside; doesn’t like to discuss', 52: 'Changes your mind and words often; thinks a lot, does little', 61: 'Values family and love; blames others when they go badly' } },
    8: { type: 'The boss / controller', text: 'An organizer and manager, a business person who only does what you can handle; likes control, and loves brands and spending.',
         combos: { 80: 'A late bloomer: wants to earn and loves to spend; afraid of failure', 17: 'Capable, strong organizer, earns by yourself, very controlling', 26: 'Considerate; easily makes money together with others', 35: 'Earns through speech, creativity or investment; full of ideas; likes starting businesses', 44: 'Conservative about money; works in familiar fields', 53: 'Likes overseas or diverse investments; bold; may start an unusual business', 62: 'May run a family business; generous to family; prefers to hire people you know', 71: 'Earns through expertise; researches before investing' } },
    9: { type: 'The attractive, artistic type', text: 'Big-hearted, led by feelings, not focused on money, easy to get along with; like a spiritual figure or an artist; sometimes too nice for your own good.',
         combos: { 90: 'A late bloomer: very compassionate and loving, sometimes dramatic', 18: 'Opinionated and controlling, yet loving toward people', 27: 'Cares what others think and judges inwardly, yet still gives', 36: 'A creative artist or spiritual type who likes to perform', 45: 'Gives within a safe, familiar environment', 54: 'Gives when you feel like it', 63: 'Gives selflessly to family or partner', 72: 'Gives wholeheartedly in a spiritual community, expecting nothing back', 81: 'May earn through spirituality or art, or become a leader; likes to be admired' } }
  },
  SOUL: {
    1: { text: 'Wants to be the master of your own life and stand on your own; drawn to strong, independent types.', minus: 'Trying too hard to prove yourself', combos: {} },
    2: { text: 'Inside you are a harmonizer and peacemaker; you like gentle people.', minus: 'Going along with others, losing yourself, depending on others',
         combos: { 11: 'Your inner soul has a Master’s quality; you like intuitive, wise partners' } },
    3: { text: 'Wants someone to laugh and cry with; drawn to talented, rebellious or secretly passionate people. The soul itself is a little hard to pin down and can be fickle in love.', minus: 'Fantasy and daydreaming', combos: {} },
    4: { text: 'Wants to learn to be present; the soul needs security; you like practical partners.', minus: 'Insecurity',
         combos: { 13: 'Tends to choose difficult partners as a kind of practice', 22: 'Likes mature, wise partners' } },
    5: { text: 'Longs for inner freedom; likes lively, outgoing people; long-distance or international romances are common; relationships aren’t clingy, and too much control makes you leave; a deep fear of being trapped.', minus: 'Fear',
         combos: { 14: 'Easily insecure with partners; afraid of love' } },
    6: { text: 'The heart easily feels empty and needs to come home to itself; wants to love and be cared for, and gives with expectations; drawn to good-parent types; the lesson is unconditional love.', minus: 'Nagging, inner criticism',
         combos: { 15: 'Afraid of losing a partner, so gives with expectations', 33: 'Full of love inside and shows it; looks for wise, caring partners' } },
    7: { text: 'Longs deeply to be understood and keeps asking what you came into this life for; feels loved only when understood; likes professional, clever, rational and wise people.', minus: 'Overthinking',
         combos: { 16: 'Past-life suffering in love or family; hurting inside but not showing it; may meet difficult partners or become the tragic lead in love' } },
    8: { text: 'Wants inner power and strong control; drawn to powerful or wealthy people.', minus: 'Falling into control',
         combos: { 44: 'A conservative controller', 17: 'Strong self-control' } },
    9: { text: 'Big-hearted and soft, with open relationships; likes artistic, attractive and accepting people.', minus: 'Too nice to others; can’t say no',
         combos: { 18: 'Likes partners who are capable, well-off and good-looking' } }
  },
  EXPRESSION: {
    1: { text: 'Works independently, dislikes taking orders, looks for new ways, a perfectionist with original ideas.', minus: 'Over-confident, overly perfectionist', jobs: 'Inventions and patents, creative or project manager, team leader, business owner', combos: {} },
    2: { text: 'Good at coordinating and cooperating; a great partner with many helpful people around.', minus: 'Relies on others’ ideas, lacks opinions, less efficient; easily swayed, so not suited to consulting', jobs: 'People-centred roles: secretary, reception, assistant, customer service, diplomacy or peace work',
         combos: { 11: 'Suited to intuitive or mind-body-spirit work' } },
    3: { text: 'Creative, expressive and quick, good with languages; suited to work that uses your voice.', minus: 'Superficial, shallow talk', jobs: 'Design, PR, hosting, translation and interpreting, sales, marketing, journalism and editing, consulting and teaching, content creation',
         combos: { 12: 'A great talker who can get carried away', 21: 'Adapts what you say to the audience; cares what others think' } },
    4: { text: 'Orderly, good at building systems, likes stability, hard-working; prefers jobs with less contact with people.', minus: 'Insecure, inflexible, stubborn, lazy', jobs: 'Farming and gardening, massage, civil service, administration, warehouse and quality control, crafts',
         combos: { 13: 'Hard work, yet the harder it is the more driven you are', 31: 'Works earnestly and is more willing to speak up', 22: 'May become a master in your field; also suited to spiritual practice' } },
    5: { text: 'Varied, challenging and changeable work; may hold several jobs or change jobs often; suited to working away from home or abroad.', minus: 'Spreading yourself across too many fields', jobs: 'Flight attendant, travel and tour guiding, transport, field sales, freelancing, dance, yoga or fitness teaching, international companies',
         combos: { 14: 'Likes challenging, difficult work; the harder the better', 23: 'Likes challenging work that involves people', 32: 'Likes creative and challenging work', 41: 'Likes variety within a stable environment' } },
    6: { text: 'Caring, patient and willing to give.', minus: 'Irresponsible, picky, nagging, finds it hard to say no', jobs: 'Social work, nursing, psychology, caregiving, school teaching, childcare, service industries, beauty and fashion',
         combos: { 15: 'Does your own part well', 24: 'Work that supports a boss or colleagues and gives to others', 42: 'Works diligently in a stable environment', 51: 'Works tirelessly in a changing environment', 33: 'May become a master or spiritual teacher at work, doing meaningful work with a strong sense of responsibility' } },
    7: { text: 'Loves learning and asking why, but often loses interest quickly.', minus: 'Overthinking and over-analysing', jobs: 'Professional work: law, medicine, accounting, university teaching, engineering, research, specialist nursing',
         combos: { 16: 'Self-directed in your profession; may find it hard to get along with bosses and colleagues', 25: 'Considerate in your profession; suited to research involving people', 34: 'Talks and questions well; suited to creative research', 43: 'Quiet and security-minded; able to focus deeply on research', 52: 'Values change and flexibility; suited to challenging research', 61: 'Service- and people-oriented; suited to research on family and relationships' } },
    8: { text: 'Suited to management, organizations and work involving money; the boss type.', minus: 'Fear around power and money', jobs: 'Business owner, manager, entrepreneur, banking and finance, securities, accounting, consulting',
         combos: { 17: 'Likes being your own boss; can be autocratic', 26: 'Organizes skilled people and is considerate', 35: 'Creative management; likes new industries', 44: 'Likes climbing steadily to management in a large company', 53: 'Ambitious; likes high pay or investment challenges', 62: 'Responsible management focused on serving the public', 71: 'Expert-led management' } },
    9: { text: 'Idealistic and big-hearted, able to empathize; suited to spiritual or artistic fields.', minus: 'Gives too much emotionally; too nice for your own good', jobs: 'Insurance, performing arts, charity, spiritual work, art, music, talent management',
         combos: { 18: 'Starts your own business that serves the public, such as a wellness centre', 27: 'Art, spiritual or insurance work involving people', 36: 'Creative art, music or entertainment work', 45: 'Serves the public in a stable environment', 54: 'Freelance, doing what is fun, not very ambitious', 63: 'Public-service work such as foundations or volunteering', 72: 'Professional public-service work', 81: 'Management in the arts or spiritual organizations' } }
  },
  MATURITY: {
    1: 'Accept yourself; grow more confident and independent; may start your own business.',
    2: 'Trust your feelings more; enjoy being with people and doing people-centred work; more helpful people and romance; sharp intuition and good teamwork.',
    3: 'Enjoy life more and live happily; love to talk and express yourself; succeed through words and creativity.',
    4: 'Feel more and more secure; stable and practical; value your body.',
    5: 'Dare to take more risks and try new things, going with the flow; may move away or abroad, travel, or go freelance.',
    6: 'Value inner feelings more; give without expecting return; responsible and family-oriented; suited to beauty, service work or teaching mind-body-spirit.',
    7: 'Move toward meditation, solitude and wisdom; more expertise; may practise alone and develop your own path.',
    8: 'Grow more ambitious and clearer about what you want; love earning; may start a business or lead.',
    9: 'Trust yourself more and learn to let go; may turn to spirituality, the arts, volunteering or practice with others.'
  },
  WORK_STYLE: [
    { nums: [1, 8], text: 'Ambitious; suited to leading or owning a business' },
    { nums: [2, 4, 6, 9], text: 'Not very ambitious, highly cooperative; excellent assistants' },
    { nums: [4, 6], text: 'The most hard-working and loyal' },
    { nums: [3, 5], text: 'The sales type, good with words' },
    { nums: [7], text: 'Professional and specialist' },
    { nums: [5], text: 'Changes jobs most often; less stable' },
    { nums: [1, 4, 8], text: 'Work harder as they get older' }
  ],
  KARMA_THEME: {
    1: 'independence, being yourself', 2: 'relationships, accepting yourself', 3: 'communication, creativity', 4: 'security, caring for the body', 5: 'adventure, facing fear',
    6: 'responsibility, unconditional giving', 7: 'solitude, wisdom', 8: 'money, power', 9: 'letting go, compassion for yourself'
  },
  KARMA_COUNT: {
    1: ['Being independent and yourself', 'Being yourself through others’ recognition', 'Being yourself by performing and talking', 'Being yourself with security', 'The freer you are, the more yourself you are', 'Finding yourself through family or love', 'Being yourself through spiritual practice', 'Being yourself by finding your own power', 'Being yourself by serving the public'],
    2: ['You affirm yourself and choose your own friends', 'Well liked', 'Communicates well with people', 'Feels secure with people', 'At ease with people', 'Values family bonds', 'Suited to spiritual communities', 'Relationships lean toward money and benefit', 'Suited to volunteer groups'],
    3: ['A unique way of expressing yourself', 'Adapts your communication to others', 'Creative in groups or teams', 'Conservative communication', 'Dramatic expression', 'Expression leans moral and traditional', 'Often uses spiritual language', 'Often uses money and business language', 'Speaks in a laid-back, “whatever happens” way'],
    4: ['You give yourself security', 'Security given by others', 'Security from groups', 'All-round security', 'Insecure because of fear; free only within safe limits', 'Secure when family and love are stable', 'Secure when focused on spiritual practice', 'Secure with money and savings', 'Secure when serving the public'],
    5: ['Adventures alone; fear comes from yourself', 'Adventures with company; fear arises because of people', 'Likes adventures with three or more people; fear comes from others', 'Adventures within safe limits; fear comes from insecurity', 'Huge adventures and huge fears', 'Travels and acts with family; fear comes from family', 'Tries unusual spiritual paths; afraid of practising badly', 'Dares to play money games; afraid of losses', 'Serves the public in unusual ways; afraid of not being needed'],
    6: ['Gives to and takes responsibility for yourself', 'Gives to and takes responsibility for others', 'Gives to and takes responsibility for groups', 'Gives and takes responsibility for security', 'Doesn’t want responsibility', 'Gives to and takes responsibility for family', 'Gives to and takes responsibility for spiritual practice', 'Gives to and takes responsibility for investments or money', 'Gives to and takes responsibility for the public'],
    7: ['Gives yourself space; opens wisdom by yourself', 'Keeps your own space among people; opens wisdom through others', 'Creative in your own private space', 'Wise within a safe space', 'Unusual practice (not fixed or on the move)', 'Practice through family or love', 'Creates your own practice from personal insight', 'Practice through money and everyday reality', 'Practice through serving the public'],
    9: ['Compassion for yourself; letting go of attachment to yourself', 'Letting go of attachment through others', 'Letting go of needing groups', 'Letting go of attachment to security', 'Letting go of fear', 'Letting go of attachment to family or love', 'Letting go of the mind’s attachments', 'Letting go of attachment to money or material reality', 'Letting go of attachment to serving or being needed by the public']
  },
  KARMA_EIGHT: [
    { money: 'Money slips away easily', biz: 'Not suited to starting a business' },
    { money: 'Earns by yourself', biz: 'Sole proprietor' },
    { money: 'Earns through people; others give you money', biz: 'Two-person partnership' },
    { money: 'Earns through speech, creative work or design', biz: 'Three-person partnership' },
    { money: 'Steady income, e.g. government work', biz: 'Not suited to starting a business' },
    { money: 'Freelance, sales, tour guiding or project work; income less stable', biz: 'A personal studio; no need for a company' },
    { money: 'Teaching or service work', biz: 'Not suited to starting a business' },
    { money: 'Earns through expertise', biz: 'Not suited to starting a business' },
    { money: 'Investing; money makes money', biz: 'Your own boss, or hired as a CEO' },
    { money: 'Performing arts, art or spiritual service', biz: 'Not suited to starting a business' }
  ],
  TEMPERAMENT: {
    mind: { label: '🧠 Mind', sub: '1, 8', rows: ['Worries come and go quickly', 'Easily stuck in your own thoughts', 'Thoughts easily influenced by others', 'Full of ideas', 'Easily stuck and inflexible (insecure)', 'Unpredictable, as if in another world', 'Thoughts shaped by family, morals or love', 'Always searching for answers and asking why', 'Often thinking about how to make money', 'Often thinking about how to save humanity and the world'] },
    emotion: { label: '💗 Emotion', sub: '2, 3, 6', rows: ['Emotionally steady', 'Affected by your own emotions', 'Affected by others’ emotions', 'Emotional when communication breaks down', 'Emotional when insecure inside', 'Big emotional ups and downs', 'Affected by family or love', 'Emotional when you can’t find answers', 'Emotional when losing control or worried about money', 'Emotional when misunderstood by the public'] },
    physical: { label: '🌿 Physical', sub: '4, 5', rows: ['Generally healthy', 'Physical issues mostly self-caused', 'Easily affected by others’ negative energy', 'Affected by poor communication, low mood or restlessness', 'Affected by insecurity', 'Affected by unexplained fear and worry', 'Affected by family duties or heartbreak', 'Affected by overthinking without real learning', 'Affected by lack of money', 'Affected by feeling no one needs you'] },
    intuitive: { label: '✨ Intuitive', sub: '7, 9', rows: ['Flashes of inspiration', 'Has your own channel and antenna', 'Inspired through people', 'Inspired through communication and brainstorming', 'Inspired only when healthy and secure', 'Inspiration from every direction', 'Most intuitive when love and family are stable', 'Intuition opens through spiritual practice and learning from a teacher', 'Especially intuitive with money', 'Most intuitive when clear about your mission and boundaries'] }
  },
  MATCH_RULES: [
    { field: 'soul', label: 'Soul Urge', exact: 100, digit: 95, kind: 'Soulmate' },
    { field: 'life', label: 'Life Path', exact: 85, digit: 80, kind: 'Learning partner' },
    { field: 'personality', label: 'Personality', exact: 75, digit: 70, kind: 'Complementary partner' }
  ]
};

// 切換語言時，把 NUM_* 換成對應語言（中文原版先備份）
const NUM_ZH = {};
function numApplyLang() {
  const src = LANG === 'en' ? NUM_EN : NUM_ZH;
  Object.keys(NUM_EN).forEach(k => {
    if (!(k in NUM_ZH)) NUM_ZH[k] = eval('NUM_' + k);
  });
  Object.keys(NUM_EN).forEach(k => {
    const v = src[k];
    eval('NUM_' + k + ' = v');
  });
}
numApplyLang();

const NUM_LETTER_VALUE = { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i: 9, j: 1, k: 2, l: 3, m: 4, n: 5, o: 6, p: 7, q: 8, r: 9, s: 1, t: 2, u: 3, v: 4, w: 5, x: 6, y: 7, z: 8 };
const NUM_VOWELS = 'aeiou';

function numDigitSum(n) {
  return String(Math.abs(Math.trunc(n))).split('').reduce((a, b) => a + Number(b), 0);
}

// 化成個位數（0 維持 0，挑戰數字會用到）
function numRoot(n) {
  n = Math.abs(Math.trunc(n));
  return n === 0 ? 0 : 1 + ((n - 1) % 9);
}

// 複合數字：兩位數相加為 11 時記成 11（例如 29、38 → 11/2）
function numCompound(n) {
  let c = Math.abs(Math.trunc(n));
  while (c > 99) c = numDigitSum(c);
  if (c >= 10 && numDigitSum(c) === 11) c = 11;
  return c;
}

// 顯示成「34/7」「11/2」「22/4」；個位數就只顯示個位數
function numLabel(n) {
  const c = numCompound(n);
  return c < 10 ? String(c) : `${c}/${numRoot(c)}`;
}

// 宇宙年：西元年各位數相加再化成個位數（2024 → 8、2026 → 1）
function numUniversalYear(year) {
  return numRoot(numDigitSum(year));
}

function numParseName(raw) {
  return String(raw || '').toLowerCase().replace(/[^a-z]/g, '');
}

// 個人年的實際區間（講義：起始月份 = 10 − 個人年；個人年 9 走 20 個月，其餘走 11 個月）
function numPersonalYearPeriod(year, py) {
  const startIdx = year * 12 + (10 - py) - 1;
  const endIdx = startIdx + (py === 9 ? 19 : 10);
  const fmt = idx => `${Math.floor(idx / 12)}/${String((idx % 12) + 1).padStart(2, '0')}`;
  return { start: fmt(startIdx), end: fmt(endIdx), startIdx, endIdx };
}

function computeNumerology(dateStr, nameRaw, refDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!m) return null;
  const [yStr, mmStr, ddStr] = [m[1], m[2], m[3]];
  const digits = (mmStr + ddStr + yStr).split('').map(Number);
  const today = refDate instanceof Date ? refDate : new Date();

  // 生命道路（K、L、M）
  const sum = digits.reduce((a, b) => a + b, 0);
  const lifePath = numRoot(sum);
  const lifePathCompound = numCompound(sum);

  // 循環數字（N、O、P）
  const cycleMonthRaw = digits[0] + digits[1];
  const cycleDayRaw = digits[2] + digits[3];
  const cycleYearRaw = digits[4] + digits[5] + digits[6] + digits[7];
  const cycM = numRoot(cycleMonthRaw);
  const cycD = numRoot(cycleDayRaw);
  const cycY = numRoot(cycleYearRaw);
  // 講義：循環數字出現 11/2、22/4 有潛在大師／師父品質（Excel 沒有這一欄，額外標示）
  const hiddenMaster = (vals) => {
    for (const v of vals) {
      if (v === 22) return '22/4';
      if (v === 11 || (v >= 10 && numDigitSum(v) === 11)) return '11/2';
    }
    return '';
  };
  const cycles = [
    { key: 'month', label: L('月', 'Month'), value: cycM, raw: cycleMonthRaw, master: hiddenMaster([Number(mmStr), cycleMonthRaw]) },
    { key: 'day', label: L('日', 'Day'), value: cycD, raw: cycleDayRaw, master: hiddenMaster([Number(ddStr), cycleDayRaw]) },
    { key: 'year', label: L('年', 'Year'), value: cycY, raw: cycleYearRaw, master: hiddenMaster([cycleYearRaw]) }
  ];

  // 高峰數字（S、V、Y、AB）與挑戰數字（T、W、Z、AC）
  const p1 = numRoot(cycM + cycD);
  const p2 = numRoot(cycD + cycY);
  const p3 = numRoot(p1 + p2);
  const p4 = numRoot(cycM + cycY);
  const c1 = Math.abs(cycM - cycD);
  const c2 = Math.abs(cycD - cycY);
  const c3 = Math.abs(c1 - c2);
  const c4 = Math.abs(cycM - cycY);

  // 生命四階段（R、U、X、AA）：第一階段到 36 − 生命道路歲，之後每 9 年一段
  const birthYear = Number(yStr);
  let age = today.getFullYear() - birthYear;
  const beforeBirthday = (today.getMonth() + 1) * 100 + today.getDate() < Number(mmStr) * 100 + Number(ddStr);
  if (beforeBirthday) age -= 1;
  const stages = [
    { no: 1, from: 0, to: 36 - lifePath, pinnacle: p1, challenge: c1, pFormula: L('月＋日', 'M+D'), cFormula: L('|月−日|', '|M−D|') },
    { no: 2, from: 37 - lifePath, to: 45 - lifePath, pinnacle: p2, challenge: c2, pFormula: L('日＋年', 'D+Y'), cFormula: L('|日−年|', '|D−Y|') },
    { no: 3, from: 46 - lifePath, to: 54 - lifePath, pinnacle: p3, challenge: c3, pFormula: L('第一＋第二高峰', '1st+2nd pinnacle'), cFormula: L('|第一−第二挑戰|', '|1st−2nd challenge|') },
    { no: 4, from: 55 - lifePath, to: null, pinnacle: p4, challenge: c4, pFormula: L('月＋年', 'M+Y'), cFormula: L('|月−年|', '|M−Y|') }
  ];
  stages.forEach(s => {
    s.current = age >= s.from && (s.to === null || age <= s.to);
    s.calYearFrom = birthYear + s.from;
    s.calYearTo = s.to === null ? null : birthYear + s.to;
  });

  // 制約數字（AD）＝月＋日化簡（＝第一高峰）
  const conditioning = numRoot(cycM + cycD);

  // 個人年（AE）＝宇宙年＋月＋日化簡；鑰匙 Key（AF）＝制約＋個人年化簡
  const personalYearFor = (yr) => {
    const universal = numUniversalYear(yr);
    const py = numRoot(universal + cycM + cycD);
    const key = numRoot(conditioning + py);
    return { year: yr, universal, py, key, period: numPersonalYearPeriod(yr, py) };
  };
  const thisYear = today.getFullYear();
  const pyThis = personalYearFor(thisYear);
  const pyPrev = personalYearFor(thisYear - 1);
  const pyNext = personalYearFor(thisYear + 1);
  const nowIdx = thisYear * 12 + today.getMonth();
  const pyCurrent = nowIdx >= pyThis.period.startIdx ? pyThis : pyPrev;

  const result = {
    dateStr, digits, sum, age,
    lifePath, lifePathCompound, lifePathLabel: numLabel(sum),
    cycles, stages, conditioning,
    personalYear: { thisYear: pyThis, prevYear: pyPrev, nextYear: pyNext, current: pyCurrent },
    name: null
  };

  // 名字的部分（AH～BC）
  const letters = numParseName(nameRaw);
  if (letters) {
    let consonantSum = 0, vowelSum = 0;
    const counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const letterValues = [];
    for (const ch of letters) {
      const v = NUM_LETTER_VALUE[ch];
      letterValues.push(v);
      counts[v] += 1;
      if (NUM_VOWELS.includes(ch)) vowelSum += v; else consonantSum += v;
    }
    const personality = numCompound(consonantSum);
    const soul = numCompound(vowelSum);
    // 表現數字：個性＋靈魂驅策力（用 11/2 這類複合數字相加），兩位數相加 > 9 時再加一次
    let expRaw = personality + soul;
    let expCompound = expRaw;
    while (expCompound > 99) expCompound = numDigitSum(expCompound);
    if (expCompound >= 10 && numDigitSum(expCompound) > 9) expCompound = numDigitSum(expCompound);
    const expression = numRoot(expRaw);
    const maturity = numRoot(expression + lifePath);
    result.name = {
      raw: String(nameRaw || '').trim(),
      letters, letterValues,
      consonantSum, vowelSum,
      personality: numRoot(personality), personalityCompound: personality, personalityLabel: numLabel(personality),
      soul: numRoot(soul), soulCompound: soul, soulLabel: numLabel(soul),
      expressionRaw: expRaw, expression, expressionCompound: expCompound, expressionLabel: numLabel(expCompound),
      maturity,
      counts,
      missing: [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(n => counts[n] === 0),
      temperament: {
        mind: counts[1] + counts[8],
        emotion: counts[2] + counts[3] + counts[6],
        physical: counts[4] + counts[5],
        intuitive: counts[7] + counts[9]
      }
    };
  }
  return result;
}

// =========================================================================
// 【🔢 生命靈數：畫面】解盤順序照講義：
// A 生命道路 → B 個性 → C 靈魂驅策力 → D 制約（從小）→ E 今年流年＋Key
// → F 生命四階段 → G 表現數字（工作）→ H 成熟數字（36 歲後）→ I 業的圖表 → J 性情氣質
// =========================================================================
let lastNumResult = null;
let numLangRerendering = false;

function renderNumChartOptions() {
  const sel = document.getElementById('numChartSelect');
  if (!sel) return;
  const prev = sel.value;
  const people = numPeopleList();
  sel.innerHTML = `<option value="">${L('— 不帶入，手動輸入 —', '— Enter manually —')}</option>` +
    `<optgroup label="${L('🪐 星盤檔案', '🪐 Saved charts')}">` +
    savedCharts.map((c, idx) =>
      `<option value="${idx}">${esc(c.profile_name)}（${esc(String(c.birth_date || '').slice(0, 10))}${numChartEnName(c) ? '・' + esc(numChartEnName(c)) : ''}）</option>`
    ).join('') + `</optgroup>` +
    (people.length ? `<optgroup label="${L('📇 算過的人', '📇 People you’ve calculated')}">` +
      people.map((pp, i) => `<option value="p:${i}">${esc(pp.name)}（${esc(pp.date)}）</option>`).join('') + `</optgroup>` : '');
  if (prev && savedCharts[parseInt(prev, 10)]) sel.value = prev;
}

// 英文名字存在星盤檔案的 chart_data.en_name（不用改資料表欄位）
function numNormalizeEnName(raw) {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

function numChartEnName(chart) {
  return (chart && chart.chart_data && chart.chart_data.en_name) || '';
}

// =========================================================================
// 【v3.11.1 生命靈數「算過的人」】
// 手動輸入生日＋英文名字計算時自動記下（不需要建星盤），下次從選單一鍵帶入。
// 存在這支裝置（localStorage），開了日誌加密同步就跟著加密同步到其他裝置；版主看不到。
// 格式：{ "<生日>|<英文名>": { date, name, used_at } }
// =========================================================================
const NUM_PEOPLE_KEY = 'star_num_people_v1';
const NUM_PEOPLE_MAX = 300;
function readNumPeople() {
  try { const v = JSON.parse(localStorage.getItem(NUM_PEOPLE_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; }
}
function writeNumPeople(obj) {
  // 太多時只留最近用過的
  const keys = Object.keys(obj).sort((a, b) => String(obj[b].used_at || '').localeCompare(String(obj[a].used_at || '')));
  keys.slice(NUM_PEOPLE_MAX).forEach(k => delete obj[k]);
  try { localStorage.setItem(NUM_PEOPLE_KEY, JSON.stringify(obj)); return true; } catch (e) { return false; }
}
function numPeopleList() {
  const obj = readNumPeople();
  return Object.values(obj).filter(p => p && p.date && p.name)
    .sort((a, b) => String(b.used_at || '').localeCompare(String(a.used_at || '')));
}
function numSelectedPerson() {
  const sel = document.getElementById('numChartSelect');
  if (!sel || !String(sel.value).startsWith('p:')) return null;
  return numPeopleList()[parseInt(sel.value.slice(2), 10)] || null;
}
function numRememberPerson(dateStr, nameRaw) {
  const name = numNormalizeEnName(nameRaw);
  if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
  // 和某張星盤的生日＋英文名字完全一樣，就不用重複記
  if (savedCharts.some(c => String(c.birth_date || '').slice(0, 10) === dateStr && numChartEnName(c) === name)) return;
  const obj = readNumPeople();
  const key = `${dateStr}|${name}`;
  const isNew = !obj[key];
  obj[key] = { date: dateStr, name, used_at: new Date().toISOString() };
  if (!writeNumPeople(obj)) return;
  renderNumChartOptions();
  const idx = numPeopleList().findIndex(p => p.date === dateStr && p.name === name);
  if (idx >= 0) document.getElementById('numChartSelect').value = 'p:' + idx;
  numUpdateLinkHint();
  if (typeof scheduleJournalSync === 'function') scheduleJournalSync();
  if (isNew) showToast(vaultEnabledHere()
    ? L(`已記下 ${name}（🔐 加密同步到其他裝置）`, `Saved ${name} (🔐 synced encrypted)`)
    : L(`已記下 ${name}，下次可從選單帶入`, `Saved ${name}; pick it from the list next time`));
}
async function numRemoveSelectedPerson() {
  const person = numSelectedPerson();
  if (!person) return;
  const ok = await appConfirm(L('從清單移除', 'Remove from list'), L(`把 ${person.name}（${person.date}）從「算過的人」移除？`, `Remove ${person.name} (${person.date}) from the list?`), L('移除', 'Remove'));
  if (!ok) return;
  const obj = readNumPeople();
  const key = `${person.date}|${person.name}`;
  delete obj[key];
  writeNumPeople(obj);
  if (typeof addJournalTombstone === 'function') addJournalTombstone('np:' + key);
  document.getElementById('numChartSelect').value = '';
  renderNumChartOptions();
  numUpdateLinkHint();
  if (typeof scheduleJournalSync === 'function') scheduleJournalSync();
}

function numSelectedChart() {
  const sel = document.getElementById('numChartSelect');
  if (!sel || sel.value === '') return null;
  return savedCharts[parseInt(sel.value, 10)] || null;
}

function numUpdateLinkHint() {
  const hint = document.getElementById('numNameLinkHint');
  if (!hint) return;
  const rmBtn = document.getElementById('numPersonRemoveBtn');
  const person = numSelectedPerson();
  if (rmBtn) rmBtn.classList.toggle('hidden', !person);
  if (person) {
    hint.textContent = L('📇 從「算過的人」帶入。', '📇 Filled in from “People you’ve calculated”.');
    return;
  }
  const chart = numSelectedChart();
  if (!chart || chart.id === 'default-sample') {
    hint.textContent = '';
  } else if (numChartEnName(chart)) {
    hint.textContent = L(`🔗 已從「${chart.profile_name}」帶入英文名字。修改後按計算，會一起更新這份星盤。`, `🔗 Name filled in from “${chart.profile_name}”. If you change it and calculate, the chart will be updated too.`);
  } else {
    hint.textContent = L(`🔗 「${chart.profile_name}」還沒有英文名字。填好後按計算，就會存進這份星盤，下次自動帶入。`, `🔗 “${chart.profile_name}” has no name yet. Enter one and calculate, and it will be saved to this chart for next time.`);
  }
}

function onSelectNumChart() {
  const person = numSelectedPerson();
  if (person) {
    document.getElementById('numBirthDate').value = person.date;
    document.getElementById('numName').value = person.name;
    numUpdateLinkHint();
    return;
  }
  const chart = numSelectedChart();
  if (chart) {
    if (chart.birth_date) document.getElementById('numBirthDate').value = String(chart.birth_date).slice(0, 10);
    document.getElementById('numName').value = numChartEnName(chart);
  }
  numUpdateLinkHint();
}

// 手動改了生日、和選到的星盤對不上，就視為另一個人，不再綁這份星盤
function onNumBirthDateInput() {
  if (numSelectedPerson()) { document.getElementById('numChartSelect').value = ''; numUpdateLinkHint(); return; }
  const chart = numSelectedChart();
  if (chart && String(chart.birth_date || '').slice(0, 10) !== document.getElementById('numBirthDate').value) {
    document.getElementById('numChartSelect').value = '';
    numUpdateLinkHint();
  }
}

// 計算時：選了星盤、生日相同、英文名字有變 → 存回這份星盤（雲端失敗就存本機）
async function numSaveEnNameToChart(dateStr, nameRaw) {
  const chart = numSelectedChart();
  const enName = numNormalizeEnName(nameRaw);
  if (!chart || !enName || chart.id === 'default-sample') return;
  if (String(chart.birth_date || '').slice(0, 10) !== dateStr) return;
  if (numChartEnName(chart) === enName) return;

  const newData = Object.assign({}, chart.chart_data || {}, { en_name: enName });
  let cloudOk = false;
  if (supabaseClient && lineProfile && lineProfile.userId && chart.id && !String(chart.id).startsWith('local-')) {
    try {
      const { error } = await supabaseClient.from('user_charts').update({ chart_data: newData }).eq('id', chart.id);
      cloudOk = !error;
      if (error) console.warn('英文名字雲端更新失敗，改存本機:', error);
    } catch (e) {
      console.warn('英文名字雲端更新失敗，改存本機:', e);
    }
  }
  chart.chart_data = newData;
  try { localStorage.setItem(LOCAL_CHARTS_KEY, JSON.stringify(savedCharts)); } catch (e) {}
  renderNumChartOptions();
  renderPsChartOptions();
  numUpdateLinkHint();
  showToast(L(`已把英文名字 ${enName} 存進「${chart.profile_name}」${cloudOk ? '（已同步雲端）' : ''}`, `Saved ${enName} to “${chart.profile_name}”${cloudOk ? ' (synced)' : ''}`));
}

function numBall(n, extraClass) {
  return `<span class="num-ball${extraClass ? ' ' + extraClass : ''}">${esc(n)}</span>`;
}

function numRow(label, html) {
  return `<div class="num-row"><span class="num-row-label">${label}</span><span class="num-row-text">${html}</span></div>`;
}

function numSection(id, letter, title, bodyHtml, open) {
  return `
    <details class="card-box num-section" id="${id}"${open ? ' open' : ''}>
      <summary><span class="num-letter">${letter}</span><span class="num-section-title">${title}</span></summary>
      <div class="num-section-body">${bodyHtml}</div>
    </details>`;
}

function numPastLife(r) {
  if (r.lifePathCompound === 22) return NUM_PAST_LIFE.master22;
  if (r.lifePathCompound === 11) return NUM_PAST_LIFE.master11;
  if (r.lifePathCompound === 33) return NUM_PAST_LIFE.master33;
  if (r.lifePath === 7) return NUM_PAST_LIFE.seeker7;
  if (r.lifePath === 9) return NUM_PAST_LIFE.seeker9;
  return NUM_PAST_LIFE.ordinary;
}

function numReduceSteps(total) {
  const steps = [];
  let n = total;
  while (n >= 10) {
    const s = numDigitSum(n);
    steps.push(`${String(n).split('').join('+')} = ${s}`);
    n = s;
  }
  return steps;
}

function numNoNameHint() {
  return `<div class="num-empty">${L('這一段要用英文姓名計算。請在上方填入護照上的英文姓名（例如 WANG TA MING），再按一次計算。', 'This part is calculated from your name. Enter your name as on your passport above (e.g. JOHN SMITH) and calculate again.')}</div>`;
}

function buildNumSummaryHtml(r) {
  const n = r.name;
  const py = r.personalYear.current;
  const tile = (label, value, sub, target) => `
    <div class="num-tile${value === '—' ? ' muted' : ''}" role="button" tabindex="0" title="${L('點我看說明', 'Tap for details')}" onclick="openNumSection('${target}')" onkeydown="if(event.key==='Enter'){openNumSection('${target}')}">
      <div class="num-tile-label">${label}</div>
      <div class="num-tile-value">${esc(value)}</div>
      ${sub ? `<div class="num-tile-sub">${sub}</div>` : ''}
    </div>`;
  const past = numPastLife(r);
  return `
    <div class="num-summary-head">
      <div>${L('生日', 'Born')} ${esc(r.dateStr)}・${L(`${r.age} 歲`, `age ${r.age}`)}${n ? `・${esc(n.raw.toUpperCase())}` : ''}</div>
      <div class="num-past-badge">${L('前世：', 'Past life: ')}${past.title}</div>
    </div>
    <div class="num-tile-tip">${L('👆 點任一格，直接打開那一項的說明', '👆 Tap any box to open its reading')}</div>
    <div class="num-tile-grid">
      ${tile(L('生命道路', 'Life Path'), r.lifePathLabel, L('本質', 'essence'), 'numA')}
      ${tile(L('個性', 'Personality'), n ? n.personalityLabel : '—', L('外在', 'outer'), 'numB')}
      ${tile(L('靈魂驅策力', 'Soul Urge'), n ? n.soulLabel : '—', L('內在', 'inner'), 'numC')}
      ${tile(L('表現數字', 'Expression'), n ? n.expressionLabel : '—', L('工作', 'work'), 'numG')}
      ${tile(L('成熟數字', 'Maturity'), n ? String(n.maturity) : '—', L('36 歲後', 'after 36'), 'numH')}
      ${tile(L('制約數字', 'Conditioning'), String(r.conditioning), L('從小', 'childhood'), 'numD')}
      ${tile(L('個人年', 'Personal Year'), String(py.py), `${py.period.start}～${py.period.end}`, 'numE')}
      ${tile(L('鑰匙 Key', 'Key'), String(py.key), L('今年指引', 'this year'), 'numE')}
    </div>`;
}

function buildNumLifePathHtml(r) {
  const lp = NUM_LIFE_PATH[r.lifePath];
  const past = numPastLife(r);
  const d = r.digits;
  const calc = `${d.join('+')} = ${r.sum}` + (r.sum >= 10 ? `；${numReduceSteps(r.sum).join('；')}` : '') + `　→ <strong>${esc(r.lifePathLabel)}</strong>`;
  const extras = [];
  if (NUM_KARMIC[r.lifePathCompound]) extras.push(`<div class="num-note warn">🔁 ${L('業力數', 'Karmic debt number')} ${esc(r.lifePathLabel)}：${NUM_KARMIC[r.lifePathCompound]}<br><span class="num-sub">${NUM_KARMIC_NOTE}</span></div>`);
  if (r.sum >= 10 && r.sum % 10 === 0) extras.push(`<div class="num-note">🌱 ${NUM_LATE_BLOOMER}</div>`);
  const outerInner = (r.sum >= 10 && r.lifePathCompound !== 11)
    ? `<div class="num-sub">${L(`講義看法：${String(r.sum)[0]} 是外在、${String(r.sum)[1]} 是內在狀態，${r.lifePath} 是主要的生命道路。`, `In the class reading, ${String(r.sum)[0]} is your outer state, ${String(r.sum)[1]} your inner state, and ${r.lifePath} your main Life Path.`)}</div>` : '';
  return `
    <div class="num-big">${numBall(r.lifePathLabel, 'big')}<div><div class="num-theme">${lp.theme}</div><div class="num-sub">${L('此生要學習的主題，可以當作太陽星座來看', 'The theme you came to learn in this life; read it like a Sun sign')}</div></div></div>
    <div class="num-calc">${calc}</div>
    ${outerInner}
    <div class="num-note gold">🔮 ${L('前世：', 'Past life: ')}<strong>${past.title}</strong>　${past.text}${past !== NUM_PAST_LIFE.ordinary ? `<br><span class="num-sub">${NUM_PAST_LIFE_NOTE}</span>` : ''}</div>
    ${extras.join('')}
    ${numRow(L('天賦', 'Gift'), lp.gift)}
    ${numRow(L('生命課題', 'Life lesson'), lp.lesson)}
    ${numRow(L('正面', 'At best'), lp.plus)}
    ${numRow(L('負面', 'At worst'), lp.minus)}
    <div class="num-affirm">🕯️ ${L('肯定宣言：', 'Affirmation: ')}${NUM_AFFIRMATION[r.lifePath]}</div>`;
}

function buildNumPersonalityHtml(r) {
  const n = r.name;
  if (!n) return numNoNameHint();
  const p = NUM_PERSONALITY[n.personality];
  const combo = p.combos[n.personalityCompound];
  const consonants = n.letters.split('').map((ch, i) => NUM_VOWELS.includes(ch) ? 0 : n.letterValues[i]);
  return `
    <div class="num-big">${numBall(n.personalityLabel, 'big')}<div><div class="num-theme">${p.type}</div><div class="num-sub">${L('外在呈現的面具：和人互動、穿著打扮、處理日常的方式（可當上升星座看）', 'The mask you show: how you deal with people, dress and handle daily life (read it like a Rising sign)')}</div></div></div>
    <div class="num-calc">${L('子音：', 'Consonants: ')}${consonants.join('+')} = ${n.consonantSum} → <strong>${esc(n.personalityLabel)}</strong></div>
    <p class="num-p">${p.text}</p>
    ${combo ? `<div class="num-note gold">✦ ${esc(n.personalityLabel)}：${combo}</div>` : ''}
    ${NUM_KARMIC[n.personalityCompound] ? `<div class="num-note warn">🔁 ${L(`個性帶業力數 ${esc(n.personalityLabel)}，前世的影響會表現在外在個性上。`, `Your Personality carries the karmic debt number ${esc(n.personalityLabel)}; past-life influences show in your outer personality.`)}</div>` : ''}`;
}

function buildNumSoulHtml(r) {
  const n = r.name;
  if (!n) return numNoNameHint();
  const s = NUM_SOUL[n.soul];
  const combo = s.combos[n.soulCompound];
  const vowels = n.letters.split('').map((ch, i) => NUM_VOWELS.includes(ch) ? n.letterValues[i] : 0);
  return `
    <div class="num-big">${numBall(n.soulLabel, 'big')}<div><div class="num-theme">${L('內在最深的渴望', 'Your deepest inner longing')}</div><div class="num-sub">${L('也是你會被什麼樣的對象吸引（可當月亮／金星看）', 'Also the kind of partner you are drawn to (read it like the Moon / Venus)')}</div></div></div>
    <div class="num-calc">${L('母音（A E I O U）：', 'Vowels (A E I O U): ')}${vowels.join('+')} = ${n.vowelSum} → <strong>${esc(n.soulLabel)}</strong></div>
    <p class="num-p">${s.text}</p>
    ${combo ? `<div class="num-note gold">✦ ${esc(n.soulLabel)}：${combo}</div>` : ''}
    ${numRow(L('負向', 'Shadow'), s.minus)}`;
}

function buildNumConditioningHtml(r) {
  const c = NUM_CONDITIONING[r.conditioning];
  return `
    <div class="num-big">${numBall(r.conditioning, 'big')}<div><div class="num-theme">${L('主要課題：', 'Main theme: ')}${c.topic}</div><div class="num-sub">${L('7 歲前（甚至還沒有記憶時）形成的存活模式，像羊群裡長大的獅子', 'A survival pattern formed before age 7 (even before memory), like a lion raised among sheep')}</div></div></div>
    <div class="num-calc">${L('月＋日：', 'Month + day: ')}${r.cycles[0].value}+${r.cycles[1].value} → <strong>${r.conditioning}</strong>${L('（也是第一階段的高峰數字）', ' (also your first pinnacle)')}</div>
    ${numRow(L('從小就是個…', 'As a child…'), c.pattern)}
    ${numRow(L('療癒方向', 'Healing'), c.heal)}
    <div class="num-note">${NUM_CONDITIONING_GROUP[r.conditioning]}</div>
    <div class="num-sub">${L('這些模式大多在無意識中運作，業力也多半從這裡來。改善的方法是「看見」：帶著覺知觀察自己，制約數字就是療癒的鑰匙。', 'These patterns mostly run unconsciously, and much karma comes from here. The way out is to see them: watch yourself with awareness. The Conditioning Number is a key to healing.')}</div>`;
}

function buildNumPersonalYearHtml(r) {
  const P = r.personalYear;
  const cur = P.current;
  const t = NUM_PERSONAL_YEAR[cur.py];
  const tags = NUM_PERSONAL_YEAR_TAGS.filter(g => g.nums.includes(cur.py)).map(g => `<span class="num-tag">${g.text}</span>`).join('');
  const yearRow = (y, isCur) => `
    <div class="num-py-row${isCur ? ' current' : ''}">
      <span>${y.year}</span>
      <span>${L('宇宙年', 'Universal')} ${y.universal}</span>
      <span>${L('個人年', 'Personal')} <strong>${y.py}</strong></span>
      <span>${y.period.start}～${y.period.end}</span>
    </div>`;
  const rows = [P.prevYear, P.thisYear, P.nextYear]
    .filter(y => y === cur || y.year >= cur.year)
    .map(y => yearRow(y, y === cur)).join('');
  return `
    <div class="num-big">${numBall(cur.py, 'big')}<div><div class="num-theme">${t.topic}</div><div class="num-sub">${L('目前正在走的個人年', 'Your current Personal Year')}（${cur.period.start}～${cur.period.end}）</div></div></div>
    <div class="num-calc">${L('月＋日＋宇宙年：', 'Month + day + universal year: ')}${r.cycles[0].value}+${r.cycles[1].value}+${cur.universal}（${cur.year}）→ <strong>${cur.py}</strong></div>
    ${tags ? `<div class="num-tags">${tags}</div>` : ''}
    ${numRow(L('白話說明', 'In plain words'), t.plain)}
    ${numRow(L('學習', 'Learning'), t.learn)}
    <div class="num-note gold">🗝️ ${L(`鑰匙 Key ${cur.key}（個人年＋制約數字）：`, `Key ${cur.key} (Personal Year + Conditioning): `)}${NUM_KEY[cur.key]}</div>
    <div class="num-py-table">${rows}</div>
    <div class="num-sub">${L('個人年不是從 1 月開始：起始月份＝10 − 個人年，一般走 11 個月，個人年 9 走 20 個月。流年不是預言事件，而是這段時間可能遇到的學習；看懂它，就能換個角度面對眼前的事。', 'A Personal Year doesn’t start in January: it begins in month 10 minus the Personal Year number and usually lasts 11 months (20 months for Personal Year 9). It doesn’t predict events; it shows what you may learn in this period, so you can see what is in front of you from another angle.')}</div>`;
}

function buildNumStagesHtml(r) {
  const rows = r.stages.map(s => {
    const range = s.to === null ? L(`${s.from} 歲～`, `age ${s.from}+`) : L(`${s.from}～${s.to} 歲`, `age ${s.from}–${s.to}`);
    const years = s.calYearTo === null ? L(`${s.calYearFrom} 年起`, `from ${s.calYearFrom}`) : L(`${s.calYearFrom}～${s.calYearTo} 年`, `${s.calYearFrom}–${s.calYearTo}`);
    return `
      <div class="num-stage${s.current ? ' current' : ''}">
        <div class="num-stage-head">
          <strong>${L(`第 ${s.no} 階段`, `Stage ${s.no}`)}</strong><span>${range}</span><span class="num-sub">${years}</span>
          ${s.current ? `<span class="num-now">${L('● 目前', '● Now')}</span>` : ''}
        </div>
        <div class="num-stage-line">${numBall(s.pinnacle, 'peak')}<div><span class="num-mini">${L('高峰', 'Pinnacle')}（${s.pFormula}）</span>${NUM_PINNACLE[s.pinnacle]}</div></div>
        <div class="num-stage-line">${numBall(s.challenge, 'chal')}<div><span class="num-mini">${L('挑戰', 'Challenge')}（${s.cFormula}）</span>${NUM_CHALLENGE[s.challenge]}</div></div>
      </div>`;
  }).join('');
  const cyc = r.cycles.map(c => {
    const label = c.master || String(c.value);
    const text = (c.master && NUM_CYCLE_TEXT[c.master]) || NUM_CYCLE_TEXT[c.value] || L('講義沒有特別說明這個數字', 'No special note for this number in the class notes');
    return `<div class="num-cycle">${numBall(label)}<div><span class="num-mini">${c.label}（${c.key === 'year' ? L('各位數相加 ', 'digits add to ') + c.raw : c.key === 'month' ? r.dateStr.slice(5, 7) : r.dateStr.slice(8, 10)}）</span>${text}</div></div>`;
  }).join('');
  return `
    <div class="num-sub" style="margin-bottom:8px;">${L('一生分成四個階段，第一階段到「36 − 生命道路」歲，之後每 9 年一段。高峰數字是潛能與學習的方向，挑戰數字是實現潛能時最困難的部分。', 'Life has four stages. The first lasts until age 36 minus your Life Path, then each stage lasts 9 years. The Pinnacle shows your potential and what to learn; the Challenge is the hardest part of reaching it.')}</div>
    ${rows}
    <div class="num-subhead">${L('循環數字（隱藏特質）', 'Cycles (hidden qualities)')}</div>
    <div class="num-sub">${L('不明顯，卻像生活的背景色，默默影響人生：月份影響出生到第一階段、日影響第二到第三階段、年影響第四階段以後。', 'Subtle, like the background colour of life: the month colours birth through the first stage, the day the second and third stages, and the year the fourth stage onward.')}</div>
    <div class="num-cycle-list">${cyc}</div>
    <div class="num-sub">${L('循環數字、高峰、挑戰和制約數字會同時影響四個階段，要一起看。', 'Cycles, Pinnacles, Challenges and the Conditioning Number all affect the four stages; read them together.')}</div>`;
}

function buildNumExpressionHtml(r) {
  const n = r.name;
  if (!n) return numNoNameHint();
  const e = NUM_EXPRESSION[n.expression];
  const combo = e.combos[n.expressionCompound];
  return `
    <div class="num-big">${numBall(n.expressionLabel, 'big')}<div><div class="num-theme">${L('做事的型態與專長', 'How you work and what you are good at')}</div><div class="num-sub">${L('透過工作與做事分享天賦（可當水星／火星／木星看）', 'Sharing your gifts through work (read it like Mercury / Mars / Jupiter)')}</div></div></div>
    <div class="num-calc">${L('個性＋靈魂驅策力：', 'Personality + Soul Urge: ')}${esc(n.personalityLabel)} ＋ ${esc(n.soulLabel)} = ${n.expressionRaw} → <strong>${esc(n.expressionLabel)}</strong></div>
    <p class="num-p">${e.text}</p>
    ${combo ? `<div class="num-note gold">✦ ${esc(n.expressionLabel)}：${combo}</div>` : ''}
    ${numRow(L('負向', 'Shadow'), e.minus)}
    ${numRow(L('適合工作', 'Suited jobs'), e.jobs)}`;
}

function buildNumMaturityHtml(r) {
  const n = r.name;
  if (!n) return numNoNameHint();
  const styleOf = num => NUM_WORK_STYLE.filter(g => g.nums.includes(num)).map(g => g.text).join(L('；', '; '));
  return `
    <div class="num-big">${numBall(n.maturity, 'big')}<div><div class="num-theme">${L('36 歲之後…', 'After 36…')}</div><div class="num-sub">${L('約 36 歲開始展現的力量，年紀越大越明顯（可當土星看）', 'A strength that emerges around 36 and grows with age (read it like Saturn)')}</div></div></div>
    <div class="num-calc">${L('生命道路＋表現數字：', 'Life Path + Expression: ')}${r.lifePath}+${n.expression} → <strong>${n.maturity}</strong>${L('（只看個位數）', ' (single digit only)')}</div>
    <p class="num-p">${NUM_MATURITY[n.maturity]}</p>
    <div class="num-subhead">${L('36 歲前後的工作樣貌', 'Work style before and after 36')}</div>
    ${numRow(L(`36 歲前（表現 ${n.expression}）`, `Before 36 (Expression ${n.expression})`), styleOf(n.expression))}
    ${numRow(L(`36 歲後（成熟 ${n.maturity}）`, `After 36 (Maturity ${n.maturity})`), styleOf(n.maturity))}`;
}

function buildNumKarmaHtml(r) {
  const n = r.name;
  if (!n) return numNoNameHint();
  const order = [3, 6, 9, 2, 5, 8, 1, 4, 7];
  const grid = order.map(k => `
    <div class="num-karma-cell${n.counts[k] === 0 ? ' zero' : ''}">
      <div class="num-karma-digit">${k}</div>
      <div class="num-karma-count">${n.counts[k]}</div>
    </div>`).join('');
  const letterLine = n.letters.split('').map((ch, i) =>
    `<span class="num-letter-pair"><b>${ch.toUpperCase()}</b>${n.letterValues[i]}</span>`).join('');
  const challenges = new Set(r.stages.map(s => s.challenge));
  const missing = n.missing.length
    ? n.missing.map(k => `<div class="num-row"><span class="num-row-label">${L('缺', 'No')} ${k}</span><span class="num-row-text">${L('今生要學：', 'To learn in this life: ')}${NUM_KARMA_THEME[k]}${challenges.has(k) ? `<span class="num-tag warn">${L(`和挑戰數字 ${k} 重疊`, `same as Challenge ${k}`)}</span>` : ''}</span></div>`).join('')
    : `<div class="num-note gold">${L('🌄 1～9 都有出現：生命高原期，方向很廣，端看自己選擇。', '🌄 All of 1–9 appear: a life plateau with wide open directions; it is up to your choices.')}</div>`;
  const eight = n.counts[8] <= 9 ? NUM_KARMA_EIGHT[n.counts[8]] : null;
  const present = [1, 2, 3, 4, 5, 6, 7, 9].filter(k => n.counts[k] > 0).map(k => {
    const c = n.counts[k];
    const txt = c <= 9 ? NUM_KARMA_COUNT[k][c - 1] : L('出現 10 次以上，講義沒有對應的說明', 'Appears 10+ times; the class notes have no entry for this');
    return numRow(L(`${k}（${c} 次）`, `${k} (×${c})`), txt);
  }).join('');
  return `
    <div class="num-sub">${L('從前世帶到今生的能量模式：數字出現 1 次以上，代表前世已經修過、有烙印；出現 0 次的數字，就是今生要學的功課。', 'Energy patterns brought from past lives: a number that appears at least once was already worked on and left an imprint; a number that appears 0 times is a lesson for this life.')}</div>
    <div class="num-letters">${letterLine}</div>
    <div class="num-karma-grid">${grid}</div>
    <div class="num-subhead">${L('出現 0 次：今生的功課（和挑戰數字一起看）', 'Missing numbers: lessons for this life (read with the Challenges)')}</div>
    ${missing}
    <div class="num-sub">${L('東方人的姓名拼音常缺 2、4、6。', 'Romanized Asian names often lack 2, 4 and 6.')}</div>
    <div class="num-subhead">${L(`💰 用錢的方法（8 出現 ${n.counts[8]} 次）`, `💰 How you handle money (8 appears ${n.counts[8]}×)`)}</div>
    ${eight ? `${numRow(L('賺錢方式', 'Earning'), eight.money)}${numRow(L('創業方式', 'Business'), eight.biz)}` : `<div class="num-sub">${L('出現 10 次以上，講義沒有對應的說明。', 'Appears 10+ times; the class notes have no entry for this.')}</div>`}
    <div class="num-subhead">${L('已烙印的能量', 'Imprinted energies')}</div>
    ${present}`;
}

function buildNumTemperamentHtml(r) {
  const n = r.name;
  if (!n) return numNoNameHint();
  const keys = ['mind', 'emotion', 'physical', 'intuitive'];
  const sorted = keys.slice().sort((a, b) => n.temperament[b] - n.temperament[a]);
  const rows = sorted.map(k => {
    const t = NUM_TEMPERAMENT[k];
    const c = n.temperament[k];
    const txt = c <= 9 ? t.rows[c] : L('出現 10 次以上，講義沒有對應的說明', 'Appears 10+ times; the class notes have no entry for this');
    return `<div class="num-temp-row"><div class="num-temp-head"><strong>${t.label}</strong><span class="num-sub">${L(`（${t.sub} 共 ${c} 次）`, ` (${t.sub}: ${c}×)`)}</span></div><div>${txt}</div></div>`;
  }).join('');
  return `
    <div class="num-sub">${L('生命四種基本層面的運作方式，從業的圖表計算。出現次數多的先看。', 'How the four basic levels of life operate, calculated from the Karmic Chart. Read the highest count first.')}</div>
    ${rows}`;
}

function calculateNumerology() {
  const dateStr = document.getElementById('numBirthDate').value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    showToast(L('請先輸入完整的出生年月日', 'Please enter your full date of birth'));
    return;
  }
  const yr = Number(dateStr.slice(0, 4));
  if (yr < 1900 || yr > new Date().getFullYear()) {
    showToast(L('出生年份請輸入 1900 年到今年之間', 'Birth year must be between 1900 and this year'));
    return;
  }
  const nameRaw = document.getElementById('numName').value.trim();
  if (nameRaw && !numParseName(nameRaw)) {
    showToast(L('姓名請輸入英文字母（護照拼音），例如 WANG TA MING', 'Please enter the name in English letters (as on your passport), e.g. JOHN SMITH'));
    return;
  }
  const r = computeNumerology(dateStr, nameRaw);
  if (!r) return;
  lastNumResult = r;
  if (!numLangRerendering) {
    numSaveEnNameToChart(dateStr, nameRaw);
    // v3.11.1：手動輸入（沒有選星盤）的英文名字記到「算過的人」
    if (!numSelectedChart()) numRememberPerson(dateStr, nameRaw);
  }

  document.getElementById('numSummary').innerHTML = buildNumSummaryHtml(r);
  // v3.8.5：A～J 改成目錄，點了跳出說明視窗（可以上一項／下一項）
  const n = r.name;
  const py = r.personalYear.current;
  const cur = r.stages.find(s => s.current);
  const needName = L('填英文姓名後才看得到', 'Enter a name to see this');
  const tempTop = n ? Object.entries(n.temperament).sort((x, y) => y[1] - x[1])[0] : null;
  numPages = [
    { id: 'numA', letter: 'A', title: `${L('生命道路', 'Life Path')} ${r.lifePathLabel}`, key: `${NUM_LIFE_PATH[r.lifePath].theme}・${L('前世：', 'past life: ')}${numPastLife(r).title}`, html: buildNumLifePathHtml(r) },
    { id: 'numB', letter: 'B', title: `${L('個性', 'Personality')} ${n ? n.personalityLabel : ''}`, key: n ? NUM_PERSONALITY[n.personality].type : needName, html: buildNumPersonalityHtml(r) },
    { id: 'numC', letter: 'C', title: `${L('靈魂驅策力', 'Soul Urge')} ${n ? n.soulLabel : ''}`, key: n ? NUM_SOUL[n.soul].text : needName, html: buildNumSoulHtml(r) },
    { id: 'numD', letter: 'D', title: L(`制約數字 ${r.conditioning}：從小就是個…`, `Conditioning ${r.conditioning}: as a child…`), key: `${L('主要課題：', 'Main theme: ')}${NUM_CONDITIONING[r.conditioning].topic}`, html: buildNumConditioningHtml(r) },
    { id: 'numE', letter: 'E', title: L(`今年流年：個人年 ${py.py}・Key ${py.key}`, `This year: Personal Year ${py.py}・Key ${py.key}`), key: `${NUM_PERSONAL_YEAR[py.py].topic}（${py.period.start}～${py.period.end}）`, html: buildNumPersonalYearHtml(r) },
    { id: 'numF', letter: 'F', title: L('生命四階段（高峰・挑戰・循環）', 'Four life stages (Pinnacles・Challenges・Cycles)'), key: cur ? L(`目前第 ${cur.no} 階段：高峰 ${cur.pinnacle}・挑戰 ${cur.challenge}`, `Now in stage ${cur.no}: Pinnacle ${cur.pinnacle}・Challenge ${cur.challenge}`) : L('四個階段的高峰與挑戰', 'Pinnacles and Challenges of the four stages'), html: buildNumStagesHtml(r) },
    { id: 'numG', letter: 'G', title: L(`表現數字 ${n ? n.expressionLabel : ''}：工作表現`, `Expression ${n ? n.expressionLabel : ''}: at work`), key: n ? NUM_EXPRESSION[n.expression].text : needName, html: buildNumExpressionHtml(r) },
    { id: 'numH', letter: 'H', title: L(`成熟數字 ${n ? n.maturity : ''}：36 歲之後`, `Maturity ${n ? n.maturity : ''}: after 36`), key: n ? NUM_MATURITY[n.maturity] : needName, html: buildNumMaturityHtml(r) },
    { id: 'numI', letter: 'I', title: L('業的圖表：用錢的方法與今生功課', 'Karmic Chart: money and life lessons'), key: n ? (n.missing.length ? L(`缺 ${n.missing.join('、')}・8 出現 ${n.counts[8]} 次`, `Missing ${n.missing.join(', ')}・8 appears ${n.counts[8]}×`) : L('1～9 都有・8 出現 ' + n.counts[8] + ' 次', `All of 1–9・8 appears ${n.counts[8]}×`)) : needName, html: buildNumKarmaHtml(r) },
    { id: 'numJ', letter: 'J', title: L('性情氣質', 'Temperament'), key: tempTop ? L(`${NUM_TEMPERAMENT[tempTop[0]].label.replace(/^\S+\s/, '')}最多（${tempTop[1]} 次）`, `${NUM_TEMPERAMENT[tempTop[0]].label.replace(/^\S+\s/, '')} is strongest (${tempTop[1]}×)`) : needName, html: buildNumTemperamentHtml(r) }
  ];
  document.getElementById('numSections').innerHTML = numPages.map((pg, i) => `
    <button type="button" class="tr-row num-row-btn${(!n && pg.key === needName) ? ' dim' : ''}" onclick="openNumSection('${pg.id}')">
      <span class="num-letter">${pg.letter}</span>
      <span class="tr-main">
        <span class="tr-name">${esc(pg.title)}</span>
        <span class="tr-key">${esc(clipText(pg.key, 40))}</span>
      </span>
      <span class="tr-go">›</span>
    </button>`).join('');
  document.getElementById('numMatchResult').innerHTML = '';
  document.getElementById('numResultBox').classList.remove('hidden');
  document.getElementById('numSummary').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// v3.8.5：點總覽格子或目錄 → 跳出說明視窗，可以上一項／下一項（手機可左右滑）
let numPages = [];
let numPageIdx = -1;

function openNumSection(id) {
  const i = numPages.findIndex(p => p.id === id);
  if (i < 0) return;
  numPageIdx = i;
  const pg = numPages[i];
  document.getElementById('numModalTitle').innerHTML = `<span class="num-letter">${pg.letter}</span>${esc(pg.title)}`;
  document.getElementById('numModalBody').innerHTML = pg.html;
  document.getElementById('numModalCounter').textContent = `${i + 1} / ${numPages.length}`;
  document.getElementById('numModalPrev').disabled = i <= 0;
  document.getElementById('numModalNext').disabled = i >= numPages.length - 1;
  document.getElementById('numModalPrev').textContent = i > 0 ? `‹ ${numPages[i - 1].letter}` : L('‹ 上一項', '‹ Previous');
  document.getElementById('numModalNext').textContent = i < numPages.length - 1 ? `${numPages[i + 1].letter} ›` : L('下一項 ›', 'Next ›');
  const modal = document.getElementById('numModal');
  modal.classList.remove('hidden');
  const box = modal.querySelector('.card-lightbox-box');
  if (box) box.scrollTop = 0;
}

function stepNumSection(delta) {
  const i = numPageIdx + delta;
  if (i >= 0 && i < numPages.length) openNumSection(numPages[i].id);
}

function closeNumModal() {
  document.getElementById('numModal').classList.add('hidden');
}

document.addEventListener('keydown', (e) => {
  const m = document.getElementById('numModal');
  if (!m || m.classList.contains('hidden')) return;
  if (e.key === 'Escape') closeNumModal();
  if (e.key === 'ArrowRight') stepNumSection(1);
  if (e.key === 'ArrowLeft') stepNumSection(-1);
});

(function () {
  let sx = null, sy = null;
  document.addEventListener('touchstart', e => {
    if (!e.target.closest || !e.target.closest('#numModal .card-lightbox-box') || e.target.closest('.num-board-scroll, .intu-board-scroll')) { sx = null; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) stepNumSection(dx < 0 ? 1 : -1);
  }, { passive: true });
})();

// 合盤速配指數：用自己的靈魂驅策力，對照對方的靈魂驅策力、生命道路、個性
function calculateNumMatch() {
  const box = document.getElementById('numMatchResult');
  if (!lastNumResult || !lastNumResult.name) {
    showToast(L('請先在上方填入自己的英文姓名並計算', 'Enter your own name above and calculate first'));
    return;
  }
  const dateStr = document.getElementById('numMatchDate').value;
  const nameRaw = document.getElementById('numMatchName').value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !numParseName(nameRaw)) {
    showToast(L('請輸入對方的生日和英文姓名', 'Enter the other person’s birth date and name'));
    return;
  }
  const other = computeNumerology(dateStr, nameRaw);
  const me = lastNumResult.name;
  const theirs = {
    soul: { compound: other.name.soulCompound, digit: other.name.soul, label: other.name.soulLabel },
    life: { compound: other.lifePathCompound, digit: other.lifePath, label: other.lifePathLabel },
    personality: { compound: other.name.personalityCompound, digit: other.name.personality, label: other.name.personalityLabel }
  };
  const hits = [];
  NUM_MATCH_RULES.forEach(rule => {
    const t = theirs[rule.field];
    if (t.compound === me.soulCompound && me.soulCompound >= 10) hits.push({ rule, score: rule.exact, label: t.label, exact: true });
    else if (t.digit === me.soul) hits.push({ rule, score: rule.digit, label: t.label, exact: false });
  });
  hits.sort((a, b) => b.score - a.score);
  const head = hits.length
    ? `<div class="num-match-score">${hits[0].score}%<span>${hits[0].rule.kind}</span></div>`
    : `<div class="num-match-score none">—<span>${L('沒有對上的數字', 'No matching numbers')}</span></div>`;
  const list = NUM_MATCH_RULES.map(rule => {
    const t = theirs[rule.field];
    const hit = hits.find(h => h.rule === rule);
    return numRow(L(`對方${rule.label}`, `Their ${rule.label}`), `${esc(t.label)}${hit ? `　→ <strong style="color:var(--pink);">${hit.score}% ${rule.kind}</strong>` : L('　→ 沒有對上', '　→ no match')}`);
  }).join('');
  box.innerHTML = `
    ${head}
    ${numRow(L('我的靈魂驅策力', 'My Soul Urge'), esc(me.soulLabel))}
    ${list}
    <div class="num-sub">${L('配對規則：拿自己的靈魂驅策力去對對方。完全相同（例如 22/4 對 22/4）分數最高，個位數相同（xx/4）次之；對上對方的靈魂驅策力是靈魂伴侶，對上生命道路是學習伴侶，對上個性是互補伴侶。', 'How matching works: compare your Soul Urge with the other person’s numbers. An exact match (e.g. 22/4 with 22/4) scores highest, the same final digit (xx/4) next. Matching their Soul Urge makes a soulmate, their Life Path a learning partner, and their Personality a complementary partner.')}</div>`;
}

function numShareText(r) {
  const n = r.name;
  const py = r.personalYear.current;
  const lines = [
    L('【✦ 星語占卜 ✦ 生命靈數】', '【✦ Star Whispers ✦ Numerology】'),
    `${L('生日：', 'Born: ')}${r.dateStr}`,
    `${L('生命道路：', 'Life Path: ')}${r.lifePathLabel}（${NUM_LIFE_PATH[r.lifePath].theme}）・${L('前世：', 'past life: ')}${numPastLife(r).title}`
  ];
  if (n) {
    lines.push(`${L('個性：', 'Personality: ')}${n.personalityLabel}（${NUM_PERSONALITY[n.personality].type}）`);
    lines.push(`${L('靈魂驅策力：', 'Soul Urge: ')}${n.soulLabel}`);
    lines.push(`${L('表現數字：', 'Expression: ')}${n.expressionLabel}・${L('成熟數字：', 'Maturity: ')}${n.maturity}`);
  }
  lines.push(`${L('制約數字：', 'Conditioning: ')}${r.conditioning}（${NUM_CONDITIONING[r.conditioning].topic}）`);
  lines.push(`${L('個人年：', 'Personal Year: ')}${py.py}（${py.period.start}～${py.period.end}, ${NUM_PERSONAL_YEAR[py.py].topic}）・Key ${py.key}`);
  const cur = r.stages.find(s => s.current);
  if (cur) lines.push(L(`目前第 ${cur.no} 階段：高峰 ${cur.pinnacle}・挑戰 ${cur.challenge}`, `Now in stage ${cur.no}: Pinnacle ${cur.pinnacle}・Challenge ${cur.challenge}`));
  lines.push(`${L('肯定宣言：', 'Affirmation: ')}${NUM_AFFIRMATION[r.lifePath]}`);
  return lines.join('\n');
}

function buildNumFlex(r) {
  const n = r.name;
  const py = r.personalYear.current;
  const cell = (label, value) => flexBox([
    flexText(label, { size: 'xxs', color: FLEX_COLORS.muted, align: 'center', wrap: false }),
    flexText(String(value), { size: 'lg', weight: 'bold', color: FLEX_COLORS.gold, align: 'center', wrap: false })
  ], { flex: 1 });
  const rowOf = items => flexBox(items, { layout: 'horizontal', spacing: 'sm', margin: 'md' });
  const bubble = flexBubble([
    flexText(L('✦ 星語占卜 ✦ 生命靈數', '✦ Star Whispers ✦ Numerology'), { size: 'sm', weight: 'bold', color: FLEX_COLORS.gold }),
    flexText(`${L('生日', 'Born')} ${r.dateStr}`, { size: 'xs', color: FLEX_COLORS.muted }),
    rowOf([cell(L('生命道路', 'Life Path'), r.lifePathLabel), cell(L('制約', 'Cond.'), r.conditioning), cell(L('個人年', 'Pers. Yr'), py.py), cell('Key', py.key)]),
    n ? rowOf([cell(L('個性', 'Pers.'), n.personalityLabel), cell(L('靈魂', 'Soul'), n.soulLabel), cell(L('表現', 'Expr.'), n.expressionLabel), cell(L('成熟', 'Mat.'), n.maturity)]) : null,
    { type: 'separator', margin: 'md', color: '#2a3152' },
    flexText(`🔮 ${L('前世：', 'Past life: ')}${numPastLife(r).title}`, { margin: 'md' }),
    flexText(`🌟 ${NUM_LIFE_PATH[r.lifePath].theme}：${NUM_LIFE_PATH[r.lifePath].gift}`, { margin: 'sm' }),
    flexText(`📅 ${L('個人年', 'Personal Year')} ${py.py}（${py.period.start}～${py.period.end}）：${NUM_PERSONAL_YEAR[py.py].plain}`, { margin: 'sm' }),
    flexText(`🗝️ ${NUM_KEY[py.key]}`, { margin: 'sm', size: 'xs', color: FLEX_COLORS.gold })
  ], null, 'mega');
  return {
    type: 'flex',
    altText: clipText(L(`✦ 星語占卜 ✦ 生命靈數：生命道路 ${r.lifePathLabel}・個人年 ${py.py}`, `✦ Star Whispers ✦ Numerology: Life Path ${r.lifePathLabel}・Personal Year ${py.py}`), 300),
    contents: bubble
  };
}


// =========================================================================
// 【🌐 切換中英文時，把目前畫面上的結果用新語言重畫（v3.9.0）】
// 按右上角 EN／中文 → i18n.js 的 setLang() 會發出 langchange 事件
// =========================================================================
function refreshDeckTexts() {
  const cfg = getCurrentDeckConfig();
  renderDeckSwitcher();
  const bar = document.getElementById('deckMetaBar');
  if (bar && cfg) {
    bar.innerHTML = `
    <span><strong style="color:var(--gold);">${cfg.label}</strong> · ${cfg.desc}</span>
    <span style="color:var(--cyan); font-weight:600;">${cfg.badge}</span>
  `;
  }
  const spreadSel = document.getElementById('tarotSpread');
  if (spreadSel && cfg) {
    const keep = spreadSel.value;
    spreadSel.innerHTML = cfg.spreads.map(sp => `<option value="${sp.id}">${sp.name}</option>`).join('');
    if (cfg.spreads.some(sp => sp.id === keep)) spreadSel.value = keep;
  }
}

function rerenderSelectKeepValue(id, fn) {
  const sel = document.getElementById(id);
  if (!sel || typeof fn !== 'function') return;
  const keep = sel.value;
  try { fn(); } catch (e) { console.warn('重畫選單失敗:', id, e); }
  if (Array.from(sel.options).some(o => o.value === keep)) sel.value = keep;
}

// =========================================================================
// 【v3.10.0 英文版第三批：星盤流年、戀愛合盤、占星骰子】
// 英文資料在 astro_en.js（ASTRO_EN，切到英文才下載）。
// 切換語言時把下面這些中文表「就地」換成英文（或換回中文），
// 其他程式照常讀同一個表，不用改。
// =========================================================================
function astroLangTables() {
  return {
    ZODIAC_SIGNS, PLANET_META, PLANET_NAME, HOUSE_THEMES, HOUSE_FIELD_LIBRARY, TRANSIT_FIVE_GUIDES,
    LIFE_CYCLE_MILESTONES, MODALITY_LABEL, ELEMENT_LABEL, DIGNITY_LEVELS, DIGNITY_NOTES, NOTES_ASPECTS,
    HOUSE_PEOPLE_NOTES, EMPTY_HOUSE_NOTES, ASC_HEALTH_NOTES, VENUS_HOUSE_NOTES, MARS_HOUSE_NOTES,
    TRANSIT_HOUSE_NOTES, SYNASTRY_CATEGORY, SYNASTRY_CATEGORY_NOTE, DICE_PLANETS, DICE_HOUSES
  };
}
const astroZhBackup = {};
function astroOverlay(target, src) {
  Object.keys(src).forEach(k => {
    const v = src[k];
    if (v && typeof v === 'object' && target[k] && typeof target[k] === 'object') astroOverlay(target[k], v);
    else if (typeof v === 'string') target[k] = v;
  });
}
function astroApplyLang() {
  const tables = astroLangTables();
  const en = LANG === 'en' && typeof ASTRO_EN !== 'undefined' ? ASTRO_EN : null;
  Object.keys(tables).forEach(name => {
    if (!astroZhBackup[name]) astroZhBackup[name] = JSON.parse(JSON.stringify(tables[name]));
    astroOverlay(tables[name], astroZhBackup[name]);       // 先還原中文
    if (en && en[name]) astroOverlay(tables[name], en[name]); // 英文模式再蓋上英文
  });
}
astroApplyLang();

// 出生城市顯示名稱（星盤裡存的是中文）
function cityDisplayName(city) {
  if (!city) return '';
  if (LANG === 'en' && typeof ASTRO_EN !== 'undefined' && ASTRO_EN.CITY_NAME_EN) {
    if (ASTRO_EN.CITY_NAME_EN[city]) return ASTRO_EN.CITY_NAME_EN[city];
    const m = String(city).match(/^自訂座標（(.*)）$/);
    if (m) return `Custom (${m[1]})`;
  }
  return city;
}

window.addEventListener('langchange', () => {
  if (typeof numApplyLang === 'function') numApplyLang();
  astroApplyLang();
  if (typeof intuitiveApplyLang === 'function') intuitiveApplyLang();
  applyDeckConfigLang();
  ANGEL_TOPIC_LABEL = LANG === 'en' ? ANGEL_TOPIC_LABEL_EN : ANGEL_TOPIC_LABEL_ZH;

  if (lastUserLabel !== null) {
    const statusEl = document.getElementById('userStatus');
    if (statusEl) statusEl.textContent = L(`歡迎，${lastUserLabel}（已綁定 @209opdwb）`, `Welcome, ${lastUserLabel} (linked to @209opdwb)`);
  }

  if (chartSyncState) setChartSyncLabel(chartSyncState.kind, chartSyncState.n);
  if (Array.isArray(savedCharts)) {
    const sample = savedCharts.find(c => c && c.id === 'default-sample');
    if (sample) sample.profile_name = L('範例星盤（可點右上角＋新增）', 'Sample chart (tap + New chart to add yours)');
  }
  rerenderSelectKeepValue('chartProfileSelect', typeof renderChartSelectOptions === 'function' ? renderChartSelectOptions : null);
  rerenderSelectKeepValue('psChartSelect', typeof renderPsChartOptions === 'function' ? renderPsChartOptions : null);

  // 牌卡：選單文字換語言；直覺塔羅的結果用同一副牌重畫
  refreshDeckTexts();
  const tr = lastTarotResult;
  if (tr && tr.deckId === 'intuitive' && Array.isArray(tr.intuDeckIds)) {
    const cfg = DECK_CONFIGS.find(d => d.id === 'intuitive');
    const spread = cfg && cfg.spreads.find(sp => sp.id === tr.spreadId);
    const lb = document.getElementById('cardLightboxModal');
    const lbOpen = lb && !lb.classList.contains('hidden') && lightboxResult === tr ? lightboxIdx : null;
    if (cfg && spread) {
      drawIntuitiveCards(cfg, spread, tr.question, tr.intuDeckIds);
      if (lbOpen !== null && lbOpen !== undefined) openCardLightbox(lbOpen);
    }
  } else if (tr && Array.isArray(tr.rawDrawn)) {
    // v3.9.1：天使卡、偉特、奧修用同樣的牌重畫
    const cfg = DECK_CONFIGS.find(d => d.id === tr.deckId);
    const spread = cfg && cfg.spreads.find(sp => sp.id === tr.spreadId);
    const lb = document.getElementById('cardLightboxModal');
    const lbOpen = lb && !lb.classList.contains('hidden') && waiteSubMode !== 'ps' && lightboxResult === tr ? lightboxIdx : null;
    if (cfg && spread) {
      renderStandardTarotResult(cfg, spread, tr.rawDrawn, tr.question, tr.angelTopic || 'all');
      if (lbOpen !== null && lbOpen !== undefined) openCardLightbox(lbOpen);
    }
  }
  if (lastPsResult && document.getElementById('psBirthDate') && document.getElementById('psBirthDate').value) {
    const box = document.getElementById('psResultBox');
    const wasHidden = box && box.classList.contains('hidden');
    calculatePersonalitySoulCards().then(() => { if (wasHidden && box) box.classList.add('hidden'); });
  }

  // 生命靈數：重算一次畫面（不會重複存英文名字）
  rerenderSelectKeepValue('numChartSelect', typeof renderNumChartOptions === 'function' ? renderNumChartOptions : null);
  if (lastNumResult) {
    const modal = document.getElementById('numModal');
    const openId = modal && !modal.classList.contains('hidden') && numPages[numPageIdx] ? numPages[numPageIdx].id : null;
    numLangRerendering = true;
    try { calculateNumerology(); } finally { numLangRerendering = false; }
    if (openId) openNumSection(openId);
    const matchBox = document.getElementById('numMatchResult');
    if (matchBox && matchBox.innerHTML.trim()) calculateNumMatch();
  }

  // 占星百科（已載入時用新語言重畫）
  if (wikiLoaded) { try { renderWikiCatTabs(); renderWikiCards(); } catch (e) { console.warn(e); } }

  // 占卜日誌
  const journalPanel = document.getElementById('panel-journal');
  if (journalPanel && journalPanel.classList.contains('active')) {
    try { renderJournalCalendar(); selectJournalDate(selectedDateStr); } catch (e) { console.warn(e); }
  }

  // 選項按鈕（牌陣、主題等）
  document.querySelectorAll('select.visually-hidden-select').forEach(sel => { if (sel.id) renderChoiceChips(sel.id); });

  // v3.10.0：星盤、合盤、骰子用新語言重畫（骰子用同一組結果）
  if (currentChart) {
    try { renderCurrentAstroView(); } catch (e) { console.warn('星盤重畫失敗:', e); }
    const lovePanel = document.getElementById('panel-love');
    if (lovePanel && lovePanel.classList.contains('active')) { try { renderLoveAndSynastry(); } catch (e) { console.warn(e); } }
  }
  if (lastDiceResult) { try { renderDiceResult(lastDiceResult); } catch (e) { console.warn('骰子重畫失敗:', e); } }
});
