/* 聖誕祝福天使卡 → 月光札記
   天使卡頁面用 ?tab=journal&gift=a-12-代碼（天使卡第 12 張）或 gift=d-3-8-12-代碼（行星-星座-宮位）開啟，
   登入完成後跳出小視窗，按下「存進月光札記」才會寫入。
   網址只帶牌號，心情感受在這裡寫，不會經過網址或伺服器。 */
(function () {
  'use strict';
  var KEY = 'star_gift_v1';
  function param() {
    try {
      var q = new URLSearchParams(location.search), g = q.get('gift');
      if (!g && q.get('liff.state')) g = new URLSearchParams(q.get('liff.state').replace(/^[^?]*\?/, '')).get('gift');
      return g || '';
    } catch (e) { return ''; }
  }
  function store(v) { try { if (v === undefined) return sessionStorage.getItem(KEY) || ''; if (v) sessionStorage.setItem(KEY, v); else sessionStorage.removeItem(KEY); } catch (e) {} return ''; }
  function clear() {
    store('');
    try { var u = new URL(location.href); if (u.searchParams.has('gift')) { u.searchParams.delete('gift'); history.replaceState(null, '', u.pathname + u.search + u.hash); } } catch (e) {}
  }
  function build(code) {
    var m = /^a-(\d{1,2})-([a-z0-9]{4,16})$/.exec(code), d = /^d-(\d{1,2})-(\d{1,2})-(\d{1,2})-([a-z0-9]{4,16})$/.exec(code);
    var now = new Date(), log = { log_date: getLocalDateStr(now), created_at: now.toISOString() };
    if (m) {
      var c = ANGEL_DECK[m[1] - 1]; if (!c) return null;
      log.id = 'local-gift-' + m[2]; log.type = 'tarot'; log.question = L('聖誕祝福天使卡', 'Christmas angel card');
      log.summary = '【' + L('天使卡', 'Angel cards') + '】' + L('天使的訊息', 'Angel message') + '：' + c.name;
      log.result_data = { deck: 'angel', spread: 'angel_1', allowReversed: false, angelTopic: 'all', cards: [{ id: c.card_id, position: L('天使的訊息', 'Angel message'), name: c.name, reversed: false, major: false, hard: false, img: c.icon }] };
      return { log: log, name: c.name, text: c.core_meaning, img: c.icon };
    }
    if (d) {
      var p = DICE_PLANETS[d[1] - 1], s = ZODIAC_SIGNS[d[2] - 1], h = DICE_HOUSES[d[3] - 1]; if (!p || !s || !h) return null;
      log.id = 'local-gift-' + d[4]; log.type = 'dice'; log.question = L('平安夜星座骰子', 'Christmas Eve astro dice');
      log.summary = p.symbol + p.name + ' ＋ ' + s.symbol + s.name + ' ＋ ' + h.name;
      log.result_data = { planet: p.key, sign: s.key, house: h.num };
      return { log: log, name: [p.name, s.name, h.name.replace(/（.*）| \(.*\)/, '')].join('・'), text: '' };
    }
    return null;
  }
  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text) e.textContent = text; return e; }
  function open(g) {
    if (readLocalLogs().some(function (l) { return l && l.id === g.log.id; })) { clear(); showToast(L('這一筆已經在月光札記裡了 🌙', 'Already in your journal 🌙')); return; }
    var w = el('div', 'z-index:1001;'); w.className = 'auth-gate'; w.id = 'giftModal'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'giftTitle');
    var b = el('div', 'max-width:340px;max-height:92vh;overflow:auto;'); b.className = 'auth-card';
    var t = el('div', 'font-size:1.05rem;', L('存進月光札記', 'Save to your journal')); t.className = 'auth-title'; t.id = 'giftTitle'; b.appendChild(t);
    if (g.img) { var i = el('img', 'display:block;width:112px;margin:10px auto;border-radius:10px;'); i.src = g.img; i.alt = ''; i.onerror = function () { i.remove(); }; b.appendChild(i); }
    b.appendChild(el('div', 'text-align:center;color:#f3d27a;font-weight:700;margin:8px 0;', g.name));
    var lb = el('label', 'display:block;text-align:left;margin:12px 0 6px;', L('想記下的感覺（可以不寫）', 'How does it feel? (optional)')); lb.htmlFor = 'giftNote'; b.appendChild(lb);
    var n = el('textarea', 'width:100%;min-height:96px;box-sizing:border-box;font-size:16px;'); n.id = 'giftNote'; n.className = 'journal-note'; n.maxLength = 1000; b.appendChild(n);
    var r = el('div', 'display:flex;gap:8px;margin-top:12px;'), no = el('button', 'flex:1;padding:11px;', L('先不要', 'Not now')), ok = el('button', 'flex:1.4;padding:11px;font-weight:700;background:#f3d27a;color:#1a1530;', L('存進札記', 'Save'));
    no.type = ok.type = 'button'; no.className = ok.className = 'secondary-btn'; r.appendChild(no); r.appendChild(ok); b.appendChild(r); w.appendChild(b); document.body.appendChild(w);
    no.onclick = function () { clear(); w.remove(); };
    ok.onclick = function () {
      ok.disabled = true;
      var note = n.value.trim(), logs = readLocalLogs();
      if (note) g.log.review = { verdict: '', note: note, at: new Date().toISOString() };
      logs.unshift(g.log);
      if (!writeLocalJournal(logs, null)) { ok.disabled = false; return; }
      clear(); w.remove(); scheduleJournalSync(); switchTab('journal');
      showToast(L('已存進今天的月光札記 🌙', 'Saved to today’s journal 🌙'));
    };
  }
  var code = param(); if (code) store(code); else code = store();
  if (!code) return;
  var n = 0, timer = setInterval(function () {
    /* 等到登入、綁定都完成（登入畫面收起來）才動作；最久等 10 分鐘 */
    var gate = document.getElementById('authGateOverlay');
    if (++n > 1500) return clearInterval(timer);
    if (!gate || !gate.classList.contains('hidden') || typeof readLocalLogs !== 'function' || typeof lineProfile === 'undefined' || !lineProfile) return;
    clearInterval(timer);
    try { var g = build(code); if (g) open(g); else clear(); } catch (e) { console.warn('聖誕祝福卡存入失敗:', e); clear(); }
  }, 400);
})();
