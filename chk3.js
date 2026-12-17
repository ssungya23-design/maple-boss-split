
    /* ============================================================
       ⚔️ 스펙업 효율 추천
       - 스탯 지수 기반 최종뎀 상승률 + 가성비(1억당 %) 랭킹
       - 스타포스 / 잠재·에디 / 심볼 후보 자동 생성
       - 부위별 현재 템 vs 사려는 매물 비교
       ============================================================ */
    (function () {
      "use strict";

      const SP_NS = "maple_boss_split_v1:spec:";
      const CP_SCALE = 1.1e10;          /* 스탯지수 → 전투력 추정 계수 */
      const OPT2 = 55;                  /* 레전 2줄 옵션 기대 재설정 횟수(근사) */
      const OPT3 = 240;                 /* 레전 3줄 옵션 기대 재설정 횟수(근사) */
      const ADD2 = 12;                  /* 에디 에픽 2줄 기대 횟수(근사) */
      const ADD3 = 40;                  /* 에디 유니크 2줄 기대 횟수(근사) */

      /* ---------------- 숫자·문자 도우미 ---------------- */
      function num(v) {
        if (v === null || v === undefined) return 0;
        const n = Number(String(v).replace(/[^0-9.\-]/g, ""));
        return isFinite(n) ? n : 0;
      }
      function esc(s) {
        return String(s === null || s === undefined ? "" : s)
          .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
      }
      function comma(n) { return Math.round(n).toLocaleString("ko-KR"); }
      function eok(meso) {
        if (!isFinite(meso) || meso <= 0) return "0";
        const e = meso / 1e8;
        if (e >= 100) return comma(e) + "억";
        if (e >= 10) return (Math.round(e * 10) / 10).toLocaleString("ko-KR") + "억";
        if (e >= 1) return (Math.round(e * 10) / 10).toLocaleString("ko-KR") + "억";
        const m = meso / 1e4;
        if (m >= 1) return comma(m) + "만";
        return (Math.round(m * 10) / 10) + "만";
      }
      function pctStr(v, d) {
        const x = Number(v) || 0;
        return (x >= 0 ? "+" : "") + x.toFixed(d === undefined ? 2 : d) + "%";
      }
      function effStr(v) {
        if (!isFinite(v)) return "—";
        const x = Math.abs(v) >= 0.1 ? v.toFixed(2) : v.toFixed(3);
        return (v >= 0 ? "+" : "") + x + "%/억";
      }
      function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
      function cpStr(n) {
        if (!isFinite(n) || n <= 0) return "0";
        if (n >= 1e8) {
          const e = n / 1e8;
          return (e >= 100 ? comma(e) : (Math.round(e * 100) / 100).toLocaleString("ko-KR")) + "억";
        }
        return comma(n / 1e4) + "만";
      }

      /* ---------------- 스타포스 데이터 ---------------- */
      const SF_LV = [100, 110, 120, 130, 140, 150, 160, 200, 250];
      /* 강화 1회 메소(만). 인덱스 = 현재 별, 값 = LV 열별 비용 */
      const SF_COST = [
        [5, 6, 8, 10, 13, 16, 20, 38, 74],
        [6, 7, 10, 12, 15, 19, 23, 45, 87],
        [8, 11, 15, 18, 23, 28, 34, 67, 130],
        [11, 15, 19, 25, 31, 38, 46, 89, 174],
        [14, 19, 24, 31, 38, 47, 57, 111, 217],
        [17, 22, 29, 37, 46, 56, 68, 133, 261],
        [20, 26, 34, 43, 53, 66, 80, 156, 304],
        [22, 30, 39, 49, 61, 75, 91, 178, 347],
        [null, 33, 43, 55, 69, 84, 103, 200, 391],
        [null, 37, 48, 61, 76, 94, 114, 222, 434],
        [null, null, 196, 250, 312, 383, 465, 908, 1800],
        [null, null, 451, 574, 717, 881, 1100, 2100, 4100],
        [null, null, 822, 1000, 1300, 1600, 1900, 3800, 7400],
        [null, null, 1400, 1700, 2200, 2700, 3200, 6300, 12000],
        [null, null, 2400, 3100, 3800, 4700, 5700, 11000, 22000],
        [null, null, null, 2000, 2400, 3000, 3700, 7100, 14000],
        [null, null, null, 2300, 2900, 3500, 4300, 8400, 16000],
        [null, null, null, 3600, 4500, 5500, 6700, 13000, 26000],
        [null, null, null, 8900, 11000, 14000, 17000, 32000, 63000],
        [null, null, null, 16000, 20000, 24000, 30000, 58000, 113000],
        [null, null, null, null, 5100, 6300, 7600, 15000, 29000],
        [null, null, null, null, 9200, 11000, 14000, 27000, 53000]
      ];
      /* 2026-03-19 개편: 스타캐치 폐지 → 성공률 ×1.05 상시 적용, 실패 시 별 하락 없음(성공/유지/파괴) */
      const SF_BASE_SUCC = [0.95, 0.90, 0.85, 0.85, 0.80, 0.75, 0.70, 0.65, 0.60, 0.55, 0.50, 0.45, 0.40, 0.35, 0.30,
        0.30, 0.30, 0.15, 0.15, 0.15, 0.30, 0.15, 0.15, 0.10, 0.10, 0.10, 0.07, 0.05, 0.03, 0.01];
      const SF_BASE_DEST = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        0.021, 0.021, 0.068, 0.068, 0.085, 0.105, 0.1275, 0.17, 0.18, 0.18, 0.18, 0.186, 0.19, 0.194, 0.198];
      /* 별 s → s+1 시도 확률 (성공 p / 유지 r / 파괴 d) — 스타캐치 상시 반영값 */
      function sfStep(s) {
        const p0 = SF_BASE_SUCC[s] !== undefined ? SF_BASE_SUCC[s] : 0.01;
        const d0 = SF_BASE_DEST[s] !== undefined ? SF_BASE_DEST[s] : 0.198;
        const p = Math.min(0.9999, p0 * 1.05);
        const d = p0 >= 1 ? d0 : d0 * (1 - p) / (1 - p0);
        const r = Math.max(0, 1 - p - d);
        return { p: p, r: r, d: d };
      }
      /* 흔적 복구 메소(160제 기준, 강화비와 같이 레벨³ 비례) · 복구에 드는 같은 장비(스페어) 개수 */
      const SF_RECOVER_160 = { 15: 2.22e8, 16: 5.35e8, 17: 9.04e8, 18: 20.6e8, 19: 34.1e8, 20: 60e8, 21: 75.4e8, 22: 124e8 };
      const SF_RECOVER_SPARES = { 15: 1, 16: 1, 17: 1, 18: 1, 19: 2, 20: 2, 21: 3, 22: 4 };
      function sfRecoverMeso(lv, star) {
        const base = SF_RECOVER_160[star];
        if (!base) return 0;
        const L = Math.max(10, Math.floor((Number(lv) || 160) / 10) * 10);
        return base * Math.pow(L / 160, 3);
      }

      /* 누적 스탯/공격력 (착용 레벨 열: 130,140,150,160,200,250) */
      const SF_LV2 = [130, 140, 150, 160, 200, 250];
      const SF_STAT = {
        5: [10, 10, 10, 10, 10, 10],
        10: [25, 25, 25, 25, 25, 25],
        15: [40, 40, 40, 40, 40, 40],
        16: [47, 49, 51, 53, 55, 57],
        17: [54, 58, 62, 66, 70, 74],
        18: [61, 67, 73, 79, 85, 91],
        19: [68, 76, 84, 92, 100, 108],
        20: [75, 85, 95, 105, 115, 125],
        21: [94, 94, 106, 118, 130, 142],
        22: [103, 103, 117, 131, 145, 159]
      };
      const SF_ATT = {
        16: [7, 8, 9, 10, 12, 14],
        17: [15, 17, 19, 21, 25, 29],
        18: [24, 27, 30, 33, 39, 45],
        19: [34, 38, 42, 46, 54, 62],
        20: [45, 50, 55, 60, 70, 80],
        21: [63, 63, 69, 75, 87, 99],
        22: [78, 78, 85, 92, 106, 120]
      };

      function lerpLevel(arr, lv) {
        if (lv <= SF_LV2[0]) return arr[0];
        if (lv >= SF_LV2[SF_LV2.length - 1]) return arr[arr.length - 1];
        for (let i = 0; i < SF_LV2.length - 1; i++) {
          if (lv >= SF_LV2[i] && lv <= SF_LV2[i + 1]) {
            const t = (lv - SF_LV2[i]) / (SF_LV2[i + 1] - SF_LV2[i]);
            return arr[i] + t * (arr[i + 1] - arr[i]);
          }
        }
        return arr[arr.length - 1];
      }
      function sfCumStat(lv, star) {
        if (!star || star <= 0) return 0;
        if (star <= 5) return 2 * star;
        if (star <= 15) return 10 + 3 * (star - 5);
        const s = Math.min(22, star);
        return lerpLevel(SF_STAT[s], lv);
      }
      function sfCumAtt(lv, star) {
        if (!star || star <= 15) return 0;
        const s = Math.min(22, star);
        return lerpLevel(SF_ATT[s], lv);
      }
      function sfTryCost(lv, star) {
        const row = SF_COST[Math.min(star, SF_COST.length - 1)];
        if (!row) return 0;
        const vals = [];
        for (let i = 0; i < SF_LV.length; i++) if (row[i] !== null) vals.push([SF_LV[i], row[i] * 1e4]);
        if (!vals.length) return 0;
        const clean = [];
        for (let i = 0; i < vals.length; i++) clean.push(vals[i]);
        if (lv <= clean[0][0]) return clean[0][1];
        if (lv >= clean[clean.length - 1][0]) return clean[clean.length - 1][1];
        for (let i = 0; i < clean.length - 1; i++) {
          if (lv >= clean[i][0] && lv <= clean[i + 1][0]) {
            const t = (lv - clean[i][0]) / (clean[i + 1][0] - clean[i][0]);
            return clean[i][1] + t * (clean[i + 1][1] - clean[i][1]);
          }
        }
        return clean[clean.length - 1][1];
      }
      /* 스타포스 기대 비용(메소) — 현행 KMS(2025-03-20 / 2026-03-19 개편) 기준
         · 15~17성: 파괴 방지(1회 비용 3배, 파괴 0%) vs 일반 강화 중 싼 쪽 자동 선택
         · 18성 이상 파괴: '같은 별 흔적 복구(복구 메소 + 스페어 N개)' vs '스페어 1개 + 12성부터 재강화' 중 싼 쪽
         · spare(메소/개) = 노작(스페어) 시세 — 파괴 복구비에 포함 */
      function sfExpected(lv, from, to, spare) {
        from = Math.max(0, Number(from) || 0);
        to = Math.max(from, Number(to) || 0);
        if (to <= from) return 0;
        spare = Math.max(0, Number(spare) || 0);
        const cap = Math.max(to, 12);
        function solveFrom12(V12) {
          const V = new Array(cap + 1).fill(0);
          V[to] = 0;
          for (let st0 = to - 1; st0 >= 12; st0--) {
            const st = sfStep(st0);
            const c = sfTryCost(lv, st0);
            const sp = SF_RECOVER_SPARES[st0] || 1;
            const sameStar = st.p > 0 ? (c + st.p * V[st0 + 1] + st.d * (sfRecoverMeso(lv, st0) + sp * spare)) / st.p : Infinity;
            const restart = (st.p + st.d) > 0 ? (c + st.p * V[st0 + 1] + st.d * (spare + V12)) / (st.p + st.d) : Infinity;
            let best = Math.min(sameStar, restart);
            if (st0 >= 15 && st0 <= 17) {
              const safe = (3 * c) / st.p + V[st0 + 1];   /* 파괴 방지: 기본 비용의 200% 추가(=3배), 파괴 0% */
              if (safe < best) best = safe;
            }
            V[st0] = best;
          }
          return V;
        }
        /* V[12] = H(V[12]) 고정점 반복 */
        let V12 = 0;
        let V = null;
        for (let i = 0; i < 200; i++) {
          const v = solveFrom12(V12);
          const nv = v[12];
          if (Math.abs(nv - V12) < 1e3) { V12 = nv; V = solveFrom12(V12); break; }
          V12 = V12 * 0.5 + nv * 0.5;
          V = v;
        }
        if (!V) V = solveFrom12(V12);
        let total = 0;
        for (let st0 = from; st0 < Math.min(to, 12); st0++) {
          total += sfTryCost(lv, st0) / sfStep(st0).p;
        }
        if (from >= 12) return V[from] || 0;
        return total + V[12];
      }

      /* ---------------- 심볼 데이터 (강화 비용, 만 메소) ---------------- */
      const SYM_ARC = {
        "소멸의 여로": [97, 123, 166, 226, 306, 404, 522, 660, 818, 999, 1201, 1426, 1674, 1945, 2242, 2563, 2910, 3283, 3682],
        "츄츄 아일랜드": [118, 149, 201, 274, 371, 490, 633, 800, 992, 1211, 1456, 1729, 2029, 2358, 2718, 3107, 3528, 3980, 4463],
        "레헬른": [138, 175, 236, 322, 436, 575, 744, 940, 1165, 1423, 1711, 2031, 2385, 2771, 3194, 3651, 4145, 4676, 5245],
        "아르카나": [159, 201, 272, 370, 501, 661, 854, 1080, 1339, 1635, 1966, 2334, 2740, 3183, 3669, 4195, 4763, 5373, 6026],
        "모라스": [179, 227, 307, 418, 566, 747, 965, 1220, 1512, 1847, 2221, 2637, 3095, 3596, 4145, 4739, 5380, 6070, 6808],
        "에스페라": [200, 254, 342, 466, 631, 833, 1076, 1360, 1686, 2059, 2475, 2939, 3450, 4009, 4621, 5283, 5998, 6767, 7589]
      };
      const SYM_AUT = {
        "세르니움": [3650, 9120, 16070, 24190, 33150, 42620, 52290, 61820, 70900, 79200],
        "아르크스": [4170, 10480, 18610, 28220, 39000, 50610, 62740, 75070, 87260, 99000],
        "오디움": [4690, 11850, 21150, 32250, 44850, 58600, 73200, 88320, 103620, 118800],
        "도원경": [5220, 13220, 23680, 36280, 50700, 66600, 83660, 101560, 119980, 138600],
        "아르테리아": [5740, 14590, 26220, 40320, 56550, 74590, 94120, 114810, 136350, 158400],
        "카르시온": [6260, 15960, 28760, 44350, 62400, 82580, 104580, 128060, 152710, 178200]
      };
      /* 그랜드 어센틱심볼(탈라하트·기어드락) — 최대 Lv.11, 전투력 스탯 없이 메획·드랍·경험치만 */
      const SYM_GRAND = {
        "탈라하트": [11360, 29330, 53580, 83770, 119600, 160720, 206830, 257600, 312690, 371800],
        "기어드락": [13970, 36170, 66270, 103930, 148850, 200680, 259120, 323840, 394500, 470800]
      };
      function symTable(name) {
        for (const k in SYM_AUT) if (String(name).indexOf(k) >= 0) return { table: SYM_AUT[k], kind: "aut" };
        for (const k in SYM_GRAND) if (String(name).indexOf(k) >= 0) return { table: SYM_GRAND[k], kind: "grand" };
        for (const k in SYM_ARC) if (String(name).indexOf(k) >= 0) return { table: SYM_ARC[k], kind: "arc" };
        return { table: SYM_ARC["소멸의 여로"], kind: "arc" };
      }

      /* ---------------- 잠재·에디 재설정 비용 ---------------- */
      function potReset(lv, grade) {
        const br = lv >= 250 ? 3 : lv >= 200 ? 2 : lv >= 160 ? 1 : 0;
        const T = [
          { "레어": 400, "에픽": 1600, "유니크": 3400, "레전드리": 4000 },
          { "레어": 425, "에픽": 1700, "유니크": 3612.5, "레전드리": 4250 },
          { "레어": 450, "에픽": 1800, "유니크": 3825, "레전드리": 4500 },
          { "레어": 500, "에픽": 2000, "유니크": 4250, "레전드리": 5000 }
        ];
        return T[br][grade] || 0;
      }
      function addReset(lv, grade) {
        const br = lv >= 250 ? 3 : lv >= 200 ? 2 : lv >= 160 ? 1 : 0;
        const T = [
          { "레어": 975, "에픽": 2730, "유니크": 6630, "레전드리": 7800 },
          { "레어": 1037.5, "에픽": 2905, "유니크": 7055, "레전드리": 8300 },
          { "레어": 1100, "에픽": 3080, "유니크": 7480, "레전드리": 8800 },
          { "레어": 1225, "에픽": 3430, "유니크": 8330, "레전드리": 9800 }
        ];
        return T[br][grade] || 0;
      }
      /* 등급업 기대 횟수 (보장 횟수 포함) */
      function gradeTries(p, n) {
        let tot = 0, alive = 1;
        for (let k = 1; k <= n; k++) { tot += k * p * alive; alive *= (1 - p); }
        tot += n * alive;
        return tot;
      }
      function potCostToLegend(lv, grade) {  /* 만 메소 */
        let cost = 0, g = grade;
        if (!g || g === "레어") { cost += gradeTries(0.15, 10) * potReset(lv, "레어"); g = "에픽"; }
        if (g === "에픽") { cost += gradeTries(0.035, 42) * potReset(lv, "에픽"); g = "유니크"; }
        if (g === "유니크") { cost += gradeTries(0.014, 107) * potReset(lv, "유니크"); }
        return cost * 1e4;
      }
      function addGradeUp(lv, from, to) {  /* 만 메소 */
        let cost = 0;
        if (from === "유니크" && to === "레전드리") return gradeTries(0.007, 214) * addReset(lv, "유니크") * 1e4;
        if (!from || from === "레어") { cost += gradeTries(0.02381, 62) * addReset(lv, "레어"); from = "에픽"; }
        if (from === "에픽" && to === "유니크") cost += gradeTries(0.009804, 152) * addReset(lv, "에픽");
        return cost * 1e4;
      }

      /* ---------------- 잠재 옵션 텍스트 파싱 ---------------- */
      const MAIN_NAME = { str: "STR", dex: "DEX", int: "INT", luk: "LUK" };

      function parsePot(texts, mainName) {
        const out = { statPct: 0, attPct: 0, boss: 0, dmg: 0, crit: 0, ied: 0, statFlat: 0, attFlat: 0, meso: 0, drop: 0, useful: 0, lines: [] };
        (texts || []).forEach(function (t) {
          if (!t) return;
          const s = String(t).trim();
          if (!s || (s.indexOf("+") < 0 && s.indexOf("-") < 0)) return;
          const plain = s.replace(/\s/g, "");
          const m = plain.match(/([+\-]?\d+(?:\.\d+)?)(%)?/);
          if (!m) return;
          const v = Math.abs(parseFloat(m[1])) || 0;
          const isPct = !!m[2];
          out.lines.push(s);
          /* 메획·아획 문구는 '스탯 공격력으로 …'처럼 공격력 단어가 들어가도 공격력%로 세면 안 됨 */
          if (/메소획득량|메획/.test(plain)) { out.meso += v; return; }
          if (/아이템드롭률|드롭률|아획/.test(plain)) { out.drop += v; return; }
          if (/올스탯/.test(plain)) {
            if (isPct) { out.statPct += v; out.useful++; }
            else { out.statFlat += v; out.useful++; }
            return;
          }
          const st = plain.match(/(STR|DEX|INT|LUK)/);
          if (st) {
            if (!mainName || st[1] === mainName) {
              if (isPct) { out.statPct += v; out.useful++; } else { out.statFlat += v; out.useful++; }
            }
            return;
          }
          if (/보스/.test(plain)) { out.boss += v; out.useful++; return; }
          if (/방어율/.test(plain)) { out.ied += v; out.useful++; return; }
          if (/크리티컬/.test(plain)) { out.crit += v; out.useful++; return; }
          if (/공격력|마력/.test(plain)) { if (isPct) out.attPct += v; else out.attFlat += v; out.useful++; return; }
          if (/데미지/.test(plain)) { out.dmg += v; out.useful++; return; }
        });
        return out;
      }

      /* ---------------- 장비 모델 ---------------- */
      const SLOTS = ["무기", "보조무기", "엠블렘", "모자", "상의", "하의", "망토", "장갑", "신발",
        "어깨장식", "얼굴장식", "눈장식", "귀고리", "반지1", "반지2", "반지3", "반지4",
        "펜던트", "펜던트2", "벨트", "기계 심장"];
      const SLOT_LABEL = { "기계 심장": "하트(기계 심장)", "어깨장식": "어깨장식" };

      function isWeaponSlot(slot) { return /무기|보조무기|엠블렘/.test(String(slot || "")); }

      /* 시드링(스페셜 스킬 링) — 이름으로 판별. 스타포스·잠재 둘 다 불가.
         (special_ring_level > 0 은 레벨 있는 이벤트 링에도 붙어서 스타포스 불가 판정에만 쓴다) */
      const SEED_RING_RE = /리스트레인트|웨폰퍼프|컨티뉴어스|리스크테이커|링 오브 썸|크라이시스|오버패스|리밋\s*링|얼티메이덤|버프 마스터/;
      function isSeedRing(it) {
        if (!it) return false;
        const n = String(it.name || "");
        if (!n || n === "— 없음 —") return false;
        return SEED_RING_RE.test(n);
      }
      /* 스페셜 링(이벤트 링·시드링) — 스타포스 불가. 이벤트 링은 잠재·에디는 가능 */
      function isSpecialRing(it) {
        return !!(it && (Number(it.specialRing) > 0 || isSeedRing(it)));
      }
      /* 잠재가 존재할 수 없는 부위 (뱃지·포켓·훈장·칭호) + 시드링 */
      function slotHasNoPotential(it) {
        if (!it) return true;
        if (isSeedRing(it)) return true;
        return /뱃지|포켓|훈장|칭호/.test(String(it.slot || ""));
      }
      function isHatSlot(it) {
        if (!it) return false;
        const slot = String(it.slot || ""), name = String(it.name || "");
        if (/무기|보조무기|엠블렘/.test(slot)) return false;
        return /모자/.test(slot) || /헬름/.test(slot) || /헬름|모자/.test(name);
      }
      /* 쿨뚝 — 모자 잠재에 재사용 대기시간 감소가 붙어 있으면 의도된 세팅 */
      function hasCooldownPot(it) {
        if (!it) return false;
        const texts = (it.pot || []).concat(it.add || []);
        for (let i = 0; i < texts.length; i++) {
          if (/재사용\s*대기시간/.test(String(texts[i] || ""))) return true;
        }
        return false;
      }
      /* 크뎀 장갑 — 장갑 윗잠에 크리티컬 데미지가 있으면 주스탯 재설정 대상이 아니다 */
      function hasCritDmgPot(it) {
        if (!it) return false;
        const texts = it.pot || [];
        for (let i = 0; i < texts.length; i++) {
          if (/크리티컬\s*데미지/.test(String(texts[i] || ""))) return true;
        }
        return false;
      }

      /* 스타포스 최대 별 수 — 이벤트링·비강화 부위는 0, 부위별 상한 반영 */
      function starMaxOf(it) {
        if (!it) return 0;
        const slot = String(it.slot || "");
        const name = String(it.name || "");
        if (!name || name === "— 없음 —") return 0;
        if (isSpecialRing(it)) return 0;                             /* 시드링·이벤트 링(스페셜 링) = 스타포스 불가 */
        if (/엠블렘|뱃지|포켓|훈장|칭호/.test(slot)) return 0;
        if (/보조무기/.test(slot)) {
          /* 방패·제로·블레이드(듀얼블레이드) 보조무기만 스타포스 가능 */
          if (/방패|실드|쉴드|블레이드|제로/.test(name)) return 22;
          return 0;
        }
        if (/기계 심장/.test(slot)) {
          if (/컴플리트 언더컨트롤/.test(name)) return 22;           /* 200제 하트 — 25★ 상한 */
          if (/블랙 하트/.test(name)) return 15;                     /* 기간제 하트 — 15★ 상한 */
          return 8;                                                  /* 일반 기계 심장(페어리·티타늄·리퀴드메탈·오리진 등) 8★ */
        }
        if (/테네브리스|글로리온|어웨이크|카오스 링|코스모스|벤젼스|결속|쥬얼|SS급|이터널 플레임|어드벤처|실버블라썸|고귀한 이피아|머시드|트리플 메이플 월드 링|레볼루션 링/.test(name)) {
          if (/실버블라썸/.test(name)) return 10;
          if (/고귀한 이피아/.test(name)) return 15;
          return 0;
        }
        if (/슈페리얼|타일런트/.test(name)) return 15;
        return 22;
      }
      function eventRingNote(it) {
        if (!it) return "";
        if (isSeedRing(it)) {
          return "🎰 시드링(스페셜 스킬 링) · 스타포스/잠재 불가 — 그대로 유지하는 게 맞아요.";
        }
        const smax = it.starMax !== undefined ? Number(it.starMax) : starMaxOf(it);
        if (smax > 0) return "";
        const slot = String(it.slot || ""), name = String(it.name || "");
        if (/반지/.test(slot) || /링|반지/.test(name)) {
          return "🚫 이벤트/스타포스 불가 링 — 잠재·에디만 강화할 수 있어요. 교체 목표: 가디언 엔젤 링(17~22★) · 마이스터 링 · 여명/칠흑 반지.";
        }
        return "🚫 스타포스 불가 부위 — 잠재·에디만 강화할 수 있어요.";
      }

      function guessItemLevel(name, slot) {
        const n = String(name || "");
        if (/에테르넬/.test(n)) return 250;
        if (/아케인셰이드|제네시스|데스티니|아스트라/.test(n)) return 200;
        if (/몽환의|거대한 공포|커맨더 포스|고통의 근원|컴플리트 언더컨트롤|창세의|미트라/.test(n)) return 200;
        if (/루즈 컨트롤|마력이 깃든/.test(n)) return 160;
        if (/가디언 엔젤|트와일라이트|에스텔라|오션 글로우/.test(n)) return 160;
        if (/마이스터|파풀라투스|골든 클로버|분노한 자쿰|핑크빛 성배|카오스 혼테일/.test(n)) return 140;
        if (/앱솔랩스|파프니르|카루타|타일런트|카이저리움|네크로|파멸의/.test(n)) return 150;
        if (/반지|펜던트|귀고리|얼굴|눈|벨트|망토|어깨/.test(String(slot || ""))) return 150;
        return 160;
      }
      /* 노작(스페어) 시세 기본값(억 메소) — 사용자가 장비별로 입력하면 그 값이 우선 */
      const SPARE_DEFAULTS = [
        { re: /트와일라이트 마크|에스텔라 이어링|데이브레이크 펜던트|가디언 엔젤 링/, eok: 0.1 },   /* 여명 4세트 (1천만) */
        { re: /루즈 컨트롤 머신 마크/, eok: 15 },      /* 루컨 */
        { re: /마력이 깃든 안대/, eok: 35 },           /* 마깃안 */
        { re: /몽환의 벨트/, eok: 35 },                /* 몽벨 */
        { re: /커맨더 포스 이어링/, eok: 15 },         /* 커포링 */
        { re: /컴플리트 언더컨트롤/, eok: 130 },
        { re: /창세의 뱃지/, eok: 130 },
        { re: /고통의 근원/, eok: 55 },
        { re: /거대한 공포/, eok: 40 },
        { re: /블랙 하트/, eok: 3 },                    /* 기간제 하트 — 추정값(직접 수정 가능) */
        { re: /마도서/, eok: 0 },                      /* 저주받은 마도서(포켓) — 스타포스 불가 */
        { re: /미트라의 분노/, eok: 0 },               /* 엠블렘 — 스타포스 불가 */
        { re: /근원의 속삭임|죽음의 맹세|오만의 원죄|굶주리는 핏빛/, eok: 15 }
      ];
      function defaultSpareEok(it) {
        const n = String((it && it.name) || ""), lv = Number(it && it.level) || 0;
        for (let i = 0; i < SPARE_DEFAULTS.length; i++) {
          if (SPARE_DEFAULTS[i].re.test(n)) return SPARE_DEFAULTS[i].eok;
        }
        if (/에테르넬/.test(n)) return 25;
        if (/아케인셰이드|제네시스|데스티니|아스트라/.test(n)) return 5;
        if (lv >= 200) return 5;
        if (lv >= 160) return 3;
        if (lv >= 140) return 1;
        return 0.5;
      }
      function spareKeyOf(it) { return String((it && it.name) || ""); }
      function spareIsCustom(it) {
        const k = spareKeyOf(it);
        return !!(S && S.sparePrices && Object.prototype.hasOwnProperty.call(S.sparePrices, k));
      }
      function spareCostOf(it) {
        if (!it) return 0;
        if (spareIsCustom(it)) {
          const v = Number(S.sparePrices[spareKeyOf(it)]);
          if (isFinite(v) && v >= 0) return v * 1e8;
        }
        return defaultSpareEok(it) * 1e8;
      }
      /* 사냥용 장비 판별 — 잠재/에디에 메획·아획이 붙은 장비는 스펙업 추천에서 제외 */
      function isHuntingGear(it) {
        if (!it) return false;
        const texts = (it.pot || []).concat(it.add || []);
        for (let i = 0; i < texts.length; i++) {
          if (/메소\s*획득량|메소획득량|아이템\s*드롭률|아이템드롭률/.test(String(texts[i] || ""))) return true;
        }
        return false;
      }
      /* 장비 스탯으로 프리셋 역할 자동판별: 메획·아획 높은 쪽 = 사냥 세팅, 남은 쪽 중 스타포스·부위 수 최다 = 보스 세팅 */
      function detectPresetRoles(base) {
        const roles = {};
        const out = { roles: roles, bossNo: null, huntNos: [] };
        if (!base || !base.presets) return out;
        const info = [];
        [1, 2, 3].forEach(function (n) {
          const items = base.presets[n] || [];
          if (!items.length) return;
          const agg = aggItems(items);
          const combat = agg.statPct + agg.attPct + agg.boss + agg.crit + agg.ied * 100;
          info.push({ n: n, agg: agg, farm: agg.meso + agg.drop, combat: combat });
        });
        if (!info.length) return out;
        let maxFarm = 0;
        info.forEach(function (x) { if (x.farm > maxFarm) maxFarm = x.farm; });
        const hunt = {};
        info.forEach(function (x) { if (x.farm >= 40) hunt[x.n] = true; });
        if (!Object.keys(hunt).length && maxFarm >= 20) {
          info.forEach(function (x) { if (x.farm === maxFarm) hunt[x.n] = true; });
        }
        info.forEach(function (x) { if (hunt[x.n]) roles[x.n] = "사냥 세팅"; });
        const rest = info.filter(function (x) { return !hunt[x.n]; });
        if (rest.length) {
          rest.sort(function (a, b) {
            return (b.agg.stars - a.agg.stars) || (b.agg.count - a.agg.count) || (b.combat - a.combat);
          });
          roles[rest[0].n] = "보스 세팅";
          out.bossNo = rest[0].n;
        } else if (info.length === 1) {
          out.bossNo = info[0].n;   /* 사냥 잠재만 있어도 프리셋이 하나뿐이면 그 장비로 추천 */
        }
        out.huntNos = info.filter(function (x) { return hunt[x.n]; }).map(function (x) { return x.n; });
        return out;
      }

      function itemEff(it) {
        const mainName = it.mainName || "STR";
        const p = parsePot((it.pot || []).concat(it.add || []), mainName);
        return {
          stat: (Number(it.stat) || 0) + p.statFlat,
          sub: Number(it.sub) || 0,
          att: (Number(it.att) || 0) + p.attFlat,
          statPct: p.statPct, attPct: p.attPct,
          boss: p.boss, dmg: p.dmg, crit: p.crit, ied: p.ied,
          meso: p.meso, drop: p.drop,
          useful: p.useful
        };
      }
      function potOnlyPot(it) {
        return parsePot(it.pot || [], it.mainName || "STR").useful;
      }
      function emptyItem(slot) {
        return { slot: slot, name: "— 없음 —", level: 160, star: 0, stat: 0, att: 0, pot: [], add: [], grade: "", addGrade: "" };
      }
      function copyItem(it) {
        const o = JSON.parse(JSON.stringify(it || {}));
        Object.keys(o).forEach(function (k) { if (k.charAt(0) === "_") delete o[k]; });
        return o;
      }

      /* ---------------- 스탯 지수 ---------------- */
      function powerIndex(c) {
        const statScore = (Number(c.stat) || 0) * 4 + (Number(c.sub) || 0);
        const att = Math.max(1, Number(c.att) || 0);
        const dmgMult = 1 + ((Number(c.dmg) || 0) + (Number(c.boss) || 0)) / 100;
        const critMult = 1 + ((Number(c.critDmg) || 0) + 35) / 100;
        const pdr = (Number(c.pdr) || 380) / 100;
        const ied = clamp((Number(c.ied) || 0) / 100, 0, 0.999);
        const iedMult = Math.max(0.01, 1 - pdr * (1 - ied));
        return Math.max(1, statScore) * att * dmgMult * critMult * iedMult;
      }
      function cpOf(c) {
        if (c.cp && isFinite(c.cp) && c.cp > 0) return c.cp;
        return powerIndex(c) / CP_SCALE;
      }
      function baseStatOf(c) {
        const sp = Number(c.statPct) || 0;
        return (Number(c.stat) || 0) * 100 / (100 + sp);
      }
      function baseAttOf(c) {
        const ap = Number(c.attPct) || 0;
        return (Number(c.att) || 0) * 100 / (100 + ap);
      }
      /* 업그레이드 효과(추가분)를 적용한 새 스펙 */
      function applyEffect(c, eff) {
        const sp = Number(c.statPct) || 0;
        const ap = Number(c.attPct) || 0;
        const s = Object.assign({}, c);
        s.stat = (Number(c.stat) || 0)
          + (Number(eff.stat) || 0) * (1 + sp / 100)
          + (Number(eff.rawStat) || 0)
          + baseStatOf(c) * (Number(eff.statPct) || 0) / 100;
        s.att = (Number(c.att) || 0)
          + (Number(eff.att) || 0) * (1 + ap / 100)
          + baseAttOf(c) * (Number(eff.attPct) || 0) / 100;
        s.boss = (Number(c.boss) || 0) + (Number(eff.boss) || 0);
        s.dmg = (Number(c.dmg) || 0) + (Number(eff.dmg) || 0);
        s.critDmg = (Number(c.critDmg) || 0) + (Number(eff.crit) || 0);
        if (eff.ied) {
          const have = clamp((Number(c.ied) || 0) / 100, 0, 0.999);
          const merged = 1 - (1 - have) * (1 - clamp((Number(eff.ied) || 0) / 100, 0, 0.999));
          s.ied = Math.min(99.9, merged * 100);
        }
        return s;
      }
      /* 부위 교체: 지금 템 기여분을 빼고 새 템 기여분을 더한다 */
      function swapItem(c, oldEff, newEff) {
        const s = Object.assign({}, c);
        const sp = Number(c.statPct) || 0, ap = Number(c.attPct) || 0;
        s.stat = (Number(c.stat) || 0)
          + ((Number(newEff.stat) || 0) - (Number(oldEff.stat) || 0)) * (1 + sp / 100)
          + baseStatOf(c) * ((Number(newEff.statPct) || 0) - (Number(oldEff.statPct) || 0)) / 100;
        s.att = (Number(c.att) || 0)
          + ((Number(newEff.att) || 0) - (Number(oldEff.att) || 0)) * (1 + ap / 100)
          + baseAttOf(c) * ((Number(newEff.attPct) || 0) - (Number(oldEff.attPct) || 0)) / 100;
        s.boss = (Number(c.boss) || 0) + ((Number(newEff.boss) || 0) - (Number(oldEff.boss) || 0));
        s.dmg = (Number(c.dmg) || 0) + ((Number(newEff.dmg) || 0) - (Number(oldEff.dmg) || 0));
        s.critDmg = (Number(c.critDmg) || 0) + ((Number(newEff.crit) || 0) - (Number(oldEff.crit) || 0));
        const total = clamp((Number(c.ied) || 0) / 100, 0, 0.999);
        const oldIed = clamp((Number(oldEff.ied) || 0) / 100, 0, 0.999);
        const rest = 1 - (1 - total) / Math.max(1e-6, 1 - oldIed);
        const newIed = 1 - (1 - rest) * (1 - clamp((Number(newEff.ied) || 0) / 100, 0, 0.999));
        s.ied = Math.min(99.9, newIed * 100);
        return s;
      }

      /* ---------------- 샘플 장비 줄 (기본 예시용 · 새 템 프리셋 공용) ---------------- */
      function presetPotLines(slot, main, grade, isWse, lines) {
        const g = grade || "에픽";
        const two = lines === 2;
        const boss30 = "보스 몬스터 공격 시 데미지 +30%";
        if (/엠블렘/.test(slot)) {
          if (g === "레전드리") return two ? ["공격력 +12%", "공격력 +9%"] : ["공격력 +12%", "공격력 +9%", "몬스터 방어율 무시 +30%"];
          if (g === "유니크") return ["공격력 +12%", "몬스터 방어율 무시 +20%", "공격력 +6%"];
          return ["공격력 +9%", "공격력 +6%", "최대 HP +4%"];
        }
        if (isWse) {
          if (g === "레전드리") return two ? [boss30, boss30] : [boss30, boss30, "공격력 +9%"];
          if (g === "유니크") return ["보스 몬스터 공격 시 데미지 +20%", "공격력 +9%", "몬스터 방어율 무시 +30%"];
          return ["보스 몬스터 공격 시 데미지 +20%", "공격력 +6%", "데미지 +6%"];
        }
        if (/장갑/.test(slot) && g === "레전드리") {
          return two ? ["크리티컬 데미지 +8%", main + " +9%"] : ["크리티컬 데미지 +8%", main + " +12%", main + " +9%"];
        }
        if (g === "레전드리") return two ? [main + " +12%", main + " +9%"] : [main + " +12%", main + " +9%", main + " +9%"];
        if (g === "유니크") return [main + " +9%", main + " +6%", "최대 HP +4%"];
        return [main + " +6%", main + " +6%", "최대 HP +4%"];
      }
      function presetAddLines(slot, main, addGrade, isWse) {
        if (!addGrade || addGrade === "레어") return [];
        if (addGrade === "레전드리") return isWse ? ["공격력 +20"] : [main + " +8%"];
        if (addGrade === "유니크") return isWse ? ["공격력 +20"] : [main + " +8%"];
        return isWse ? ["공격력 +10"] : [main + " +4%"];
      }
      function buildPresetItems(rows, main) {
        return rows.map(function (r) {
          const slot = r[0], name = r[1], level = r[2], star = r[3], grade = r[4], addGrade = r[5], stat = r[6], att = r[7], lines = r[8];
          const wse = isWeaponSlot(slot);
          return {
            slot: slot, name: name, level: level, star: star, stat: stat, att: att,
            grade: grade, addGrade: addGrade,
            pot: presetPotLines(slot, main, grade, wse, lines),
            add: presetAddLines(slot, main, addGrade, wse)
          };
        });
      }
      function presetSymbols(arc, aut) {
        const AN = ["소멸의 여로", "츄츄 아일랜드", "레헬른", "아르카나", "모라스", "에스페라"];
        const TN = ["세르니움", "아르크스", "오디움", "도원경", "아르테리아", "카르시온"];
        const out = [];
        (arc || []).forEach(function (lv, i) { if (lv > 0) out.push({ name: AN[i] + " 심볼", level: lv, kind: "arc" }); });
        (aut || []).forEach(function (lv, i) { if (lv > 0) out.push({ name: TN[i] + " 심볼", level: lv, kind: "aut" }); });
        return out;
      }

      /* ---------------- 기본 예시 캐릭터 (인게임 장비 프리셋 1·2·3 구조 그대로) ---------------- */
      /* [slot, name, level, star, grade, addGrade, stat, att] */
      const DEMO_ROWS = [
        ["무기", "앱솔랩스 세이버", 150, 17, "유니크", "에픽", 185, 400],
        ["보조무기", "프라임마스터", 160, 0, "유니크", "에픽", 55, 105],
        ["엠블렘", "아케인셰이드 엠블렘", 160, 0, "유니크", "레어", 0, 55],
        ["모자", "앱솔랩스 모자", 150, 17, "에픽", "에픽", 190, 75],
        ["상의", "앱솔랩스 슈트", 150, 17, "유니크", "레어", 200, 78],
        ["하의", "앱솔랩스 팬츠", 150, 17, "유니크", "레어", 200, 78],
        ["망토", "앱솔랩스 케이프", 150, 17, "에픽", "레어", 190, 76],
        ["장갑", "앱솔랩스 장갑", 150, 17, "유니크", "레어", 180, 72],
        ["신발", "앱솔랩스 슈즈", 150, 17, "에픽", "레어", 185, 74],
        ["어깨장식", "앱솔랩스 숄더", 150, 17, "에픽", "레어", 170, 68],
        ["벨트", "골든 클로버 벨트", 150, 17, "에픽", "레어", 150, 60],
        ["얼굴장식", "카오스 핑크빛 성배", 160, 17, "유니크", "레어", 160, 64],
        ["눈장식", "파풀라투스의 마킹", 160, 17, "에픽", "레어", 150, 60],
        ["귀고리", "카오스 혼테일의 귀걸이", 160, 17, "유니크", "레어", 160, 64],
        ["반지1", "카오스 혼테일의 반지", 160, 17, "에픽", "레어", 150, 60],
        ["반지2", "테네브리스 원정대 반지", 160, 0, "에픽", "레어", 100, 40],
        ["반지3", "어웨이크 링", 160, 0, "에픽", "레어", 95, 38],
        ["반지4", "실버블라썸 링", 160, 10, "에픽", "레어", 90, 35],
        ["펜던트", "카오스 혼테일의 목걸이", 160, 17, "유니크", "레어", 165, 65],
        ["기계 심장", "오리진 하트", 160, 8, "유니크", "레어", 140, 110]
      ];
      function makeDemoChar() {
        const bossItems = buildPresetItems(DEMO_ROWS, "STR");
        const huntItems = JSON.parse(JSON.stringify(bossItems));
        /* 사냥 세팅: 얼굴·눈·귀고리·반지1을 메획·아획 잠재로 교체 (메획 +100% · 아획 +120%) */
        const farmPot = {
          "얼굴장식": ["아이템 드롭률 +20%", "아이템 드롭률 +20%", "아이템 드롭률 +20%"],
          "눈장식": ["아이템 드롭률 +20%", "아이템 드롭률 +20%", "아이템 드롭률 +20%"],
          "귀고리": ["스탯 공격력으로 획득하는 메소 획득량 +20%", "스탯 공격력으로 획득하는 메소 획득량 +20%", "스탯 공격력으로 획득하는 메소 획득량 +20%"],
          "반지1": ["스탯 공격력으로 획득하는 메소 획득량 +20%", "스탯 공격력으로 획득하는 메소 획득량 +20%", "최대 HP +4%"]
        };
        huntItems.forEach(function (it) {
          if (farmPot[it.slot]) {
            it.pot = farmPot[it.slot].slice();
            it.grade = "레전드리";
          }
        });
        const thirdItems = JSON.parse(JSON.stringify(bossItems));
        return {
          id: "demo", isSample: true, name: "기본 예시", level: 265, cls: "아델",
          mainKey: "str", mainName: "STR", subName: "DEX",
          stat: 18500, sub: 1900, att: 1180, dmg: 35, boss: 240, critDmg: 42, ied: 90.2,
          cp: 35000000, pdr: 380,
          items: bossItems,
          presets: { 1: bossItems, 2: huntItems, 3: thirdItems },
          activePresetNo: 1,
          symbols: presetSymbols([16, 15, 14, 13, 12, 10], [6, 5, 4, 3, 2, 0]),
          hexa: "헥사 스탯 코어 4개 · Lv.6"
        };
      }

      /* ---------------- 상태 ---------------- */
      /* ---------------- 상태 ---------------- */
      const DEFAULT_PRESET_LABELS = { "1": "", "2": "", "3": "" };
      const S = {
        char: null,
        baseChar: null,
        viewPreset: 1,
        customLabels: {},       /* ✏️ 이름 바꾸기 → 저장으로 사용자가 직접 정한 이름만 (자동판별을 덮어씀) */
        autoLabels: {},         /* 장비 스탯으로 자동판별한 역할 이름 */
        bossPresetNo: null,     /* 자동판별된 보스 세팅 프리셋 번호 */
        sparePrices: {},        /* 장비 이름 → 사용자가 입력한 노작 시세(억). 없는 장비는 칠흑·여명 기본값 */
        rankMeta: null,
        pdr: 380,
        cat: "all",
        rank: [],
        sim: { slot: "무기", cur: null, next: null, price: "", warn: "" }
      };

      function normalizeItem(it, c) {
        if (!it) return it;
        it.mainName = c.mainName;
        if (!c.isSample && it.levelExact !== true) {
          /* API의 item_base_option.base_equipment_level이 없던 구버전 저장 데이터도 이름으로 레벨 보정 */
          const g = guessItemLevel(it.name, it.slot);
          if (g) it.level = g;
        } else {
          it.level = Number(it.level) || guessItemLevel(it.name, it.slot);
        }
        it.star = Number(it.star) || 0;
        it.pot = Array.isArray(it.pot) ? it.pot : [];
        it.add = Array.isArray(it.add) ? it.add : [];
        it.sub = Number(it.sub) || 0;
        it.isSeedRing = isSeedRing(it);                       /* 스페셜 스킬 링 */
        it.noPotential = slotHasNoPotential(it);               /* 시드링·뱃지·포켓 등 잠재 불가 */
        it.hasCooldownPot = isHatSlot(it) && hasCooldownPot(it);   /* 쿨뚝 */
        it.starMax = starMaxOf(it);
        it.noStarforce = it.starMax <= 0;
        if (it.starMax > 0 && it.star > it.starMax) it.star = it.starMax;
        if (it.noStarforce) it.star = 0;
        return it;
      }
      function normalizeChar(ch) {
        const c = Object.assign({}, ch);
        c.stat = Number(c.stat) || 0;
        c.sub = Number(c.sub) || 0;
        c.att = Number(c.att) || 0;
        c.boss = Number(c.boss) || 0;
        c.dmg = Number(c.dmg) || 0;
        c.critDmg = Number(c.critDmg) || 0;
        c.ied = Number(c.ied) || 0;
        c.pdr = Number(c.pdr) || 380;
        c.mainName = c.mainName || MAIN_NAME[c.mainKey] || "STR";
        c.subName = c.subName || "";
        c.items = Array.isArray(c.items) ? c.items : [];
        c.items.forEach(function (it) { normalizeItem(it, c); });
        c.symbols = Array.isArray(c.symbols) ? c.symbols : [];
        c.activePresetNo = clamp(parseInt(c.activePresetNo, 10) || 1, 1, 3);
        if (c.presets && typeof c.presets === "object") {
          const ps = {};
          [1, 2, 3].forEach(function (n) {
            const src = Array.isArray(c.presets[n]) ? c.presets[n] : (Array.isArray(c.presets[String(n)]) ? c.presets[String(n)] : []);
            src.forEach(function (it) { normalizeItem(it, c); });
            ps[n] = src;
          });
          c.presets = ps;
          /* 기본 캐릭터(items 가 비어 있음)일 때만 프리셋 장비로 채움. 빈 프리셋을 보는 중(_viewPreset)이면 그대로 비움 */
          if ((!Array.isArray(c.items) || (c.items.length === 0 && c._viewPreset === undefined)) && ps[c.activePresetNo]) c.items = ps[c.activePresetNo];
        } else {
          c.presets = null;
        }
        const sp = itemSum(c.items, "statPct");
        const ap = itemSum(c.items, "attPct");
        c.statPct = sp;
        c.attPct = ap;
        return c;
      }
      function itemSum(items, key) {
        let s = 0;
        items.forEach(function (it) { s += (itemEff(it)[key] || 0); });
        return s;
      }

      /* ---------------- 인게임 장비 프리셋 1·2·3 ---------------- */
      function loadPresetLabels() {
        /* 구버전 preset_labels(하드코딩 보스/사냥)는 무시 — 사용자가 직접 저장한 이름만 쓴다 */
        try {
          const raw = JSON.parse(localStorage.getItem(SP_NS + "preset_custom_labels"));
          S.customLabels = (raw && typeof raw === "object") ? raw : {};
        } catch (e) { S.customLabels = {}; }
      }
      function savePresetLabels() {
        try { localStorage.setItem(SP_NS + "preset_custom_labels", JSON.stringify(S.customLabels)); } catch (e) { }
      }
      function loadSparePrices() {
        try {
          const raw = JSON.parse(localStorage.getItem(SP_NS + "spare_prices"));
          const out = {};
          if (raw && typeof raw === "object") {
            Object.keys(raw).forEach(function (k) {
              const v = Number(raw[k]);
              if (k && isFinite(v) && v >= 0) out[k] = v;
            });
          }
          S.sparePrices = out;
        } catch (e) { S.sparePrices = {}; }
        /* 구버전 전역 노작값은 쓰지 않음 (장비별 값으로 대체) */
        try { localStorage.removeItem(SP_NS + "spare_override"); } catch (e) { }
      }
      function saveSparePrices() {
        try { localStorage.setItem(SP_NS + "spare_prices", JSON.stringify(S.sparePrices || {})); } catch (e) { }
      }
      function presetLabelOf(no) {
        const k = String(no);
        if (S.customLabels && Object.prototype.hasOwnProperty.call(S.customLabels, k) && String(S.customLabels[k] || "").trim() !== "") {
          return String(S.customLabels[k]).trim();
        }
        if (S.autoLabels && Object.prototype.hasOwnProperty.call(S.autoLabels, k)) return String(S.autoLabels[k] || "");
        return "";
      }
      function aggItems(items) {
        const a = { stat: 0, sub: 0, att: 0, statPct: 0, attPct: 0, boss: 0, dmg: 0, crit: 0, iedRest: 1, meso: 0, drop: 0, count: 0, stars: 0 };
        (items || []).forEach(function (it) {
          if (!it) return;
          const e = itemEff(it);
          a.count++;
          a.stars += Number(it.star) || 0;
          a.stat += e.stat; a.sub += e.sub; a.att += e.att;
          a.statPct += e.statPct; a.attPct += e.attPct;
          a.boss += e.boss; a.dmg += e.dmg; a.crit += e.crit;
          if (e.ied > 0) a.iedRest *= (1 - clamp(e.ied / 100, 0, 0.999));
          a.meso += e.meso || 0; a.drop += e.drop || 0;
        });
        a.ied = 1 - a.iedRest;
        return a;
      }
      function presetAgg(no) {
        const base = S.baseChar;
        if (!base || !base.presets) return null;
        return aggItems(base.presets[no] || []);
      }
      /* 인게임 적용 프리셋(activePresetNo)의 /character/stat 값을 기준으로, 다른 프리셋 장비와의 차이를 스탯에 반영 */
      function composeView(base, no) {
        const c = Object.assign({}, base);
        c.items = Array.isArray(base.items) ? base.items : [];
        c.symbols = base.symbols || [];
        c.presets = base.presets || null;
        const activeNo = base.activePresetNo || 1;
        c.activePresetNo = activeNo;
        c._viewPreset = no;
        c._delta = null;
        const targetItems = (base.presets && base.presets[no]) ? base.presets[no] : null;
        if (!base.presets || no === activeNo) {
          if (no === activeNo && targetItems && targetItems.length) c.items = targetItems;
          c.viewIsActive = (no === activeNo) || !base.presets;
          c.cpApprox = false;
          c._farm = aggItems(c.items);
          c._baseFarm = c._farm;
          return c;
        }
        if (!targetItems) {
          c.viewIsActive = false;
          c._farm = aggItems(c.items);
          c._baseFarm = c._farm;
          return c;
        }
        const oldA = aggItems(c.items);
        const newA = aggItems(targetItems);
        const oldPct = oldA.statPct, oldAttPct = oldA.attPct;
        const baseStatNoEquip = (Number(c.stat) || 0) * 100 / (100 + oldPct);
        const baseSubNoEquip = (Number(c.sub) || 0) * 100 / (100 + oldPct);
        const baseAttNoEquip = (Number(c.att) || 0) * 100 / (100 + oldAttPct);
        const next = Object.assign({}, c);
        next.items = targetItems;
        next.statPct = newA.statPct;
        next.attPct = newA.attPct;
        next.stat = Math.max(0, c.stat + (newA.stat - oldA.stat) * (1 + oldPct / 100) + baseStatNoEquip * (newA.statPct - oldA.statPct) / 100);
        next.sub = Math.max(0, c.sub + (newA.sub - oldA.sub) * (1 + oldPct / 100) + baseSubNoEquip * (newA.statPct - oldA.statPct) / 100);
        next.att = Math.max(0, c.att + (newA.att - oldA.att) * (1 + oldAttPct / 100) + baseAttNoEquip * (newA.attPct - oldA.attPct) / 100);
        next.boss = Math.max(0, c.boss + (newA.boss - oldA.boss));
        next.dmg = Math.max(0, c.dmg + (newA.dmg - oldA.dmg));
        next.critDmg = Math.max(0, c.critDmg + (newA.crit - oldA.crit));
        const totalIed = clamp((Number(c.ied) || 0) / 100, 0, 0.999);
        const oldEff = clamp(oldA.ied, 0, 0.999);
        const other = 1 - (1 - totalIed) / Math.max(1e-6, 1 - oldEff);
        const newEff = clamp(newA.ied, 0, 0.999);
        next.ied = Math.min(99.9, (1 - (1 - newEff) * (1 - clamp(other, 0, 0.999))) * 100);
        const idxOld = powerIndex(c), idxNew = powerIndex(next);
        next.cp = (c.cp && isFinite(c.cp) && c.cp > 0) ? c.cp * (idxNew / Math.max(1, idxOld)) : 0;
        next.cpApprox = true;
        next.viewIsActive = false;
        next._farm = newA;
        next._baseFarm = oldA;
        next._delta = {
          stat: next.stat - c.stat, sub: next.sub - c.sub, att: next.att - c.att,
          boss: next.boss - c.boss, dmg: next.dmg - c.dmg, critDmg: next.critDmg - c.critDmg,
          ied: next.ied - c.ied, meso: newA.meso - oldA.meso, drop: newA.drop - oldA.drop
        };
        return next;
      }

      /* ---------------- API 응답 → 캐릭터 ---------------- */      /* ---------------- API 응답 → 캐릭터 ---------------- */
      function statMap(finalStat) {
        const o = {};
        (finalStat || []).forEach(function (e) {
          if (!e) return;
          const n = String(e.stat_name || "").trim();
          const v = num(e.stat_value);
          if (n === "전투력") o.cp = v;
          else if (n === "STR") o.str = v;
          else if (n === "DEX") o.dex = v;
          else if (n === "INT") o.int = v;
          else if (n === "LUK") o.luk = v;
          else if (n === "최대 HP") o.hp = v;
          else if (n === "공격력") o.att = v;
          else if (n === "마력") o.mag = v;
          else if (n.indexOf("보스") >= 0 && n.indexOf("데미지") >= 0) o.boss = v;
          else if (n === "데미지") o.dmg = v;
          else if (n.indexOf("크리티컬") >= 0 && n.indexOf("데미지") >= 0) o.crit = v;
          else if (n.indexOf("방어율") >= 0 && n.indexOf("무시") >= 0) o.ied = v;
          else if (n.indexOf("최종") >= 0 && n.indexOf("데미지") >= 0) o.finalDmg = v;
        });
        return o;
      }
      function itemsFromApi(list, mainName, subName) {
        const out = [];
        const arr = Array.isArray(list) ? list : ((list && list.item_equipment) || []);
        const key = (mainName || "STR").toLowerCase();
        const subKey = (subName || "").toLowerCase();
        arr.forEach(function (e) {
          if (!e) return;
          const slot = String(e.item_equipment_slot || "").trim();
          if (!slot) return;
          const tot = e.item_total_option || {};
          const sf = e.item_starforce_option || {};
          out.push({
            slot: slot,
            name: String(e.item_name || ""),
            level: (Number(e.item_base_option && e.item_base_option.base_equipment_level) || Number(e.item_equipment_level) || 0) || guessItemLevel(e.item_name, slot),
            levelExact: !!(e.item_base_option && Number(e.item_base_option.base_equipment_level) > 0),
            star: Number(e.starforce) || 0,
            specialRing: Number(e.special_ring_level) || 0,
            stat: num(tot[key]),
            sub: subKey ? num(tot[subKey]) : 0,
            att: Math.max(num(tot.attack_power), num(tot.magic_power)),
            pot: [e.potential_option_1, e.potential_option_2, e.potential_option_3],
            add: [e.additional_potential_option_1, e.additional_potential_option_2, e.additional_potential_option_3],
            grade: String(e.potential_option_grade || ""),
            addGrade: String(e.additional_potential_option_grade || ""),
            sfStat: num(sf[key]),
            sfAtt: Math.max(num(sf.attack_power), num(sf.magic_power)),
            mainName: mainName
          });
        });
        return out;
      }
      function symbolsFromApi(symRes) {
        const out = [];
        ((symRes && symRes.symbol) || []).forEach(function (s) {
          if (!s) return;
          const name = String(s.symbol_name || "");
          const t = symTable(name);
          out.push({
            name: name,
            level: Number(s.symbol_level) || 0,
            kind: t.kind,
            stat: Math.max(num(s.symbol_str), num(s.symbol_dex), num(s.symbol_int), num(s.symbol_luk)),
            force: num(s.symbol_force)
          });
        });
        return out;
      }
      function charFromApi(basic, statRes, equipRes, symRes, hexaRes, ocid) {
        const st = statMap(statRes && statRes.final_stat);
        const cls = String((basic && basic.character_class) || (statRes && statRes.character_class) || "");
        const cand = [
          { key: "str", name: "STR", v: st.str || 0 },
          { key: "dex", name: "DEX", v: st.dex || 0 },
          { key: "int", name: "INT", v: st.int || 0 },
          { key: "luk", name: "LUK", v: st.luk || 0 }
        ].sort(function (a, b) { return b.v - a.v; });
        const isDemon = /데몬어벤져/.test(cls);
        const mainKey = isDemon ? "hp" : cand[0].key;
        const mainName = isDemon ? "HP" : cand[0].name;
        const subName = isDemon ? "" : (cand[1] ? cand[1].name : "");
        const activeNo = clamp(parseInt(equipRes && equipRes.preset_no, 10) || 1, 1, 3);
        const fallbackItems = itemsFromApi(equipRes && equipRes.item_equipment, mainName, subName);
        /* 장비 프리셋 1·2·3 (preset_no = 지금 인게임에서 적용 중인 프리셋) */
        const rawArrays = { 1: null, 2: null, 3: null };
        let hasPresetArrays = false;
        [1, 2, 3].forEach(function (n) {
          const arr = equipRes && equipRes["item_equipment_preset_" + n];
          if (Array.isArray(arr) && arr.length) { rawArrays[n] = arr; hasPresetArrays = true; }
        });
        let presets = null;
        if (hasPresetArrays) {
          presets = {};
          [1, 2, 3].forEach(function (n) {
            const arr = rawArrays[n] || (n === activeNo ? (equipRes && equipRes.item_equipment) : null) || [];
            presets[n] = itemsFromApi(arr, mainName, subName);
          });
        }
        const items = (presets && presets[activeNo] && presets[activeNo].length) ? presets[activeNo] : fallbackItems;
        let hexa = "";
        try {
          const cores = ((hexaRes && hexaRes.character_hexamatrix_stat) || {}).stat_core || [];
          if (cores.length) {
            let sum = 0;
            cores.forEach(function (c) { sum += Number(c.core_level) || 0; });
            hexa = "헥사 스탯 코어 " + cores.length + "개 · 레벨 합 " + sum;
          }
        } catch (e) { /* 무시 */ }
        return normalizeChar({
          name: String((basic && basic.character_name) || ""),
          ocid: ocid || "",
          level: Number((basic && basic.character_level) || 0),
          cls: cls,
          mainKey: mainKey,
          mainName: mainName,
          subName: subName,
          activePresetNo: activeNo,
          presets: presets,
          stat: isDemon ? (st.hp || 0) : (cand[0].v || 0),
          sub: isDemon ? 0 : (cand[1] ? cand[1].v : 0),
          att: Math.max(st.att || 0, st.mag || 0),
          dmg: st.dmg || 0,
          boss: st.boss || 0,
          critDmg: st.crit || 0,
          ied: st.ied || 0,
          cp: st.cp || 0,
          pdr: S.pdr,
          items: items,
          symbols: symbolsFromApi(symRes),
          hexa: hexa,
          isSample: false
        });
      }

      /* ---------------- 랭킹 후보 생성 ---------------- */
      function itemBySlot(items, slot) {
        for (let i = 0; i < items.length; i++) if (items[i].slot === slot) return items[i];
        const base = String(slot).replace(/\d+$/, "");
        for (let i = 0; i < items.length; i++) {
          if (String(items[i].slot).replace(/\d+$/, "") === base) return items[i];
        }
        return null;
      }

      function sfCandidates(c, idx0, out) {
        c.items.forEach(function (it) {
          if (isHuntingGear(it)) return;               /* 사냥용(메획·아획) 장비는 스펙업 추천에서 제외 */
          const st = Number(it.star) || 0;
          const smax = it.starMax !== undefined ? Number(it.starMax) : starMaxOf(it);
          if (smax <= 0) return;                       /* 이벤트링·엠블렘·보조무기 등 스타포스 불가 */
          if (st >= smax) return;                      /* 이미 최대 별 */
          const want = st < 17 ? 17 : (st === 17 ? 18 : 22);
          const target = Math.min(want, smax);         /* 상한(실버블라썸 10★, 이피아 15★, 하트 8★ 등) 존중 */
          if (target <= st) return;
          const lv = it.level;
          const wf = isWeaponSlot(it.slot) ? 1.6 : 1;
          let dStat = sfCumStat(lv, target) - sfCumStat(lv, st);
          let dAtt = (sfCumAtt(lv, target) - sfCumAtt(lv, st)) * wf;
          /* API 실측 스타포스 옵션이 있으면 그 비율로 보정 */
          if (st >= 16 && it.sfStat > 0 && sfCumStat(lv, st) > 0) dStat *= clamp(it.sfStat / sfCumStat(lv, st), 0.4, 3);
          if (st >= 16 && it.sfAtt > 0 && sfCumAtt(lv, st) * wf > 0) dAtt *= clamp(it.sfAtt / (sfCumAtt(lv, st) * wf), 0.4, 3);
          if (dStat <= 0 && dAtt <= 0) return;
          const spare = spareCostOf(it);
          const cost = sfExpected(lv, st, target, spare);
          const eff = { stat: dStat, att: dAtt };
          const after = applyEffect(c, eff);
          const idx1 = powerIndex(after);
          const gain = (idx1 / idx0 - 1) * 100;
          if (!(gain > 0)) return;
          out.push({
            cat: "sf", slot: it.slot, item: it, starFrom: st, starTo: target, spare: spare,
            title: it.name + " ★" + st + " → ★" + target + (target < want ? " (최대 " + smax + "★)" : ""),
            sub: "주스탯 +" + comma(dStat) + (dAtt > 0 ? " · 공격력 +" + comma(dAtt) : "") + " · " + lv + "제 · 파괴 복구비 포함(노작 " + eok(spare) + ")",
            gain: gain, cost: cost, eff: gain / (cost / 1e8), after: after, idx1: idx1, effObj: eff
          });
        });
      }

      function potTargetEff(it, three) {
        const wse = isWeaponSlot(it.slot);
        /* 윗잠 목표는 윗잠만끼리 비교한다 (에디는 따로 계산) */
        const cur = parsePot(it.pot || [], it.mainName || "STR");
        const lv = Number(it.level) || 0;
        const eff = {};
        if (wse) {
          if (/엠블렘/.test(it.slot)) {
            eff.attPct = Math.max(0, (three ? 27 : 21) - cur.attPct);
          } else {
            eff.boss = Math.max(0, 60 - cur.boss);
            if (three) eff.attPct = Math.max(0, 9 - cur.attPct);
          }
        } else {
          const twoStat = lv >= 250 ? 23 : 21;
          const threeStat = lv >= 250 ? 33 : 30;
          eff.statPct = Math.max(0, (three ? threeStat : twoStat) - cur.statPct);
        }
        return eff;
      }
      let POT_KEEP_NOTES = [];
      function potCandidates(c, idx0, out) {
        c.items.forEach(function (it) {
          if (isHuntingGear(it)) return;               /* 사냥용(메획·아획) 장비는 스펙업 추천에서 제외 */
          if (it.noPotential || slotHasNoPotential(it) || isSeedRing(it)) return;   /* 시드링·뱃지·포켓 = 잠재/에디 추천 제외 */
          const grade = String(it.grade || "");
          const addGrade = String(it.addGrade || "");
          const lv = it.level;
          if (!/엠블렘|무기|보조무기|모자|상의|하의|망토|장갑|신발|어깨|얼굴|눈|귀고리|반지|펜던트|벨트|심장/.test(it.slot)) return;
          const wse = isWeaponSlot(it.slot);
          const emblem = /엠블렘/.test(it.slot);
          const cur = parsePot(it.pot || [], it.mainName || "STR");
          const reset = potReset(lv, "레전드리") * 1e4;   /* 레전드리 1회 재설정 메소 */
          const hatSlot = isHatSlot(it);
          const cdHat = hatSlot && hasCooldownPot(it);                                     /* 쿨뚝 = 의도된 세팅 */
          const critGlove = /장갑/.test(String(it.slot || "")) && hasCritDmgPot(it);        /* 크뎀 장갑 */
          if (cdHat) POT_KEEP_NOTES.push(it.name + " [쿨뚝 유지 권장] 재사용 대기시간 잠재는 일부러 쓰는 세팅이라 주스탯 재설정 추천에서 뺐어요");
          if (critGlove) POT_KEEP_NOTES.push(it.name + " [크뎀 장갑 유지 권장] 크리티컬 데미지 잠재는 주스탯 재설정 대상이 아니에요");

          function addMain(title, eff, cost, three, note) {
            const after = applyEffect(c, eff);
            const idx1 = powerIndex(after);
            const gain = (idx1 / idx0 - 1) * 100;
            if (!(gain > 0)) return;
            out.push({
              cat: "pot", slot: it.slot, item: it, three: three, kind: "main",
              title: title,
              sub: potSubText(it, eff, three) + (note ? " · " + note : "") +
                (hatSlot ? " · (참고: 쿨뚝/직업 세팅이면 주스탯 재설정 제외)" : ""),
              gain: gain, cost: cost, eff: gain / (cost / 1e8), after: after, idx1: idx1, effObj: eff
            });
          }

          /* ---- 윗잠: 넥슨 공식 확률표 기준 기대 재설정 횟수 (쿨뚝·크뎀 장갑은 윗잠 건드리지 않음) ---- */
          if (!cdHat && !critGlove && grade && grade !== "레전드리" && grade !== "레어") {
            const n2 = emblem ? 77 : (wse ? 55 : 42);
            addMain(it.name + " " + grade + " → 레전드리 2줄" + (emblem ? "(공 21%↑)" : (wse ? "(보공 60%↑)" : "(21%↑)")),
              potTargetEff(it, false), potCostToLegend(lv, grade) + n2 * reset, false,
              "등급업 기대 + 평균 " + n2 + "회 재설정");
          } else if (!cdHat && !critGlove && grade === "레전드리") {
            if (wse) {
              const hasThree = emblem ? (cur.attPct >= 27) : (cur.boss >= 60 && cur.attPct >= 9);
              const hasTwo = emblem ? (cur.attPct >= 18) : ((cur.boss >= 60) || (cur.boss >= 30 && cur.attPct >= 9));
              if (!hasThree) {
                if (hasTwo) {
                  const n3 = emblem ? 600 : 306;
                  addMain(it.name + " 레전드리 2줄 → 3줄" + (emblem ? "(공 27%↑)" : "(보보공)"),
                    potTargetEff(it, true), n3 * reset, true, "평균 " + n3 + "회 재설정");
                } else {
                  const n2 = emblem ? 77 : 55;
                  addMain(it.name + " 잠재 재설정 → 2줄" + (emblem ? "(공 21%↑)" : "(보공 60%↑)"),
                    potTargetEff(it, false), n2 * reset, false, "평균 " + n2 + "회 재설정");
                }
              }
            } else {
              const twoStat = lv >= 250 ? 23 : 21;
              const threeStat = lv >= 250 ? 33 : 30;
              const hasThree = cur.statPct >= threeStat - 3;   /* 27%↑(250제 30%↑) = 3줄 완성 */
              const hasTwo = cur.statPct >= twoStat - 3;       /* 18%↑(250제 20%↑) = 2줄 */
              if (!hasThree) {
                if (hasTwo) {
                  const n3 = 830;
                  addMain(it.name + " 레전드리 2줄 → 3줄 (" + threeStat + "%↑)",
                    potTargetEff(it, true), n3 * reset, true,
                    "평균 " + n3 + "회 재설정 · 3줄 직작은 완제품과 비교 권장");
                } else {
                  const n2 = 42;
                  addMain(it.name + " 잠재 재설정 → 2줄(" + twoStat + "%↑)",
                    potTargetEff(it, false), n2 * reset, false, "평균 " + n2 + "회 재설정");
                }
              }
            }
          }

          /* 에디셔널 */
          if (!addGrade || addGrade === "레어") {
            const eff = wse ? { att: 10 } : { statPct: 4 };
            const cost = addGradeUp(lv, "레어", "에픽") + ADD2 * addReset(lv, "에픽") * 1e4;
            const after = applyEffect(c, eff);
            const idx1 = powerIndex(after);
            const gain = (idx1 / idx0 - 1) * 100;
            if (gain > 0) {
              out.push({
                cat: "pot", slot: it.slot, item: it, kind: "add",
                title: it.name + " 에디 → 에픽",
                sub: wse ? "에디 에픽 공격력 +10" : "에디 에픽 주스탯 +4%",
                gain: gain, cost: cost, eff: gain / (cost / 1e8), after: after, idx1: idx1, effObj: eff
              });
            }
          } else if (addGrade === "에픽") {
            const eff = wse ? { att: 20 } : { statPct: 8 };
            const cost = addGradeUp(lv, "에픽", "유니크") + ADD3 * addReset(lv, "유니크") * 1e4;
            const after = applyEffect(c, eff);
            const idx1 = powerIndex(after);
            const gain = (idx1 / idx0 - 1) * 100;
            if (gain > 0) {
              out.push({
                cat: "pot", slot: it.slot, item: it, kind: "add",
                title: it.name + " 에디 에픽 → 유니크",
                sub: wse ? "에디 유니크 공격력 +20" : "에디 유니크 주스탯 +8%",
                gain: gain, cost: cost, eff: gain / (cost / 1e8), after: after, idx1: idx1, effObj: eff
              });
            }
          }
        });
      }
      function potSubText(it, eff, three) {
        const parts = [];
        if (eff.statPct) parts.push("주스탯 +" + eff.statPct + "%");
        if (eff.boss) parts.push("보공 +" + eff.boss + "%");
        if (eff.attPct) parts.push("공격력 +" + eff.attPct + "%");
        return parts.join(" · ") + (three ? " (3줄 목표)" : " (2줄 목표)");
      }

      function symCandidates(c, idx0, out) {
        (c.symbols || []).forEach(function (sym) {
          const t = symTable(sym.name);
          if (!t.table || t.kind === "grand") return;   /* 그랜드 어센틱은 메획·드랍·경험치만 → 전투력 추천에서 제외 */
          const max = t.kind === "aut" ? 11 : 20;
          const lv = Number(sym.level) || 0;
          if (lv >= max) return;
          const cIdx = Math.max(0, Math.min(t.table.length - 1, lv - 1));
          const cost = (t.table[cIdx] || 0) * 1e4;
          if (cost <= 0) return;
          const gain = t.kind === "aut" ? 200 : 100;
          const eff = { rawStat: gain };
          const after = applyEffect(c, eff);
          const idx1 = powerIndex(after);
          const g = (idx1 / idx0 - 1) * 100;
          if (!(g > 0)) return;
          out.push({
            cat: "sym", slot: null, item: null, sym: sym, kind: t.kind,
            title: sym.name + " Lv." + lv + " → Lv." + (lv + 1),
            sub: "주스탯 +" + gain + " (스탯% 미적용)" + (t.kind === "aut" ? " · 어센틱" : " · 아케인"),
            gain: g, cost: cost, eff: g / (cost / 1e8), after: after, idx1: idx1, effObj: eff
          });
        });
      }

      function symSummary(c) {
        const syms = c.symbols || [];
        if (!syms.length) return "심볼 정보가 없어서 심볼 추천은 건너뛰었어요 (닉네임으로 다시 불러오면 반영돼요).";
        let arcMax = 0, autMax = 0, grand = 0, left = 0;
        syms.forEach(function (s) {
          const t = symTable(s.name);
          const lv = Number(s.level) || 0;
          if (t.kind === "grand") { grand++; return; }
          const max = t.kind === "arc" ? 20 : 11;
          if (lv >= max) { if (t.kind === "arc") arcMax++; else autMax++; }
          else if (t.table) left++;
        });
        const parts = [];
        if (!left) parts.push("심볼은 모두 최대 레벨이에요 (아케인 만렙 " + arcMax + "종 · 어센틱 만렙 " + autMax + "종)");
        if (grand) parts.push("그랜드 어센틱 " + grand + "종(탈라하트·기어드락)은 메획·드랍·경험치만 올려서 전투력 추천에서 제외");
        return parts.join(" · ");
      }

      function buildRank(c) {
        const idx0 = powerIndex(c);
        const out = [];
        const huntNames = [];
        const seedNames = [];
        POT_KEEP_NOTES = [];
        (c.items || []).forEach(function (it) {
          if (isHuntingGear(it)) huntNames.push(it.name || it.slot);
          if (isSeedRing(it)) seedNames.push(it.name || it.slot);
        });
        sfCandidates(c, idx0, out);
        potCandidates(c, idx0, out);
        symCandidates(c, idx0, out);
        out.sort(function (a, b) { return b.eff - a.eff; });
        S.rankMeta = { huntingExcluded: huntNames, seedExcluded: seedNames, potKeep: POT_KEEP_NOTES.slice(), symNote: symSummary(c) };
        return out;
      }

      /* ---------------- 렌더: 스펙 요약 ---------------- */
      function box(cls, k, v, s) {
        return '<div class="stat-box ' + (cls || "") + '"><div class="k">' + k + '</div><div class="v">' + v + '</div>' +
          (s ? '<div class="sub">' + s + '</div>' : "") + '</div>';
      }
      function renderSpec() {
        const c = S.char;
        if (!c) return;
        const cp = cpOf(c);
        const el = document.getElementById("spSpec");
        el.innerHTML =
          box("", "레벨 · 직업", "Lv." + c.level, c.cls || "") +
          box("sp-cp", "전투력", cpStr(cp), c.cpApprox ? "프리셋 변환 추정치" : (c.cp ? "인게임 값" : "추정치")) +
          box("sp-hl", "주스탯 " + (c.mainName || "STR"), comma(c.stat), (c.statPct ? "잠재 " + Math.round(c.statPct) + "% 포함" : "")) +
          box("", "부스탯", comma(c.sub), "") +
          box("", "공격력", comma(c.att), (c.attPct ? "잠재 " + Math.round(c.attPct) + "% 포함" : "")) +
          box("", "보스 데미지", Math.round(c.boss) + "%", "데미지 " + Math.round(c.dmg) + "%") +
          box("", "크리티컬 데미지", Math.round(c.critDmg) + "%", "기본 35% + 보너스") +
          box("", "방무", (Math.round(c.ied * 10) / 10) + "%", "보스 방어율 " + S.pdr + "%");
        const vpno = c._viewPreset || c.activePresetNo || 1;
        const vplabel = presetLabelOf(vpno);
        const whoParts = [c.isSample ? "기본 예시" : (c.name || "내 캐릭터")];
        if (c.presets) whoParts.push("프리셋 " + vpno + (vplabel ? " " + vplabel : "") + (c.viewIsActive ? " · 인게임 적용중" : " · 전환해서 보는 중"));
        document.getElementById("spSpecWho").textContent = "(" + whoParts.join(" · ") + ")";
        document.getElementById("spLoadedBadge").textContent =
          (c.isSample ? "기본 예시 · " : "") + "Lv." + c.level + (c.isSample ? "" : (c.name ? " · " + c.name : ""));
        const hm = document.getElementById("spHexaMsg");
        hm.textContent = c.hexa ? "⚙️ " + c.hexa : "";
        hm.className = "sp-msg ok";
        /* 보스 방어율 세그 */
        document.querySelectorAll("#spPdrSeg button").forEach(function (b) {
          b.classList.toggle("active", Number(b.dataset.pdr) === S.pdr);
        });
        renderEdit();
        renderPresetBar();
        renderSparePanel();
      }

      function renderPresetBar() {
        const wrap = document.getElementById("spPresetBarWrap");
        const none = document.getElementById("spPresetNone");
        if (!wrap) return;
        const base = S.baseChar;
        if (!base || !base.presets) {
          wrap.hidden = true;
          if (none) none.hidden = false;
          return;
        }
        wrap.hidden = false;
        if (none) none.hidden = true;
        const activeNo = base.activePresetNo || 1;
        const viewNo = S.viewPreset || activeNo;
        const bar = document.getElementById("spPresetBar");
        bar.innerHTML = [1, 2, 3].map(function (n) {
          const agg = aggItems(base.presets[n] || []);
          const label = presetLabelOf(n);
          const isActive = n === activeNo;
          const isView = n === viewNo;
          return '<button type="button" class="sp-pcard' + (isView ? " on" : "") + (isActive ? " active" : "") + '" data-pno="' + n + '" aria-pressed="' + (isView ? "true" : "false") + '">' +
            '<div class="sp-pcard-top"><span class="sp-pno">프리셋 ' + n + '</span>' +
            (isActive ? '<span class="sp-pbadge">인게임 적용중</span>' : '') +
            (isView && !isActive ? '<span class="sp-pview">보는 중</span>' : '') + '</div>' +
            '<div class="sp-plabel' + (label ? '' : ' empty') + '">' + (label ? esc(label) : '이름 없음') + '</div>' +
            '<div class="sp-pfarm">메획 <b>+' + Math.round(agg.meso) + '%</b> · 아획 <b>+' + Math.round(agg.drop) + '%</b></div>' +
            '<div class="sp-pmeta">장비 ' + agg.count + '부위' + (agg.count ? ' · 스타포스 합 ★' + agg.stars : ' · 비어 있음') + '</div>' +
            '</button>';
        }).join("");
        const activeLabel = presetLabelOf(activeNo);
        const viewLabel = presetLabelOf(viewNo);
        document.getElementById("spPresetCoord").textContent =
          "📍 인게임 적용중: 프리셋 " + activeNo + (activeLabel ? " (" + activeLabel + ")" : "") +
          (viewNo !== activeNo ? " · 지금 보는 중: 프리셋 " + viewNo + (viewLabel ? " (" + viewLabel + ")" : "") : "");
        const c = S.char;
        const dEl = document.getElementById("spPresetDelta");
        if (c && viewNo === activeNo) {
          const f = c._farm || aggItems(c.items);
          dEl.innerHTML = '<span class="ok">인게임에서 적용 중인 프리셋 그대로예요 — 이 장비의 <b>메획 +' + Math.round(f.meso) + '% · 아획 +' + Math.round(f.drop) + '%</b></span>';
        } else if (c && c._delta) {
          const d = c._delta;
          const parts = [];
          function addP(lb, v, unit) {
            if (Math.abs(v) >= 0.05) parts.push(lb + " " + (v > 0 ? "+" : "−") + comma(Math.abs(v)) + (unit || ""));
          }
          addP("주스탯", d.stat); addP("부스탯", d.sub); addP("공격력", d.att);
          addP("보공", d.boss, "%p"); addP("데미지", d.dmg, "%p"); addP("크뎀", d.critDmg, "%p"); addP("방무", d.ied, "%p");
          addP("메획", d.meso, "%p"); addP("아획", d.drop, "%p");
          const f = c._farm || aggItems(c.items);
          dEl.innerHTML = '인게임 프리셋 ' + activeNo + ' 대비: ' + (parts.length ? parts.join(" · ") : "장비 스탯 차이 없음") +
            ' <span class="sp-pfsum">— 이 장비 <b>메획 +' + Math.round(f.meso) + '% · 아획 +' + Math.round(f.drop) + '%</b></span>';
        } else {
          dEl.textContent = "";
        }
      }

      function switchPreset(no) {
        if (!S.baseChar || !S.baseChar.presets) return;
        no = clamp(Number(no) || 1, 1, 3);
        S.viewPreset = no;
        S.char = normalizeChar(composeView(S.baseChar, no));
        S.rank = buildRank(S.char);
        S.sim.next = null;
        S.sim.cur = null;
        S.sim.warn = "";
        renderSpec();
        renderRank();
        renderSim();
      }

      const EDIT_FIELDS = [
        { k: "stat", label: "주스탯" }, { k: "sub", label: "부스탯" },
        { k: "att", label: "공격력" }, { k: "cp", label: "전투력" },
        { k: "boss", label: "보공 %" }, { k: "dmg", label: "데미지 %" },
        { k: "critDmg", label: "크뎀 %" }, { k: "ied", label: "방무 %" },
        { k: "statPct", label: "주스탯 % 합" }, { k: "attPct", label: "공격력 % 합" }
      ];
      function renderEdit() {
        const c = S.char;
        const g = document.getElementById("spEditGrid");
        g.innerHTML = EDIT_FIELDS.map(function (f) {
          const v = f.k === "cp" ? Math.round(cpOf(c)) : Math.round((c[f.k] || 0) * 10) / 10;
          return '<span><label for="spE_' + f.k + '">' + f.label + '</label>' +
            '<input id="spE_' + f.k + '" data-k="' + f.k + '" type="number" step="0.1" inputmode="decimal" value="' + v + '" /></span>';
        }).join("");
      }

      /* ---------------- 렌더: 랭킹 ---------------- */
      function renderRankBasis() {
        const el = document.getElementById("spRankBasis");
        if (!el) return;
        const base = S.baseChar;
        const viewNo = S.viewPreset || (base && base.activePresetNo) || 1;
        const label = presetLabelOf(viewNo);
        const bossNo = S.bossPresetNo;
        const parts = [];
        let goBtn = "";
        let cls = "sp-rank-basis";
        if (base && base.presets && bossNo) {
          if (viewNo === bossNo) {
            const tag = label && label !== "보스 세팅" ? "프리셋 " + bossNo + " · " + esc(label) : "프리셋 " + bossNo;
            parts.push('🎯 <b>보스 세팅(' + tag + ') 기준으로 스펙업 추천 중</b>');
            if (base.activePresetNo && base.activePresetNo !== bossNo) {
              parts.push('인게임 적용중은 프리셋 ' + base.activePresetNo + (presetLabelOf(base.activePresetNo) ? "(" + esc(presetLabelOf(base.activePresetNo)) + ")" : "") + ' — 사냥 세팅 대신 보스 세팅으로 자동 전환했어요');
            } else {
              parts.push('인게임 적용중 프리셋 그대로');
            }
          } else {
            cls += " warn";
            parts.push('⚠️ 지금 보는 프리셋 ' + viewNo + (label ? "(" + esc(label) + ")" : "") + '은 보스 세팅(프리셋 ' + bossNo + ')이 아니에요 — 사냥용 장비(메획·아획)는 추천에서 제외했어요.');
            goBtn = '<button type="button" class="sp-chip sp-basis-go" data-goboss="' + bossNo + '">보스 세팅(프리셋 ' + bossNo + ')으로 보기</button>';
          }
        } else if (label) {
          parts.push('스펙업 추천 기준: 프리셋 ' + viewNo + ' (' + esc(label) + ')');
        }
        if (!parts.length) { el.hidden = true; el.innerHTML = ""; el.className = "sp-rank-basis"; return; }
        el.hidden = false;
        el.className = cls;
        el.innerHTML = parts.join(' <span class="sp-basis-sep">·</span> ') + (goBtn ? " " + goBtn : "");
      }
      /* ---------------- 렌더: 노작(스페어) 시세 설정 ---------------- */
      function renderSparePanel() {
        const grid = document.getElementById("spSpareGrid");
        const sum = document.getElementById("spSpareSummary");
        const hint = document.getElementById("spSpareHint");
        if (!grid) return;
        const c = S.char;
        if (!c) { grid.innerHTML = ""; return; }
        const items = (c.items || []).slice().sort(function (a, b) {
          const ia = SLOTS.indexOf(String(a.slot)), ib = SLOTS.indexOf(String(b.slot));
          return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
        });
        let custom = 0;
        const rows = [];
        items.forEach(function (it) {
          if (!it || !it.name || it.name === "— 없음 —") return;
          const slotLb = esc(String(it.slot || "").replace(/\d+$/, ""));
          const smax = it.starMax !== undefined ? Number(it.starMax) : starMaxOf(it);
          const isCustom = spareIsCustom(it);
          if (isCustom) custom++;
          if (smax <= 0) {
            rows.push('<div class="sp-spare-item fixed">' +
              '<span class="sp-spare-slot">' + slotLb + '</span>' +
              '<span class="sp-spare-name" title="' + esc(it.name) + '">' + esc(it.name) + '</span>' +
              '<span class="sp-spare-fixed">' + (isSeedRing(it) ? "시드링 · 불가" : "스타포스 불가") + '</span>' +
              '</div>');
            return;
          }
          rows.push('<div class="sp-spare-item">' +
            '<span class="sp-spare-slot">' + slotLb + '</span>' +
            '<span class="sp-spare-name" title="' + esc(it.name) + '">' + esc(it.name) + '</span>' +
            '<input class="sp-spare-input" type="number" min="0" step="0.1" inputmode="decimal"' +
            ' data-spare-name="' + esc(it.name) + '" value="' + (isCustom ? String(S.sparePrices[it.name]) : "") + '"' +
            ' placeholder="' + defaultSpareEok(it) + '" aria-label="' + esc(it.name) + ' 노작 시세 억" />' +
            '</div>');
        });
        grid.innerHTML = rows.join("");
        if (sum) sum.textContent = "직접 입력 " + custom + "개 · 나머지 기본 시세";
        if (hint) hint.textContent = "여명 4세트 0.1억 · 루컨·커포링 15억 · 마깃안·몽벨 35억 · 거공 40억 · 고근 55억 · 컴언컨·창뱃 130억";
      }

      function renderRank() {
        const list = document.getElementById("spRankList");
        const notes = document.getElementById("spRankNotes");
        const c = S.char;
        renderRankBasis();
        if (!c) { list.innerHTML = '<div class="sp-empty">캐릭터를 먼저 불러와 주세요.</div>'; if (notes) notes.innerHTML = ""; return; }
        const meta = S.rankMeta || {};
        if (notes) {
          const nl = [];
          if (meta.huntingExcluded && meta.huntingExcluded.length) {
            nl.push('🧺 사냥용 장비 제외: ' + meta.huntingExcluded.map(esc).join(", ") + ' — 메획·아획 잠재라 스타포스·잠재 추천에서 뺐어요');
          }
          if (meta.seedExcluded && meta.seedExcluded.length) {
            nl.push('🎰 시드링 제외: ' + meta.seedExcluded.map(esc).join(", ") + ' — 스페셜 스킬 링이라 스타포스·잠재(에디) 추천에서 뺐어요');
          }
          if (meta.potKeep && meta.potKeep.length) {
            nl.push('🛡️ 잠재 유지: ' + meta.potKeep.map(esc).join(" · "));
          }
          if (meta.symNote) nl.push('💠 ' + esc(meta.symNote));
          notes.innerHTML = nl.map(function (x) { return "<div>" + x + "</div>"; }).join("");
        }
        const rows = S.rank.filter(function (r) { return S.cat === "all" || r.cat === S.cat; });
        document.getElementById("spRankBadge").textContent =
          (S.cat === "all" ? "전체 " : "") + rows.length + "개 · 1억당 최종뎀 순";
        if (!rows.length) {
          list.innerHTML = '<div class="sp-empty">이 필터에 해당하는 추천이 없어요. 스탯을 직접 수정하거나 다른 필터를 눌러 보세요.</div>';
          return;
        }
        const maxEff = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.eff) || 0; })) || 1;
        const tag = { sf: ["sf", "스타포스"], pot: ["pot", "잠재"], sym: ["sym", "심볼"] };
        list.innerHTML = rows.map(function (r, i) {
          const t = tag[r.cat] || ["sf", ""];
          const barW = Math.max(4, Math.round((Math.abs(r.eff) / maxEff) * 100));
          return '<button type="button" class="sp-row' + (i === 0 ? " top" : "") + '" data-rank="' + S.rank.indexOf(r) + '">' +
            '<div class="sp-rk">' + (i + 1) + '</div>' +
            '<div class="sp-cell-name">' +
            '<div class="sp-up-name"><span class="sp-tag ' + t[0] + '">' + t[1] + '</span>' + esc(r.title) + '</div>' +
            '<div class="sp-up-sub">' + esc(r.sub) + '</div>' +
            '</div>' +
            '<div class="sp-cell-gain"><span class="sp-col-lb">최종뎀 </span><span class="sp-gain">' + pctStr(r.gain) + '</span></div>' +
            '<div class="sp-cell-cost"><span class="sp-col-lb">비용 </span><span class="sp-cost">' + eok(r.cost) + '</span></div>' +
            '<div class="sp-cell-eff"><span class="sp-col-lb">효율 </span><span class="sp-eff-v">' + effStr(r.eff) + '</span>' +
            '<span class="sp-eff-bar"><i style="width:' + barW + '%"></i></span></div>' +
            '</button>';
        }).join("");
      }

      /* ---------------- 렌더: 비교 시뮬레이터 ---------------- */
      const ITEM_FIELDS = [
        { k: "stat", label: "주스탯" }, { k: "att", label: "공격력" },
        { k: "statPct", label: "주스탯 %" }, { k: "attPct", label: "공격력 %" },
        { k: "boss", label: "보공 %" }, { k: "dmg", label: "데미지 %" },
        { k: "crit", label: "크뎀 %" }, { k: "ied", label: "방무 %" }
      ];

      function simItemEff(side) {
        const it = side === "cur" ? S.sim.cur : S.sim.next;
        if (!it) return { stat: 0, att: 0, statPct: 0, attPct: 0, boss: 0, dmg: 0, crit: 0, ied: 0 };
        const e = itemEff(it);
        return {
          stat: Number(it._stat !== undefined ? it._stat : e.stat) || 0,
          att: Number(it._att !== undefined ? it._att : e.att) || 0,
          statPct: Number(it._statPct !== undefined ? it._statPct : e.statPct) || 0,
          attPct: Number(it._attPct !== undefined ? it._attPct : e.attPct) || 0,
          boss: Number(it._boss !== undefined ? it._boss : e.boss) || 0,
          dmg: Number(it._dmg !== undefined ? it._dmg : e.dmg) || 0,
          crit: Number(it._crit !== undefined ? it._crit : e.crit) || 0,
          ied: Number(it._ied !== undefined ? it._ied : e.ied) || 0
        };
      }
      function ensureSim(force) {
        const c = S.char;
        if (!c) return;
        if (force || !S.sim.cur || S.sim.cur.slot !== S.sim.slot) {
          const found = itemBySlot(c.items, S.sim.slot);
          S.sim.cur = found ? copyItem(found) : emptyItem(S.sim.slot);
          S.sim.cur.mainName = c.mainName;
        }
        if (!S.sim.next) {
          S.sim.next = copyItem(S.sim.cur);
          S.sim.next.name = S.sim.cur.name;
        }
        S.sim.next.mainName = c.mainName;
        S.sim.cur.mainName = c.mainName;
      }

      function itemSmax(it) {
        return it && it.starMax !== undefined ? Number(it.starMax) : starMaxOf(it);
      }
      function isNoSfItem(it) {
        return !!(it && it.name && it.name !== "— 없음 —" && itemSmax(it) <= 0);
      }
      function itemCardHtml(side) {
        const it = side === "cur" ? S.sim.cur : S.sim.next;
        const eff = simItemEff(side);
        const noSf = isNoSfItem(it);
        const starTxt = noSf ? "스타포스 불가" : (it.star ? "★" + it.star : "★0");
        const sub = (it.slot || "") + " · " + starTxt + " · " + (it.grade || "잠재 없음") + (it.addGrade ? " / 에디 " + it.addGrade : "");
        const nameEl = document.getElementById(side === "cur" ? "spCurName" : "spNewName");
        const subEl = document.getElementById(side === "cur" ? "spCurSub" : "spNewSub");
        nameEl.textContent = it.name || "—";
        subEl.textContent = sub;
        const noteEl = document.getElementById(side === "cur" ? "spCurNote" : "spNewNote");
        if (noteEl) {
          if (side === "cur") noteEl.textContent = noSf ? eventRingNote(it) : "";
          else if (S.sim.warn) noteEl.textContent = S.sim.warn;
          else noteEl.textContent = noSf ? eventRingNote(it) : "";
        }
        const grid = document.getElementById(side === "cur" ? "spCurGrid" : "spNewGrid");
        const pre = side === "cur" ? "sc" : "sn";
        grid.innerHTML = ITEM_FIELDS.map(function (f) {
          const v = Math.round((eff[f.k] || 0) * 10) / 10;
          return '<span><label for="' + pre + '_' + f.k + '">' + f.label + '</label>' +
            '<input id="' + pre + '_' + f.k + '" data-side="' + side + '" data-k="' + f.k + '" type="number" step="0.1" inputmode="decimal" value="' + v + '" /></span>';
        }).join("");
      }

      function renderSim() {
        if (!S.char) return;
        ensureSim();
        itemCardHtml("cur");
        itemCardHtml("new");
        document.getElementById("spCurTag").textContent = S.sim.cur && S.sim.cur.name !== "— 없음 —" ? "" : "비어 있음";
        document.getElementById("spNewTag").textContent = "";
        const rr = document.getElementById("spRingReplaceBtn");
        if (rr) rr.hidden = !(isNoSfItem(S.sim.cur) && /반지/.test(String(S.sim.cur.slot || "")));
        renderResult();
      }

      function renderResult() {
        const c = S.char;
        const box = document.getElementById("spResult");
        const note = document.getElementById("spResultNote");
        if (!c) { box.innerHTML = ""; note.textContent = ""; return; }
        const oldEff = simItemEff("cur");
        const newEff = simItemEff("new");
        const after = swapItem(c, oldEff, newEff);
        const idx0 = powerIndex(c), idx1 = powerIndex(after);
        const gain = (idx1 / idx0 - 1) * 100;
        const cp0 = cpOf(c), cp1 = cp0 * (idx1 / idx0);
        const price = Number(S.sim.price);
        const perEok = price > 0 ? gain / price : NaN;
        const cls = gain > 0.0001 ? "up" : gain < -0.0001 ? "down" : "";
        box.innerHTML = '<div class="sp-result-grid">' +
          '<div class="sp-res-box ' + cls + '"><div class="k">최종뎀 변화</div>' +
          '<div class="v">' + pctStr(gain) + '</div>' +
          '<div class="s">' + (gain > 0 ? "지금보다 세짐" : gain < 0 ? "지금보다 약해짐" : "변화 없음") + '</div></div>' +
          '<div class="sp-res-box ' + cls + '"><div class="k">예상 전투력</div>' +
          '<div class="v">' + (gain >= 0 ? "+" : "-") + cpStr(Math.abs(cp1 - cp0)) + '</div>' +
          '<div class="s">' + cpStr(cp0) + ' → ' + cpStr(cp1) + '</div></div>' +
          '<div class="sp-res-box eff"><div class="k">가성비 (1억당)</div>' +
          '<div class="v">' + (price > 0 ? effStr(perEok) : "—") + '</div>' +
          '<div class="s">' + (price > 0 ? "매물 " + price + "억 기준" : "매물 가격을 넣으면 계산돼요") + '</div></div>' +
          '</div>';
        const lines = [];
        lines.push("주스탯 " + comma(c.stat) + " → " + comma(after.stat) +
          " · 공격력 " + comma(c.att) + " → " + comma(after.att));
        lines.push("보공 " + Math.round(c.boss) + "% → " + Math.round(after.boss) +
          "% · 방무 " + (Math.round(c.ied * 10) / 10) + "% → " + (Math.round(after.ied * 10) / 10) + "%");
        box.innerHTML += '<div class="sp-res-box" style="margin-top:8px;background:transparent;padding:0;">' +
          '<div class="s" style="line-height:1.7;">' + lines.map(esc).join("<br />") + '</div></div>';
        /* 위 랭킹과 비교 */
        if (price > 0 && isFinite(perEok)) {
          const top = S.rank[0];
          let cmp = "";
          if (top && top.eff > 0) {
            const ratio = perEok / top.eff * 100;
            cmp = '이 매물의 효율은 <b>' + effStr(perEok) + '</b> — 랭킹 1위(' + esc(top.title) + ', ' + effStr(top.eff) + ')의 <b>' + Math.round(ratio) + '%</b>. ';
            if (perEok >= top.eff) cmp += "지금 조건에선 <b>랭킹 1위보다 이득</b>이에요.";
            else {
              const better = S.rank.filter(function (r) { return r.eff > perEok; }).slice(0, 3);
              if (better.length) {
                cmp += "위쪽 <b>" + better.map(function (r) { return esc(r.title) + "(" + effStr(r.eff) + ")"; }).join(", ") + "</b> 쪽이 더 효율적이에요.";
              }
            }
          }
          note.innerHTML = cmp;
        } else {
          note.innerHTML = "매물 가격(억)을 넣으면 <b>1억당 최종뎀 %</b>와 위 랭킹 대비 효율이 함께 계산돼요.";
        }
      }

      /* ---------------- 이벤트 ---------------- */
      function msg(text, kind) {
        const el = document.getElementById("spLoadMsg");
        el.textContent = text || "";
        el.className = "sp-msg" + (kind ? " " + kind : "");
      }

      function setChar(ch, opts) {
        const base = normalizeChar(ch);
        S.baseChar = base;
        S.pdr = Number(base.pdr) || 380;
        base.pdr = S.pdr;
        /* 장비 스탯으로 프리셋 역할 자동판별 (메획·아획 높은 쪽 = 사냥 / 스타포스·부위 많은 쪽 = 보스) */
        const det = detectPresetRoles(base);
        S.autoLabels = det.roles || {};
        S.bossPresetNo = det.bossNo || null;
        /* 보스 세팅이 판별되면 인게임 적용 프리셋이 사냥 세팅이어도 보스 세팅 기준으로 분석 */
        S.viewPreset = S.bossPresetNo || base.activePresetNo || 1;
        S.char = normalizeChar(composeView(base, S.viewPreset));
        S.rank = buildRank(S.char);
        S.sim.next = null;
        S.sim.cur = null;
        S.sim.warn = "";
        renderSpec();
        renderRank();
        renderSim();
        if (opts && opts.save) saveChar();
      }

      function saveChar() {
        try {
          const src = S.baseChar || S.char;
          if (!src) return;
          const c = Object.assign({}, src);
          delete c._farm; delete c._baseFarm; delete c._delta; delete c._viewPreset; delete c.viewIsActive; delete c.cpApprox;
          localStorage.setItem(SP_NS + "char", JSON.stringify(c));
          localStorage.setItem(SP_NS + "pdr", String(S.pdr));
        } catch (e) { }
      }
      function loadSavedChar() {
        try {
          const raw = JSON.parse(localStorage.getItem(SP_NS + "char"));
          if (raw && Array.isArray(raw.items)) {
            const pdr = Number(localStorage.getItem(SP_NS + "pdr"));
            if (pdr) raw.pdr = pdr;
            return raw;
          }
        } catch (e) { }
        return null;
      }

      function loadDemo() {
        setChar(makeDemoChar());
        msg("기본 예시를 불러왔어요 — 자동판별로 프리셋 " + (S.bossPresetNo || 1) + "(보스 세팅) 기준 추천 중이고, 프리셋 카드를 눌러 사냥 세팅도 볼 수 있어요.", "ok");
      }

      function fillPick() {
        const sel = document.getElementById("spPick");
        let list = [];
        try {
          let raw = null;
          if (typeof apiState !== "undefined" && apiState && Array.isArray(apiState.chars) && apiState.chars.length) {
            raw = apiState.chars;
          } else {
            raw = JSON.parse(localStorage.getItem("maple_boss_split_v1:nexon_char_cache"));
          }
          if (Array.isArray(raw)) list = raw.filter(function (c) { return c && c.ocid; });
        } catch (e) { }
        list.sort(function (a, b) { return (Number(b.level) || 0) - (Number(a.level) || 0); });
        sel.innerHTML = '<option value="">API로 불러온 캐릭터 선택 (1클릭)</option>' +
          list.slice(0, 40).map(function (c) {
            return '<option value="' + esc(c.ocid) + '">Lv.' + (Number(c.level) || 0) + ' ' + esc(c.name) + ' · ' + esc(c.cls || "") + '</option>';
          }).join("");
      }

      async function loadByOcid(ocid, label) {
        msg("넥슨 API에서 " + (label || "캐릭터") + " 정보를 불러오는 중…");
        const btn = document.getElementById("spLoadBtn");
        btn.disabled = true;
        try {
          const key = getApiKey();
          if (!key) {
            msg("넥슨 API 키가 없어요. 🔑 넥슨 API 연동 탭에서 키를 먼저 저장해 주세요.", "err");
            return;
          }
          const based = "?ocid=" + encodeURIComponent(ocid);
          const basic = await nexonGet("/character/basic" + based, key);
          const statRes = await nexonGet("/character/stat" + based, key);
          const equipRes = await nexonGet("/character/item-equipment" + based, key);
          let symRes = null, hexaRes = null;
          try { symRes = await nexonGet("/character/symbol-equipment" + based, key); } catch (e) { }
          try { hexaRes = await nexonGet("/character/hexamatrix-stat" + based, key); } catch (e) { }
          const ch = charFromApi(basic, statRes, equipRes, symRes, hexaRes, ocid);
          ch.pdr = S.pdr;
          setChar(ch, { save: true });
          const b = S.baseChar || ch;
          msg("불러왔어요 · Lv." + b.level + " " + b.name + " (" + b.cls + ") · 장비 " + b.items.length + "부위" +
            (b.presets ? " · 장비 프리셋 1·2·3 불러옴 (인게임 적용: 프리셋 " + b.activePresetNo + ")" : " · 장비 프리셋 배열이 응답에 없어서 기본 장비만 표시") +
            (S.bossPresetNo ? " · 보스 세팅(프리셋 " + S.bossPresetNo + ") 기준으로 스펙업 추천 중" : ""), "ok");
        } catch (e) {
          msg(e && e.message ? e.message : "불러오지 못했어요.", "err");
        } finally {
          btn.disabled = false;
        }
      }

      async function loadByName(name) {
        const n = String(name || "").trim();
        if (!n) { msg("캐릭터 닉네임을 입력해 주세요.", "err"); return; }
        const key = getApiKey();
        if (!key) { msg("넥슨 API 키가 없어요. 🔑 넥슨 API 연동 탭에서 키를 먼저 저장해 주세요.", "err"); return; }
        msg("닉네임으로 캐릭터를 찾는 중…");
        const btn = document.getElementById("spLoadBtn");
        btn.disabled = true;
        try {
          const idRes = await nexonGet("/id?character_name=" + encodeURIComponent(n), key);
          const ocid = idRes && idRes.ocid;
          if (!ocid) throw new Error("캐릭터를 찾지 못했어요. 닉네임을 확인해 주세요.");
          btn.disabled = false;
          await loadByOcid(ocid, n);
        } catch (e) {
          msg(e && e.message ? e.message : "불러오지 못했어요.", "err");
        } finally {
          btn.disabled = false;
        }
      }

      /* 랭킹 행 클릭 → 시뮬레이터 채우기 */
      function applyRankToSim(r) {
        if (!r) return;
        if (r.cat === "sym") {
          msg("심볼은 부위 비교 대신 위 표의 효율(1억당 %)을 그대로 보면 돼요.", "ok");
          return;
        }
        const c = S.char;
        const src = itemBySlot(c.items, r.slot);
        if (!src) return;
        S.sim.warn = "";
        S.sim.slot = src.slot;
        document.getElementById("spSlot").value = src.slot;
        S.sim.cur = copyItem(src);
        S.sim.cur.mainName = c.mainName;
        const nx = copyItem(src);
        nx.mainName = c.mainName;
        if (r.cat === "sf") {
          const lv = src.level;
          const wf = isWeaponSlot(src.slot) ? 1.6 : 1;
          const dStat = sfCumStat(lv, r.starTo) - sfCumStat(lv, r.starFrom);
          const dAtt = (sfCumAtt(lv, r.starTo) - sfCumAtt(lv, r.starFrom)) * wf;
          nx.star = r.starTo;
          nx.stat = (Number(src.stat) || 0) + Math.round(dStat);
          nx.att = (Number(src.att) || 0) + Math.round(dAtt);
          nx.name = src.name + " ★" + r.starTo;
        } else if (r.cat === "pot" && r.kind === "main") {
          const three = !!r.three;
          const mainN = c.mainName || "STR";
          nx.pot = presetPot(src, three ? "22" : "18", mainN);
          nx.grade = "레전드리";
          nx.name = src.name + " (레전 " + (three ? "3" : "2") + "줄)";
        } else if (r.cat === "pot" && r.kind === "add") {
          const wse = isWeaponSlot(src.slot);
          nx.add = wse ? ["공격력 +20"] : [(c.mainName || "STR") + " +8%"];
          nx.addGrade = "유니크";
          nx.name = src.name + " (에디 유니크)";
        }
        S.sim.next = nx;
        S.sim.price = Math.round(r.cost / 1e8 * 10) / 10;
        document.getElementById("spPrice").value = String(S.sim.price);
        renderSim();
        const target = document.getElementById("spSlot").closest(".card");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      }

      /* 옵션 후보 중 지금 스펙에서 더 좋은 줄을 고른다 */
      function pickBetter(it, baseLines, options) {
        if (!S.char) return options[0];
        const curEff = itemEff(it);
        let best = options[0], bestIdx = -1;
        options.forEach(function (opt) {
          const t = copyItem(it);
          t.pot = baseLines.concat([opt]);
          const idx = powerIndex(swapItem(S.char, curEff, itemEff(t)));
          if (idx > bestIdx) { bestIdx = idx; best = opt; }
        });
        return best;
      }

      /* 프리셋 잠재 목표: 지금 좋은 줄(방무·크뎀)은 살리고 주스탯/보공을 끌어올린다 */
      function presetPot(it, kind, mainN) {
        const cur = itemEff(it);
        const three = kind !== "18";
        const lines = [];
        const wse = isWeaponSlot(it.slot);
        if (wse && /엠블렘/.test(it.slot)) {
          lines.push("공격력 +12%", "공격력 +9%");
          if (three) lines.push("공격력 +6%");
          else lines.push(pickBetter(it, lines, ["몬스터 방어율 무시 +30%", "공격력 +6%"]));
        } else if (wse) {
          lines.push("보스 몬스터 공격 시 데미지 +30%");
          lines.push("보스 몬스터 공격 시 데미지 +30%");
          const opts = [];
          if (cur.ied > 0) opts.push("몬스터 방어율 무시 +30%");
          if (cur.attPct > 0) opts.push("공격력 +9%");
          if (!opts.length) opts.push("몬스터 방어율 무시 +30%", "공격력 +9%");
          lines.push(pickBetter(it, lines, opts));
        } else {
          lines.push(mainN + " +12%");
          lines.push(mainN + " +9%");
          if (three) lines.push(mainN + " +9%");
          else if (cur.crit > 0) lines.push("크리티컬 데미지 +8%");
          else if (cur.ied > 0) lines.push("몬스터 방어율 무시 +30%");
          else lines.push(mainN + " +6%");
        }
        return lines;
      }

      /* 새 템 프리셋 */
      function applyNewPreset(kind) {
        const c = S.char;
        if (!c) return;
        S.sim.warn = "";
        const src = S.sim.cur ? copyItem(S.sim.cur) : emptyItem(S.sim.slot);
        src.mainName = c.mainName;
        const mainN = c.mainName || "STR";
        const wse = isWeaponSlot(src.slot);
        if (kind === "copy") {
          S.sim.next = copyItem(src);
          renderSim();
          return;
        }
        /* 이벤트 링 → 가디언 엔젤 링 22★ 교체 비교 */
        if (kind === "ring22") {
          S.sim.next = {
            slot: src.slot, name: "가디언 엔젤 링", level: 160, star: 22,
            stat: Math.max(190, (Number(src.stat) || 0) + 55),
            att: Math.max(84, (Number(src.att) || 0) + 30),
            grade: "레전드리", addGrade: "레전드리",
            pot: presetPotLines(src.slot, mainN, "레전드리", false, 3),
            add: presetAddLines(src.slot, mainN, "레전드리", false),
            mainName: c.mainName
          };
          renderSim();
          return;
        }
        const nx = copyItem(src);
        const lv = src.level;
        const smax = itemSmax(src);
        const noSf = isNoSfItem(src);
        const want = kind === "18" ? 18 : 22;
        const starTarget = noSf ? 0 : Math.min(want, smax);
        if (!noSf) {
          const wf = wse ? 1.6 : 1;
          const dStat = sfCumStat(lv, starTarget) - sfCumStat(lv, src.star || 0);
          const dAtt = (sfCumAtt(lv, starTarget) - sfCumAtt(lv, src.star || 0)) * wf;
          nx.star = starTarget;
          nx.stat = (Number(src.stat) || 0) + Math.max(0, Math.round(dStat));
          nx.att = (Number(src.att) || 0) + Math.max(0, Math.round(dAtt));
        } else {
          nx.star = 0;
          S.sim.warn = eventRingNote(src) + " 스타포스는 빠지고 잠재 목표만 적용했어요.";
        }
        if (kind === "18") {
          nx.pot = presetPotLines(src.slot, mainN, "레전드리", wse, 2);
          nx.grade = "레전드리";
        } else if (kind === "22") {
          nx.pot = presetPotLines(src.slot, mainN, "레전드리", wse, 2);
          nx.grade = "레전드리";
          nx.add = presetAddLines(src.slot, mainN, "에픽", wse);
          nx.addGrade = "에픽";
        } else if (kind === "22b") {
          nx.pot = presetPotLines(src.slot, mainN, "레전드리", wse, 3);
          nx.grade = "레전드리";
          nx.add = presetAddLines(src.slot, mainN, "레전드리", wse);
          nx.addGrade = "레전드리";
        }
        nx.name = (src.name && src.name !== "— 없음 —" ? src.name : S.sim.slot) + (noSf ? " (잠재 목표)" : " ★" + starTarget);
        S.sim.next = nx;
        renderSim();
      }

      /* ---------------- 초기화 ---------------- */
      function init() {
        /* 부위 셀렉트 */
        const sel = document.getElementById("spSlot");
        sel.innerHTML = SLOTS.map(function (s) {
          return '<option value="' + esc(s) + '">' + esc(SLOT_LABEL[s] || s) + '</option>';
        }).join("");
        sel.value = S.sim.slot;

        fillPick();

        document.getElementById("spLoadBtn").addEventListener("click", function () {
          loadByName(document.getElementById("spNick").value);
        });
        document.getElementById("spNick").addEventListener("keydown", function (e) {
          if (e.key === "Enter") loadByName(this.value);
        });
        document.getElementById("spPick").addEventListener("change", function () {
          if (!this.value) return;
          loadByOcid(this.value, this.options[this.selectedIndex].textContent);
        });
        document.querySelectorAll("#spPresets .sp-chip").forEach(function (b) {
          b.addEventListener("click", function () { loadDemo(); });
        });
        document.getElementById("spPresetBar").addEventListener("click", function (e) {
          const card = e.target.closest ? e.target.closest("[data-pno]") : null;
          if (!card) return;
          switchPreset(card.dataset.pno);
        });
        document.getElementById("spPresetRenameBtn").addEventListener("click", function () {
          const er = document.getElementById("spPresetEditRow");
          if (!er) return;
          er.hidden = !er.hidden;
          this.classList.toggle("on", !er.hidden);
          if (!er.hidden) {
            er.querySelectorAll("input[data-pno]").forEach(function (inp) {
              inp.value = presetLabelOf(inp.dataset.pno) || "";
            });
          }
        });
        document.getElementById("spPresetSaveBtn").addEventListener("click", function () {
          const er = document.getElementById("spPresetEditRow");
          const next = Object.assign({}, S.customLabels);
          er.querySelectorAll("input[data-pno]").forEach(function (inp) {
            const k = inp.dataset.pno;
            const v = String(inp.value || "").trim().slice(0, 12);
            if (v) next[k] = v; else delete next[k];
          });
          S.customLabels = next;
          savePresetLabels();
          er.hidden = true;
          document.getElementById("spPresetRenameBtn").classList.remove("on");
          renderSpec();
          renderRank();
          msg("프리셋 이름을 저장했어요. 비운 칸은 장비 기준 자동 이름으로 돌아가요.", "ok");
        });
        document.getElementById("spPresetCancelBtn").addEventListener("click", function () {
          const er = document.getElementById("spPresetEditRow");
          er.hidden = true;
          document.getElementById("spPresetRenameBtn").classList.remove("on");
          renderPresetBar();
        });
        document.getElementById("spRankBasis").addEventListener("click", function (e) {
          const btn = e.target && e.target.closest ? e.target.closest("[data-goboss]") : null;
          if (!btn) return;
          switchPreset(Number(btn.getAttribute("data-goboss")) || 1);
        });
        document.getElementById("spSpareGrid").addEventListener("input", function (e) {
          const inp = e.target && e.target.closest ? e.target.closest("input[data-spare-name]") : null;
          if (!inp) return;
          const name = inp.getAttribute("data-spare-name");
          if (!name) return;
          const raw = String(inp.value || "").trim();
          const v = Number(raw);
          if (!raw || !isFinite(v) || v < 0) delete S.sparePrices[name];
          else S.sparePrices[name] = Math.round(v * 100) / 100;
          saveSparePrices();
          const sum = document.getElementById("spSpareSummary");
          if (sum) sum.textContent = "직접 입력 " + Object.keys(S.sparePrices).length + "개 · 나머지 기본 시세";
          if (S.char) { S.rank = buildRank(S.char); renderRank(); }
        });
        document.getElementById("spSpareResetBtn").addEventListener("click", function () {
          S.sparePrices = {};
          saveSparePrices();
          renderSparePanel();
          if (S.char) { S.rank = buildRank(S.char); renderRank(); }
          msg("노작 시세를 칠흑·여명 기본값으로 되돌렸어요.", "ok");
        });
        document.querySelectorAll("#spPdrSeg button").forEach(function (b) {
          b.addEventListener("click", function () {
            S.pdr = Number(b.dataset.pdr) || 380;
            if (S.baseChar) S.baseChar.pdr = S.pdr;
            if (S.char) { S.char.pdr = S.pdr; S.rank = buildRank(S.char); }
            renderSpec(); renderRank(); renderResult();
            saveChar();
          });
        });
        document.querySelectorAll("#spRankTabs button").forEach(function (b) {
          b.addEventListener("click", function () {
            S.cat = b.dataset.cat;
            document.querySelectorAll("#spRankTabs button").forEach(function (x) {
              x.classList.toggle("active", x === b);
            });
            renderRank();
          });
        });
        document.getElementById("spRankList").addEventListener("click", function (e) {
          const row = e.target.closest ? e.target.closest("[data-rank]") : null;
          if (!row) return;
          const i = Number(row.getAttribute("data-rank"));
          applyRankToSim(S.rank[i]);
        });
        document.getElementById("spSlot").addEventListener("change", function () {
          S.sim.slot = this.value;
          S.sim.cur = null;
          S.sim.next = null;
          S.sim.warn = "";
          S.sim.price = "";
          document.getElementById("spPrice").value = "";
          renderSim();
        });
        document.getElementById("spPrice").addEventListener("input", function () {
          S.sim.price = this.value;
          renderResult();
        });
        document.getElementById("spResetBtn").addEventListener("click", function () {
          S.sim.next = null;
          S.sim.warn = "";
          S.sim.price = "";
          document.getElementById("spPrice").value = "";
          renderSim();
        });
        document.querySelectorAll("#spNewPresets .sp-chip").forEach(function (b) {
          b.addEventListener("click", function () { applyNewPreset(b.dataset.np); });
        });
        /* 아이템 카드 입력 */
        ["spCurGrid", "spNewGrid"].forEach(function (id) {
          document.getElementById(id).addEventListener("input", function (e) {
            const inp = e.target;
            if (!inp || !inp.dataset || !inp.dataset.k) return;
            const it = inp.dataset.side === "cur" ? S.sim.cur : S.sim.next;
            if (!it) return;
            const k = inp.dataset.k;
            it["_" + k] = Number(inp.value) || 0;
            renderResult();
          });
        });
        /* 스펙 직접 수정 */
        document.getElementById("spEditGrid").addEventListener("input", function (e) {
          const inp = e.target;
          if (!inp || !inp.dataset || !inp.dataset.k) return;
          const k = inp.dataset.k;
          const v = Number(inp.value) || 0;
          const onActive = !S.baseChar || !S.baseChar.presets || S.viewPreset === (S.baseChar.activePresetNo || 1);
          if (k === "cp") {
            S.char.cp = v;
            S.char.cpApprox = false;
            if (onActive && S.baseChar) S.baseChar.cp = v;
          } else {
            S.char[k] = v;
            if (onActive && S.baseChar) S.baseChar[k] = v;
          }
          S.rank = buildRank(S.char);
          renderRank();
          renderPresetBar();
          renderResult();
          saveChar();
        });

        /* 첫 화면: 저장된 내 캐릭터 → 없으면 기본 예시(보스/사냥 프리셋) */
        loadPresetLabels();
        loadSparePrices();
        const saved = loadSavedChar();
        if (saved && !saved.isSample) {
          msg("저장해 둔 캐릭터로 시작했어요. 장비 프리셋을 바꾸거나 닉네임으로 다시 불러올 수 있어요.");
          setChar(saved);
        } else {
          setChar(makeDemoChar());
        }
      }

      window.renderSpecUp = function () {
        fillPick();
        if (!S.char) { init(); return; }
        renderSpec(); renderPresetBar(); renderRank(); renderSim();
      };

      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
      } else {
        init();
      }
    })();
  