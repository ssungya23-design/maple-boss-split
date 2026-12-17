
    /* ============================================================
       📅 메이플 일정표 — 일일 기본 메소 상한(메제) · 사냥 기록 · 보스 초기화 · 업데이트 일정

       일일 누적 기본 메소 상한 (2024-01-25 필드 메소 획득 제한)
         1~99    20,000,000
         100~199 40,000,000
         200~259 80,000,000 + (레벨-200)/5 × 5,000,000
         260~300 150,000,000 + (레벨-260)/5 × 10,000,000
       기본 메소 = 메획·레벨 패널티 적용 전 금액. 상한에는 기본 메소만 쌓임.
       레벨 차이 메소 패널티: 2026-11-19(1.2.421) 기준
         내가 +6 → 50%, +7 → 40% … +10 → 10%, +11 이상 → 0%
         내가 -10 ~ +5 → 100%, -11 → 97% … -20 → 70%, -21 → 65% … -33 → 5%, -34 이하 → 0%

       넥슨 Open API(open.api.nexon.com)는 하루 사냥 기본 메소를 제공하지 않는다.
       그래서 메제는 ✅ 한 번에 채우기 버튼 + 직접 입력으로 기록한다.
       넥슨 공지(notice-update / notice-event / notice)는 CORS가 열려 있어
       브라우저에서 API 키만 있으면 바로 읽을 수 있다 (Pickle 앱 화면은 외부 통신 차단 → 기본 일정만).
       ============================================================ */
    (function () {
      "use strict";

      var ML_KEY = "mapleMesoLog.v1:";
      var ML_CFG = ML_KEY + "cfg";
      var ML_DAY = ML_KEY + "day:";
      var ML_EVT = ML_KEY + "evt:";
      var ML_UPD = ML_KEY + "upd";
      var DOW = ["일", "월", "화", "수", "목", "금", "토"];
      var CFG_DEFAULT = { level: 280, charName: "", meheuk: 100, aheuk: 0, mobLv: 0, kills6: 0 };

      var NEXON_API = "https://open.api.nexon.com/maplestory/v1";
      var NEXON_KEY_STORE = "maple_boss_split_v1:nexon_api_key";
      var OFFICIAL_UPDATE_URL = "https://maplestory.nexon.com/News/Update";

      /* 넥슨 API 키가 없거나 앱 화면일 때 쓰는 기본 공식 일정 */
      var BUILTIN_UPDATES = [
        { date: "2026-12-17", kind: "update", short: "헥사4·블아2", title: "본섭 업데이트 · HEXA 스탯 IV · 블루아카이브 Vol.2", url: OFFICIAL_UPDATE_URL },
        { date: "2027-01-14", kind: "update", short: "어셈블(테섭)", title: "테스트월드 · 어셈블 스킬", url: OFFICIAL_UPDATE_URL },
        { date: "2027-01-20", kind: "event", short: "블아수령마감", title: "블루아카이브 콜라보 상자 수령 마감", url: OFFICIAL_UPDATE_URL },
        { date: "2027-01-21", kind: "update", short: "어셈블(본섭)", title: "본섭 업데이트 · 어셈블 스킬", url: OFFICIAL_UPDATE_URL }
      ];

      var EVT_TAGS = [
        { key: "hunt", label: "사냥", cls: "ev-hunt" },
        { key: "boss", label: "보스", cls: "ev-boss" },
        { key: "event", label: "이벤트", cls: "ev-event" },
        { key: "etc", label: "기타", cls: "ev-etc" }
      ];

      var NEXON_ERR_TXT = {
        "OPENAPI00001": "넥슨 서버 오류",
        "OPENAPI00002": "키 권한 없음",
        "OPENAPI00003": "조회 불가",
        "OPENAPI00004": "요청 파라미터 오류",
        "OPENAPI00005": "API 키가 올바르지 않음",
        "OPENAPI00006": "요청 한도 초과",
        "OPENAPI00007": "허용되지 않은 IP",
        NETWORK: "네트워크 차단(앱 화면)",
        FAIL: "응답을 읽지 못함"
      };

      var ml = {
        year: 0,
        month: 0,
        sel: "",
        cfg: Object.assign({}, CFG_DEFAULT),
        arm: "",
        armTimer: null,
        scrollTimer: null,
        upd: null,
        busy: false
      };

      function $(id) { return document.getElementById(id); }
      function pad2(n) { return (n < 10 ? "0" : "") + n; }
      function esc(s) {
        return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
          return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
        });
      }
      function numVal(el) {
        if (!el) return 0;
        var v = Number(String(el.value == null ? "" : el.value).replace(/,/g, ""));
        return isFinite(v) ? v : 0;
      }
      function trunc(s, n) {
        s = String(s == null ? "" : s);
        return s.length > n ? s.slice(0, n - 1) + "…" : s;
      }
      function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

      /* ---------------- 날짜 ---------------- */
      function ymd(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
      function todayStr() { return ymd(new Date()); }
      function dateOf(s) {
        var p = String(s).split("-").map(Number);
        return new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
      }
      function daysIn(y, m) { return new Date(y, m + 1, 0).getDate(); }
      function dayKey(y, m, d) { return y + "-" + pad2(m + 1) + "-" + pad2(d); }
      function monthDayOf(ds) {
        var d = dateOf(ds);
        return (d.getMonth() + 1) + "/" + d.getDate();
      }

      /* ---------------- 숫자 표기 ---------------- */
      function fmtWon(n) { return Math.round(Number(n) || 0).toLocaleString("ko-KR"); }
      function fmtMeso(n) {
        n = Math.max(0, Math.round(Number(n) || 0));
        if (n >= 100000000) {
          var eok = n / 100000000;
          return (eok >= 100 ? Math.round(eok) : Math.round(eok * 10) / 10) + "억";
        }
        if (n >= 10000) {
          var man = n / 10000;
          return fmtWon(man >= 1000 ? Math.round(man / 10) * 10 : Math.round(man)) + "만";
        }
        return fmtWon(n);
      }
      function fmtLimit(n) {
        n = Math.round(Number(n) || 0);
        var eok = Math.floor(n / 100000000);
        var man = Math.round((n % 100000000) / 10000);
        var out = "";
        if (eok) out += eok + "억";
        if (man) out += (out ? " " : "") + fmtWon(man) + "만";
        return out || "0";
      }
      function fmtDur(min) {
        min = Math.max(0, Math.round(Number(min) || 0));
        if (!min) return "0분";
        var h = Math.floor(min / 60), m = min % 60;
        if (!h) return m + "분";
        return h + "시간" + (m ? " " + m + "분" : "");
      }
      function fmtJae(min) {
        min = Math.max(0, Number(min) || 0);
        if (!min) return "0재획";
        return (Math.round(min / 120 * 100) / 100) + "재획";
      }
      function fmtCellDur(min) {
        min = Math.max(0, Math.round(Number(min) || 0));
        if (min >= 120) return (Math.round(min / 120 * 100) / 100) + "재획";
        if (min >= 60) return (Math.round(min / 60 * 100) / 100) + "h";
        return min + "분";
      }
      function parseMeso(v) {
        var s = String(v == null ? "" : v).trim();
        if (!s) return 0;
        var mul = 1;
        if (/억/.test(s)) mul = 100000000;
        else if (/천만/.test(s)) mul = 10000000;
        else if (/만/.test(s)) mul = 10000;
        var n = Number(s.replace(/[^0-9.]/g, ""));
        return isFinite(n) ? Math.round(n * mul) : 0;
      }

      /* ---------------- 메제 상한 · 레벨 패널티 ---------------- */
      function dailyLimit(lv) {
        lv = Math.max(1, Math.min(300, Math.floor(Number(lv) || 1)));
        if (lv <= 99) return 20000000;
        if (lv <= 199) return 40000000;
        if (lv <= 259) return 80000000 + Math.floor((lv - 200) / 5) * 5000000;
        return 150000000 + Math.floor((lv - 260) / 5) * 10000000;
      }
      function levelPenalty(charLv, mobLv) {
        charLv = Math.floor(Number(charLv) || 0);
        mobLv = Math.floor(Number(mobLv) || 0);
        if (!charLv || !mobLv) return 1;
        var d = charLv - mobLv;
        if (d <= -34) return 0;
        if (d <= -11) {
          var a = -d;
          return a <= 20 ? 1 - 0.03 * (a - 10) : 0.7 - 0.05 * (a - 20);
        }
        if (d <= 5) return 1;
        if (d <= 10) return (11 - d) / 10;
        return 0;
      }

      /* ---------------- 저장 (설정) ---------------- */
      function loadCfg() {
        try {
          var o = JSON.parse(localStorage.getItem(ML_CFG));
          if (o && typeof o === "object") {
            Object.keys(CFG_DEFAULT).forEach(function (k) {
              if (o[k] !== undefined && o[k] !== null && o[k] !== "") ml.cfg[k] = o[k];
            });
            if (!ml.cfg.level) ml.cfg.level = CFG_DEFAULT.level;
          }
        } catch (e) {}
      }
      function saveCfg() {
        try { localStorage.setItem(ML_CFG, JSON.stringify(ml.cfg)); } catch (e) {}
      }

      /* ---------------- 저장 (사냥 기록) ---------------- */
      function daySessions(ds) {
        try {
          var raw = JSON.parse(localStorage.getItem(ML_DAY + ds));
          return Array.isArray(raw) ? raw.filter(function (s) { return s && typeof s === "object"; }) : [];
        } catch (e) { return []; }
      }
      function saveDay(ds, list) {
        try {
          if (!list || !list.length) localStorage.removeItem(ML_DAY + ds);
          else localStorage.setItem(ML_DAY + ds, JSON.stringify(list));
        } catch (e) {}
      }
      function allDays() {
        var out = {};
        try {
          var keys = [];
          for (var i = 0; i < localStorage.length; i++) {
            var k = localStorage.key(i);
            if (k && k.indexOf(ML_DAY) === 0) keys.push(k);
          }
          keys.forEach(function (k) {
            var ds = k.slice(ML_DAY.length);
            var list = daySessions(ds);
            if (list.length) out[ds] = list;
          });
        } catch (e) {}
        return out;
      }

      /* ---------------- 저장 (직접 추가한 일정) ---------------- */
      function dayEvents(ds) {
        try {
          var raw = JSON.parse(localStorage.getItem(ML_EVT + ds));
          return Array.isArray(raw) ? raw.filter(function (e) { return e && typeof e === "object" && e.title; }) : [];
        } catch (e) { return []; }
      }
      function saveEvtDay(ds, list) {
        try {
          if (!list || !list.length) localStorage.removeItem(ML_EVT + ds);
          else localStorage.setItem(ML_EVT + ds, JSON.stringify(list));
        } catch (e) {}
      }
      function allEvents() {
        var out = {};
        try {
          var keys = [];
          for (var i = 0; i < localStorage.length; i++) {
            var k = localStorage.key(i);
            if (k && k.indexOf(ML_EVT) === 0) keys.push(k);
          }
          keys.forEach(function (k) {
            var ds = k.slice(ML_EVT.length);
            var list = dayEvents(ds);
            if (list.length) out[ds] = list;
          });
        } catch (e) {}
        return out;
      }
      function tagOf(key) {
        for (var i = 0; i < EVT_TAGS.length; i++) if (EVT_TAGS[i].key === key) return EVT_TAGS[i];
        return EVT_TAGS[0];
      }

      /* ---------------- 저장 (업데이트 일정) ---------------- */
      function loadUpd() {
        try {
          var o = JSON.parse(localStorage.getItem(ML_UPD));
          if (o && Array.isArray(o.items)) return o;
        } catch (e) {}
        return null;
      }
      function saveUpd(o) {
        try { localStorage.setItem(ML_UPD, JSON.stringify(o)); } catch (e) {}
      }
      function builtinItems() {
        return BUILTIN_UPDATES.map(function (u, i) {
          return { id: "b" + i, date: u.date, kind: u.kind, short: u.short || "", title: u.title, url: u.url, src: "builtin" };
        });
      }

      /* 업데이트 배지에 들어갈 짧은 보조설명
         · 공식 기본 일정은 short를 그대로 쓴다 (예: 헥사4·블아2)
         · 넥슨 공지는 "[업데이트]", "[점검]" 같은 앞머리 괄호를 떼고 10자 안팎으로 줄인다 */
      function shortSummary(title, max) {
        var raw = String(title == null ? "" : title).replace(/\s+/g, " ").trim();
        var s = raw, prev;
        do {
          prev = s;
          s = s.replace(/^(?:\[[^\]]{1,24}\]|【[^】]{1,24}】|\([^)]{1,24}\)|<[^>]{1,24}>)\s*/, "");
        } while (s !== prev && s);
        if (!s) s = raw;
        s = s.replace(/\s*\([월화수목금토일]\)\s*/g, " ").replace(/\s+/g, " ").trim();
        return trunc(s || raw, max || 10);
      }
      function updateLabel(u) {
        var isEvt = !!(u && u.kind === "event");
        var kindTxt = isEvt ? "이벤트" : "업데이트";
        var detail = String((u && u.short) || "").trim();
        /* 예전에 저장해 둔 기본 일정에는 short가 없을 수 있어 제목으로 다시 찾는다 */
        if (!detail && u && u.src === "builtin") {
          for (var i = 0; i < BUILTIN_UPDATES.length; i++) {
            if (BUILTIN_UPDATES[i].date === u.date && BUILTIN_UPDATES[i].title === u.title) {
              detail = String(BUILTIN_UPDATES[i].short || "").trim();
              break;
            }
          }
        }
        if (!detail) detail = shortSummary(u && u.title, isEvt ? 11 : 10);
        return detail ? kindTxt + " · " + detail : kindTxt;
      }
      function updItems() {
        var o = ml.upd || loadUpd();
        if (o && Array.isArray(o.items)) { ml.upd = o; return o.items; }
        return builtinItems();
      }
      function updatesOn(ds) {
        return updItems().filter(function (u) { return u && u.date === ds; });
      }

      /* ---------------- 그 날의 일정 ---------------- */
      function scheduleOf(ds) {
        var d = dateOf(ds);
        var out = [];
        if (d.getDate() === 1) {
          out.push({
            kind: "reset", cls: "bm", badge: "검마 초기화",
            title: "검은 마법사 (월간 보스) 초기화",
            desc: "매월 1일 · 검은 마법사 입장·보상이 초기화돼요."
          });
        }
        if (d.getDay() === 4) {
          out.push({
            kind: "reset", cls: "week", badge: "주간 보스 초기화",
            title: "주간 보스 초기화",
            desc: "매주 목요일 · 캐릭터 12개 · 계정 90개 한도가 초기화돼요."
          });
        }
        updatesOn(ds).forEach(function (u) {
          out.push({
            kind: "update",
            cls: u.kind === "event" ? "evt" : "upd",
            badge: u.kind === "event" ? "이벤트" : "업데이트",
            label: updateLabel(u),
            title: u.title,
            desc: u.src === "nexon" ? "넥슨 공지" : "공식 일정",
            url: u.url || "",
            id: u.id
          });
        });
        dayEvents(ds).forEach(function (e) {
          out.push({
            kind: "event", cls: "custom", badge: tagOf(e.tag).label,
            title: e.title, desc: e.memo || "", time: e.time || "",
            id: e.id, custom: true, tag: e.tag || "hunt"
          });
        });
        return out;
      }

      function sumOf(list) {
        var min = 0, base = 0;
        (list || []).forEach(function (s) {
          min += Number(s.min) || 0;
          base += Number(s.base) || 0;
        });
        return { min: min, base: base, n: (list || []).length };
      }
      function netOf(s) {
        var base = Number(s.base) || 0;
        var pen = (s.pen === undefined || s.pen === null) ? 1 : Number(s.pen);
        return Math.round(base * (1 + (Number(ml.cfg.meheuk) || 0) / 100) * pen);
      }
      function netOfList(list) {
        var n = 0;
        (list || []).forEach(function (s) { n += netOf(s); });
        return n;
      }
      function isFull(ds) {
        var lim = dailyLimit(ml.cfg.level);
        var t = sumOf(daySessions(ds));
        return t.base > 0 && t.base >= lim;
      }

      /* ---------------- 렌더: 상한 · 요약 ---------------- */
      function renderLimit() {
        var lim = dailyLimit(ml.cfg.level);
        var lv = Math.floor(Number(ml.cfg.level) || 0);
        $("mlLimitBadge").textContent = "Lv " + lv + " · " + fmtMeso(lim);
        $("mlLimitTxt").textContent = fmtLimit(lim);
        var rule;
        if (lv <= 99) rule = "1~99레벨 고정 · 매일 0시 초기화";
        else if (lv <= 199) rule = "100~199레벨 고정 · 매일 0시 초기화";
        else if (lv <= 259) rule = "200레벨부터 5레벨마다 +500만 · 매일 0시 초기화";
        else rule = "260레벨부터 5레벨마다 +1,000만 · 매일 0시 초기화";
        $("mlLimitRule").textContent = rule;
        $("mlSFullSub").textContent = "하루 " + fmtMeso(lim) + " 기준";
      }

      function renderSummary() {
        var y = ml.year, m = ml.month, n = daysIn(y, m);
        var lim = dailyLimit(ml.cfg.level);
        var min = 0, base = 0, net = 0, full = 0, days = 0;
        for (var d = 1; d <= n; d++) {
          var list = daySessions(dayKey(y, m, d));
          if (!list.length) continue;
          var t = sumOf(list);
          days++;
          min += t.min;
          base += t.base;
          net += netOfList(list);
          if (t.base >= lim) full++;
        }
        $("mlSMin").textContent = min ? fmtDur(min) : "0분";
        $("mlSMinSub").textContent = min ? fmtJae(min) + " · " + days + "일 기록" : (days ? days + "일 기록 · 시간 미입력" : "기록 없음");
        $("mlSBase").textContent = fmtMeso(base);
        $("mlSBaseSub").textContent = "이번 달 " + days + "일 기록";
        $("mlSNet").textContent = fmtMeso(net);
        $("mlSNetSub").textContent = "메획 " + (Math.floor(Number(ml.cfg.meheuk) || 0)) + "% 반영";
        $("mlSFull").textContent = full + "일";
      }

      /* ---------------- 렌더: 달력 ---------------- */
      function cellTags(sched) {
        if (!sched.length) return { html: "", count: 0 };
        var maxTags = window.innerWidth < 640 ? 2 : 3;
        var html = "", shown = 0, rest = 0;
        sched.forEach(function (s) {
          if (shown >= maxTags) { rest++; return; }
          shown++;
          var cls = s.cls === "custom" ? "evt" : s.cls;
          var full, short;
          if (s.kind === "reset") {
            full = s.badge;
            short = s.cls === "bm" ? "검마" : "주보";
          } else if (s.kind === "update") {
            full = s.label || s.badge;
            short = s.cls === "evt" ? "이벤" : "업뎃";
          } else {
            full = trunc(s.title, 9);
            short = trunc(s.title, 5);
          }
          html += '<span class="ml-tag ' + cls + '"><span class="tg-full">' + esc(full) + '</span><span class="tg-short">' + esc(short) + "</span></span>";
        });
        if (rest) html += '<span class="ml-tag more">+' + rest + "</span>";
        return { html: html, count: sched.length };
      }

      function renderCalendar() {
        var y = ml.year, m = ml.month;
        var lim = dailyLimit(ml.cfg.level);
        var today = todayStr();
        var first = new Date(y, m, 1).getDay();
        var n = daysIn(y, m);
        $("mlMonth").textContent = y + "년 " + pad2(m + 1) + "월";

        var html = "";
        for (var i = 0; i < first; i++) html += '<span class="ml-cell empty" aria-hidden="true"></span>';
        for (var d = 1; d <= n; d++) {
          var ds = dayKey(y, m, d);
          var list = daySessions(ds);
          var t = sumOf(list);
          var pct = lim ? Math.round(t.base / lim * 1000) / 10 : 0;
          var full = t.base > 0 && t.base >= lim;
          var sched = scheduleOf(ds);
          var tags = cellTags(sched);
          var cls = ["ml-cell"];
          if (t.n) cls.push("has");
          if (full) cls.push("full");
          if (ds === ml.sel) cls.push("sel");
          if (ds === today) cls.push("today");

          var title = ds + " · " + (t.n ? fmtDur(t.min) + " · 기본 " + fmtMeso(t.base) + " (" + pct + "%) · 실수령 " + fmtMeso(netOfList(list)) : "기록 없음");
          if (sched.length) title += " · " + sched.map(function (s) {
            if (s.kind === "update") return s.badge + " · " + s.title;
            return s.title || s.badge;
          }).join(" / ");
          if (full) title += " · 💮 참 잘했어요";

          html += '<button type="button" class="' + cls.join(" ") + '" data-date="' + ds + '" title="' + esc(title) + '">';
          html += '<span class="ml-num">' + d + "</span>";
          if (t.n) {
            if (t.min > 0) html += '<span class="ml-cdur">' + fmtCellDur(t.min) + "</span>";
            html += '<span class="ml-mini"><i style="width:' + Math.max(0, Math.min(100, pct)) + '%"></i></span>';
            html += '<span class="ml-cpct">' + (pct >= 100 ? "100%" : pct + "%") + "</span>";
            html += '<span class="ml-camt">' + fmtMeso(t.base) + "</span>";
          }
          if (tags.html) html += '<span class="ml-tags">' + tags.html + "</span>";
          if (full) html += '<span class="ml-stamp">💮<span class="st-txt"> 참 잘했어요</span></span>';
          html += "</button>";
        }
        $("mlGrid").innerHTML = html;
        renderFillButtons();
      }

      /* ---------------- 렌더: 그 날 일정 ---------------- */
      function renderDaySched() {
        var ds = ml.sel || todayStr();
        var box = $("mlDaySched");
        if (!box) return;
        var sched = scheduleOf(ds);
        if (!sched.length) {
          box.innerHTML = '<div class="ml-empty">이 날짜에 잡힌 일정은 없어요. <b>+ 일정 추가</b>를 누르거나, 달력에서 같은 날짜를 한 번 더 누르면 바로 입력할 수 있어요.</div>';
          return;
        }
        var html = "";
        sched.forEach(function (s) {
          var armed = s.custom && ml.arm === "evt:" + s.id;
          html += '<div class="ml-sched-item">';
          var badgeCls = "si-badge " + (s.kind === "event" ? "custom " + tagOf(s.tag).cls : s.cls);
          html += '<span class="' + badgeCls + '">' + esc(s.badge) + "</span>";
          html += '<span class="si-body"><span class="si-title">';
          if (s.time) html += '<span class="si-time">' + esc(s.time) + "</span>";
          html += esc(s.title) + "</span>";
          if (s.desc) html += '<span class="si-desc">' + esc(s.desc) + "</span>";
          html += "</span>";
          if (s.url) html += '<a class="si-link" href="' + esc(s.url) + '" target="_blank" rel="noreferrer">공지 ↗</a>';
          if (s.custom) {
            html += '<button type="button" class="ml-x' + (armed ? " arm" : "") + '" data-evt-del="' + esc(s.id) + '">' + (armed ? "삭제?" : "✕") + "</button>";
          }
          html += "</div>";
        });
        box.innerHTML = html;
      }

      /* ---------------- 렌더: 그 날 메제 ---------------- */
      function renderDay() {
        var ds = ml.sel || todayStr();
        var d = dateOf(ds);
        var lim = dailyLimit(ml.cfg.level);
        var list = daySessions(ds);
        var t = sumOf(list);
        var pct = lim ? Math.min(9999, Math.round(t.base / lim * 1000) / 10) : 0;
        var isToday = ds === todayStr();
        var title = (isToday ? "오늘 · " : "") + (d.getMonth() + 1) + "월 " + d.getDate() + "일 (" + DOW[d.getDay()] + ")";
        if (d.getFullYear() !== new Date().getFullYear()) title = d.getFullYear() + "년 " + title;
        $("mlDayTitle").textContent = title;
        $("mlDaySub").textContent = d.getFullYear() + "년 " + DOW[d.getDay()] + "요일" + (isToday ? " · 오늘" : "") +
          (list.length ? " · 기록 " + list.length + "건" : "");

        var badge = $("mlDayBadge");
        badge.textContent = pct >= 100 ? "100% 완료" : pct + "%";
        badge.className = "ml-pct-badge" + (pct >= 100 ? " full" : "");

        $("mlProgTxt").textContent = fmtMeso(t.base) + " / " + fmtMeso(lim) + " (" + pct + "%)";
        $("mlBar").style.width = Math.max(0, Math.min(100, pct)) + "%";
        $("mlProgress").classList.toggle("full", pct >= 100);

        var left = pct + "%" + (t.min ? " · " + fmtDur(t.min) + " · 시간당 " + fmtMeso(t.min ? t.base / t.min * 60 : 0) : "");
        var remain = Math.max(0, lim - t.base);
        var right;
        if (!t.n) right = "상한까지 " + fmtMeso(lim) + " 남음";
        else if (remain <= 0) right = t.base > lim ? "상한 " + fmtMeso(t.base - lim) + " 초과" : "상한 도달 · 100%";
        else {
          right = "상한까지 " + fmtMeso(remain) + " 남음";
          if (t.min > 0) {
            var perMin = t.base / t.min;
            if (perMin > 0) right += " · 약 " + fmtJae(remain / perMin) + " 더";
          }
        }
        $("mlProgPct").textContent = left;
        $("mlProgRemain").textContent = right;
        $("mlDayNet").textContent = fmtMeso(netOfList(list));
        $("mlDayNetSub").textContent = "메획 " + Math.floor(Number(ml.cfg.meheuk) || 0) + "% · 레벨 패널티 반영";

        var row = $("mlStampRow");
        if (row) {
          var full = t.base > 0 && t.base >= lim;
          row.hidden = !full;
          if (full) {
            $("mlStampDesc").textContent = fmtMeso(Math.max(t.base, lim)) + " 메제 100% 완주!" + (t.min ? " · " + fmtDur(t.min) : "");
          }
        }
        renderFillButtons();
      }

      /* ---------------- 렌더: 상한까지 채우기 버튼 ---------------- */
      function renderFillButtons() {
        var ds = ml.sel || todayStr();
        var d = dateOf(ds);
        var isToday = ds === todayStr();
        var full = isFull(ds);
        var lim = dailyLimit(ml.cfg.level);
        var top = $("mlFillTopBtn");
        if (top) {
          top.textContent = full ? "💮 메제 100% 완료" : (isToday ? "✅ 오늘 메제 상한까지 채우기" : "✅ " + monthDayOf(ds) + " 메제 상한까지 채우기");
          top.disabled = full;
        }
        var day = $("mlFillBtn");
        if (day) {
          day.textContent = full
            ? "💮 " + (isToday ? "오늘" : "이 날짜") + " 메제 100% 완료"
            : "✅ " + (isToday ? "오늘" : (d.getMonth() + 1) + "월 " + d.getDate() + "일") + " 메제 상한까지 완료";
          day.disabled = full;
        }
        var note = $("mlFillNote");
        if (note) {
          note.textContent = full
            ? "상한 " + fmtMeso(lim) + "을 다 채웠어요. 달력 칸과 위 카드에 💮 도장이 붙어 있어요."
            : "넥슨 Open API는 하루 사냥 기본 메소(메제)를 안 줘서 자동으로 채울 수 없어요. 이 버튼을 누르면 그날 상한 " + fmtMeso(lim) + "까지 한 번에 기록돼요.";
        }
      }

      /* ---------------- 렌더: 기록 목록 ---------------- */
      function renderSessions() {
        var box = $("mlSessions");
        var list = daySessions(ml.sel || todayStr());
        if (!list.length) {
          box.innerHTML = '<div class="ml-empty">이 날짜에는 아직 기록이 없어요. 위의 <b>✅ 상한까지 완료</b>를 누르면 한 번에 채워지고, 부분 사냥한 날은 <b>사냥 기록 직접 입력</b>을 열어 시간·기본 메소를 넣으면 달력과 표에 같이 쌓여요.</div>';
          return;
        }
        var html = '<div class="ml-sess-head">' + ((ml.sel || todayStr()) === todayStr() ? "오늘" : "선택한 날짜") + ' 기록 <b>' + list.length + "건</b></div>";
        list.forEach(function (s) {
          var key = "sess:" + s.id;
          var armed = ml.arm === key;
          html += '<div class="ml-sess-row">';
          html += '<span class="s-main">' + (Number(s.min) > 0 ? fmtDur(s.min) : "시간 미입력") + "</span>";
          html += '<span class="s-sub">기본 ' + fmtMeso(s.base) + " · 실수령 " + fmtMeso(netOf(s)) + "</span>";
          if (s.memo) html += '<span class="s-memo">' + esc(s.memo) + "</span>";
          html += '<button type="button" class="ml-x' + (armed ? " arm" : "") + '" data-del="' + esc(s.id) + '">' + (armed ? "삭제?" : "✕") + "</button>";
          html += "</div>";
        });
        box.innerHTML = html;
      }

      function renderTable() {
        var y = ml.year, m = ml.month, n = daysIn(y, m);
        var lim = dailyLimit(ml.cfg.level);
        var rows = [];
        for (var d = 1; d <= n; d++) {
          var ds = dayKey(y, m, d);
          var list = daySessions(ds);
          if (list.length) rows.push({ ds: ds, d: d, list: list });
        }
        $("mlTableBadge").textContent = rows.length + "일";
        var tbl = $("mlTable");
        if (!rows.length) {
          tbl.innerHTML = '<tbody><tr><td class="ml-empty" style="border:0; cursor:default;">이번 달 기록이 아직 없어요. 날짜를 골라 사냥 기록을 넣으면 여기에 날짜별로 모여요.</td></tr></tbody>';
          return;
        }
        var html = '<thead><tr><th>날짜</th><th>사냥 시간</th><th class="num">기본 메소 (메제)</th><th class="num">실수령 메소</th><th class="d-memo-col">메모</th><th></th></tr></thead><tbody>';
        rows.forEach(function (r) {
          var t = sumOf(r.list);
          var pct = lim ? Math.round(t.base / lim * 1000) / 10 : 0;
          var memos = [];
          r.list.forEach(function (s) {
            if (s.memo && memos.indexOf(s.memo) < 0) memos.push(s.memo);
          });
          var dd = dateOf(r.ds);
          var key = "day:" + r.ds;
          var armed = ml.arm === key;
          html += '<tr data-sel="' + r.ds + '"' + (r.ds === ml.sel ? ' class="sel"' : "") + ">";
          html += '<td class="d-date">' + r.d + "일 <span>(" + DOW[dd.getDay()] + ")</span></td>";
          html += '<td>' + (t.min ? fmtDur(t.min) : '<span style="color:var(--muted);">—</span>') + (t.n > 1 ? ' <span style="color:var(--muted);font-size:0.72rem;">' + t.n + "회</span>" : "") + "</td>";
          html += '<td class="num">' + fmtMeso(t.base) + '<span class="ml-tpct' + (pct >= 100 ? " full" : "") + '">' + (pct >= 100 ? "100% 완료 💮" : pct + "%") + "</span></td>";
          html += '<td class="num">' + fmtMeso(netOfList(r.list)) + "</td>";
          html += '<td class="d-memo-col"><div class="d-memo" title="' + esc(memos.join(", ")) + '">' + (memos.length ? esc(memos.join(", ")) : "-") + "</div></td>";
          html += '<td><button type="button" class="ml-x' + (armed ? " arm" : "") + '" data-deld="' + r.ds + '">' + (armed ? "삭제?" : "✕") + "</button></td>";
          html += "</tr>";
        });
        html += "</tbody>";
        tbl.innerHTML = html;
      }

      /* ---------------- 업데이트 일정 새로고침 ---------------- */
      function getNexonKey() {
        try { return localStorage.getItem(NEXON_KEY_STORE) || ""; } catch (e) { return ""; }
      }

      function nexonGetJson(path, key) {
        return fetch(NEXON_API + path, {
          method: "GET",
          headers: { "x-nxopen-api-key": key },
          cache: "no-store"
        }).then(function (res) {
          return res.json().catch(function () { return null; }).then(function (body) {
            if (!res.ok) {
              var name = body && body.error && body.error.name;
              var err = new Error(name || ("HTTP " + res.status));
              err.code = name || ("HTTP" + res.status);
              throw err;
            }
            return body;
          });
        }).catch(function (e) {
          if (e && e.code) throw e;
          var ne = new Error("network");
          ne.code = "NETWORK";
          throw ne;
        });
      }

      function noticeArray(body) {
        if (!body || typeof body !== "object") return [];
        var keys = Object.keys(body);
        for (var i = 0; i < keys.length; i++) {
          if (Array.isArray(body[keys[i]])) return body[keys[i]];
        }
        return [];
      }

      function cleanTitle(t) {
        return String(t == null ? "" : t).replace(/\s+/g, " ").trim().slice(0, 70);
      }
      function normTitle(t) {
        return String(t || "").replace(/[\s\[\]()<>·,.!~\-–—:;"'`]/g, "").slice(0, 14);
      }

      /* 제목에 적힌 날짜가 있으면 그 날, 없으면 공지 게시일 */
      function noticeDate(title, posted) {
        var base = null;
        if (posted) {
          var d0 = new Date(posted);
          if (!isNaN(d0.getTime())) base = d0;
        }
        var t = String(title || "");
        var m = t.match(/(20\d{2})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/);
        if (m) return m[1] + "-" + pad2(+m[2]) + "-" + pad2(+m[3]);
        m = t.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
        var mo = m ? +m[1] : 0, da = m ? +m[2] : 0;
        if (!m) {
          m = t.match(/(\d{1,2})\s*\/\s*(\d{1,2})/);
          if (m) { mo = +m[1]; da = +m[2]; }
        }
        if (mo && da && mo <= 12 && da <= 31) {
          var ref = base || new Date();
          var y = ref.getFullYear();
          if (mo < ref.getMonth() + 1 - 5) y += 1;
          return y + "-" + pad2(mo) + "-" + pad2(da);
        }
        return base ? ymd(base) : "";
      }

      function fetchNotices(key) {
        var out = [];
        /* 세 목록 모두 파라미터 없이 부릅니다 (공식 문서 · 클라이언트 라이브러리 기준) */
        var specs = [
          { path: "/notice-update", kind: "update" },
          { path: "/notice-event", kind: "notice" },
          { path: "/notice", kind: "notice" }
        ];
        var chain = Promise.resolve();
        specs.forEach(function (sp, idx) {
          chain = chain.then(function () {
            return nexonGetJson(sp.path, key).then(function (body) {
              noticeArray(body).forEach(function (n) {
                var title = cleanTitle(n && n.title);
                if (!title) return;
                var date = noticeDate(title, n && (n.date || n.date_update || n.date_event_start));
                if (!date) return;
                out.push({
                  id: "n" + (n && n.notice_id != null ? n.notice_id : idx + ":" + out.length) + ":" + sp.kind,
                  date: date,
                  kind: sp.kind,
                  title: title,
                  url: n && n.url ? String(n.url) : OFFICIAL_UPDATE_URL,
                  src: "nexon"
                });
              });
            });
          });
          if (idx < specs.length - 1) chain = chain.then(function () { return sleep(320); });
        });
        return chain.then(function () { return out; });
      }

      function mergeUpdates(fetched) {
        var today = new Date();
        today.setHours(0, 0, 0, 0);
        var min = new Date(today.getTime() - 21 * 86400000);
        var max = new Date(today.getTime() + 240 * 86400000);
        var out = [], seen = {}, perDate = {};
        function push(item, cap) {
          var k = item.date + "|" + normTitle(item.title);
          if (seen[k]) return;
          if (cap) {
            perDate[item.date] = (perDate[item.date] || 0) + 1;
            if (perDate[item.date] > cap) return;
          }
          seen[k] = 1;
          out.push(item);
        }
        builtinItems().forEach(function (u) { push(u, 0); });
        (fetched || []).forEach(function (n) {
          var d = dateOf(n.date);
          if (d < min || d > max) return;
          push(n, 3);
        });
        out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
        return out;
      }

      function updErrText(code) {
        return NEXON_ERR_TXT[code] || String(code || "실패").replace(/^HTTP/, "HTTP ");
      }

      function renderUpdStatus() {
        var el = $("mlUpdStatus");
        if (!el) return;
        var items = updItems();
        var nb = 0, nn = 0;
        items.forEach(function (u) { if (u.src === "builtin") nb++; else nn++; });
        var o = ml.upd || loadUpd();
        var keyed = !!getNexonKey();
        var html;
        if (!o) {
          html = "공식 기본 일정 <b>" + nb + "</b>건이 달력에 들어 있어요. <b>🔄 업데이트 일정 새로고침</b>을 누르면 최신 공지를 다시 확인해요.";
          html += keyed ? "" : " 넥슨 공지는 🔑 넥슨 API 연동에 키를 넣으면 자동으로 채워져요.";
        } else {
          var when = "";
          try {
            var at = new Date(o.at);
            if (!isNaN(at.getTime())) when = (at.getMonth() + 1) + "/" + at.getDate() + " " + pad2(at.getHours()) + ":" + pad2(at.getMinutes());
          } catch (e) {}
          if (o.err === "nokey") {
            html = "<b>" + when + "</b> 기준 · 공식 일정 <b>" + nb + "</b>건 · 넥슨 API 키가 없어 공지는 못 가져왔어요 (🔑 넥슨 API 연동에서 키를 넣으면 자동)";
          } else if (o.err === "NETWORK") {
            html = "<b>" + when + "</b> 기준 · 공식 일정 <b>" + nb + "</b>건 · 앱 화면은 외부 통신이 막혀 있어요 (브라우저에서 열면 공지도 자동)";
          } else if (o.err) {
            html = "<b>" + when + "</b> 기준 · 공식 일정 <b>" + nb + "</b>건 · 넥슨 공지 실패: " + esc(updErrText(o.err));
          } else {
            html = "<b>" + when + "</b> 기준 · 넥슨 공지 <b>" + nn + "</b>건 + 공식 일정 <b>" + nb + "</b>건 · 달력 칸의 배지를 누르면 이 카드에 제목과 링크가 나와요";
          }
        }
        el.innerHTML = html;
      }

      function refreshUpdates() {
        if (ml.busy) return;
        ml.busy = true;
        var btn = $("mlUpdBtn");
        var old = btn ? btn.textContent : "";
        if (btn) { btn.disabled = true; btn.textContent = "🔄 일정 불러오는 중…"; }
        var key = getNexonKey();
        var fetched = [];
        var err = "";
        var work = !key ? Promise.resolve() : fetchNotices(key).then(function (list) { fetched = list; }).catch(function (e) { err = (e && e.code) || "FAIL"; });
        work.then(function () {
          if (!key) err = "nokey";
          ml.busy = false;
          if (btn) { btn.disabled = false; btn.textContent = old; }
          var payload = {
            at: new Date().toISOString(),
            keyed: !!key,
            fetched: fetched.length,
            err: err,
            items: mergeUpdates(fetched)
          };
          ml.upd = payload;
          saveUpd(payload);
          renderCalendar();
          renderDaySched();
          renderUpdStatus();
          if (!key) showToast("공식 기본 일정을 다시 채웠어요 · 넥슨 키를 넣으면 공지도 자동으로 와요", false, 3400);
          else if (err === "NETWORK") showToast("앱 화면은 외부 통신이 막혀 있어요 · 브라우저에서 열면 공지를 가져와요", false, 3400);
          else if (err) showToast("넥슨 공지를 못 가져왔어요 · " + updErrText(err), false, 3400);
          else showToast("업데이트 일정 새로고침 완료 · 넥슨 공지 " + fetched.length + "건 확인", false, 3000);
        });
      }

      /* ---------------- 입력 상태 ---------------- */
      function draft() {
        var h = numVal($("mlHours")), mi = numVal($("mlMins"));
        var min = Math.max(0, Math.round(h * 60 + mi));
        var base = parseMeso($("mlBaseMeso").value);
        var mob = Math.max(0, Math.round(numVal($("mlMobLv"))));
        return { min: min, base: base, mob: mob };
      }

      function setDraftMin(min) {
        min = Math.max(0, Math.round(min));
        $("mlHours").value = String(Math.floor(min / 60));
        $("mlMins").value = String(min % 60);
        updatePreview();
      }

      function setBase(amount) {
        amount = Math.max(0, Math.round(amount));
        $("mlBaseMeso").value = amount ? fmtWon(amount) : "";
        updatePreview();
      }

      function updatePreview() {
        var v = draft();
        var pen = levelPenalty(ml.cfg.level, v.mob);
        var net = Math.round(v.base * (1 + (Number(ml.cfg.meheuk) || 0) / 100) * pen);
        $("mlNetVal").textContent = fmtMeso(net);

        var el = $("mlPenTxt");
        if (!v.mob) {
          el.className = "ml-pen";
          el.innerHTML = "몬스터 레벨을 넣으면 2026-11-19 패치 기준 레벨 패널티를 계산해요. (내 Lv " + (Math.floor(Number(ml.cfg.level) || 0)) + " · 차이 ±5 구간은 패널티 없음)";
          return;
        }
        var d = Math.floor(Number(ml.cfg.level) || 0) - v.mob;
        var pctTxt = Math.round(pen * 1000) / 10 + "%";
        var msg;
        if (pen >= 1) msg = "패널티 없음 · 메소 <b>" + pctTxt + "</b>";
        else if (pen <= 0) msg = "메소가 아예 안 떨어져요 · <b>0%</b>";
        else msg = "메소 <b>" + pctTxt + "</b>로 감소";
        el.className = "ml-pen" + (pen < 1 ? " warn" : "");
        el.innerHTML = "몬스터 Lv " + v.mob + " · 내가 " + (d > 0 ? "+" : "") + d + " → " + msg;
      }

      function arm(key) {
        if (ml.arm === key) {
          ml.arm = "";
          clearTimeout(ml.armTimer);
          return true;
        }
        ml.arm = key;
        clearTimeout(ml.armTimer);
        ml.armTimer = setTimeout(function () {
          ml.arm = "";
          renderSessions();
          renderTable();
          renderDaySched();
          renderOverwriteBtn();
        }, 3400);
        return false;
      }

      function renderOverwriteBtn() {
        var b = $("mlOverwriteBtn");
        if (!b) return;
        var armed = ml.arm === "overwrite";
        b.textContent = armed ? "정말 덮어쓸까요?" : "덮어쓰기";
        b.classList.toggle("arm", armed);
      }

      function renderAll() {
        renderLimit();
        renderSummary();
        renderCalendar();
        renderDay();
        renderDaySched();
        renderSessions();
        renderTable();
        renderOverwriteBtn();
        updatePreview();
        renderUpdStatus();
        renderFillButtons();
      }

      /* 달을 바꿈 때 선택 날짜도 그 달로 옮긴다 (이번 달이면 오늘) */
      function pickMonthDay() {
        var now = new Date();
        ml.arm = "";
        if (ml.year === now.getFullYear() && ml.month === now.getMonth()) ml.sel = todayStr();
        else ml.sel = dayKey(ml.year, ml.month, 1);
        renderAll();
      }

      function renderChars() {
        var sel = $("mlChar");
        if (!sel) return;
        var list = [];
        try {
          if (typeof apiState !== "undefined" && apiState && Array.isArray(apiState.chars) && apiState.chars.length) {
            list = apiState.chars.slice();
          } else {
            var raw = JSON.parse(localStorage.getItem(STORAGE_PREFIX + "nexon_char_cache"));
            if (Array.isArray(raw)) list = raw.filter(function (c) { return c && c.ocid; });
          }
        } catch (e) {}
        list.sort(function (a, b) { return (Number(b.level) || 0) - (Number(a.level) || 0); });
        list = list.slice(0, 30);

        var html = '<option value="">직접 입력</option>';
        var cur = "";
        list.forEach(function (c, i) {
          var nm = String(c.name || "?");
          if (nm === ml.cfg.charName) cur = String(i);
          html += '<option value="' + i + '">' + esc(nm) + " · Lv " + (Number(c.level) || 0) + "</option>";
        });
        sel.innerHTML = html;
        sel.value = cur;
      }

      /* ---------------- 기록 추가 / 상한까지 채우기 ---------------- */
      function newId(p) {
        return p + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
      }

      function addSession(overwrite) {
        var ds = ml.sel || todayStr();
        var v = draft();
        if (!v.min && !v.base) {
          showToast("사냥 시간이나 기본 메소를 먼저 넣어 주세요", false);
          return;
        }
        var pen = levelPenalty(ml.cfg.level, v.mob);
        var entry = {
          id: newId("s"),
          min: v.min,
          base: Math.round(v.base),
          memo: String($("mlMemo").value || "").trim().slice(0, 40),
          lv: Math.floor(Number(ml.cfg.level) || 0),
          mobLv: v.mob,
          pen: Math.round(pen * 1000) / 1000,
          at: new Date().toISOString()
        };
        var list = overwrite ? [] : daySessions(ds);
        list.push(entry);
        saveDay(ds, list);

        $("mlMemo").value = "";
        setDraftMin(0);
        setBase(0);
        ml.arm = "";
        renderAll();

        var d = dateOf(ds);
        showToast(
          (overwrite ? "덮어썼어요" : "기록에 추가했어요") + " · " + (d.getMonth() + 1) + "/" + d.getDate() +
          " " + fmtDur(v.min) + " · 기본 " + fmtMeso(v.base),
          false
        );
      }

      function fillToLimit() {
        var ds = ml.sel || todayStr();
        var lim = dailyLimit(ml.cfg.level);
        var list = daySessions(ds);
        var t = sumOf(list);
        if (t.base >= lim) {
          showToast("이미 메제 100%를 채웠어요 💮", false);
          return;
        }
        var v = draft();
        var remain = lim - t.base;
        list.push({
          id: newId("s"),
          min: Math.max(0, v.min),
          base: Math.round(remain),
          memo: "상한까지 완료",
          lv: Math.floor(Number(ml.cfg.level) || 0),
          mobLv: 0,
          pen: 1,
          auto: true,
          at: new Date().toISOString()
        });
        saveDay(ds, list);
        if (v.min) setDraftMin(0);
        ml.arm = "";
        renderAll();
        showToast("💮 " + monthDayOf(ds) + " 메제 100% 완료 · 참 잘했어요!", false, 3200);
      }

      /* ---------------- 직접 추가한 일정 ---------------- */
      function fillTagOptions() {
        var sel = $("mlEvtTag");
        if (!sel) return;
        sel.innerHTML = EVT_TAGS.map(function (t) {
          return '<option value="' + t.key + '">' + t.label + "</option>";
        }).join("");
        sel.value = "boss";
      }

      function openEvtForm(open) {
        var form = $("mlEvtForm");
        var btn = $("mlEvtToggle");
        if (!form) return;
        var show = open === undefined ? form.hasAttribute("hidden") : !!open;
        if (show) form.removeAttribute("hidden");
        else form.setAttribute("hidden", "");
        if (btn) {
          btn.textContent = show ? "닫기" : "+ 일정 추가";
          btn.setAttribute("aria-expanded", show ? "true" : "false");
        }
        if (show) {
          try { $("mlEvtTitle").focus(); } catch (e) {}
        }
      }

      /* 날짜 선택. openForm이면 그 날짜 일정 입력칸을 바로 열고 제목칸에 포커스 */
      function selectDate(ds, openForm) {
        ml.sel = ds;
        ml.arm = "";
        renderCalendar();
        renderDay();
        renderDaySched();
        renderSessions();
        renderTable();
        renderOverwriteBtn();
        if (openForm) openEvtForm(true);
        window.clearTimeout(ml.scrollTimer);
        ml.scrollTimer = setTimeout(function () {
          var narrow = window.innerWidth < 1200;
          if (openForm) {
            var form = $("mlEvtForm");
            if (form && form.scrollIntoView) {
              try { form.scrollIntoView({ behavior: "smooth", block: narrow ? "center" : "nearest" }); } catch (err) { form.scrollIntoView(); }
            }
            try { $("mlEvtTitle").focus({ preventScroll: true }); } catch (err) { try { $("mlEvtTitle").focus(); } catch (e2) {} }
          } else if (narrow) {
            var card = $("mlDayCard");
            if (card && card.scrollIntoView) {
              try { card.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (err) { card.scrollIntoView(); }
            }
          }
        }, 80);
      }

      /* "2100" / "21:00" / "9:30" → "21:00" / "09:30" */
      function normTime(v) {
        var s = String(v == null ? "" : v).replace(/[^0-9:]/g, "");
        if (!s) return "";
        var h = 0, m = 0;
        if (s.indexOf(":") >= 0) {
          var parts = s.split(":");
          h = Number(parts[0]) || 0;
          m = (String(parts[1] || "").replace(/[^0-9]/g, "") + "00").slice(0, 2);
          m = Number(m) || 0;
        } else {
          if (s.length <= 2) { h = Number(s); m = 0; }
          else { h = Number(s.slice(0, s.length - 2)); m = Number(s.slice(-2)); }
        }
        if (h > 23) h = 23;
        if (m > 59) m = 59;
        return pad2(h) + ":" + pad2(m);
      }

      function addEvent() {
        var ds = ml.sel || todayStr();
        var title = String($("mlEvtTitle").value || "").trim();
        if (!title) {
          showToast("일정 제목을 먼저 넣어 주세요", false);
          try { $("mlEvtTitle").focus(); } catch (e) {}
          return;
        }
        var list = dayEvents(ds);
        list.push({
          id: newId("e"),
          title: title.slice(0, 40),
          time: normTime($("mlEvtTime").value),
          memo: String($("mlEvtMemo").value || "").trim().slice(0, 40),
          tag: ($("mlEvtTag") && $("mlEvtTag").value) || "hunt",
          at: new Date().toISOString()
        });
        list.sort(function (a, b) { return (a.time || "99:99").localeCompare(b.time || "99:99"); });
        saveEvtDay(ds, list);
        $("mlEvtTitle").value = "";
        $("mlEvtTime").value = "";
        $("mlEvtMemo").value = "";
        ml.arm = "";
        renderCalendar();
        renderDaySched();
        renderDay();
        showToast("일정을 추가했어요 · " + monthDayOf(ds) + " " + title.slice(0, 20), false);
      }

      /* ---------------- 초기화 ---------------- */
      function init() {
        loadCfg();
        /* 대표 캐릭터가 잡혀 있으면 처음 기본값으로 */
        try {
          if (!ml.cfg.charName) {
            var info = JSON.parse(localStorage.getItem(STORAGE_PREFIX + "main_char"));
            if (info && info.name && Number(info.level)) {
              ml.cfg.charName = String(info.name);
              ml.cfg.level = Math.round(Number(info.level));
              saveCfg();
            }
          }
        } catch (e) {}
        ml.upd = loadUpd();

        var now = new Date();
        ml.year = now.getFullYear();
        ml.month = now.getMonth();
        ml.sel = todayStr();

        $("mlLevel").value = String(ml.cfg.level);
        $("mlMeheuk").value = String(Math.floor(Number(ml.cfg.meheuk) || 0));
        $("mlAheuk").value = String(Math.floor(Number(ml.cfg.aheuk) || 0));
        if (ml.cfg.mobLv) $("mlMobLv").value = String(ml.cfg.mobLv);
        if (ml.cfg.kills6) $("mlKills6").value = String(ml.cfg.kills6);
        fillTagOptions();
        renderChars();
        renderAll();

        /* 달 이동 */
        $("mlPrev").addEventListener("click", function () {
          if (--ml.month < 0) { ml.month = 11; ml.year--; }
          pickMonthDay();
        });
        $("mlNext").addEventListener("click", function () {
          if (++ml.month > 11) { ml.month = 0; ml.year++; }
          pickMonthDay();
        });
        $("mlTodayBtn").addEventListener("click", function () {
          var d = new Date();
          ml.year = d.getFullYear();
          ml.month = d.getMonth();
          ml.sel = todayStr();
          ml.arm = "";
          renderAll();
        });

        /* 업데이트 일정 새로고침 */
        $("mlUpdBtn").addEventListener("click", refreshUpdates);

        /* 상한까지 채우기 (위 · 아래 버튼) */
        $("mlFillTopBtn").addEventListener("click", fillToLimit);
        $("mlFillBtn").addEventListener("click", fillToLimit);

        /* 일정 추가 폼 */
        $("mlEvtToggle").addEventListener("click", function () { openEvtForm(); });
        $("mlEvtCancel").addEventListener("click", function () { openEvtForm(false); });
        $("mlEvtAdd").addEventListener("click", addEvent);
        $("mlEvtTitle").addEventListener("keydown", function (e) {
          if (e.key === "Enter") { e.preventDefault(); addEvent(); }
        });

        /* 일정 삭제 (두 번 눌러 확인) */
        $("mlDaySched").addEventListener("click", function (e) {
          var b = e.target.closest ? e.target.closest("[data-evt-del]") : null;
          if (!b) return;
          var id = b.getAttribute("data-evt-del");
          if (!arm("evt:" + id)) { renderDaySched(); return; }
          var list = dayEvents(ml.sel || todayStr()).filter(function (ev) { return ev.id !== id; });
          saveEvtDay(ml.sel || todayStr(), list);
          ml.arm = "";
          renderCalendar();
          renderDaySched();
          showToast("일정을 지웠어요", false);
        });

        /* 달력 날짜 선택: 처음 클릭은 선택, 이미 선택된 날짜를 한 번 더 클릭하면 일정 입력칸을 연다 */
        $("mlGrid").addEventListener("click", function (e) {
          var cell = e.target.closest ? e.target.closest(".ml-cell[data-date]") : null;
          if (!cell) return;
          var ds = cell.getAttribute("data-date");
          var again = ml.sel === ds;
          selectDate(ds, again);
        });

        /* 더블클릭으로도 바로 일정 입력칸 */
        $("mlGrid").addEventListener("dblclick", function (e) {
          var cell = e.target.closest ? e.target.closest(".ml-cell[data-date]") : null;
          if (!cell) return;
          var ds = cell.getAttribute("data-date");
          var form = $("mlEvtForm");
          if (ml.sel !== ds || !form || form.hasAttribute("hidden")) selectDate(ds, true);
        });

        /* 사냥 시간 퀵 버튼 */
        $("mlDurPills").addEventListener("click", function (e) {
          var b = e.target.closest ? e.target.closest("button[data-min]") : null;
          if (!b) return;
          setDraftMin(draft().min + (Number(b.getAttribute("data-min")) || 0));
        });
        $("mlDurReset").addEventListener("click", function () { setDraftMin(0); });

        /* 기본 메소 퀵 버튼 */
        var quickBase = document.querySelectorAll("[data-addm]");
        Array.prototype.forEach.call(quickBase, function (b) {
          b.addEventListener("click", function () {
            setBase(draft().base + (Number(b.getAttribute("data-addm")) || 0));
          });
        });
        $("mlBaseReset").addEventListener("click", function () { setBase(0); });

        /* 추정 도우미 */
        $("mlEstToggle").addEventListener("click", function () {
          var box = $("mlEstBox");
          var open = box.hasAttribute("hidden");
          if (open) box.removeAttribute("hidden");
          else box.setAttribute("hidden", "");
          $("mlEstToggle").classList.toggle("open", open);
          $("mlEstToggle").setAttribute("aria-expanded", open ? "true" : "false");
        });
        $("mlEstBtn").addEventListener("click", function () {
          var v = draft();
          var mob = v.mob;
          var kills = Math.max(0, Math.round(numVal($("mlKills6"))));
          if (!mob) { showToast("몬스터 레벨을 먼저 넣어 주세요", false); return; }
          if (!kills) { showToast("6분 마릿수를 넣어 주세요", false); return; }
          var min = v.min || 120;
          if (!v.min) setDraftMin(min);
          var est = Math.round(mob * 7.5 * kills * (min / 6));
          setBase(est);
          ml.cfg.mobLv = mob;
          ml.cfg.kills6 = kills;
          saveCfg();
          showToast("기본 메소 " + fmtMeso(est) + "으로 추정했어요 · " + fmtDur(min), false);
        });

        /* 미리보기 갱신 */
        ["mlHours", "mlMins", "mlBaseMeso", "mlMobLv"].forEach(function (id) {
          $(id).addEventListener("input", updatePreview);
          $(id).addEventListener("change", updatePreview);
        });

        /* 레벨 · 메획 · 아획 */
        $("mlLevel").addEventListener("change", function () {
          var lv = Math.max(1, Math.min(300, Math.round(numVal($("mlLevel")) || 1)));
          $("mlLevel").value = String(lv);
          ml.cfg.level = lv;
          saveCfg();
          renderAll();
        });
        $("mlMeheuk").addEventListener("change", function () {
          var v = Math.max(0, Math.min(500, Math.round(numVal($("mlMeheuk")))));
          $("mlMeheuk").value = String(v);
          ml.cfg.meheuk = v;
          saveCfg();
          renderSummary();
          renderSessions();
          renderTable();
          updatePreview();
        });
        $("mlAheuk").addEventListener("change", function () {
          var v = Math.max(0, Math.min(500, Math.round(numVal($("mlAheuk")))));
          $("mlAheuk").value = String(v);
          ml.cfg.aheuk = v;
          saveCfg();
        });
        $("mlMobLv").addEventListener("change", function () {
          ml.cfg.mobLv = Math.max(0, Math.round(numVal($("mlMobLv"))));
          saveCfg();
        });
        $("mlKills6").addEventListener("change", function () {
          ml.cfg.kills6 = Math.max(0, Math.round(numVal($("mlKills6"))));
          saveCfg();
        });

        /* 캐릭터 선택 */
        $("mlChar").addEventListener("change", function () {
          var idx = this.value;
          if (idx === "") { ml.cfg.charName = ""; saveCfg(); renderChars(); return; }
          var list = [];
          try {
            if (typeof apiState !== "undefined" && apiState && Array.isArray(apiState.chars) && apiState.chars.length) list = apiState.chars.slice();
            else {
              var raw = JSON.parse(localStorage.getItem(STORAGE_PREFIX + "nexon_char_cache"));
              if (Array.isArray(raw)) list = raw.filter(function (c) { return c && c.ocid; });
            }
          } catch (e) {}
          list.sort(function (a, b) { return (Number(b.level) || 0) - (Number(a.level) || 0); });
          list = list.slice(0, 30);
          var c = list[Number(idx)];
          if (!c) return;
          ml.cfg.charName = String(c.name || "");
          if (Number(c.level)) ml.cfg.level = Math.round(Number(c.level));
          $("mlLevel").value = String(ml.cfg.level);
          saveCfg();
          renderChars();
          renderAll();
          showToast(markName() + " Lv " + ml.cfg.level + " 기준으로 상한을 다시 계산했어요", false);
        });

        /* 추가 / 덮어쓰기 */
        $("mlAddBtn").addEventListener("click", function () { addSession(false); });
        $("mlOverwriteBtn").addEventListener("click", function () {
          if (!arm("overwrite")) { renderOverwriteBtn(); return; }
          addSession(true);
          renderOverwriteBtn();
        });

        /* 기록 삭제 (두 번 눌러 확인) */
        $("mlSessions").addEventListener("click", function (e) {
          var b = e.target.closest ? e.target.closest("[data-del]") : null;
          if (!b) return;
          var id = b.getAttribute("data-del");
          if (!arm("sess:" + id)) { renderSessions(); return; }
          var ds = ml.sel || todayStr();
          var list = daySessions(ds).filter(function (s) { return s.id !== id; });
          saveDay(ds, list);
          ml.arm = "";
          renderAll();
          showToast("기록 한 건을 지웠어요", false);
        });

        /* 기록표: 행 선택 / 날짜 삭제 */
        $("mlTable").addEventListener("click", function (e) {
          var del = e.target.closest ? e.target.closest("[data-deld]") : null;
          if (del) {
            e.stopPropagation();
            var ds = del.getAttribute("data-deld");
            if (!arm("day:" + ds)) { renderTable(); return; }
            saveDay(ds, []);
            ml.arm = "";
            renderAll();
            showToast("그 날짜 기록을 모두 지웠어요", false);
            return;
          }
          var tr = e.target.closest ? e.target.closest("tr[data-sel]") : null;
          if (!tr) return;
          ml.sel = tr.getAttribute("data-sel");
          ml.arm = "";
          renderCalendar();
          renderDay();
          renderDaySched();
          renderSessions();
          renderTable();
          renderOverwriteBtn();
        });
      }

      function markName() {
        return ml.cfg.charName ? "\"" + ml.cfg.charName + "\"" : "";
      }

      /* 뷰 전환 시 다시 그리기 + 넥슨 캐릭터 목록 갱신 */
      window.renderMesoLog = function () {
        loadCfg();
        renderChars();
        renderAll();
      };

      /* 백업/복원 연결 */
      window.mesoLogBackup = function () {
        return { cfg: ml.cfg, days: allDays(), events: allEvents(), updates: (ml.upd || loadUpd()) };
      };
      window.mesoLogRestore = function (data) {
        if (!data || typeof data !== "object") return;
        if (data.cfg && typeof data.cfg === "object") {
          Object.keys(CFG_DEFAULT).forEach(function (k) {
            if (data.cfg[k] !== undefined && data.cfg[k] !== null && data.cfg[k] !== "") ml.cfg[k] = data.cfg[k];
          });
          saveCfg();
          if ($("mlLevel")) $("mlLevel").value = String(ml.cfg.level);
          if ($("mlMeheuk")) $("mlMeheuk").value = String(Math.floor(Number(ml.cfg.meheuk) || 0));
          if ($("mlAheuk")) $("mlAheuk").value = String(Math.floor(Number(ml.cfg.aheuk) || 0));
          renderChars();
        }
        if (data.days && typeof data.days === "object") {
          Object.keys(data.days).forEach(function (ds) {
            var list = Array.isArray(data.days[ds]) ? data.days[ds] : [];
            if (list.length) saveDay(ds, list);
          });
        }
        if (data.events && typeof data.events === "object") {
          Object.keys(data.events).forEach(function (ds) {
            var list = Array.isArray(data.events[ds]) ? data.events[ds] : [];
            if (list.length) saveEvtDay(ds, list);
          });
        }
        if (data.updates && Array.isArray(data.updates.items)) {
          ml.upd = data.updates;
          saveUpd(data.updates);
        }
        renderAll();
      };

      init();
    })();
  