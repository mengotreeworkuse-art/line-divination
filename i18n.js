// =========================================================================
// 星語占卜：中／英文切換（i18n.js）
// ・v3.10.0：英文大段資料（en_data.js、intuitive_en.js）改成切到英文時才下載（ensureEnData）
// ・LANG：目前語言（'zh' 或 'en'），存在手機本機，預設中文
// ・L(中文, English)：程式裡有變數的句子用這個
// ・I18N_EN：固定文字的對照表；畫面上出現完全相同的中文時自動換成英文
//   （包括之後由程式產生的文字、跳出的提示訊息）
// ・切換語言時會發出 'langchange' 事件，各功能重新畫一次結果
// =========================================================================
let LANG = (function () {
  try { return localStorage.getItem('star_lang') === 'en' ? 'en' : 'zh'; } catch (e) { return 'zh'; }
})();

function L(zh, en) {
  return (LANG === 'en' && en !== undefined && en !== null) ? en : zh;
}

const I18N_EN = {
  // ---------- 標題、登入 ----------
  '✦ 星語占卜 ✦ | 占星命盤・占星骰子・多牌卡占卜・戀愛合盤・生命靈數・占星百科': '✦ Star Whispers ✦ | Astrology, Astro Dice, Tarot, Synastry, Numerology',
  '星語占卜': 'Star Whispers',
  '✦ 星語占卜 ✦': '✦ Star Whispers ✦',
  // ---------- 管理後台、登入錯誤（v3.9.0 補） ----------
  "此帳號沒有版主權限": "This account has no admin rights",
  "此帳號沒有版主權限。": "This account has no admin rights.",
  "Supabase 尚未連線。": "Supabase is not connected.",
  "目前尚無任何 LINE 綁定帳號。": "No LINE accounts are linked yet.",
  "載入名單失敗，請稍後再試。": "Couldn’t load the list. Please try again later.",
  "已停用該帳號 (Blocked)": "Account blocked",
  "已恢復開通該帳號": "Account re-enabled",
  "不能停用自己的版主帳號": "You can’t block your own admin account",
  "狀態更新失敗，請稍後再試": "Couldn’t update the status. Please try again later.",
  "已更新備註": "Note updated",
  "備註更新失敗，請稍後再試": "Couldn’t update the note. Please try again later.",
  "請先輸入這組碼要給誰": "First enter who this code is for",
  "產生失敗，請稍後再試": "Couldn’t create it. Please try again later.",
  "已複製！到 LINE 貼上傳給對方": "Copied! Paste it in LINE to send",
  "請長按上方文字框，選「拷貝」": "Long-press the text box above and choose Copy",
  "還沒有產生過綁定碼。": "No access codes created yet.",
  "已作廢": "Revoked",
  "作廢失敗，請稍後再試": "Couldn’t revoke it. Please try again later.",
  "「備註」是你自己看的名字（例如本名），會員看不到。點右側按鈕可停用／恢復帳號。": "The “note” is a name only you see (e.g. their real name); members can’t see it. Use the buttons on the right to block or re-enable an account.",
  "輸入對方的名字": "Enter their name",
  'Official LINE @209opdwb 專屬占卜系統': 'Official LINE @209opdwb divination system',
  '正在連線驗證 LINE 帳號權限...': 'Connecting and verifying your LINE account...',
  '使用 LINE 帳號登入並綁定': 'Log in with LINE and link your account',
  '您的稱呼（讓版主知道是誰，例：小明）': 'Your name (so the host knows who you are, e.g. Amy)',
  '請輸入您的稱呼或姓名': 'Enter your name or nickname',
  '個人綁定碼（6 碼，向版主索取）': 'Personal access code (6 characters, ask the host)',
  '例如：K7P2QX': 'e.g. K7P2QX',
  '✦ 驗證綁定碼並開通': '✦ Verify code and activate',
  '此帳號目前為停用狀態，無法進入系統。': 'This account is currently disabled and cannot enter the system.',
  '如有疑問請於官方 LINE 聯繫版主。': 'If you have questions, please contact the host on the official LINE account.',
  '驗證 LINE 帳號中...': 'Verifying LINE account...',
  'LINE 登入已過期，正在重新登入...': 'Your LINE login has expired. Logging in again...',
  'LINE 身分驗證失敗，請關閉後從官方帳號 @209opdwb 重新開啟。': 'LINE verification failed. Please close this page and reopen it from the official account @209opdwb.',
  '本系統為專屬預約／會員制，請先登入 LINE 並完成綁定。': 'This is a members-only service. Please log in with LINE and link your account first.',
  '請填寫您的稱呼，方便版主辨識帳號。': 'Please enter your name so the host can recognize your account.',
  '請輸入版主給你的個人綁定碼。': 'Please enter the personal access code the host gave you.',
  'LINE 或資料庫連線異常，請重新整理頁面。': 'Connection problem with LINE or the database. Please refresh the page.',
  '驗證中...': 'Verifying...',
  '綁定成功！歡迎進入星語占卜 ✦': 'Linked! Welcome to Star Whispers ✦',
  '這組綁定碼已經被其他帳號使用過了，每組碼只能綁定一個人，請向版主索取新的綁定碼。': 'This code has already been used by another account. Each code works for one person only; please ask the host for a new one.',
  '錯誤次數過多，請 1 小時後再試，或聯繫版主。': 'Too many attempts. Please try again in 1 hour or contact the host.',
  '此帳號目前為停用狀態，如有疑問請於官方 LINE 聯繫版主。': 'This account is disabled. If you have questions, please contact the host on the official LINE account.',
  'LINE 身分驗證失敗，請關閉後重新開啟本系統。': 'LINE verification failed. Please close and reopen this page.',
  '綁定失敗，請稍後再試或聯繫版主。': 'Linking failed. Please try again later or contact the host.',
  '會員': 'Member',

  // ---------- 頁籤、共用 ----------
  '📅 占卜日誌': '📅 Journal',
  '🌟 星盤流年': '🌟 Natal & Transits',
  '💞 戀愛合盤': '💞 Love Synastry',
  '🎲 占星骰子': '🎲 Astro Dice',
  '🃏 線上塔羅': '🃏 Tarot',
  '🔢 生命靈數': '🔢 Numerology',
  '📚 占星百科': '📚 Astro Wiki',
  '關閉': 'Close',
  '關閉 ✕': 'Close ✕',
  '刪除': 'Delete',
  '取消': 'Cancel',
  '確認': 'Confirm',
  '⏳ 載入中...': '⏳ Loading...',
  '💾 儲存至今日占卜日誌': '💾 Save to today’s journal',
  '傳送占卜結果至 LINE 聊天室': 'Send the reading to the LINE chat',
  '傳送至目前的群組': 'Send to this group',
  '傳送至目前的社群聊天室': 'Send to this OpenChat',
  '傳送至目前的一對一聊天室': 'Send to this chat',
  '傳送至 LINE 聊天室': 'Send to LINE chat',
  '複製結果文字': 'Copy result text',
  '📤 傳送至目前的群組': '📤 Send to this group',
  '📤 傳送至目前的社群聊天室': '📤 Send to this OpenChat',
  '📤 傳送至目前的一對一聊天室': '📤 Send to this chat',
  '📤 傳送至 LINE 聊天室': '📤 Send to LINE chat',
  '📋 複製結果文字': '📋 Copy result text',
  '👥 分享給好友': '👥 Share with friends',
  '目前無法使用「分享給好友」': '“Share with friends” is not available right now',
  '已分享給好友 ✦': 'Shared with friends ✦',
  '已取消分享': 'Sharing cancelled',
  '分享失敗，請稍後再試': 'Sharing failed. Please try again later.',
  '請先完成占卜，再傳送結果': 'Please complete a reading before sending it',
  '傳送失敗，請確認已授權 chat_message.write': 'Sending failed. Please make sure chat_message.write is allowed.',
  '已複製占卜結果，可以貼到任何聊天室': 'Reading copied. You can paste it into any chat.',
  '請在手機 LINE 中開啟以使用一鍵回傳': 'Open this page in LINE on your phone to send results with one tap',
  '請先完成占卜再儲存': 'Please complete a reading before saving',
  '已儲存至今日占卜日誌 📅': 'Saved to today’s journal 📅',
  '點擊放大檢視完整解讀': 'Tap to see the full reading',
  '🔍 點擊放大': '🔍 Tap to enlarge',
  '✦ 主牌': '✦ Major',
  '主牌': 'Major',
  '難題牌': 'Challenge card',
  '正位': 'Upright',
  '逆位': 'Reversed',
  '逆': 'R',
  '洗牌並讀取牌庫中...': 'Shuffling and loading the deck...',
  '洗牌並抽出牌卡': 'Shuffle and draw',
  '✦ 牌面詳解': '✦ Card details',
  '‹ 上一張': '‹ Previous',
  '下一張 ›': 'Next ›',
  '‹ 上一項': '‹ Previous',
  '下一項 ›': 'Next ›',
  '👆 點任一列或上面的牌，打開完整解讀；大卡片裡可以按「下一張」一路看下去': '👆 Tap a row or a card above to open the full reading; use “Next” in the card to read them in order',
  '👉 往左滑看每一張牌': '👉 Swipe left to see each card',

  // ---------- 星盤檔案 ----------
  '📂 星盤檔案管理': '📂 Chart profiles',
  '＋ 新增星盤': '＋ New chart',
  '⏳ 載入星盤清單中...': '⏳ Loading charts...',
  '星盤名稱 / 對象（例如：我自己、伴侶、親友）': 'Chart name / person (e.g. Me, Partner, Friend)',
  '請輸入名稱': 'Enter a name',
  '英文姓名（護照上的英文名字，生命靈數用，選填）': 'Name in English letters (as on your passport, for numerology, optional)',
  '例如：WANG TA MING': 'e.g. JOHN SMITH',
  '⚠️ 一定要用': '⚠️ Always use the ',
  '護照上的英文名字': 'name exactly as on your passport',
  '，一個字母都不能差。拼法不同（例如 HSU 和 XU、CHIA 和 JIA），算出來的個性、靈魂驅策力和業的圖表都會不一樣。': '. Every letter counts: different spellings (e.g. HSU vs XU) give a different Personality, Soul Urge and Karmic Chart.',
  '，一個字母都不能差。拼法不同（例如 HSU 和 XU、CHIA 和 JIA），算出來的個性、靈魂驅策力和業的圖表都會不一樣。空格、大小寫沒關係。': '. Every letter counts: different spellings (e.g. HSU vs XU) give a different Personality, Soul Urge and Karmic Chart. Spaces and upper/lower case don’t matter.',
  '出生日期': 'Date of birth',
  '出生時間（24小時制）': 'Time of birth (24-hour)',
  '出生地點快選（自動帶入經緯度）': 'Birthplace (fills in latitude and longitude)',
  '台灣 - 台北市 (25.03°N, 121.57°E)': 'Taiwan - Taipei (25.03°N, 121.57°E)',
  '台灣 - 新北市 (25.01°N, 121.47°E)': 'Taiwan - New Taipei (25.01°N, 121.47°E)',
  '台灣 - 基隆市 (25.13°N, 121.74°E)': 'Taiwan - Keelung (25.13°N, 121.74°E)',
  '台灣 - 桃園市 (24.99°N, 121.30°E)': 'Taiwan - Taoyuan (24.99°N, 121.30°E)',
  '台灣 - 新竹市 (24.81°N, 120.97°E)': 'Taiwan - Hsinchu (24.81°N, 120.97°E)',
  '台灣 - 台中市 (24.15°N, 120.67°E)': 'Taiwan - Taichung (24.15°N, 120.67°E)',
  '台灣 - 彰化縣 (24.05°N, 120.52°E)': 'Taiwan - Changhua (24.05°N, 120.52°E)',
  '台灣 - 嘉義市 (23.48°N, 120.45°E)': 'Taiwan - Chiayi (23.48°N, 120.45°E)',
  '台灣 - 台南市 (23.00°N, 120.23°E)': 'Taiwan - Tainan (23.00°N, 120.23°E)',
  '台灣 - 高雄市 (22.63°N, 120.30°E)': 'Taiwan - Kaohsiung (22.63°N, 120.30°E)',
  '台灣 - 屏東縣 (22.68°N, 120.49°E)': 'Taiwan - Pingtung (22.68°N, 120.49°E)',
  '台灣 - 宜蘭縣 (24.70°N, 121.74°E)': 'Taiwan - Yilan (24.70°N, 121.74°E)',
  '台灣 - 花蓮縣 (23.99°N, 121.60°E)': 'Taiwan - Hualien (23.99°N, 121.60°E)',
  '台灣 - 台東縣 (22.80°N, 121.07°E)': 'Taiwan - Taitung (22.80°N, 121.07°E)',
  '台灣 - 澎湖縣 (23.57°N, 119.58°E)': 'Taiwan - Penghu (23.57°N, 119.58°E)',
  '台灣 - 金門縣 (24.44°N, 118.32°E)': 'Taiwan - Kinmen (24.44°N, 118.32°E)',
  '港澳 - 香港 (22.32°N, 114.17°E)': 'Hong Kong (22.32°N, 114.17°E)',
  '日本 - 東京 (35.68°N, 139.65°E)': 'Japan - Tokyo (35.68°N, 139.65°E)',
  '韓國 - 首爾 (37.57°N, 126.98°E)': 'Korea - Seoul (37.57°N, 126.98°E)',
  '新加坡 (1.35°N, 103.82°E)': 'Singapore (1.35°N, 103.82°E)',
  '美國 - 紐約 (40.71°N, 74.01°W)': 'USA - New York (40.71°N, 74.01°W)',
  '美國 - 洛杉磯 (34.05°N, 118.24°W)': 'USA - Los Angeles (34.05°N, 118.24°W)',
  '英國 - 倫敦 (51.51°N, 0.13°W)': 'UK - London (51.51°N, 0.13°W)',
  '緯度（北緯為正）': 'Latitude (north is positive)',
  '經度（東經為正）': 'Longitude (east is positive)',
  '出生時區（自動判斷當年是否為夏令時間）': 'Birth time zone (daylight saving time is handled automatically)',
  '台灣（UTC+8，含 1945–1979 夏令時間）': 'Taiwan (UTC+8, incl. DST 1945–1979)',
  '香港（UTC+8，含歷史夏令時間）': 'Hong Kong (UTC+8, incl. historical DST)',
  '中國大陸（UTC+8，含 1986–1991 夏令時間）': 'Mainland China (UTC+8, incl. DST 1986–1991)',
  '新加坡、馬來西亞（UTC+8）': 'Singapore, Malaysia (UTC+8)',
  '日本（UTC+9）': 'Japan (UTC+9)',
  '韓國（UTC+9，含歷史夏令時間）': 'Korea (UTC+9, incl. historical DST)',
  '英國（UTC+0，自動含夏令時間）': 'UK (UTC+0, DST included)',
  '美東紐約（UTC-5，自動含夏令時間）': 'US Eastern / New York (UTC-5, DST included)',
  '美西洛杉磯（UTC-8，自動含夏令時間）': 'US Pacific / Los Angeles (UTC-8, DST included)',
  '💡 出生時間請填當時「時鐘上顯示的時間」，夏令時間系統會自動換算，不用自己減一小時。': '💡 Enter the time shown on the clock at birth. Daylight saving time is converted automatically; don’t subtract an hour yourself.',
  '💾 儲存並排盤': '💾 Save and cast chart',
  '請完整填寫出生日期與經緯度': 'Please fill in the date of birth and coordinates',
  '📱 本機儲存模式': '📱 Saved on this device',
  '範例星盤（可點右上角＋新增）': 'Sample chart (tap ＋ to add your own)',
  '未命名星盤': 'Untitled chart',
  '刪除星盤': 'Delete chart',
  '確定刪除': 'Delete',
  '刪除失敗，請檢查網路後再試': 'Delete failed. Please check your connection and try again.',

  // ---------- 星盤頁（畫面文字；解讀內容在第三批） ----------
  '☉ 本命盤解析': '☉ Natal chart',
  '🌌 流年運勢疊盤': '🌌 Transits',
  '📅 選擇流年觀察日期': '📅 Choose a date for transits',
  '今天': 'Today',
  '30天後': 'In 30 days',
  '半年後': 'In 6 months',
  '一年後': 'In 1 year',
  '內圈：本命行星': 'Inner ring: natal planets',
  '外圈：流年行星': 'Outer ring: transiting planets',
  '🪐 本命行星落點與 12 宮位場域（點擊展開詳解）': '🪐 Natal planets and the 12 houses (tap for details)',
  '💡 點擊任一行星列，查看該宮位的講義關鍵字、象徵場域、工作／財帛／健康／戀愛提示': '💡 Tap a planet row to see keywords for that house and notes on work, money, health and love',
  '📜 核心特質解讀': '📜 Core traits',
  '📒 上課手札・盤面重點': '📒 Class notes: chart highlights',
  '依「靈魂占星學上課手札」的通則自動整理；點標題展開。完整說明請看「📚 占星百科」的上課手札條目。': 'Summarized automatically from the Soul Astrology class notes; tap a title to expand. See the class-notes entries in 📚 Astro Wiki for details.',
  '⚡ 流年觸發本命重要相位': '⚡ Key transit aspects to the natal chart',
  '🧭 五大流年推運（軟／硬相位）與生命週期提醒': '🧭 The five major transits (soft / hard aspects) and life-cycle notes',
  '🔭 流年行星進入本命宮位': '🔭 Transiting planets through natal houses',
  '傳送星盤 / 流年分析至 LINE 聊天室': 'Send the chart / transit reading to the LINE chat',
  '💞 五大星際戀人計分（木／土／天／海／冥）': '💞 Five “star lover” scores (Jupiter / Saturn / Uranus / Neptune / Pluto)',
  '目前分析對象：': 'Current chart: ',
  '（切換上方或星盤分頁的檔案可即時重新計分）': ' (switch the chart above or on the Natal tab to rescore)',
  '💑 雙人配對合盤（Synastry）互動檢視': '💑 Synastry between two charts',
  '選擇比對對象星盤': 'Choose the other person’s chart',
  '傳送星際戀人與合盤分析至 LINE 聊天室': 'Send the love and synastry reading to the LINE chat',

  // ---------- 占星骰子（畫面文字） ----------
  '心中默念你想占卜的問題（選填）': 'Silently hold your question in mind (optional)',
  '例如：如何推進近期的工作專案？': 'e.g. How can I move my work project forward?',
  '💡 問「如何」，不問「是否」：如何被完成？如何才能做到？他對我感覺如何？': '💡 Ask “how”, not “whether”: How can it be done? How can I get there? How does he feel about me?',
  '擲出占星骰子': 'Roll the astro dice',
  '行星（能量）': 'Planet (energy)',
  '星座（表現）': 'Sign (expression)',
  '宮位（領域）': 'House (area of life)',
  '等待擲骰': 'Waiting to roll',
  '太陽': 'Sun',
  '牡羊座': 'Aries',
  '✦ 占星骰子解讀': '✦ Astro dice reading',

  // ---------- 塔羅（畫面文字） ----------
  '🃏 多牌卡占卜室': '🃏 Tarot room',
  '🔮 牌陣占卜': '🔮 Spreads',
  '✨ 個性＆靈魂牌': '✨ Personality & Soul cards',
  '選擇牌陣': 'Choose a spread',
  '想問的面向': 'Area to ask about',
  '💼 工作': '💼 Work',
  '💞 感情': '💞 Love',
  '🌿 健康': '🌿 Health',
  '📚 學業': '📚 Study',
  '整體': 'Overall',
  '整體（工作・感情・健康・學業）': 'Overall (work・love・health・study)',
  '工作・感情・健康・學業': 'work・love・health・study',
  '🪽 抽牌前先靜心：洗牌時想著問題，請天使協助你找到解答。天使卡不問選擇題，請問「指引」，例如「現況是……，請守護天使給我指引」。幫別人問時，唸對方的名字 3 次、出生年月日 1 次，再唸問題。': '🪽 Quiet your mind first and hold your question while shuffling, asking the angels to help you find the answer. Angel cards don’t answer either/or questions; ask for guidance, e.g. “This is my situation… guardian angels, please guide me.” When asking for someone else, say their name 3 times and their date of birth once, then the question.',
  '✨ 抽牌前先安靜下來、集中精神，讀牌時信任自己的直覺與創造力。心裡默念自己的名字 3 次、生日 1 次；幫別人問時，先念自己再念對方。直覺塔羅只看正位。': '✨ Before drawing, settle down and focus; trust your intuition and creativity when reading. Silently say your name 3 times and your date of birth once; when asking for someone else, say yours first, then theirs. Intuitive Tarot is read upright only.',
  '心中默念你想詢問的事項（選填）': 'Silently hold your question in mind (optional)',
  '例如：近期工作或關係的內在指引？': 'e.g. Inner guidance for my work or relationship lately?',
  '從星盤檔案一鍵帶入生日（選填）': 'Fill in the birthday from a chart profile (optional)',
  '或手動輸入西元出生年月日': 'Or enter the date of birth',
  '✨ 計算個性與靈魂塔羅牌': '✨ Find my Personality & Soul cards',
  '✦ 牌陣解讀': '✦ Spread reading',
  '✨ 個性與靈魂塔羅深度解讀': '✨ Personality & Soul card reading',
  '傳送個性＆靈魂塔羅至 LINE 聊天室': 'Send Personality & Soul cards to the LINE chat',
  '— 不帶入，手動輸入 —': '— Enter manually —',

  // ---------- 生命靈數（畫面文字） ----------
  '輸入生日，就能算出生命道路、生命四階段和今年的個人年；再填英文姓名，還能看個性、靈魂驅策力、表現數字、業的圖表和性情氣質。': 'Enter a date of birth to get the Life Path, the four life stages and this year’s Personal Year. Add a name in English letters to also see Personality, Soul Urge, Expression, the Karmic Chart and Temperament.',
  '從星盤檔案一鍵帶入生日和英文名字（選填）': 'Fill in birthday and name from a chart profile (optional)',
  '西元出生年月日': 'Date of birth',
  '英文姓名（護照上的英文名字，選填）': 'Name in English letters (as on your passport, optional)',
  '🔢 計算生命靈數': '🔢 Calculate',
  '👆 依講義的解盤順序 A → J，點任一項打開說明': '👆 In the reading order A → J; tap an item to open it',
  '合盤速配指數（選填）': 'Compatibility score (optional)',
  '用你的靈魂驅策力，對照對方的靈魂驅策力、生命道路和個性。': 'Compares your Soul Urge with the other person’s Soul Urge, Life Path and Personality.',
  '對方的西元出生年月日': 'Their date of birth',
  '對方的英文姓名（護照上的英文名字）': 'Their name in English letters (as on their passport)',
  '例如：LIN MEI HUA': 'e.g. JANE DOE',
  '💞 計算速配指數': '💞 Calculate compatibility',
  '傳送生命靈數至 LINE 聊天室': 'Send numerology to the LINE chat',
  '請先輸入完整的出生年月日': 'Please enter a complete date of birth',
  '出生年份請輸入 1900 年到今年之間': 'Please enter a birth year between 1900 and this year',
  '請先在上方填入自己的英文姓名並計算': 'Please enter your own name above and calculate first',
  '請輸入對方的生日和英文姓名': 'Please enter their date of birth and name',

  // ---------- 占星百科 ----------
  '📚 靈魂占星學知識百科': '📚 Soul Astrology Wiki',
  '搜尋關鍵字、行星、宮位或標籤（例：水逆、合資、T三角）': 'Search keywords, planets, houses or tags',
  '✦ 載入占星知識百科中...': '✦ Loading the astro wiki...',
  'Supabase 尚未連線，無法載入百科。': 'Not connected to the database; the wiki can’t be loaded.',
  '載入失敗，請稍後再試。': 'Loading failed. Please try again later.',

  // ---------- 占卜日誌 ----------
  '◀ 上個月': '◀ Previous month',
  '下個月 ▶': 'Next month ▶',
  '⏳ 載入日誌中...': '⏳ Loading journal...',
  '日': 'Sun', '一': 'Mon', '二': 'Tue', '三': 'Wed', '四': 'Thu', '五': 'Fri', '六': 'Sat',
  '📅 今日心情與占卜紀錄': '📅 Today’s mood and readings',
  '今日心情分數（1–5 分）': 'Mood score today (1–5)',
  '1分': '1', '2分': '2', '3分': '3', '4分': '4', '5分': '5',
  '心情隨筆 / 覺察紀錄': 'Notes / reflections',
  '（🔒 僅存手機本機，不上傳雲端）': ' (🔒 kept on this device only, never uploaded)',
  '寫下今天的心情、發生的事或占卜後的靈感（只會保存在您自己的裝置上）...': 'Write about your mood, what happened, or insights from a reading (saved on your device only)...',
  '💾 儲存這天的心情紀錄': '💾 Save this day’s entry',
  '🔮 當日占卜紀錄（骰子／牌卡）': '🔮 Readings on this day',
  '尚無紀錄': 'No entries yet',
  '☁️ 占卜與分數雲端同步｜🔒 隨筆僅存本機': '☁️ Readings and scores synced｜🔒 notes on this device only',
  '📱 本機暫存模式': '📱 Saved on this device',
  '📱 本機模式（隨筆僅存本機 🔒）': '📱 Device mode (notes stay on this device 🔒)',
  '本月尚無心情評分': 'No mood scores this month yet',
  '這天還沒有儲存占卜紀錄。': 'No readings saved on this day.',
  '🎲 占星骰子': '🎲 Astro Dice',
  '🃏 牌卡占卜': '🃏 Tarot',
  '刪除占卜紀錄': 'Delete reading',
  '確定要刪除這筆占卜紀錄嗎？刪除後無法復原。': 'Delete this reading? This can’t be undone.',
  '已刪除該筆占卜紀錄': 'Reading deleted',

  // ---------- 版主後台（版主多半用中文，這裡只翻固定文字） ----------
  '🛡️ 版主帳號審核管理': '🛡️ Host admin',
  '👥 會員名單': '👥 Members',
  '🎟️ 綁定碼': '🎟️ Access codes',
  '⏳ 載入綁定名單中...': '⏳ Loading members...',
  '產生': 'Create',
  '📜 綁定碼紀錄': '📜 Code history',
  // v3.10.0 補
  '這組綁定碼要給誰？（只有你看得到，例：王小美）': 'Who is this code for? (only you can see this, e.g. Jane)',
  '給': 'For',
  '的綁定碼': '— access code',
  '📋 複製訊息，貼到 LINE 傳給對方': '📋 Copy the message and paste it into LINE',
  '⏳ 載入百科中...': '⏳ Loading the wiki...',
  // v3.11.0 日誌備份
  '💾 備份／還原日誌': '💾 Back up / restore journal',
  '（🔒 只存在這支手機）': '(🔒 stays on this device)',
  '日誌只存在這支手機，版主也看不到。換手機、刪除 LINE 或清除 LINE 資料前，請先匯出備份。': 'Your journal stays on this device; not even the host can see it. Export a backup before changing phones, deleting LINE or clearing LINE data.',
  '📤 匯出': '📤 Export',
  '存成檔案（可選「儲存到雲端硬碟」）': 'Save as a file (you can choose Google Drive)',
  '📋 複製備份文字': '📋 Copy backup text',
  '存不了檔案時用「複製」，再貼到 Google 文件、記事本，或傳給自己的 LINE Keep。': 'If saving a file doesn’t work, copy instead and paste it into Google Docs, Notes or your LINE Keep.',
  '📥 匯入（新手機用）': '📥 Import (on a new phone)',
  '選擇備份檔': 'Choose a backup file',
  '或把複製的備份文字貼在這裡': 'Or paste the copied backup text here',
  '匯入貼上的文字': 'Import pasted text',
  '匯入會和手機上的紀錄合併，不會覆蓋，重複的會自動略過。': 'Importing merges with what’s on this phone; nothing is overwritten and duplicates are skipped.',
  '🔮 這天的占卜紀錄': '🔮 Readings on this day',
  // v3.11.0 加密同步
  '☁️ 開啟加密同步': '☁️ Turn on encrypted sync',
  '🔐 日誌加密同步': '🔐 Encrypted journal sync',
  '設定一組「日誌密碼」，日誌會先在你的裝置上加密再存到雲端，': 'Set a journal password. Your journal is encrypted on your device before it goes to the cloud, ',
  '版主也看不到內容': 'so not even the host can read it',
  '。在電腦或新手機輸入同一組密碼，就能看到同一份日誌。': '. Enter the same password on your computer or a new phone to see the same journal.',
  '⚠️ 請記好這組密碼：忘記了沒有人能幫你找回（連版主也不行），只能重設。': '⚠️ Keep this password safe: nobody can recover it for you (not even the host); you can only reset it.',
  '日誌密碼（至少 6 個字）': 'Journal password (at least 6 characters)',
  '再輸入一次': 'Enter it again',
  '開啟加密同步': 'Turn on encrypted sync',
  '這個 LINE 帳號已經在其他裝置開啟加密同步。輸入當時設定的日誌密碼，這台裝置的日誌就會和其他裝置合併。': 'Encrypted sync is already on for this LINE account. Enter the journal password you set, and this device’s journal will merge with your other devices.',
  '日誌密碼': 'Journal password',
  '解鎖並同步': 'Unlock and sync',
  '忘記密碼？': 'Forgot the password?',
  '✅ 這台裝置已開啟加密同步。儲存或刪除紀錄後會自動同步，打開日誌頁時也會更新。': '✅ Encrypted sync is on for this device. It syncs automatically when you save or delete, and when you open the journal.',
  '🔄 立即同步': '🔄 Sync now',
  '🔑 重設日誌密碼': '🔑 Reset journal password',
  '停用這台裝置的同步': 'Stop syncing on this device',
  '設定新的日誌密碼。雲端的日誌會換成': 'Set a new journal password. The cloud copy will be replaced with ',
  '這台裝置上的日誌': 'the journal on this device',
  '；其他裝置要輸入新密碼後，它們的紀錄才會再合併回來。': '; entries on your other devices merge back after you enter the new password there.',
  '新的日誌密碼（至少 6 個字）': 'New journal password (at least 6 characters)',
  '重設密碼': 'Reset password',
  '從星盤檔案或算過的人一鍵帶入（選填）': 'Fill in from a saved chart or someone you’ve calculated (optional)',
  '從「算過的人」移除': 'Remove from “People you’ve calculated”'
};

function TR(s) {
  if (LANG !== 'en' || typeof s !== 'string') return s;
  const k = s.trim();
  if (!k || !Object.prototype.hasOwnProperty.call(I18N_EN, k)) return s;
  return s.replace(k, I18N_EN[k]);
}

// ---------- 自動翻譯畫面上的文字（包括之後程式產生的文字） ----------
const I18N_ATTRS = ['placeholder', 'title', 'alt'];
const i18nZhText = new WeakMap();

function i18nNode(node) {
  if (node.nodeType === 3) {
    const v = node.nodeValue;
    if (!v || !/[一-鿿]/.test(v + (i18nZhText.get(node) || ''))) return;
    let zh = i18nZhText.get(node);
    // 文字被程式改過（不是我們翻的英文），就重新記錄中文原文
    if (zh === undefined || (v !== zh && v !== TR_forced(zh))) { zh = v; i18nZhText.set(node, zh); }
    const want = LANG === 'en' ? TR_forced(zh) : zh;
    if (node.nodeValue !== want) node.nodeValue = want;
  } else if (node.nodeType === 1) {
    if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;
    I18N_ATTRS.forEach(a => {
      if (!node.hasAttribute(a)) return;
      const key = 'zh' + a;
      const cur = node.getAttribute(a);
      let zh = node.dataset[key];
      if (zh === undefined || (cur !== zh && cur !== TR_forced(zh))) { zh = cur; if (/[一-鿿]/.test(zh)) node.dataset[key] = zh; else return; }
      const want = LANG === 'en' ? TR_forced(zh) : zh;
      if (cur !== want) node.setAttribute(a, want);
    });
    node.childNodes.forEach(i18nNode);
  }
}

function TR_forced(s) {
  const k = String(s).trim();
  return Object.prototype.hasOwnProperty.call(I18N_EN, k) ? String(s).replace(k, I18N_EN[k]) : s;
}

function i18nApply(root) {
  i18nNode(root || document.body);
  if (!root || root === document.body) {
    document.title = LANG === 'en' ? TR_forced(i18nZhTitle()) : i18nZhTitle();
    document.documentElement.lang = LANG === 'en' ? 'en' : 'zh-Hant';
  }
}

let i18nTitle = null;
function i18nZhTitle() {
  if (i18nTitle === null) i18nTitle = document.title;
  return i18nTitle;
}

let i18nBusy = false;
const i18nObserver = new MutationObserver(muts => {
  if (LANG !== 'en' || i18nBusy) return;
  i18nBusy = true;
  try {
    muts.forEach(m => {
      if (m.type === 'characterData') i18nNode(m.target);
      else m.addedNodes.forEach(i18nNode);
    });
  } finally { i18nBusy = false; }
});

// ---------- v3.10.0：英文資料改成「切到英文才下載」 ----------
// en_data.js（奧修、偉特、百科、星盤解讀）、intuitive_en.js（直覺塔羅）、astro_en.js（星盤流年、合盤、骰子）合計約 430 KB，
// 中文使用者完全用不到，所以不再一打開就載入。
const EN_DATA_FILES = ['en_data.js', 'intuitive_en.js', 'astro_en.js'];
let enDataPromise = null;

function ensureEnData() {
  if (enDataPromise) return enDataPromise;
  const ver = String(window.__APP_VERSION__ || '').replace(/^v/, '');
  enDataPromise = Promise.all(EN_DATA_FILES.map(f => new Promise(resolve => {
    const el = document.createElement('script');
    el.src = f + (ver ? '?v=' + ver : '');
    el.async = false;
    el.onload = () => resolve(true);
    el.onerror = () => { console.warn('英文資料載入失敗：' + f); resolve(false); };
    document.head.appendChild(el);
  }))).then(results => {
    const ok = results.every(Boolean);
    if (!ok) enDataPromise = null;  // 下次切換時再試一次
    // 直覺塔羅的牌庫要用剛載入的英文重建
    if (typeof intuitiveApplyLang === 'function') { try { intuitiveApplyLang(); } catch (e) {} }
    if (typeof astroApplyLang === 'function') { try { astroApplyLang(); } catch (e) {} }
    return ok;
  });
  return enDataPromise;
}

// 主程式開通畫面前會等這個；中文模式立刻完成
window.__enReady = Promise.resolve(true);

let langSwitching = false;
async function setLang(lang) {
  const next = lang === 'en' ? 'en' : 'zh';
  if (next === 'en' && langSwitching) return;
  if (next === 'en') {
    langSwitching = true;
    document.querySelectorAll('.lang-btn').forEach(b => { b.disabled = true; b.textContent = '…'; });
    const ok = await ensureEnData();
    document.querySelectorAll('.lang-btn').forEach(b => { b.disabled = false; });
    langSwitching = false;
    if (!ok && typeof showToast === 'function') showToast('Some English content couldn’t load; it will show in Chinese for now.');
  }
  LANG = next;
  try { localStorage.setItem('star_lang', LANG); } catch (e) {}
  i18nBusy = true;
  try { i18nApply(document.body); } finally { i18nBusy = false; }
  document.querySelectorAll('.lang-btn').forEach(b => { b.textContent = LANG === 'en' ? '中文' : 'EN'; });
  window.dispatchEvent(new Event('langchange'));
}

function toggleLang() {
  setLang(LANG === 'en' ? 'zh' : 'en');
}

// v3.10.0：i18n.js 放在 body 最後面、同步載入，畫面內容已經都在了，
// 這裡立刻翻譯（不用等其他程式下載完），英文使用者就不會先看到一閃而過的中文。
let i18nBooted = false;
function i18nBoot() {
  if (i18nBooted || !document.body) return;
  i18nBooted = true;
  i18nZhTitle();
  document.querySelectorAll('.lang-btn').forEach(b => { b.textContent = LANG === 'en' ? '中文' : 'EN'; });
  if (LANG === 'en') {
    i18nBusy = true; try { i18nApply(document.body); } finally { i18nBusy = false; }
    window.__enReady = ensureEnData();
  }
  i18nObserver.observe(document.body, { subtree: true, childList: true, characterData: true });
  document.documentElement.classList.remove('i18n-pending');
}
i18nBoot();
document.addEventListener('DOMContentLoaded', i18nBoot);
