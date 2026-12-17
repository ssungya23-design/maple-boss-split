
    /* ============================================================
       공통: 사이드바 메뉴 / 뷰 전환
       ============================================================ */
    const VIEW_TITLE = {
      split: "보스 분배금 계산기",
      crystal: "주간(계정) 결정 계산기",
      mesolog: "메이플 일정표",
      spec: "스펙업 효율 추천",
      api: "넥슨 API 연동"
    };

    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("backdrop");
    const menuBtn = document.getElementById("menuBtn");

    function closeDrawer() {
      sidebar.classList.remove("open");
      backdrop.classList.remove("show");
    }

    function openDrawer() {
      sidebar.classList.add("open");
      backdrop.classList.add("show");
    }

    function setView(v) {
      if (!VIEW_TITLE[v]) v = "split";
      document.querySelectorAll(".view").forEach((s) => {
        s.classList.toggle("active", s.id === "view-" + v);
      });
      document.querySelectorAll(".nav-item").forEach((b) => {
        b.classList.toggle("active", b.dataset.view === v);
      });
      document.getElementById("topbarTitle").textContent = VIEW_TITLE[v];
      localStorage.setItem(STORAGE_PREFIX + "view", v);
      closeDrawer();
      window.scrollTo({ top: 0, behavior: "auto" });
      if (v === "api") renderApiView();
      if (v === "mesolog" && typeof window.renderMesoLog === "function") window.renderMesoLog();
      if (v === "spec" && typeof window.renderSpecUp === "function") window.renderSpecUp();
    }

    document.querySelectorAll(".nav-item").forEach((b) => {
      b.addEventListener("click", () => setView(b.dataset.view));
    });

    menuBtn.addEventListener("click", () => {
      if (sidebar.classList.contains("open")) closeDrawer();
      else openDrawer();
    });
    backdrop.addEventListener("click", closeDrawer);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeDrawer();
    });

    /* ============================================================
       주간(계정) 결정 계산기
       2026-12 KMS 주간 보스 결정석 가격표 (1인 기준, 메소)
       분배금 = Math.floor(가격 / 파티인원)
       ============================================================ */
    const CRY_PREFIX = STORAGE_PREFIX + "crystal:";
    const WEEKLY_LIMIT = 90;
    const CHAR_WEEKLY_LIMIT = 12;
    const MAX_CHARS = 10;
    const CHAR_CAP_MSG = "캐릭터당 주간 보스는 최대 12개까지 판매 가능합니다";

    /* 월간 보스 · 검은 마법사 (캐릭터당 주간 12개와 별개 · 계정 90개 한도에는 포함) */
    const BLACK_MAGE = {
      name: "검은 마법사",
      max: 6,
      diffs: [["hard", "하드", 465000000], ["extreme", "익스트림", 5680000000]]
    };

    const BOSSES = [
      { k: "baldrix",   name: "발드릭스",            max: 3, diffs: [["normal", "노멀", 1320000000], ["hard", "하드", 3078000000], ["extreme", "익스트림", 9600000000]] },
      { k: "jupiter",   name: "유피테르",            max: 3, diffs: [["normal", "노멀", 1560000000], ["hard", "하드", 5387000000]] },
      { k: "limbo",     name: "림보",                max: 3, diffs: [["normal", "노멀", 995000000], ["hard", "하드", 2385000000], ["extreme", "익스트림", 7500000000]] },
      { k: "hyungseong",name: "찬란한 흉성",         max: 3, diffs: [["normal", "노멀", 576000000], ["hard", "하드", 2678000000]] },
      { k: "bellona",   name: "벨로나",              max: 3, diffs: [["easy", "이지", 396000000], ["normal", "노멀", 824000000], ["hard", "하드", 2950000000]] },
      { k: "kaling",    name: "카링",                max: 6, diffs: [["easy", "이지", 320000000], ["normal", "노멀", 593000000], ["hard", "하드", 1560000000], ["extreme", "익스트림", 4845000000]] },
      { k: "adversary", name: "최초의 대적자",       max: 3, diffs: [["easy", "이지", 261000000], ["normal", "노멀", 532000000], ["hard", "하드", 1390000000], ["extreme", "익스트림", 4712000000]] },
      { k: "kalos",     name: "감시자 칼로스",       max: 6, diffs: [["easy", "이지", 238000000], ["normal", "노멀", 479000000], ["chaos", "카오스", 1230000000], ["extreme", "익스트림", 4104000000]] },
      { k: "seren",     name: "선택받은 세렌",       max: 6, diffs: [["normal", "노멀", 167000000], ["hard", "하드", 302000000], ["extreme", "익스트림", 1840000000]] },
      { k: "verusHilla",name: "진 힐라",             max: 6, diffs: [["normal", "노멀", 67600000], ["hard", "하드", 100000000]] },
      { k: "dunkel",    name: "듄켈",                max: 6, diffs: [["normal", "노멀", 23700000], ["hard", "하드", 89600000]] },
      { k: "will",      name: "윌",                  max: 6, diffs: [["easy", "이지", 16100000], ["normal", "노멀", 20500000], ["hard", "하드", 73200000]] },
      { k: "slime",     name: "가디언 엔젤 슬라임",  max: 6, diffs: [["normal", "노멀", 12700000], ["chaos", "카오스", 71300000]] },
      { k: "dusk",      name: "더스크",              max: 6, diffs: [["normal", "노멀", 22000000], ["chaos", "카오스", 66300000]] },
      { k: "lucid",     name: "루시드",              max: 6, diffs: [["easy", "이지", 14900000], ["normal", "노멀", 17800000], ["hard", "하드", 59700000]] },
      { k: "suu",       name: "스우",                max: 2, diffs: [["normal", "노멀", 8350000], ["hard", "하드", 48900000], ["extreme", "익스트림", 545000000]] },
      { k: "damien",    name: "데미안",              max: 6, diffs: [["normal", "노멀", 8750000], ["hard", "하드", 46400000]] },
      { k: "papulatus", name: "파풀라투스",          max: 6, diffs: [["chaos", "카오스", 6550000]] },
      { k: "vellum",    name: "벨룸",                max: 6, diffs: [["chaos", "카오스", 4640000]] },
      { k: "magnus",    name: "매그너스",            max: 6, diffs: [["hard", "하드", 4280000]] },
      { k: "pierre",    name: "피에르",              max: 6, diffs: [["chaos", "카오스", 4080000]] },
      { k: "vonbon",    name: "반반",                max: 6, diffs: [["chaos", "카오스", 4070000]] },
      { k: "crimsonqueen", name: "블러디퀸",         max: 6, diffs: [["chaos", "카오스", 4070000]] },
      { k: "zakum",     name: "자쿰",                max: 6, diffs: [["chaos", "카오스", 4040000]] }
    ];

    const BOSS_MAP = {};
    BOSSES.forEach(function (b) { BOSS_MAP[b.k] = b; });

    /* 보스 아이콘 (64px webp, data URI로 내장 — 네트워크 없이도 표시) */
    const BOSS_ICONS = {
      baldrix: "data:image/webp;base64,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",
      jupiter: "data:image/webp;base64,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",
      limbo: "data:image/webp;base64,UklGRoYFAABXRUJQVlA4IHoFAABwGACdASpAAEAAPm0okkYkIiGhMfcaSIANiWwAnTlBfgHF4V15t5gll/z21VlcuAehLbMeYDzUvSlvL3oQdLh/grS93wfhfA/x0+/fErlVxEe3d92XGwl03M03yeahP64rLehUsQO6lJQQfpgq7bY4gryqV6LirPHs2gigOP177Y4zAQ7k/x9c1OyMzIGh3ii9j/e8J8bPS2LQIghA25C0qV2FQZvQ48StdeMT0Zc8NY19YplwMgTcDIB+/hO+eFSkzwzH6mlXRJclJ4AA/vn7PhXCwAsA4GAwrTJLHLYFRTJrtwuuuGZm1Pb9c+tWz6pPh5nqvqYW4GUyPXqefI4RdU//jFN/+16cVm/wJ1EBV6cWExys7RFXnlOv8SCPD6wZtUCGQgc10j6k77EMZWah8cYel3J2lBjMCaP7eJOZfRdl4YH4z+GotE5BAARWvnQpdMuQxwgqPPaOPeBYYS4eI4Jdbd4e/RjQahO+kxWTeiMbceV8428y5QvvCLay5eml+SIvmtZvhh2M678wzxHTQHAz04lZd3JhmPZT/O4i1FSz9s+ssYwd8+uVCbh8A2HDG8aqG+d4RnT+jKDU7jA9RLfWPxLNPAJHRHsndkfM+iONrUtF0MwC+HZf1mE1G7+GKu5nsdeTyOVUVW7NK5PkK07BC+70XXovLPDR3LLuwnsv1pepl0AdKhLuN+FK+LX3cd+HkGs1KWlMDM+HU3p5mvJOfjil0261gyTI6dfLmKcAetvLb3ryPmb2nA8caahD5rCrr/R4c3nZnlJVtUeg74IKQPKvt1vTBIHSn5d65GQRwPr2hkfJ57jxjgjTV0EzhIEJ8Gl9m/rRF6Q7wLIbSAsi3xgesR0yckG7z84+lgLm7+TPc4p1UOfK8IWR03qLuUtLedtaQOh87cPbhhf8sbTbR/2xDHnzruG9HIzYIhepWa6AiRfZYIE8PAHHY6LKU9MluMD+kLkMronlNcjiYeywyDwDr95plhuebPwTwAet9z+BYeK1qncy4J+I9qgTwXfo+vnPsSpyUrorD/MDS/5nQDbRe8KsttezO7+L0RdMr7u4e8bgSf20oOnWZF7l86QGFj7SRrIQ2jO9a9MyXrEYJ63qqqbZYJNFNLnZi/M5eoQfHNug+B6TuK76nmGryywIFnfI8yqRwm0m78fwNHOzdJZWzZueFTDdZ4tqq2bEqW62VkRa3UPk0OgV/XY7LMZXPNxTDqISEz0cIwn/wiC8b1I6c5bd6uVAqh4y8NAk/H6H3Vz/wAIccu06uHn/3Fqxs+0WLnsMkAvZmARvjk28iOcaGZ5JPGTf7lOib74//Wz819z9FhAgpCOWh+HPVdrlUAmROEbVaeryuzEvWcJ7WEu/AGZm8c7Gv9QhW9G91FeB82JfSiZMtw2eXpvvAVZY4Vh7791Qtk8g0VFwh7j2X3lC2sfY4QaPu1qtE5k2sU7mUzZY7XwjSC9yMf+FmXB/puBunc4HRk1EljkWAFFIf4bliNqXIm/7UUvUxo+W+rfp5TS7pEHbkwmrKi/yt4kiBPf2PK/MGbbRpER0+cwL/gPBvH9fOQ4joizokrWqweRzCFOa4n+hOx1/cPtwdY6N2yCjQBG/E8nLPJI+ZX0vz+u8kdTNEx1VflKuRE8pyql+JLzP1M0boj6IkDE+W4xib1depO+P8G6F/VoP7A4Xgm1Emrjn9xe87Sas0ql5xX8pVnwSo9qgisrfc9sduY45D49bYiycwn7K2/13JsmJvOWsIzyI1T37oYyfC85dwSp6ep5hwYjYIWnWB8YIPm4crVjS+IXczgaPtUNWmySRTE76caiY9dkDd9hvuYv9TYq6xIEInTh8lXfohVsvqNrtklWX+AAA",
      hyungseong: "data:image/webp;base64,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",
      bellona: "data:image/webp;base64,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",
      kaling: "data:image/webp;base64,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",
      adversary: "data:image/webp;base64,UklGRnAEAABXRUJQVlA4IGQEAACwEwCdASpAAEAAPm0ukEYkIqGhLhbdUIANiWQAnTPHEg61SJn7VwDHgJS/7l77fJD7olZ3EbV+1bwCRPGNz0Uc+/0z7A/8q/tnWe9G5F56pT739rtcqQ3CPL/I/tOdSZX0Nd1SsGV4flUTIi7i2f2AK7hlMTVjSKNigmvH83by4JSGBdoKgqLyoYCDId9uw4XUM6ZQbDMdibYBzeeMfEwDUFFPK8AAAP79ZSVgo3rtcsj9t0zcQy/S0YWrMSz1eFiNdu4sGhqkW0yaMvQ8xwcOQWx9VXNLn7VcCeJJIvBqOwk/gXnrpxntAciq01iFJDhzy90WH4rWsUEI+/UShi3ePv19G8p1fXhQmhTxNQXLQFaE0rbcl4fr84/0KcvwAG+EA0H43yVUVv/dYsY5aHoaXgMgG0YB6Te1EytCp1/4WbRMiHwGYTTmufrM9f8THEo3RgPeA97v4i+6QJ/8a2kgFLA7rs0RhndV6XXeu+f1IKhqclJc7jIhv/PH072PDDewmoCSfW3T/qUU0b/4QcYM29tyX18js3mmMK5Dxf+XGv5avajI4xps9P+zk3UxJoYyB7ZJ8bOfoVLYfm/YoPkF8APO6GfPI7NiPvDPh+qyyniqGUPb/2ITyddoKsYDpgdZlgskw0M1UmxeGSxgnJAoNx+gUqZ7DTr0q5WVNcLmAWXDZR9Vt3RLqm5Wi8nSH/64ZqmV0H+odw9bQL/ZoxyDw2aMaGUg+gh8Oa5X9zSJPcTDZL+NFztuVY+IKsiHMAdY8O2RSw+bQM9Kmh+k72rr6idCGW6V8blLWzL94k9C9N6JJBVO2yPsPS3A3q4lc29O3vDF+TPPH2BzDSs+79ukdI/lZOvmowwFTm1M+ce01fjehBYfWJmsdnqWSTVNcD/of5m6fBZOwKCus0LiSqud7PVUdw3y+Fl+mbN9G2nFLyl2h87QDAnNa8fLhK0bhu3kYhMjZuUoogMUVkxFk6WZiOagl3Kp6UhUOJa9njVMN5gtIG0GQLw/yqfhZFUc/VxUVTBDyCb3T+y0d4byF6jDPi6p4/Mfn7Qfi+k550U4BQXmD5vlu2PUmOqffnOdCnG+ftey4aq95ikPmjOvIsI7On2dQivYdUhJ44NU/h73L65aAUfeXe+C5LyrlQ3iQ1rwLxoxZJJAib3fHM/MC1VTp7gK/99e2TbFrcWjCNDpsCIJCUIecz8Ke2A1GxgMKqU/+/efu3mBh7y3N+FslZ2Jaz6rw0jVlbzt+jvclxEV1kg6xrMVf22Zug/skOtJUv+2HGT6apATDljO9Cktt/hG4Dl+/33u6mpBuOHz7M0o2u/OOPl52bSkpSnUmB5Il6Mo4Ndg7rb9+sIXjD9IzLwKJ9RGt+0J0sPRM1Cp2Q/E4N13OSqIMm8rk1fBKMk7EF91nWLCmvANHpwDssWKiS7kveU2i9pwHKvm/XV7yz/1McA3MWCwMgq6TVwXxaK3RPqNuwNLF8jCb7HfufgRarnW4AAAAA==",
      kalos: "data:image/webp;base64,UklGRsgEAABXRUJQVlA4ILwEAACQFQCdASpAAEAAPm0sk0YkIqGhLhkqqIANiWgApLNohyyWbh7WfanFuhdbeTcn7zL6AHTIWffvg/P+EvkvCntI+vgcC9rwE8LtMlNU8kn1upKeRx/GJu05Kj4C7LvLvsKBg0LwMzcFlHhuk4vKG4rkDqN1biVn1ujIIQV/xd5Zw6YZB7LKSXgTv45srlasY5ziEKBjgwytkGPCTvoPkGqdWrUWuk2bdQaxtecnfjGMPBadFPEAAP70aDz1BxX2Nybk90luq5txWXdTEDg3ha5BsCUFYMSGC1FdxNya8qUlR2UhY3x2VtMCpRRjMuJFfIRIn6SeSeLke/+6dla/jjx/k86y3kv39lPRh/mItAQv8MGmzDz9mce+3au04JkFsz97rPhBpocAVr09BaYtRa8euq9LRLi3OUblSVBW/sYlkLfk4WCC4OMB/zgtOYCiV3crX2DchKzj5LUwPa/0697U2Wp2nW+O1VrTdNsI6HnPeBLvaQyp0e9NQTZW3J43gcKNf6Y/doTscNnpr95ffBjIOArECbKb7+XVR/vHwt/sw1IssL8y89JaDPgVYjnZsBCzJHi5Ql97F4MWdLwf0MYkry9jFRCfflLidjxDSPOwkHIytyQB7to16XLdeYIsHAmeaCYDb7CxGx7/89O6kCaggV3dAY4Wj8wnfti73ekhPB6QsPHrMXArZ9LR2vfliW+By05d6MoH6vatA1kMTKIqx5/2Mr+m6OGIRzFs46K9hkd3ZdjuV/eEyNqFmZ44U6s02cDkP1js4Vj1BkFBSKAp+h0vxQdgiSKF/l+GO6orlxq8/vYQKsBEpvIgjshF5BYeOeC+GP12zeEMDoC+k+KxBEiZ6vgC63NWlOrSQUpf0l1RIlTEUPG+3T2rP2ppFN/wTRRTE5b8gty3YJPstqP1pnZ1AHF52kwliLEuPYV6d2F9l8qLxijK0u2BbJU4BB5k16lS4nOvjO4z8qcqYP06oz9fpZD8gVcAs8KBmxmpolJ1+eZHGOiyfm+EtrPBZd7rmccCT46wXM0jg2xVM9DnwnhF7eh1bf0huwd/ldaN0cplT13F8S07nb/afa+NyMb0wCeOhX2lJrkfFbS40xSDLjBDrHSY3S8T80GrSencBDvGNEHgSdqEY46G+h38lSUolPIVBAdL2B/s84/rkajlt7w4ybc5x/6BVtLLZEKngtEUGbQYd63W7lqWmlJli/aX/j9Tu9eFHe+pfgAr55HHWlOtCIaVNeXmRAfBnsFJdo35FdNtLTnU7WwEQ210knLGTrcE+HEjKP+Erjt4tkucvoDb2uKAk2uhAJ1jToaKLUq8Vu3RUwoEXPEV9m+bELV0d8J7I2i4DdBzNBqG+JZlx5ds0Mq3JWbsKbLanDVzPRpYIly+EzuRvjc2HlRq0PO968gbzwQoXGmGuh3vmZJyN9KuDy1KGW1sZJ9S0YKFm4CETyqWWxShbkc+rOX6y7avabF8eH49sISn3W6zZrSI/XPA05fZPrEVIH8Cxdf9K8odGIdVDxALJ0gykXgG6aIdY6QB2Ahwnn6HI6FnV6z0nfn+3KW4ThW4d/e8dYmmGym354Sr3ozcsGyz2e1eAZaVCnNjhYccZkDUAAA=",
      seren: "data:image/webp;base64,UklGRqQFAABXRUJQVlA4IJgFAACQFwCdASpAAEAAPmkkj0WkIaEYDv58QAaEswBWHKCqbz2+yYC9wGNxtyPMBz2G+q7zF+32MsyEs+/Dnxm+7vaPQI+or6nih2FN7ZhL9c9b0jk9APO99M+wL+tG+k/tUndTjz/2NHGtTgqj6ZmeDuzloEzPTXv1sSH21BQZHqm8vQBQYbcKQfxoOg6b/JkL7e+Lxeuh7SHQS5H3qz1LHqaLc+iwVGnIULCgQ6PPtf5KuTZKb3VN3+g49+4Q+rpxyoi+vPreAAD+pcUuRf6L+oRlwdu+OrVS/TQlVKh8B6qKPsnskCMMKLL8fnfq5AMKmWP+EZ/5rLCsBzKr1weObHZfV3uNwznSDXkASbTRJKIKFYijc3/5iomhyTF8VhMzR3srXUmvpTxEnL/L+K1QSuGnKvHvjjFZkDx8kSTQ9ntvNtQqfbj9jyNnLj+f+PveZ68KaHRKanAbbpjnMU0WOD763JjDfWfEeQmiHB2m3HVBUTPsMI9hMEYHiBzB5VKauf/O98WBxODL7weWW17zYGNgjVzuEp0ayoW+TiRn5O87SWwCM73PkNNe1ZHvBxV7l1GDgZIGTGSPT79UltQMZPMt0d/i9MoM36dPyd67/+O397QaN2yc9pzbo6skBz0bLoPh8Ytqpvgrl2RQPLRky/AsV3khswMyXUm4ppYUjGe0MMyf9IZpoBXlrR6uXPwXUKND32ISR8O6oZgfG8qbJXHtXmJJ3MwRy0ZCJqBxkv+HEP1QqmND70qOQjecZbLPWFq7x55/Ia5vfu/ZxOAmZfoH2ox2KfrhlOp/ER/DIvc8ohxd9MfOSH2+96nHoMZf8ZP4ub7VoYoRQe/3KpkcxUxnvDRiL49V82twF2fnmbeM6XQ+qgacLbMz5Kwgnnlv33tKLx/IanW9kAdL+nrl2+LoT9QkWk0XU35gEVnZBO0U2LGDODfRdVi1Gp4z1N93yEejYbdemrvlyPy1esLoffuLxW6+7H9UxNNmfsQS5vzOS2fVix5GWU1THtb+j5T3zIB7Wo9G/KKafNUCa98S4lEqRYDUu5BfN4wgWH+2AuPHFbCbETw89+uvbsrJ9K033JT83FkIeYlwSvqUQzfa2zamFGYB1/G0lwNCpXJN0DCw7j3oinieYjnlG/YOnwO3+l0JBABOUSzC6s4+g/RxrRWZaKLNUwPCaErKbh/9JWvzJTEJr2yC52CIP/Z/B+5/1pdb3BrSfROYt/tzHFnYsdMr6dtw728Q1sXrssQ/jVq0Pdt7t/g8iR1BpJ01kOj/9KmTo+ve2gs0/f+5Tz8CQrAZIi6VfVac4idRwIO2BvD/SYH0tor2EOloy8EY/cy9rr2g3Tqu5N4vVquy3lEPz5iSSS8ZFBZDk85X6SbjywUxYqsnVnhnyGd+cZ1COzMuMCCeQcLbyBj173ENN0ZiLiz2tlycjBfx+81D05wqbeRX/B6yF7PFDVnp23P6nqxK+5HXcjReCgkpV8KeoXUCwXC2IryjmNVaWNOv4gQy9u9/pv/0kWTh2uOJkjCK2ZiLjOgoqHmDshgvV4wLUdTs4tKz8v8jn2I1WsZciJqdmED8fVm+6zR+u+Zjubt87wi+kVrY9P4i/UWDp9UGs6DTDcGUru68Xzh7D6iJnqFtTAAWEzmSGJeejjgATPzPp0R+CIlV87MPlGCdpcPFLlZPF+RQGeoHbcZepuUayiTDduvujPgZUSs29wx2Nn3ChfrKkJalU6GmnIRDhfeRnbD5dixyofWPU3scAHtQDRLY7i2Wdb+YXiwN4f/CswgEO3uLyYqzVOvCfRMiyTQrWlAefsQ8H1abe/UQJ9Lid4EqsknNg36MjVJQn7req8wu2JdAbgqqpwd/41ffFsXOs/GuXcWv+jy2OIanDg38rBtcKRxKM2s7qyMQAAAA",
      verusHilla: "data:image/webp;base64,UklGRqwFAABXRUJQVlA4IKAFAADQFQCdASpAAEAAPm0qkEYkIiGhMBgLAIANiWoAvgOcxkkZ+XpDzqkeHbRbjjzoOp89ADpVbOB3x4mudP4NmsY65+QZNdUZV4meCQ8Kcypn6ep/YKVp/oZBq1KJGXOyR4MEq8CHXbXGe3oNl62STx4S863gbyvds9msxzYw4P3i/mSSQQWHccghum9+tNLYRNCfrW3OIbdZNFiL8ectESoW4I1UlbhLj5GnO/zVwkoRmq/kmMfm0AAA/v8hkquuGive+ahF9BEfn6zN3yBRkEeSlDhqEXkU2jXFsCRGv+y+n5xwPOvTVabUR6yY0WduWIOXaK3c8rhyRiyv4/6+xHA4esGAs6RHWm2VK2x71pYxBnz14XZ2pP8R+Gs2LcH9gNdAcnzc3Hl43PAHYO8zBp46QF67ctTBwmPcSIwhpYwF3iPbyTutNHxSqv+HP7jKZ6euN+XcC0jg3TsULa66sO38MO1ULl+zFfKVvoZcT2rsR4WyT08TZDsS3b+byK+bmbYhkKlqEaYGQE1GlpkjS/6JUqd/nI8dP8hyiIKv4G4s9/IlS8O9tKZ+Sx2NNnm4aaNphX8PkDPq0i/CrShndou05MUXdGK2B5HbPTS/14wPQyW47vPXTPS4uu76HWkK+/peDnmhl2ns/5nTQYQn/Q8/ywvqDORCd6CB9AJ2EcI4ZB6j2CeZdpqw9ZsnlxVGQno6hOOYiztlcvSHva8rhhWeSppaBGo8yLCf/Gf+OeX7I9o9evQPDcDTmXTda5t4EzdmPKl92iZQgAHPrBnLmwgPryepMHXwYmUWD12HkAbMH5Mn1Mjgmew5yg/EVuIgzTKE9uli1jfx3l4e2mOOL1zyuIDQMNrUi7zl21PIbcB4yOUSfmoTkxXwkadhsFAwMxXwq1SbDRdZgck3Ad9i8ObgqjiiWd9R1A7xxNc3qppbmSdHUL+l3FvNRT+lMh+kqkXEBxKKs7odmD4BDFQ85rsjYevvCUtWHbCuPkA3tUJNDjCT6/HRmk3cyt5qBr2/9px0ztqPQB97TXA+Z8aZnt989LwTwmyvSXX8lIl6XV6PlX5L4A9oIBqubKUm6f8NMDxhyiTVLHtfPAK1dy8Rx2rI09RLVPCVXu4ZohWd+Hs7rT2fX2zBAfuHqsWDOmyxr9h8Mr/Bs2kauE8Zw5JMGv02uu9Vmv8MRHbqD6+ovhse9Qhv0lHgnnws9BsRMMew/WZLzV8pfjACoLkUBEi8ebROsJZZaxDNraf5TnmJwIGZkyxsEJtaNyJ0fWf8r5fa6nLUy5AP9pqF4f8ZWafxacBPEIIUn19aTWJKyWB0d5ZBFYlSGuMMxNupgubvky9m+0LG1p7JuNgttf6pA6+yViAiENvHJGTsN9JqAJoAmss+lAfEsNaAEoEaJA5bE+vIDGlYJqk9DPtwVHrrNn58TvznD0wVOJ7kEE8TxOxVsafqUb1nGLiDIynOauQAO7sOOcg9YVIk3m34cosa1lWf0tw5xhAc3sblBnRsL6z8MJPRJZBjG0UzX/ysha7W2yZOCwXM/ke1u/iLDn3szgrysAD7ZOfTU4S5PGlOQkD9OVeyE7E37eW9YFyzkFrn2aIa43lDliDMkhh5jyk5D6gbAeM1Qhleglt/lSQjk7P/V08EjNKZDqqjeaYlQR9hz3ezZLcYtdh+QXUIIX3pdXuqCAOS6v2l7vPqzpfp1GyMQxs/9VT7WE01bmZ6BSnV42sHzIm6MHpZD+9tWQ80RSP9Kff9P5OSEl/sBY+DXJ4ji6NvjQL2AAK3EfSZm4Gqufr12VE1X1/7sYIXfhaIP+DqY5iOqTXxuKV949rK7Ly25OYy26qNWNKSkPXe+p/MU+5v+imlFbAU4Nj+qi61+Rawwyj9xEXDMu+Fyhs4ZenM3AhFH2vy2koh1vZrQt4xfdugAAA=",
      dunkel: "data:image/webp;base64,UklGRqYFAABXRUJQVlA4IJoFAAAwGACdASpAAEAAPm0wlEckIqIhKhZqMIANiUAYIgVp9RQnwNuBdoHoAdLLZ6PAH8f4X+KP25KbJg/1/Djtff5jfC/MebX1o80nimaAH579CfPW9VewV+rH/Q7Dvozfruu3EpNQvcuTBSO3IYeGL2fQCwNArZA+LuHOw88ctYnLgpXuN68qkCXapjNUrWcTqqHnNHdN30f4/UzZm532goBxfZ6pbdNNW6TGeQOhHkUU7+QkThp9dCZLQ3WCyJOqd70C6A4s7ixSaAowAP7/McYY3D5bPav2Ac1CfpFQSXnwtfzS9u4tsgoppV1dwzlvwjdQCKX2mSj3CglhiJI9CKMmRyKeQVqJlycdgUPDvtYpfH/ziyqJY2698YsBlPT/QQ5b/Ruen7ZEOFX4HcmJVDDNG4YT4zp6r09oezEzza+6EDABmM8pT8uQB6uye1jc9DBg7YPY2nWw4NG/OtEtlVm9sNNHzY3b51l8fXA5+YlC+R+n55Yf98NvkjDGWmvKriSVswwxzdMdfstz3XZ3Ak3ZaMdnemfXOT9favbVnyO/wVsUIOYEaLmn1OiIZaY/RSbVj2GsZv2b1mvn/ncAyuGYrnspeoNBFUeVlVX1Dk0sPw8zmDSCNfdioFPkkaRDtwnrRtAtWiQp2XhU5l1lygt9UKDwpBGZjNzY05kyRxmy/iR+5LrTPjZ3TjITPzQwFA11EuxKBe3geAsP+rArlP/tB2mVnk9Tl16/Ie+Ha7RhiF2CCBdM6+A24Occna5Ndpn/EhrXU9MUTvwGLuLjrxs/Z5KDfGZ+o9Iy4kvzO0+UIOFDzfI3nuRhmVtrAFKP2VdAx8APH6pAlNl1KrYyI9i4LE4pLTPKIp3LleX8xer9MO8OYLFGw/SJV68kJSJBgvryk+XbbjLVrQmOVLZuZZ6kSrsGBpL6XjYhOvKh03mmxpny/9a6KZsqf2ABT8ae8fKd7C3DHJhUS2qU3LGfQOc419GVERShWGDocOoTPt+6SpD3sfdxrnRBvEbn80QlhI03hwjCwtHXP7iw6LRYs9WAFQed/LAQ828wI70fawGoy02cqknh7Zq0amCQLgiV7C60ENZ8wwwTwQwbZ2/yu7oI/rwTb3/OyGziCL2OHXX/UqcgIYcngyy3F5J9UeBDzya1PpPvfrio+HpeEjU4oCWW7+MgJgPixwDS3lGfsDlH6h6PZvCcoz11VkwrM5aswONaTr50xfaYFuNS8aP+hrgT8aiXZIrcRwZGrJ7BvnmcclCJO7dP7CR/MQxR7+ZcJyrhvxm9D1QK8pVL7StmTdVw/B+T8xhRQAyVGeg+GgmoU3OnNrDbj70YYB+Joq5y8EzcaNyg68wX2k+AllFXShCGK+NeEKfzczKEUm6QuAev5oyUx+6Dlzt1o4dqboNz9A5nB8YzNx2vpgfzdE+VWmXVjsLj7lBWb/f9MGXqyLtRTBBDE1aghFz/r+f1M4xDj/KPYBu+VBO6wfDYV9szPYZCWFTXga6M7u4Hx8s7on+xQXEfUzls781WSDZE5Tao64SYoYcH+0rMZPQfQh/E5128z0NETu6vVwnywXnF8tOarwPmlbFA4H0olQMELmyniAzDL4JCh+aF0rKIxbVN0ek6+gvHsMcADO9KluZ1FvqVvOyr3t/Pa3I7SBZh/zZhXWM4yDJ+RHPOe7ouOgaFYqZpGXJNeS+jbM/InCoa9Q/Gq5UR26vY6rW5PndsDu6ctPDcGaUIBgwjX1TvR7a6opwOIngKlbgkMJJZas2aRe6pHjLkm/x3+EBtGk1PxTSsBucriPwxPXwwsSpN/xv7ZwKRpxJOiweE8S/RXFvxEInvAO/qEh030f2c7+//6A/wHXj+Nei24upV/oGy3qAeQ1p9/X+YT1Am/Y+X9wajy1bugJ4seP6KAAAAAAA=",
      will: "data:image/webp;base64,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",
      slime: "data:image/webp;base64,UklGRvYEAABXRUJQVlA4IOoEAAAwFgCdASpAAEAAPmkqkUWkIqGYDf58QAaEtgBUloAcoBQDrnmn1t+q7wEXTtenJ7eLcUf6H1AP7F/sesX9ADy0PY//dT9u/ZyrIPMs0ci9IMznpV8NB8hn1f7BKJ4/omhnOgklfMFWA4+KzLjnoHLRZ2OBVEZgUGqTruaHx3KlWypu/n7eZVf6Gz9xs+3W9unt8bspgGmwgDKD9HIA5VqFADdzKX/PqtQSlP7J/dhA296Y5gKxTP5XoygA/vvezUEW94fNIW9T/7h410g/qs/JLLbRXMHbP6OYo3CcZMvi1UCG6yENv9Nz3xEcTjVoT0oKP0z830f+DX6KJvHKm/FnagfUGdA+kkOp7mGq2/9O9uPunAsGbby9n00Vw8zVbGaN/eQPQ3/L9gCCyOW7AyQjYQmthkH93rgbm9/IjSriZacm0FquzoSse6MFwGdoDQ0KjxHJczvqxYcu/HQ/8nlxhZMUCz5g4AfyVjPSPA7UPFSl0OgztqAmI832OaSl1sDS8D2Xza9AT9w8nb/MYqDp/AEbi4zvuICEaMBIFC6u3nUPHltDJHIOfXJR4+Ibml0GDHPdHJ45rmbLQOB5yhCidz10opYRMfLWKX+QyBChcKWcI1lO2XbwO08qCykOP4oQkyC31UpouRHQpj7oQX/nNyNyLIUxjQ38Lg9lHtJdh71jarCUBqHv6pRjuLaz3Eg/MK9R0JM3XFhvh0Jh7c5nsg6M0rf87+POv6v8c4wHlrFYaHevz9YKV7rESoDZHWoGBHRnFLfFdHhq5Ztmt3iduh7ujkC3QJJ2JVE45ValSfnk+wNPylfeOQwoNVrt72ZEq3W8vsvsaLdZ/90stCOHHd53fJm81OweomZ5umPSvCP3FCbj/TFWe2Q97nG0wMeUgzF+Bz4xoKS6JJEV1ptx3R3cJFDq9Sz4SUV7RwgxhBcGRT8TZQ5T9K22WpycROyZUKT1wbW2FY8CSDxB8JIZh9GTFDPlWfaUQfN1oQGma8fPF6CSZtNVPkM1kbLqY1AN8sBoGQMjT0/iNs/mEwzDq0bv351FHzDCjGahuNk0RFSPYhKcEGBlC9f+Ty6fj7i9Ae7ucwtOTeNLjc+lnnRv9k35Wf1azwIkFXwsxudxAY/p2Z7hco2YZa2xzE9R2BKOnkrXwDfhH/hInhro1IYTc5g4i6jD+3NDJcIyA3SeI6CAq3snzrDIEUSRoJaov9IDXgvLGPOVcrL27sx8BqlHkNaj3mVjEWQkv3HTXzoar6q/z36b+meHybgkfC5viTYIu2frTfnjFUqID4QeukvzMElBV3ZtvExngq4Yk2HhqUTlbLEXoeMaAAuXPQNteHXknOalqCtee1najuNW9Do+720dz3mKxtsFVBibqODAfOZ75Ud5k27WJazrgchqxGfMscAj1HrgxMvZm/U14crv40bvGm+nOcIrGhnn1BJojuRb7GGmWr/mpyck/ooeaSySgzE3S7HDzJSw/M+xInlvV9rAc29C1bvqM57I5iybhJqKElf290gZqqffrspZgyuRymTyyA7lbFF5bISEf/xi2FoDHnfwml7WsPf6YHCX6oDaM+rnR8cTMtBiqOlihlFogix5Zf+jVI3CmHFcqLDe2F3Qut5KUt3GaHipFKb1GVtO2fF/i8YkptnuCV+Qp1a9MaBsOLuhAAAA",
      dusk: "data:image/webp;base64,UklGRjoEAABXRUJQVlA4IC4EAACwEwCdASpAAEAAPm0wk0akIyGhKBgNUIANiWoAnTNjxofJcfj1xJBfADfbfzzAY6BvO9nU8DcV/ROEscJs9jeZcOmVaRMLsohiOcdgzqHQoqL0NbhUAn58TIHfBxthWtYJvBWZtcvqlRNchvn6Cie1XPCm3g+W/wlGg0qQq4/xBJhqTPxuxJIQdV3vEb8FXFcK9r2IzlSZ4URx2fCEItU8McKOhCIAAP79H0MqPUfdpe0zO0a1+V9OZCSw0K1Fn7Yyo2+z+J1gzSJm8oqtdJuT/47PBsLCh/2KRfyupBsY945KicqvqFsttKb12CP2yfi1Jcp2ESRUjcjpWvIt0LmTw8l51rS4vxfrukdSzAXpUImmg+gpPQk/WI7Erty1EucRCt5gtaSlG1J8pqv55ZFLSswAuaeTNm9CHP2ah7zmWnLkMbQ+FKExca2leiSzOZPsHgF8xSQ6t4aA8a7zKaFe/JD0YW5sTwyjGdNhjVGl/kXrnjMJRSUVj4AW7UPUosLnCOTTAOgh31MOohbG64fxVeIUxyJbjlGrnvpUNEPwOktJIh6ceOkMSk625W3Uyl5fS0nx07p2349jJ6d7HxurOBDhnch4e0pVpc7TBeZZi/IpMw+PU7R2q1Pe9afwFBGSGihdlwqGCg4A/QE95rk7IJsGFwSLqg2Yr1n21dZoZDKj6HBHKpc29xPzIhzMoyDe6Mq5pmlTtAfzore7ZXhyoq38rtii1LelfHVK/kW9gqaSxRL+PrWVjtEEsGERnQ6BmTDydrMc+eQCvfqbggkkyQHvUvK0DShncHPqZZ2PUnR53H3gWNbnRpmzbwA1VLlZs9PDqZs9NeN75zdfohNyIvw1Q8ZSD+sCsYNOZuoaB4o/6zNwW70gRLIxNyg4WKaOGdqyBgdDBlcEEOVkawwW4nPtHJrbHsB3Qxlq6Yjwi+dzE9Qwb9NmVMe38iHw8+NHCC1Ap5MnmPj3XPoLYn4ARRaHNqedmimDGixGYbDhRfd1HZSdY2DshJjwUz6nKLgHT8OLx5n0TMt2TiWT5Gh1nNdoZOpQWr6UJm75Xj5otjvBSoqsCKG3R7u7RQMaK18HAgQwgnbgUZ2rN5smTV63zaeP959xqev35ccHO1bMqbD4ivjEtvHqlNELHaVxcymPgM2rLDnyj8DIu07YLFi6V0kjsdUCurgMlJevMCqHMdj9Poja4a7m/MOsgZpAF9yn5v9Uxd1AMOkGpJFmnUoZfwA/wFu8CTzplBMzZoEolotvKOojVh7dVcywGgvyZU4AjCM83Vr5o6+nMOHWVC3cTuTx09uMsJR00CSQIbYxYeT3VL1KSwM3CZrMb827kKniVJxitqFC07lOY0QDNYzBr4rFgftc5faNltj9vi+v9adZ9m5zGPSqAjRqFHJ85vOJdRkRsvdOWpslMIwAAA==",
      lucid: "data:image/webp;base64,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",
      suu: "data:image/webp;base64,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",
      damien: "data:image/webp;base64,UklGRgAFAABXRUJQVlA4IPQEAADQFACdASpAAEAAPmkqj0WkIqEYDP78QAaEtQBcrOBt/zPzI76IAT0QdXbb88b6QN5k9CXpYv8jaNugHg346feki64b62h8lvYbisBx+eiXoM2O1d4z1fcdKJCYUHW0YrBph0K63pwXofC08qFVoIANhGvyAFHsGViyrr3Y0v3/Mckq878T7FATA+Wn+bwl2YU4VYQlYaGbKFOTjbii1kYDtsu4DUU23eHur+V9SmQAAP7++Y63mLP3BMMd+D93zPAX2K4kwcEZgIl8Xge8Ud1hko7HvDWSXGUKcd3Z8z4AFIIHWvmd5k5WIKLdyHZHSxOGJ5JXOgWlAYgXtr3AK3fHa40usLkVHu0/IJzC6Xl366HNtj22O8lyOZv3X7Kd2qKZ+TzRbmFIr2sYCwSMZg75Ss1NPqayQ2YZNpr2bmDjhnM90xMdOTRlal8n4MNzMFl0zltuzJ25x5NeDe2Pf4HdS+Hklyy2IKSlJnqHcMQf6UvGn/kuQUZdmUSBTZ7G7WIha+usXXXHhPVIs3MUM/+rQbUOE4v/+bynyGb1ZHSNUgN4KSL4PPkD4XOSj/WcuGXPZqYorBD5esX7/r33xtRoNOYnbdHHrlN6nW6FeS97dodViwZm874Lhhw4dsFIsmEkjaL/+JzooSvWVBgiKaLRPHZ5H44St6ERosUbLbqb6Ys4vP+ZrzdD2CpIsNa6zd0/cm9dgzG6yRqc/rEE/xNH7aOpe25DQztEquw35VYqwAnzYqXzbSy8wwYZ3TUEJ6jA/g+8IsCA+VtD9xBsJkMY2sfuiJWsbRvccIIASBVnXZK/+giVttHJZ3XkwfI9lQrosM2E3iAwb5HKaNwtzCtuOYV8J3wC53Wl4jRl3EzetKYStWMsorlscMJ+iEAYLQ1/99r3pcjVd+/v1LqvZdzqRZ80keVh7rAjJ5XnAYeiVsrdjVX3wTk/cdyPPYL5OFBugvCDcRaAkC+syWxMd2tKDCZvN9PqpZwf2gZb5naG4/QAsSzJJr/dpZWKM+fNJ5PBm03/rrfDXlSQouSI/SIjZz87WbvoEKxFMg/2KbgQRcEOV0sbUeUUu02IFiUw6AzM4tjVwobkjdl6FPwSE5tKEakDEAqB3obF4jkyC68Vrg1X0xrOZfxT6D+16OG1VWSeX8Eb6hBgv6W2wVGyjG2kNChj7Wet1x83x+nuSZOThyJAiL/p/3X4EG48VjklBglzpvSe5w3FyAxssAffw3ATe25jx3AkvEtFF6BM25B3HdEPtBm5tAPsixzSds7ObyEuN51DvNglekgXoLjVpQyszhGE0PR7MOSOunJ3iVXaAJrr6mzM35GYYQMZXt0ssLYGx+Shb7c5WqR4mQg/pduRyTLQttoXVliqlogziOA29wUE4VOLExxyl/4sHGqvUdYLF1iWsr3y5DK1uTrUEaJQUrIz3y+TB4crbh0aSXpSIx9wcnebJGNA60QhnHqZde+D1ZgoZna0znXzRY83SovHFvMor3hgEMwy4gKCyYkiy2T6Ri6SGS1DQdbTgXRMEEppY1YO04t+7N5rIcie7rDnDaeE6jlTl98H3FcOulQIoA6KJR2c8kstxj30UvpAQ0mx+oRCH+Hs3Txi5RTrAZZ0fERkGkBURsoSbgUO+6O+OLSpQlGJhvbNnjnf+VyV1tu8a/MXolK9I2FTmkfotNFaXzAAAA==",
      papulatus: "data:image/webp;base64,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",
      vellum: "data:image/webp;base64,UklGRhAFAABXRUJQVlA4IAQFAAAwFACdASpAAEAAPmEmjkWkIiEb/VYAQAYEtABfeYvhLKWEDfTwRNuL5gOh1vIe9DT7XmX9iKB3X3A3MN/Meaml3me+S36o9g0TflapzQ5M1lhpSnoXZp/DzQLgWXF4PkJzX340ifPiYWu9xDUhxrwhmirXfKij62x0qQ6Fee8CTpWdvM+j5Qr2+8wD6rtEJBVd8bkCxHDb3hRBynPu9DjB2Z+gYHPGkJ+kgAD++34G0r2/+q8BPhlDTqG4QYDVGzyAwHKVH+GZh1OZYEq7XLfA752xW6qKrjEsBu5L5zB5zNvptSg6Od66dDOpfif0oPJ73j/rK/8rw30BPC5h5frKRT//UC9lv6QmegoJRvLzxbmesVgeHvFpvCpm2VtskxUw7ClskuzgOfTxzVYZNT8ShyQZDKVUhsl3iglKijCB1uxuGLTr649+XluYSHVNY8zhvQFH5AV44cFueT90mEOhFH8/Hm9JJ+vGdXrQK4x8xvyExBZRRtdllim4j4AYUZsNUFheU0Q/8D/PRlmfh1fi6DpkP6AyU/YCgz6n/vNuOPsAY3FUZBq7xDvlL/aj0ME9IgzI0i+021/HwCerqPd+icq1G8/8ZSbhUgok/yNuq1lT4Ysh97oIz6Yx64sYuJV8GWE21QlPn9u2bqsdmk8eAUPl9+QoguZJ+d7xjrk0HEP5piRRBs+q5WxRCFeDtO8wFPO97RaA02vtD/X6vS3uNQZlJHJx/nBsl9tLgkm1fE32/PZUpsMtkftiCnJUVWSWrQHe76SBjlQtW1pdtm8uknH1uqKt7mw4c/IoZlQbGzNMnXS60KxTM3co5uAxKSDf8llWk757pqJ06QTerM5tStr9OiEe3N8oeiZWD/Oe28Rya/Kr2ke4MH5r5avcejhSZSEg19ZlKqEeABLVjY8yphBJJ97kxU4YX8LME3lGv8O7lh21lvwDNLOizAi92NdmIHRj7YjJ2D+fNCHN2mUG5v7J2m7H9lz/nYpuJ6jYXjDIFpgsP0Qt9Ir8keEDBXboJlxXWdVHNcbIFl4EsuCdJHAP80NWtYUpYhInU8iGNQqWlGrzqWl0nsGZmLt91UiWzM1DI91/5DERUIpTCoWVQsolT7E3Tx4pYK8rWMUPma6EC1Kxx4TjudGrTeGFZJxG/OCxvyoXkciMklJyP130yo3hoavCjiFuWy45MFuVYsww/HZWtCCFORmuWBZ2F+h6i9TzlGwnsnmq2dXJfIR6CY7CHnDowmQ2D4c7wDbdbZ1XdSHG+7bR5dlWwIEd+RVAC6CDN9HcsW2wgcJXfltTFyR1uUnZAMXMTj4LiPVKtcFSXlncIYun4KkhtzBNM4vGY40J8D298g12nqSU/+zDM2gKjpIiO3V5fqmMzcRYgRyRK2/DgqzwYrnd2ASQY32eOdF80vrV2A+eCmG2GE1GeAdo/P84NMVz4t29uMbY4t2wAGuiSw1bjvsFBkAKer4AnekAQQzM2wuL5B/hTC81flfNxXRjlSbDymlqgW0Cr4N+YJMYMszMHx7OZlOPYdO/b+Kp2f1FTNxZ2J2G7qHZKTPu5yezaD5YBkJ/Icp9LOf6ZS06qevknOqpXEYCi+IuAvNRt2zQM/xH3dkbqG2/axVNih07hUOIjJ+P6fyNfFgDJ5xsqOCfqxnTtRPoacf/Ovx/N15o3ZlcWkUmf4M6ZZiIvGxbFi0S32exQZyltdocAAA=",
      magnus: "data:image/webp;base64,UklGRsgFAABXRUJQVlA4ILwFAACwFwCdASpAAEAAPmkmjkWkIiEZ/Z1UQAaEtgBUlqCp3zJ/KfiB+FfRP9oPxHuI2+3e8y/nAekDzZup79ADpU/3OoS/MuJucR9eY3u5EMmVgfOPYA/Pfoc/8PmD+nfYK/WbfbmrNR+SErgOOtcbqkf+HCL0cbwaOKWLMyEVhG5gpBaXaXC0b1DJ2TRJB+x92EM7HKLwKzrUBhRdz82fgGS3r8PJ4cShhDcr+HR4d+TRQt9QR3/j3RA4U33FXNl4MGcncuPsFAAA/v6JcOyGuGHziXSWcs/pEA80PeF/2J3k43CnP92pVK0Iqu1PcOUXvwv4hSofexuyJu5Ozatx64GCfa8+03HOTeXIYp1Yy4eal/yP/ifVZBWma+o4Iby7y/dM//s/uavawNBormYb/O5ifggZ8sKZbdVczBxyEh0prNKEdLLrbJQ0Sd/sa7Q37Jtw/q8wBy1ct7+7a8RWnR1wbHe6NTz2m04PapNEgL7hjumvtmCPtr1S7JVe0rH3Q6HzcuVM914RFGOyrmWsLTVZZ3zc6vVuBceOsf7jdiaBZhj6oBtLOxut/ZxgeX+3bd3aMf8f7aRfn/5N+sudFuQunYv/+v0UlwFlLUPfjyx/VDAyWAYqXTvb9/BkmXXqj6+GBARqDxaDjG/RZTlDT1vBD+KnqF/s/PX/kLb24PWRv9La+6CjZuQDz6LFaNGmzVTeyzYkAZma8hiZzPd3cc2k0lSf+xf42zeWAQxXjl2TiRZvf7f5Rx3++vxa07QXhc6u01OI45/3aX2HzzKJRGIiyzl/X8SBCvRexE1iLRrH4jJaB8j/xjlF7IYxmbuGkwtMo08v5NlXu18beLMeYHsm6bwVix0aphdXxBLiMmUqczdIDR/DLFE4E4sBpYO//GH84cubKxXJwtanhBb9g0q/TzRLAzjI3RzJjsOsfxzGHx/kHHQiN9GOgDJ/U9ZJvd7mjd/JNymTykci86LP7MiOeBX9NDqmXFe0I3/3Ac+Vzs9Q21sAPvTWJI95nYjnPtgsfYu4rONmYdeBTekCwz/vYfgjxTvHwX/T1OG5M5IGO6BHGZ+809yeLEiZ/yT6ShbrcCXsUZO8d7IvwlYALUsErl29uZj5ejvoRI4VmJHRx22bUrxH5Aa9pzdIhWtYnwTynFBlK5j7xBzTslvufzW95tgPff+9ftJYikW0vs5xfSao0SJwsCDEnnkzY79u5WU9kCVDA4oCoWnStd8hI27Rc6ZOUzk2nT1bRGOIWOqGONMKUiOW3LbG88GGxp2sRw9Ikk9g8VDYFQRaDbES8VGx7QDrdA5YDXfuoRb5zv6w6IDZYjPBZUvtmmjValp+I7VxkYxBjnVwILrDWI2WuzN5/+EBLosZT0E1oQoUizKdDa8sw5sd/CLwHjAwC+yV1Emh7gfVdzu2PV03m/xJ5iNaanLzNLGEA5KZeqaRkJ2RWBXJpFHjLQmkeuC3ZDO3hw06MK5SIz/DXPsz92tMPcEP7UbX4bgmewFMUPd0HrXGbFEvE6iX3/zHW/DP/3/mbZiBO6yQNzi1K//FCfLPy15KD/9/LZyAiAoSf8NSrSYvvnNHuO9Ggd5PgzAEbzZVW5EQ1Xaj1LbZWAFe3CTb29CBYoN9lM+zkuh8xb7d61Z1qCpFekAFWW9JZJRiOyR7u514+rvxdkcdpMvIuB7RBJWq/uJOPC2azJbf4CFNQMZy5kvKpVijZMaHoYZKXEZdexPXVpC453vXz9TIORkEKJRXapQAxT7iVtew7JDdK7OunsHhK+VYsAoNYc+a2Ur3KN0MrkwuGbSqAkzKuSSNRKcUZ61piuk4HCFvkJdUiJTpP7iAc/j+F0dNYGd2aErAEuZTiwdO53426qV5dX7wuFzS8h94Qsq11MskNoS+ThFiwa3VCzTJ6AgY4IWDOeYT5+dsBgZ+j/7LbOM88yrtA1OJS238o3atxKTwVoAA",
      pierre: "data:image/webp;base64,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",
      vonbon: "data:image/webp;base64,UklGRvIDAABXRUJQVlA4IOYDAADwEgCdASpAAEAAPm0skUWkIqGY+c5IQAbEswBebABC79R45blKJQ/DtwNx7vFvoAdLxPzWwntzG1mcs/6oMj5aukIhq/97cgaLL0mUXvksc48atzhezsdMo0NEZn3xLBclrJ31XgRIlR6tQakTXVEZKm4ybjOy11mqEnxt+GAlYW7NalrgSX+LEFSQ9vzxyQ6bTUtxfJU3oXMsQNSf0mQAAP773i5zv9G5F5f/5KfP7P6h/4riyuj5QTB34vou85iWPtTZLozcQzR3a14dSgL5tKHBxt54McHV3UuxJWk6vwln4+asYtaQcj0z4qr4l3b4bIZZcAOVj2+n9xlvQxQZ7RWzXQ2wRHTQ8IYZXJ/gZzu7v8wptk/FTFKQTAzXkLz9+9wwxmKQimPwYfsBhMNenC9vjdme2FSm/sRDgJOHXuDBAb8dZ/L9qr/hV7+h2WUDQfOk0vKGTJRLNMM1pyXTbo+X31R8TQ9mn6TW2fXrsf6qH3/LLSb7dlzeyjzFdJ5b8goUlA5DOl5nEyRUPt5zL4BBHfxnm8rANTb3VYpfTvkxQOeuG21SZWYEPMOWD4hz4x1HMhRKas1AMomOBIM3s4w1Fnin899cUDCn3vNyOsbNoFvQ2kPKC2vNDc+BfjYM8E3XLxy8icVSeuzyqaDjMZdRB1mmGxIvG27tWKfRm3P7ZKVpM6OSV/N4q5XQtuy3XvAMdUIGKrjZ3WrhyQonr84PLXrKCxWU72ho6BYZVol6TBLZTBsrf5tVjjO/NzKiLbu7r73IJdsyI6hYA/KfVtf+B13vpQ6cvGTxmUOW6dhKid1OAt598VfiLNyWUUvoneoMsheKFKL8x7nd2fhLeUmcKrI3di054hZ7lZAjLHgaeZoDUDGBrOrvg/qiAFfl7HcxoZ8Ojjl12e0zYd3wK18/6MpN/25y0nTXZmEQ8I0Smvhf+FpMXfeZ2jM81c/NV6svlPMtY5+M6cyxfgWb8Gjadja5A0cOrlt0KlQZ960BhNa7HTuUb/LQg8eMTsRDD8IdYXP+62LMvCsrls6eSsVTE2XxkVz70qJUtFI4vAyBIRQc4pFpiSY48lK90iM7XjGBmpu9/mg7fTqkc2n5x0+cLz5UjUQ/ZYPjn4E+hB4Nr2EydTb6wc368EK6KNTZ41aBgUbd4umdJ/F2p8fU/EoO+cM/uwTXnm55hznBujSz9PJjnlyb+qo3VpxWUbliGZnPsDHrVW7kp3mJF5KC41woOmYYRHrlfOYGkl6Vo07dsFdU2lbXVvmhdu1y/Wx59lTvVOVTTZ4kE9DHe4OFCFBQppB0nWyHJohGTs0PVLi8AAAAAA==",
      crimsonqueen: "data:image/webp;base64,UklGRuQEAABXRUJQVlA4INgEAABQFACdASpAAEAAPmUojUWkIqEZ/Z9UQAZEtABfBMbrrylzS8LMAPFXpS223O8ei3eUd5pn1/PX8AldUjVo+ilxRaSmaL5D/qb2CP1o62i2rNAbX9+5pGXXp0Gzf4OLmZmx0uOuusHXoCacxxYnO4j0m2hB/llHLj/USFPpQNo/KrNGheeoifwlDaYO9Y996H5whTVFmJh6iWUGGy3k8nTwjjpmLaMOeVFIqXAA/vvpl/Au+zLwUgN/9CT/8tD/5BnzyOrururrryM4KjHv9+6cQPCFVBJaysFBJOwEVeA5v1WuKj/topfp87pqpnzdE0KI44zoeAzxXmBTDYCTsi1c11VjXyV5Q5u4A2Rmm+mj56Opml0sXVpl8Gp5kC9UulpcXPS958qRhfrTUYd3M0K0rZ9CHL/afS2dK7AM1pP/a7cSxsmQfL//HXVXGuGKToxmBM07yM+5I9pXMwMoZvdoZWHz1ZFIcD2GWDpb344CTrp5XY9tPg05dkpC4muGOOtSkcEpQdRf3OL/Rq79nyz+UtiXSobB5cym6xEdX6FKrK2XkXZbxiILCGVSArP55CXK42g8XgAKX+vfA4ncCP+UziMZIggSTKYcrQHRukwreJ+NYEd9z1Se7+PT3hF3G3s3bfnY0huMw0x/p9fn/fk9tlZxz818GK9h4mvIS+eU+ePlya376baejfOaVvk34C4b+Xdw0Usag46H+8TzXS58iSHzCEoix3PlfhD73N+DAU/gDp8hTr/tor8Wq6vaVweinkpC2UjK0C977keSSeTJWfZp0OPTHGzcXROeTSJxxl1JeeymG+BaXNuVC8nowU4wnoPn6i6CGU11Y3GT10t3yY0bDfJk/MdqZihsyKCjPHsWO7RKDcytprl8sbaY6WbBeaDd8tZbVCwZ+MQ2MAX8r9ei5Xrar+pkX3tMzvplDx7PA45HF//mQhk5p6yN+H7ilcm38kNjJoVWrUGw5M4MK+jMLGteJvtIAFhvOM28AczB7i8789YylYgen1H2Jgat8wqn+Hqt+yL84cpqhRZlO0dJ+auxKBFrxJ3Z8PFVBPQqijdT9jf6DNWJJqD0zleBaGEADFGfzfb1Fs442w8qJfZ2SbClqWODYjA8hr6SJjQM8bcT0kxBJ4Rty9b3mqnlJM5Tv0eyk+3IExGNBvSNFp+U+LCRZXTYU3xJhU2lxkhoq+q6UX5Zz/dTEeIEFDbHu+SDzppXgW2Cfcp30wSfc/J1wHRzrRoktMUwo5i0fj0qvedft4DGAc2y4dJsRTcLHRs0S5EkhkS3QQuU9neGkgAgJz7R0HlBeWHdZAIVYM+nb2e79gfZe1unv9q7CW/oBW0EyfUB1VoLCPxZJG3LwHs6N3ULDtQFVmTp+Zbh7uNpYG2pgcH9By0K6mCqLLbl31DzuAwS0Pi44mOA50qafZ9pNTSa+vHfUyGFLtdMnUUsAIarGTMs1wlj8+Yr96NmsXxfS6Eq9jzQcvkkJPr3t/+FKr7ZDHsjQk/ndv5Xj84WcgU3YwcURoDs3TlF6bdhwhpEQG22KXff4oQOamPwgv7X38rFRfuHxXy9aD+lwH2I3SvsuOyiEZAeRlv/grasXzciw3rFqNs6TRtRQ/+xf6k7ZSETDm47mlRUBknw93ZUDqTsAAAA",
      zakum: "data:image/webp;base64,UklGRm4FAABXRUJQVlA4IGIFAAAQFwCdASpAAEAAPmUoj0WkIqEZ/M6oQAZEoAo//Vzi/Kcs6HL72Oltx+ed9IHnAdSf6AHSt2cq0x0z/X8GWIu4yOhND9I/SgzSvIx9c+wUxetZdEcvMaVOJ8Ky/PdX9Bps6WuzcNrZWXkrxTRSIfDQRLCxKX+tcCkLVxp1LfjbUUNM1Gp4EtbLOBZTlrWrcINCzkQB1yvjwiIUv4OsTJRXVB/P3jtQEqgBCJiMx2/p1gAwagDiVVfHagHM1snj/qgAAP7+tpktgmTLEH9+9BqhexBJCGLH48Z/4LRkVXbn/6rT/0B3/SYGT9OvVZwJ67O/JB7pP40dNOn1moE1E/FlDjDVOOJNj+Ql551K5WElKtkBRKlg8oLfgvh9iP6yavN3L1Qyk6xM7pY8vChepWUQiSCWg+HwZ6dgn3PX9viWu3U/E6Q20UPliTom+lfYU3dkY1Q/JD0J+NHbtI7/Wesc5YPgGjj6f8S+iQdPTH4QwkEdECaH1EPzSOeRkKaWY4Zryy3lvKqDr2dFS9ksz/uaurCW63eP+Z/PCx3b8yixVBjj+NtZmVtj9uWS2DOrshKJyGAsrERZ3YZBuZ8Hm84ZFyZMJS/DyUrNoqbdGX+i3hz4kaZXmrUrygHnLOBiwckxWcLSZFzvZu7i+7OrCbHBpJMj13E8CS8BUlRG5nL4PU93SzHGsdcfCKDdpwerXb3xV+BHHQDzpYtaqhI46NF5Q5f56jyBs5De9uY66c2tIg6Y99k4pRksgmYmL4gR7iO18m0u6zWHVwzgZwb6UZdhgN7IUshQNauLTVW4YhoAz5ON8AaHYn6UM70XVC+nKsk91A3kEQxMqqk57H81r7wTg4479nGbPhS1PgA5WW65jVqqgzoR2aUNboNVQZKO+NZh4YNayXnACEEfq/wkUKHj9iSJyvvnTZIRh/E/zC0FHUSqGugBXi5/P8xEDqK2V/qOGmNZ924l5FvoNmu8Lh3xjdIEqz941yfDYSWgYsTEE08OArmSltpC2TbIqP5xvlE+3qd2ZE67VUoCcQEg0GzP3hIhLmZnqS8LfbCD+8NvCBopXI1k21fIa4PvxQT94oNTZDiX/4NvC0wClUdp7kSlq4k1SU8BbSsqLajyVST/hZCLVlbM65O1bBcYjJb8t5v23xwxOOqaMS/IDNoSsIGAfommENgyI1rth7jmtzpoOzOrFJPUR5A5xcS4RVsL/HfzW0cSkSF3NADFE2QvswhVMEspJny/xIWlSjlU7w+a9CQsIuFmog8m7LY5Ontd+V5BtV9vOGNpJvPh+CvkxKfSIHzSHxije+laxZnLD9woSCKoRxik0YpZ/cVOSGAeToOyKAaGhWqPTJBCX0prFugwf7zC56iEl4n3scbpIVo2g5BEbeYeT0aQr/NOtEBxoqbdzp/y2Yj+89iKcxx6/Vr4ndn2p9eYgDxQk01Ah1kFqcEWWUKb0ehv/T9hYpO6/VioeGMsOienjkkgsyBWJ6U8M6xnjNTbGjMaa2lH4gYfuAQGkiYHyqMaNP4aVd9zO56unU83Ab9LkFgbTmR4dsblLpnw491HsbbskhjLr5QT/63MpPKMQ9o+x+CFmE6B3hrAIm0TLs5eyPUAuGQhXyf//ZVXnECQKd9gAJBtsGAH7zP0NN+8s/eCi7jodNinyHNgi/zFXYazCMEcSj9KMWopAoVB09d9BbsEvrsY6Yj8N4RGeO6Y7Dod8xdWE7344nmVPJHBvDSrlTPPsid7JoNrU8jb5jlxp2gNGwBuz6amrg3X72mGz7qkHyxxI/MAiMUtPalyKrmCImKwIOzLM30tzravzfQk9m86Kvj2sbBEQAAA",
      blackMage: "data:image/webp;base64,UklGRuQCAABXRUJQVlA4INgCAACwDwCdASpAAEAAPm0skUWkIqGXCk8YQAbEs4Blnv1XqSzVjv77vfsk+VtpjGT2y++yVJ1ibHkVkjYTyfUw93Lx0XoN5DMlJykB5pgJy0ynUd/zSnHs6ifUmZ58ObiADKcEo46jbfV8i36/wer/3xLb00DJIM+M8Ymb1NvuEQfWVg5WTeriAABV3y9+NS2r/VWG5q5VUG/FJ8skHpvE+7HK5PUeOTgxthu02Y3rvJ0hgV6X64gLlDNa2LeQi72xwb7ujohkcocZwVh/+bMC0mFat0ArI54aQhZ57XA1r3zLTpGebgG8yniFPM+be3i+UIaMWDlfxDbSe/MzyNZUzKJ3/FXwMDoavrGE2svLOlugFB4VjgHuNB5lqYNKVzKELWoVWZMLe315SrRZ0Ct4sf6osmRs8LoTJFO1N3AHiYUrbX35slVxHaMSXw0q9HCpca8OlKZtn9rJxC+cV3OcQKvLbrgE+fBS5qT65rFBaMLZR0lUTyciAJkQR1hS11VtllU9yFIhqX0iEbaM3ajqwxzTsy0ZFStFMZxeCLxl0QjrBJpdZaVhudsM24Q3x6f/KvmRmEb3dl/HgleXpunp4sXTO/FTo6X4nMY7M0Dus1tQ7+H0gvCtBYjqYl8W2pvO404b+RzLDE1DXuAaX0OlH6xzEoc7XgPjA51K4FMBS77gYlyW36UY4z/I2jpHnsVIvNtWxyuSrr01AVQHTksnN9N5P72rpl4WlnMKcFHpv9QXtqX/QkTp+vHqKUfHjA17NmYXMlxdoDTsJodQyBS7iB3bQ8OW1ki+6SeSx5MDOea35P62AaeMi59/OQUkZW5Yvvu5wjsKmPAe3tyW0gbza5i90/kbSjapvouBqnCFPEa0+tvGWM9z8zsucl9ZfuRLT9fQ5r1k+VDs2tMP07jiqiuO/8VUFgppQu7c9smHrVdWAktg/OXgRnm+iotikoaMsKS19S2gHAAAAA=="
    };

    function diffOf(boss, key) {
      for (let i = 0; i < boss.diffs.length; i++) {
        if (boss.diffs[i][0] === key) return boss.diffs[i];
      }
      return boss.diffs[0];
    }

    /* 가장 싼(가장 낮은) 난이도 */
    function lowestDiff(boss) {
      let best = boss.diffs[0];
      boss.diffs.forEach(function (d) { if (d[2] < best[2]) best = d; });
      return best;
    }

    function uid() {
      return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    /* ---- 보스돌이 프리셋 (캐릭터당 주간 12개) ---- */
    const SET_GEOMB = {
      verusHilla: ["hard", 1], dunkel: ["hard", 1], will: ["hard", 1], slime: ["chaos", 1],
      dusk: ["chaos", 1], lucid: ["hard", 1], suu: ["hard", 1], damien: ["hard", 1],
      papulatus: ["chaos", 1], vellum: ["chaos", 1], magnus: ["hard", 1], pierre: ["chaos", 1]
    };

    /* 진 힐라 ~ 데미안 상위 8개 (1인) */
    const SET_TOP8 = {
      verusHilla: ["hard", 1], dunkel: ["hard", 1], will: ["hard", 1], slime: ["chaos", 1],
      dusk: ["chaos", 1], lucid: ["hard", 1], suu: ["hard", 1], damien: ["hard", 1]
    };

    function mergeSet(base, extra) {
      const out = {};
      Object.keys(base).forEach(function (k) { out[k] = base[k].slice(); });
      Object.keys(extra).forEach(function (k) { out[k] = extra[k].slice(); });
      return out;
    }

    /* 이카돌이: 이지 카링부터 비싼 순 12개 (전부 1인) */
    const SET_IKA = mergeSet(SET_TOP8, {
      kaling: ["easy", 1], seren: ["hard", 1], adversary: ["easy", 1], kalos: ["easy", 1]
    });

    /* 익흉 2인: 노멀 찬란한 흉성 · 익스트림 스우를 2인으로 + 비싼 10개 (1인) — 합 29억 8,990만 */
    const SET_IKH = {
      hyungseong: ["normal", 2],   /* 576,000,000 / 2 = 288,000,000 */
      suu: ["extreme", 2],         /* 545,000,000 / 2 = 272,500,000 */
      bellona: ["easy", 1],        /* 396,000,000 */
      kaling: ["easy", 1],         /* 320,000,000 */
      adversary: ["normal", 1],    /* 532,000,000 */
      kalos: ["normal", 1],        /* 479,000,000 */
      seren: ["hard", 1],          /* 302,000,000 */
      verusHilla: ["hard", 1],     /* 100,000,000 */
      dunkel: ["hard", 1],         /*  89,600,000 */
      will: ["hard", 1],           /*  73,200,000 */
      slime: ["chaos", 1],         /*  71,300,000 */
      dusk: ["chaos", 1]           /*  66,300,000 */
    };

    /* 하세돌이: 하드 세렌부터 비싼 순 12개 (전부 1인) — 합 13억 6,295만 */
    const SET_HASE = {
      seren: ["hard", 1],          /* 302,000,000 */
      adversary: ["easy", 1],      /* 261,000,000 */
      kalos: ["easy", 1],          /* 238,000,000 */
      verusHilla: ["hard", 1],     /* 100,000,000 */
      dunkel: ["hard", 1],         /*  89,600,000 */
      will: ["hard", 1],           /*  73,200,000 */
      slime: ["chaos", 1],         /*  71,300,000 */
      dusk: ["chaos", 1],          /*  66,300,000 */
      lucid: ["hard", 1],          /*  59,700,000 */
      suu: ["hard", 1],            /*  48,900,000 */
      damien: ["hard", 1],         /*  46,400,000 */
      papulatus: ["chaos", 1]      /*   6,550,000 */
    };

    const PRESETS = [
      { name: "검밑솔", mode: "replace", set: SET_GEOMB, hint: "하드 진힐라 포함 12개 · 전부 1인" },
      { name: "하세돌이", mode: "replace", set: SET_HASE, hint: "하드 세렌 포함 12개 · 전부 1인" },
      { name: "이카돌이", mode: "replace", set: SET_IKA, hint: "이지 카링부터 비싼 순 12개 · 전부 1인" },
      { name: "익흉 2인", mode: "replace", set: SET_IKH, hint: "노멀 흉성·익스트림 스우 2인 + 비싼 10개 · 29억 8,990만" }
    ];

    function presetMeta(preset) {
      let cnt = 0, val = 0;
      Object.keys(preset.set).forEach(function (bk) {
        const boss = BOSS_MAP[bk];
        if (!boss) return;
        const d = diffOf(boss, preset.set[bk][0]);
        const p = Math.min(Math.max(preset.set[bk][1] || 1, 1), boss.max);
        cnt += 1;
        val += Math.floor(d[2] / p);
      });
      return { cnt: cnt, val: val };
    }

    /* ---- 캐릭터 얼굴(character_image) — ocid별로 캐시해서 다시 열어도 바로 보인다 ---- */
    const IMG_STORE = STORAGE_PREFIX + "char_img";
    const IMG_GAP_MS = 260;
    let imgCache = (function () {
      try { return JSON.parse(localStorage.getItem(IMG_STORE)) || {}; } catch (e) { return {}; }
    })();

    function saveImgCache() {
      try { localStorage.setItem(IMG_STORE, JSON.stringify(imgCache)); } catch (e) {}
    }

    function imgOf(ch) {
      if (!ch) return "";
      if (ch.img) return String(ch.img);
      if (ch.ocid && imgCache[ch.ocid]) return String(imgCache[ch.ocid]);
      return "";
    }

    function imgOfOcid(ocid) {
      return (ocid && imgCache[ocid]) ? String(imgCache[ocid]) : "";
    }

    function initialOf(name) {
      const t = String(name || "").trim();
      return t ? t.slice(0, 1) : "?";
    }

    /* 32px 둥근 배지 — 이미지가 없거나 못 불러오면 이름 첫 글자로 대신한다 */
    function makeAvatar(url, name, cls) {
      const box = el("span", "char-av" + (cls ? " " + cls : ""));
      box.title = name || "";
      if (url) {
        const img = document.createElement("img");
        img.alt = "";
        img.decoding = "async";
        img.loading = "lazy";
        img.addEventListener("error", function () {
          img.remove();
          box.textContent = initialOf(name);
        });
        img.src = url;
        box.appendChild(img);
      } else {
        box.textContent = initialOf(name);
      }
      return box;
    }

    /* ocid가 있는 캐릭터의 얼굴을 /character/basic에서 받아 캐시 (한 번 받으면 다시 안 부름) */
    async function fetchCharImages(list) {
      const key = getApiKey();
      if (!key || !list || !list.length) return 0;
      let got = 0, req = 0;
      for (let i = 0; i < list.length; i++) {
        const ch = list[i];
        if (!ch || !ch.ocid || ch.img) continue;
        if (req > 0) await sleep(IMG_GAP_MS);
        req += 1;
        let data = null;
        try {
          data = await nexonGet("/character/basic?ocid=" + encodeURIComponent(ch.ocid), key);
        } catch (e) {
          if (e && e.status === 429) {
            await sleep(1600);
            try { data = await nexonGet("/character/basic?ocid=" + encodeURIComponent(ch.ocid), key); }
            catch (e2) { data = null; }
          }
        }
        const url = data ? String(data.character_image || "") : "";
        if (!url) continue;
        ch.img = url;
        imgCache[ch.ocid] = url;
        got += 1;
      }
      if (got) {
        saveImgCache();
        saveChars("normal");
        saveChars("challengers");
      }
      return got;
    }

    /* ---- 상태 ---- */
    function newMonthly() {
      return { on: false, d: "hard", p: 1, cleared: false, decided: "", pending: null };
    }

    function makeChar(name, set) {
      const ch = { id: uid(), name: name, bosses: {}, monthly: newMonthly() };
      if (set) {
        Object.keys(set).forEach(function (bk) {
          ch.bosses[bk] = { d: set[bk][0], p: set[bk][1], on: true, cleared: false };
        });
      }
      return ch;
    }

    function bossValueOf(bk, cfg) {
      const boss = BOSS_MAP[bk];
      if (!boss || !cfg) return 0;
      const d = diffOf(boss, cfg.d);
      const p = Math.min(Math.max(Number(cfg.p) || 1, 1), boss.max);
      return Math.floor(d[2] / p);
    }

    function onBossKeys(ch) {
      return Object.keys(ch.bosses || {}).filter(function (bk) {
        return ch.bosses[bk] && ch.bosses[bk].on !== false;
      });
    }

    /* 예전에 저장된 값 중 캐릭터당 12개를 넘는 것은 비싼 순으로 12개만 남김 */
    function capCharBosses(ch) {
      const keys = onBossKeys(ch);
      if (keys.length <= CHAR_WEEKLY_LIMIT) return false;
      keys.sort(function (a, b) {
        return bossValueOf(b, ch.bosses[b]) - bossValueOf(a, ch.bosses[a]);
      });
      keys.slice(CHAR_WEEKLY_LIMIT).forEach(function (bk) { ch.bosses[bk].on = false; });
      return true;
    }

    function normalizeChar(raw) {
      const ch = {
        id: raw && raw.id ? String(raw.id) : uid(),
        name: raw && raw.name ? String(raw.name) : "캐릭터",
        bosses: {},
        monthly: newMonthly()
      };
      /* 넥슨 API 연동으로 넣은 캐릭터는 ocid·월드를 같이 저장 */
      if (raw && raw.ocid) ch.ocid = String(raw.ocid);
      if (raw && raw.world) ch.world = String(raw.world);
      if (raw && raw.img) ch.img = String(raw.img);
      else if (raw && raw.ocid && imgCache[raw && raw.ocid]) ch.img = String(imgCache[raw.ocid]);
      const src = (raw && raw.bosses) || {};
      Object.keys(src).forEach(function (bk) {
        const c = src[bk];
        if (!c || !BOSS_MAP[bk]) return;
        ch.bosses[bk] = {
          d: c.d || diffOf(BOSS_MAP[bk], null)[0],
          p: Number(c.p) || 1,
          on: c.on !== false,
          cleared: c.cleared === true
        };
      });
      if (raw && raw.monthly) {
        const m = raw.monthly;
        const pd = m.pending && m.pending.d === "extreme" ? "extreme" : "hard";
        ch.monthly = {
          on: m.on === true,
          d: m.d === "extreme" ? "extreme" : "hard",
          p: Math.min(Math.max(Number(m.p) || 1, 1), BLACK_MAGE.max),
          cleared: m.cleared === true,
          decided: m.decided === "skip" ? "skip" : (m.decided === "add" ? "add" : ""),
          pending: m.pending && typeof m.pending === "object"
            ? { d: pd, at: String(m.pending.at || "") }
            : null
        };
      }
      return ch;
    }

    function loadChars(server) {
      try {
        const raw = JSON.parse(localStorage.getItem(CRY_PREFIX + server));
        if (Array.isArray(raw) && raw.length) {
          const chars = raw.slice(0, MAX_CHARS).map(normalizeChar);
          let capped = false;
          chars.forEach(function (ch) { if (capCharBosses(ch)) capped = true; });
          if (capped) {
            try { localStorage.setItem(CRY_PREFIX + server, JSON.stringify(chars)); } catch (e) {}
          }
          return chars;
        }
      } catch (e) {}
      if (server === "normal") return [makeChar("본캐", SET_IKA)];
      return [makeChar("본캐")];
    }

    const crystal = {
      tab: localStorage.getItem(CRY_PREFIX + "tab") === "challengers" ? "challengers" : "normal",
      /* undefined = 아직 고른 적 없음(첫 캐릭터 자동), null = 전부 접힘 */
      active: { normal: undefined, challengers: undefined },
      chars: { normal: loadChars("normal"), challengers: loadChars("challengers") },
      capOpen: false   /* 90개 초과 — '제외된 N개 보기' 펼침 상태 */
    };

    function saveChars(server) {
      localStorage.setItem(CRY_PREFIX + server, JSON.stringify(crystal.chars[server]));
      markSaved();
    }

    function findChar(id) {
      const chars = crystal.chars[crystal.tab] || [];
      for (let i = 0; i < chars.length; i++) if (chars[i].id === id) return chars[i];
      return null;
    }

    /* ---- 월간 검은 마법사 ---- */
    function bmDiff(key) {
      const list = BLACK_MAGE.diffs;
      for (let i = 0; i < list.length; i++) if (list[i][0] === key) return list[i];
      return list[0];
    }

    function monthlyValue(m) {
      if (!m) return 0;
      const d = bmDiff(m.d);
      const p = Math.min(Math.max(Number(m.p) || 1, 1), BLACK_MAGE.max);
      return Math.floor(d[2] / p);
    }

    function monthlyShare(ch) {
      if (!ch || !ch.monthly || ch.monthly.on !== true) return 0;
      return monthlyValue(ch.monthly);
    }

    function fmtCompact(n) {
      n = Math.round(n);
      if (n >= 100000000) {
        const e = n / 100000000;
        let s = e >= 100 ? Math.round(e).toLocaleString("ko-KR") : e.toFixed(2);
        s = s.replace(/0+$/, "").replace(/\.$/, "");
        return s + "억";
      }
      if (n >= 10000) return Math.round(n / 10000).toLocaleString("ko-KR") + "만";
      return n.toLocaleString("ko-KR");
    }

    function fmtEokMan(n) {
      n = Math.round(n);
      if (n <= 0) return "0";
      const eok = Math.floor(n / 100000000);
      const man = Math.floor((n % 100000000) / 10000);
      const rest = n % 10000;
      const parts = [];
      if (eok > 0) parts.push(eok.toLocaleString("ko-KR") + "억");
      if (man > 0) parts.push(man.toLocaleString("ko-KR") + "만");
      if (!parts.length && rest > 0) parts.push(rest.toLocaleString("ko-KR"));
      return parts.join(" ");
    }

    function el(tag, cls, text) {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text !== undefined && text !== null) e.textContent = text;
      return e;
    }

    /* ---- 계산 ---- */
    function monthlyParty(m) {
      return Math.min(Math.max(Number(m && m.p) || 1, 1), BLACK_MAGE.max);
    }

    /* 서버 하나의 결정석 전체 목록: 주간 보스 + 체크된 검은 마법사 */
    function collect(server) {
      const chars = crystal.chars[server] || [];
      const all = [];
      chars.forEach(function (ch) {
        Object.keys(ch.bosses || {}).forEach(function (bk) {
          const cfg = ch.bosses[bk];
          if (!cfg || cfg.on === false) return;
          const boss = BOSS_MAP[bk];
          if (!boss) return;
          const d = diffOf(boss, cfg.d);
          const party = Math.min(Math.max(Number(cfg.p) || 1, 1), boss.max);
          all.push({
            chId: ch.id,
            bk: bk,
            kind: "weekly",
            diffKey: d[0],
            party: party,
            value: Math.floor(d[2] / party)
          });
        });
        /* 월간 검은 마법사도 결정석 1개로 90개 한도에 포함 */
        if (ch.monthly && ch.monthly.on === true) {
          const val = monthlyValue(ch.monthly);
          if (val > 0) {
            all.push({
              chId: ch.id,
              bk: "blackMage",
              kind: "bm",
              diffKey: ch.monthly.d,
              party: monthlyParty(ch.monthly),
              value: val
            });
          }
        }
      });
      return all;
    }

    /* 90개 한도 반영: 주간 + 검마를 한 풀에 넣고 비싼 순으로 90개만 인정 */
    function limitStats(server) {
      const all = collect(server);
      const ranked = all.slice().sort(function (a, b) { return b.value - a.value; });
      ranked.forEach(function (c, i) { c.counted = i < WEEKLY_LIMIT; });
      const counted = ranked.filter(function (c) { return c.counted; });
      const over = ranked.filter(function (c) { return !c.counted; });
      const bm = all.filter(function (c) { return c.kind === "bm"; });
      const sum = function (list) {
        return list.reduce(function (s, c) { return s + c.value; }, 0);
      };
      return {
        all: all, ranked: ranked, counted: counted, over: over,
        total: sum(counted), overValue: sum(over), overCount: over.length,
        count: all.length,
        weeklyCount: all.length - bm.length,
        bmCount: bm.length,
        bmTotal: sum(bm),
        bmCountedCount: bm.filter(function (c) { return c.counted; }).length,
        /* 90개 한도 안에 실제로 들어간 검마 금액만 따로 */
        bmCountedTotal: sum(bm.filter(function (c) { return c.counted; }))
      };
    }

    /* ---- 렌더 ---- */
    /* 켜기 전에 캐릭터당 12개 한도를 확인 */
    function tryTurnOnBoss(ch, bk) {
      const boss = BOSS_MAP[bk];
      if (!boss) return false;
      const cfg = ch.bosses[bk];
      if (cfg && cfg.on !== false) return true;
      if (onBossKeys(ch).length >= CHAR_WEEKLY_LIMIT) {
        showToast(CHAR_CAP_MSG, false);
        return false;
      }
      if (!cfg) ch.bosses[bk] = { d: boss.diffs[0][0], p: 1, on: true, cleared: false };
      else cfg.on = true;
      return true;
    }

    function makeBossIcon(key, name) {
      const wrap = el("span", "boss-ico");
      const img = document.createElement("img");
      img.alt = "";
      img.decoding = "async";
      if (BOSS_ICONS[key]) {
        img.src = BOSS_ICONS[key];
        img.addEventListener("error", function () { wrap.classList.add("fallback"); });
      } else {
        wrap.classList.add("fallback");
      }
      const fb = el("span", "ico-fb", String(name || "?").replace(/\s/g, "").charAt(0) || "★");
      wrap.appendChild(img);
      wrap.appendChild(fb);
      return wrap;
    }

    function buildBossRow(ch, boss) {
      const cfg = ch.bosses[boss.k];
      const on = !!(cfg && cfg.on !== false);
      const curD = cfg ? diffOf(boss, cfg.d)[0] : boss.diffs[0][0];
      const curP = Math.min(Math.max(Number(cfg && cfg.p) || 1, 1), boss.max);

      const row = el("div", "boss-row" + (on ? " on" : ""));
      row.dataset.char = ch.id;
      row.dataset.boss = boss.k;

      const toggle = el("button", "boss-toggle", "✓");
      toggle.type = "button";
      toggle.setAttribute("aria-label", boss.name + " 선택");
      toggle.addEventListener("click", function () {
        const cfg = ch.bosses[boss.k];
        if (cfg && cfg.on !== false) {
          cfg.on = false;
        } else if (!tryTurnOnBoss(ch, boss.k)) {
          return;
        }
        saveChars(crystal.tab);
        refreshCrystal();
      });

      const nameEl = el("div", "boss-name", boss.name);
      nameEl.title = boss.name + " (최대 " + boss.max + "인)";

      const iconEl = makeBossIcon(boss.k, boss.name);

      const dSel = document.createElement("select");
      dSel.setAttribute("aria-label", boss.name + " 난이도");
      boss.diffs.slice().reverse().forEach(function (d) {
        const o = document.createElement("option");
        o.value = d[0];
        o.textContent = d[1];
        if (d[0] === curD) o.selected = true;
        dSel.appendChild(o);
      });
      dSel.addEventListener("change", function () {
        if (!ch.bosses[boss.k]) ch.bosses[boss.k] = { d: dSel.value, p: 1, on: false };
        ch.bosses[boss.k].d = dSel.value;
        if (ch.bosses[boss.k].on === false && !tryTurnOnBoss(ch, boss.k)) {
          renderCrystal();
          return;
        }
        ch.bosses[boss.k].on = true;
        saveChars(crystal.tab);
        renderCrystal();
      });

      const pSel = document.createElement("select");
      pSel.setAttribute("aria-label", boss.name + " 파티 인원");
      for (let p = 1; p <= boss.max; p++) {
        const o = document.createElement("option");
        o.value = String(p);
        o.textContent = p + "인";
        if (p === curP) o.selected = true;
        pSel.appendChild(o);
      }
      pSel.addEventListener("change", function () {
        if (!ch.bosses[boss.k]) ch.bosses[boss.k] = { d: boss.diffs[0][0], p: 1, on: false };
        ch.bosses[boss.k].p = Number(pSel.value) || 1;
        if (ch.bosses[boss.k].on === false && !tryTurnOnBoss(ch, boss.k)) {
          renderCrystal();
          return;
        }
        ch.bosses[boss.k].on = true;
        saveChars(crystal.tab);
        renderCrystal();
      });

      const val = el("div", "boss-val", "");
      const tag = el("span", "cap-tag", "한도초과");
      tag.style.display = "none";

      const clearBtn = el("button", "clear-pill", "완료");
      clearBtn.type = "button";
      clearBtn.dataset.role = "clear";
      clearBtn.title = "이번 주 " + boss.name + " 클리어(처치 완료) 표시";
      clearBtn.setAttribute("aria-pressed", "false");
      clearBtn.addEventListener("click", function () {
        const cur = ch.bosses[boss.k];
        if (!cur) {
          if (!tryTurnOnBoss(ch, boss.k)) return;
        }
        ch.bosses[boss.k].cleared = !(ch.bosses[boss.k].cleared === true);
        saveChars(crystal.tab);
        refreshCrystal();
      });

      row.appendChild(toggle);
      row.appendChild(iconEl);
      row.appendChild(nameEl);
      row.appendChild(dSel);
      row.appendChild(pSel);
      row.appendChild(val);
      row.appendChild(tag);
      row.appendChild(clearBtn);
      return row;
    }

    function buildCharCard(ch, idx) {
      const open = crystal.active[crystal.tab] === ch.id;
      const card = el("div", "card char-card");
      card.dataset.id = ch.id;

      const head = el("div", "char-head");

      const chev = el("button", "char-expand" + (open ? " open" : ""), open ? "접기 ▴" : "펼치기 ▾");
      chev.type = "button";
      chev.setAttribute("aria-label", open ? "보스 목록 접기" : "보스 목록 펼치기");
      chev.setAttribute("aria-expanded", open ? "true" : "false");
      chev.title = open ? "보스 목록 접기" : "보스 목록 펼치기";

      const nameIn = document.createElement("input");
      nameIn.type = "text";
      nameIn.className = "char-name";
      nameIn.value = ch.name;
      nameIn.placeholder = "캐릭터 이름";
      nameIn.setAttribute("aria-label", "캐릭터 이름");
      nameIn.addEventListener("input", function () {
        ch.name = nameIn.value;
        saveChars(crystal.tab);
        refreshCrystal();
      });

      const badge = el("span", "char-count", "0 / " + CHAR_WEEKLY_LIMIT + "개");
      badge.dataset.role = "badge";
      badge.title = "캐릭터당 주간 보스 " + CHAR_WEEKLY_LIMIT + "개";

      const dup = el("button", "icon-btn", "복제");
      dup.type = "button";
      dup.title = "이 캐릭터 설정 그대로 복사";
      dup.addEventListener("click", function () {
        const chars = crystal.chars[crystal.tab];
        if (chars.length >= MAX_CHARS) {
          showToast("캐릭터는 최대 10개까지예요", false);
          return;
        }
        const copy = {
          id: uid(),
          name: (ch.name || "캐릭터") + " 복사",
          bosses: JSON.parse(JSON.stringify(ch.bosses)),
          monthly: JSON.parse(JSON.stringify(ch.monthly || newMonthly()))
        };
        /* 복사본은 이번 주 클리어 표시를 비우고 검마 감지·선택 기록도 따라가지 않게 함 */
        Object.keys(copy.bosses).forEach(function (bk) { copy.bosses[bk].cleared = false; });
        if (copy.monthly) {
          copy.monthly.cleared = false;
          copy.monthly.pending = null;
          copy.monthly.decided = "";
        }
        const at = chars.findIndex(function (c) { return c.id === ch.id; });
        chars.splice(at + 1, 0, copy);
        crystal.active[crystal.tab] = copy.id;
        saveChars(crystal.tab);
        renderCrystal();
        showToast("캐릭터를 복제했어요", false);
      });

      const del = el("button", "icon-btn danger", "✕");
      del.type = "button";
      del.title = "캐릭터 삭제";
      del.addEventListener("click", function () {
        const chars = crystal.chars[crystal.tab];
        if (chars.length <= 1) {
          showToast("캐릭터는 최소 1개는 남겨야 해요", false);
          return;
        }
        const i = chars.findIndex(function (c) { return c.id === ch.id; });
        if (i >= 0) chars.splice(i, 1);
        if (crystal.active[crystal.tab] === ch.id) crystal.active[crystal.tab] = undefined;
        saveChars(crystal.tab);
        renderCrystal();
      });

      const stat = el("div", "char-stat");
      const sumEl = el("b", "", "-");
      sumEl.dataset.role = "sum";
      const cntEl = el("span", "", "-");
      cntEl.dataset.role = "cnt";
      const exactEl = el("span", "exact", "");
      exactEl.dataset.role = "exact";
      const bmEl = el("span", "stat-bm off", "");
      bmEl.dataset.role = "bm";
      const clearEl = el("span", "stat-clear off", "");
      clearEl.dataset.role = "clearstat";
      clearEl.title = "이번 주 클리어한 보스 수 / 계획한 보스 수";
      stat.appendChild(sumEl);
      stat.appendChild(cntEl);
      stat.appendChild(exactEl);
      stat.appendChild(bmEl);
      stat.appendChild(clearEl);

      function flip() {
        crystal.active[crystal.tab] = (crystal.active[crystal.tab] === ch.id) ? null : ch.id;
        renderCrystal();
      }
      chev.addEventListener("click", flip);
      stat.addEventListener("click", flip);
      /* 머리 영역 아무 데나 눌러도 펼치기/접기 (입력줄·버튼은 제외) */
      head.addEventListener("click", function (e) {
        const t = e.target;
        if (!t) return;
        if (t.closest && t.closest("button, input, select, label, a")) return;
        flip();
      });

      head.appendChild(chev);
      head.appendChild(makeAvatar(imgOf(ch), ch.name, ""));
      head.appendChild(nameIn);
      head.appendChild(badge);
      head.appendChild(dup);
      head.appendChild(del);
      head.appendChild(stat);

      const body = el("div", "char-body" + (open ? " open" : ""));

      const presetWrap = el("div", "preset-wrap");
      const presetLabel = el("div", "preset-label");
      presetLabel.appendChild(el("span", "", "보스돌이 프리셋"));
      const labelActions = el("div", "preset-actions");

      const clearBtn = el("button", "link-btn", "전체 해제");
      clearBtn.type = "button";
      clearBtn.title = "주간 보스 선택만 해제 (난이도·인원은 그대로)";
      clearBtn.addEventListener("click", function () {
        lastUndo = { chId: ch.id, bosses: JSON.parse(JSON.stringify(ch.bosses)) };
        Object.keys(ch.bosses).forEach(function (bk) { ch.bosses[bk].on = false; });
        saveChars(crystal.tab);
        renderCrystal();
        showToast("선택을 모두 해제했어요", true);
      });
      labelActions.appendChild(clearBtn);

      const resetBtn = el("button", "link-btn reset", "초기화");
      resetBtn.type = "button";
      resetBtn.title = "모든 보스를 가장 낮은 난이도 · 1인으로 되돌리고 선택을 해제";
      resetBtn.addEventListener("click", function () {
        lastUndo = {
          chId: ch.id,
          bosses: JSON.parse(JSON.stringify(ch.bosses)),
          monthly: JSON.parse(JSON.stringify(ch.monthly || newMonthly()))
        };
        Object.keys(ch.bosses).forEach(function (bk) {
          if (!BOSS_MAP[bk]) return;
          ch.bosses[bk].d = lowestDiff(BOSS_MAP[bk])[0];
          ch.bosses[bk].p = 1;
          ch.bosses[bk].on = false;
          ch.bosses[bk].cleared = false;
        });
        ch.monthly = newMonthly();
        saveChars(crystal.tab);
        renderCrystal();
        showToast("모든 보스를 초기화했어요 (가장 낮은 난이도 · 1인)", true);
      });
      labelActions.appendChild(resetBtn);

      presetLabel.appendChild(labelActions);
      presetWrap.appendChild(presetLabel);

      const presetRow = el("div", "preset-row");
      PRESETS.forEach(function (preset) {
        const meta = presetMeta(preset);
        const chip = el("button", "preset-chip" + (preset.mode === "add" ? " add" : ""));
        chip.type = "button";
        chip.appendChild(el("span", "pc-name", preset.name));
        const info = preset.mode === "add"
          ? "추가 · " + (preset.hint || "")
          : meta.cnt + "개 · " + fmtCompact(meta.val);
        chip.appendChild(el("span", "pc-meta", info));
        chip.title = preset.hint || "";
        chip.addEventListener("click", function () { applyPreset(ch, preset); });
        presetRow.appendChild(chip);
      });
      presetWrap.appendChild(presetRow);
      body.appendChild(presetWrap);

      /* 월간 검은 마법사 — 프리셋 바로 아래, 주간 보스 목록 맨 위에 (한눈에 보이게) */
      body.appendChild(buildMonthlyBlock(ch));

      const listLabel = el("div", "list-label");
      listLabel.appendChild(el("span", "", "주간 보스 (캐릭터당 " + CHAR_WEEKLY_LIMIT + "개)"));
      const listCnt = el("span", "", "0 / " + CHAR_WEEKLY_LIMIT + "개");
      listCnt.dataset.role = "listcount";
      listLabel.appendChild(listCnt);
      body.appendChild(listLabel);

      const list = el("div", "boss-list");
      BOSSES.forEach(function (boss) {
        list.appendChild(buildBossRow(ch, boss));
      });
      body.appendChild(list);

      card.appendChild(head);
      card.appendChild(body);
      return card;
    }

    /* ---- 월간 보스 · 검은 마법사 ---- */
    function buildMonthlyBlock(ch) {
      const m = ch.monthly || (ch.monthly = newMonthly());
      const on = m.on === true;
      const block = el("div", "monthly-block" + (on ? " on" : ""));
      block.dataset.role = "bmblock";

      const top = el("div", "monthly-top");
      const toggle = el("button", "boss-toggle", "✓");
      toggle.type = "button";
      toggle.setAttribute("aria-label", BLACK_MAGE.name + " 선택");
      toggle.addEventListener("click", function () {
        m.on = !(m.on === true);
        m.pending = null;
        m.decided = m.on ? "add" : "skip";
        saveChars(crystal.tab);
        renderCrystal();
      });

      const title = el("div", "monthly-title");
      title.appendChild(makeBossIcon("blackMage", BLACK_MAGE.name));
      title.appendChild(el("span", "", "월간 보스 · " + BLACK_MAGE.name));
      title.appendChild(el("span", "monthly-tag", "주간 12개 별개 · 90개 한도 포함"));

      top.appendChild(toggle);
      top.appendChild(title);

      const row = el("div", "monthly-row");

      const dSel = document.createElement("select");
      dSel.setAttribute("aria-label", BLACK_MAGE.name + " 난이도");
      BLACK_MAGE.diffs.slice().reverse().forEach(function (d) {
        const o = document.createElement("option");
        o.value = d[0];
        o.textContent = d[1];
        if (d[0] === m.d) o.selected = true;
        dSel.appendChild(o);
      });
      dSel.addEventListener("change", function () {
        m.d = dSel.value;
        m.on = true;
        m.decided = "add";
        m.pending = null;
        saveChars(crystal.tab);
        renderCrystal();
      });

      const pSel = document.createElement("select");
      pSel.setAttribute("aria-label", BLACK_MAGE.name + " 파티 인원");
      for (let p = 1; p <= BLACK_MAGE.max; p++) {
        const o = document.createElement("option");
        o.value = String(p);
        o.textContent = p + "인";
        if (p === monthlyParty(m)) o.selected = true;
        pSel.appendChild(o);
      }
      pSel.addEventListener("change", function () {
        m.p = Number(pSel.value) || 1;
        m.on = true;
        m.decided = "add";
        m.pending = null;
        saveChars(crystal.tab);
        renderCrystal();
      });

      const val = el("div", "monthly-value", fmtCompact(monthlyValue(m)) + " (1인당)");
      val.title = "1인당 분배금 " + fmtNum(monthlyValue(m)) + " 메소";

      const capTag = el("span", "cap-tag", "한도초과");
      capTag.dataset.role = "bmcap";
      capTag.style.display = "none";

      row.appendChild(dSel);
      row.appendChild(pSel);
      row.appendChild(val);
      row.appendChild(capTag);

      const clearBtn = el("button", "clear-pill", "완료");
      clearBtn.type = "button";
      clearBtn.dataset.role = "bmclear";
      clearBtn.title = "이번 주 " + BLACK_MAGE.name + " 클리어(처치 완료) 표시";
      clearBtn.setAttribute("aria-pressed", "false");
      clearBtn.addEventListener("click", function () {
        if (m.on !== true) m.on = true;
        m.decided = "add";
        m.pending = null;
        m.cleared = !(m.cleared === true);
        saveChars(crystal.tab);
        refreshCrystal();
      });
      row.appendChild(clearBtn);

      block.appendChild(top);
      block.appendChild(row);
      return block;
    }

    /* ---- 90개 한도에서 제외된 결정석 목록 ---- */
    function renderCapOver(stats, chById) {
      const wrap = document.getElementById("capOver");
      const btn = document.getElementById("capToggle");
      const list = document.getElementById("capList");
      if (!wrap || !btn || !list) return;

      const over = stats.over || [];
      if (!over.length) {
        wrap.style.display = "none";
        btn.setAttribute("aria-expanded", "false");
        btn.textContent = "제외된 0개 보기 ▾";
        if (crystal.capOpen) { list.classList.remove("open"); list.innerHTML = ""; }
        return;
      }

      wrap.style.display = "";
      btn.textContent = "제외된 " + over.length + "개 " + (crystal.capOpen ? "접기 ▴" : "보기 ▾");
      btn.setAttribute("aria-expanded", crystal.capOpen ? "true" : "false");
      list.classList.toggle("open", !!crystal.capOpen);

      /* 접혀 있을 때는 목록을 만들지 않는다 (열었을 때만 DOM 생성) */
      list.innerHTML = "";
      if (!crystal.capOpen) return;

      over.forEach(function (c) {
        const ch = chById[c.chId];
        const item = el("div", "cap-item");
        const who = el("span", "ci-who");
        let bossName = c.bk;
        let diffLabel = "";
        if (c.kind === "bm") {
          bossName = BLACK_MAGE.name;
          diffLabel = bmDiff(c.diffKey)[1];
        } else if (BOSS_MAP[c.bk]) {
          bossName = BOSS_MAP[c.bk].name;
          diffLabel = diffOf(BOSS_MAP[c.bk], c.diffKey)[1];
        }
        who.appendChild(el("b", "", ch ? (ch.name || "캐릭터") : "캐릭터"));
        who.appendChild(document.createTextNode(
          " · " + bossName + "(" + diffLabel + ", " + (c.party || 1) + "인)"
        ));
        const val = el("span", "ci-val", fmtCompact(c.value));
        val.title = fmtNum(c.value) + " 메소";
        item.appendChild(who);
        item.appendChild(val);
        list.appendChild(item);
      });
    }

    function renderCrystal() {
      document.querySelectorAll("#serverTabs button").forEach(function (b) {
        b.classList.toggle("active", b.dataset.server === crystal.tab);
      });

      const list = document.getElementById("charList");
      list.innerHTML = "";
      const chars = crystal.chars[crystal.tab];
      if (crystal.active[crystal.tab] === undefined) {
        crystal.active[crystal.tab] = chars.length ? chars[0].id : null;
      }
      chars.forEach(function (ch, i) {
        list.appendChild(buildCharCard(ch, i));
      });

      const serverLabel = document.getElementById("rosterServer");
      if (serverLabel) {
        serverLabel.textContent = crystal.tab === "challengers" ? "챌린저스 서버" : "일반 서버";
      }

      const addBtn = document.getElementById("addCharBtn");
      addBtn.disabled = chars.length >= MAX_CHARS;
      addBtn.textContent = chars.length >= MAX_CHARS
        ? "캐릭터 최대 10개"
        : "+ 캐릭터 추가 (" + chars.length + "/10)";

      refreshCrystal();
    }

    function refreshCrystal() {
      const chars = crystal.chars[crystal.tab] || [];
      const stats = limitStats(crystal.tab);
      const ranked = stats.ranked;
      const countedSet = {};
      stats.counted.forEach(function (c) { countedSet[c.chId + "|" + c.bk] = true; });

      /* ---- 클리어(완료) 집계 ---- */
      const chById = {};
      chars.forEach(function (ch) { chById[ch.id] = ch; });
      function isCleared(c) {
        const ch = chById[c.chId];
        if (!ch) return false;
        if (c.kind === "bm") return !!(ch.monthly && ch.monthly.cleared === true);
        const cfg = ch.bosses[c.bk];
        return !!(cfg && cfg.cleared === true);
      }
      let doneVal = 0, doneCnt = 0, leftVal = 0;
      stats.counted.forEach(function (c) {
        if (isCleared(c)) { doneVal += c.value; doneCnt += 1; }
        else { leftVal += c.value; }
      });
      const clearTotalCnt = stats.counted.length;
      let vacCnt = 0, vacVal = 0;
      stats.over.forEach(function (c) {
        if (isCleared(c)) { vacCnt += 1; vacVal += c.value; }
      });

      const total = stats.total;
      const n = stats.count;
      const excCount = stats.overCount;
      const excVal = stats.overValue;

      document.getElementById("accTotal").textContent = fmtEokMan(total) + (total > 0 ? " 메소" : "");
      document.getElementById("accTotalKo").textContent = fmtNum(total) + " 메소";

      const accCountEl = document.getElementById("accCount");
      const cntSub = document.getElementById("accCountSub");
      const countBox = accCountEl ? accCountEl.parentElement : null;
      if (excCount > 0) {
        /* 90개를 넘었을 때: 고른 99개가 아니라 한도에 실제로 반영된 90개를 크게 보여 준다 */
        accCountEl.textContent = WEEKLY_LIMIT + " / " + WEEKLY_LIMIT + "개 반영";
        if (cntSub) {
          cntSub.textContent = "선택 총 " + n + "개 (주간 " + stats.weeklyCount + " · 검마 " + stats.bmCount + ") · " +
            excCount + "개 초과 제외";
          cntSub.classList.add("wide");
        }
        if (countBox) countBox.classList.add("over");
      } else {
        accCountEl.textContent = n + " / " + WEEKLY_LIMIT + "개";
        if (cntSub) {
          cntSub.textContent = "주간 " + stats.weeklyCount + " · 검마 " + stats.bmCount;
          cntSub.classList.remove("wide");
        }
        if (countBox) countBox.classList.remove("over");
      }

      const barWrap = document.getElementById("accBarWrap");
      const bar = document.getElementById("accBar");
      bar.style.width = Math.min(100, (n / WEEKLY_LIMIT) * 100) + "%";
      barWrap.classList.toggle("full", n >= WEEKLY_LIMIT);

      const note = document.getElementById("capNote");
      note.className = "cap-note";
      if (excCount > 0) {
        note.classList.add("over");
        note.textContent = "⚠️ 90개 초과 — 값이 낮은 결정 " + excCount + "개(" +
          fmtCompact(excVal) + ", " + fmtNum(excVal) + " 메소)는 이번 주 한도에서 제외됩니다.";
      } else if (n === WEEKLY_LIMIT) {
        note.classList.add("ok");
        note.textContent = "✅ 90개를 정확히 채웠습니다. 더 돌려도 이번 주에는 결정석이 나오지 않아요.";
      } else {
        note.classList.add("idle");
        note.textContent = "한도까지 " + (WEEKLY_LIMIT - n) + "개 남았습니다.";
      }

      /* 90개 초과 — 한도에서 밀려난 결정석을 그대로 펼쳐 볼 수 있게 */
      renderCapOver(stats, chById);

      /* 검은 마법사 — 동기화가 감지했지만 아직 안 고른 캐릭터 안내 */
      renderBmPendingBar();

      /* 월간 검은 마법사 합계 — 위 계정 수령액에 실제로 포함된 검마 결정만 더한 값 */
      const bmIn = stats.bmCountedTotal;
      const bmOut = stats.bmTotal - bmIn;
      document.getElementById("accMonthly").textContent = bmIn > 0 ? fmtEokMan(bmIn) + " 메소" : "0 메소";
      document.getElementById("accMonthlyKo").textContent =
        fmtNum(bmIn) + " 메소 · " + stats.bmCountedCount + "개 캐릭터" +
        (bmOut > 0
          ? " · 한도 밖 " + (stats.bmCount - stats.bmCountedCount) + "개(" + fmtCompact(bmOut) + ") 제외"
          : " · 위 합계에 포함");

      /* ---- 클리어 수익 요약 (오른쪽 패널) ---- */
      (function renderClearSummary() {
        const planned = document.getElementById("csPlanned");
        if (!planned) return;
        planned.textContent = (total > 0 ? fmtEokMan(total) : "0") + (total > 0 ? " 메소" : "");
        planned.title = fmtNum(total) + " 메소 · 90개 한도 반영";

        document.getElementById("csDone").textContent = fmtEokMan(doneVal) || "0";
        document.getElementById("csDoneKo").textContent = fmtNum(doneVal) + " 메소";
        document.getElementById("csLeft").textContent = fmtEokMan(leftVal) || "0";
        document.getElementById("csLeftKo").textContent = fmtNum(leftVal) + " 메소";

        document.getElementById("csProgText").textContent = vacCnt > 0
          ? "한도 내 " + doneCnt + " / " + clearTotalCnt + "개 (전체 " + (doneCnt + vacCnt) + "개 클리어)"
          : doneCnt + " / " + clearTotalCnt + " 클리어";
        const csBar = document.getElementById("csBar");
        if (csBar) csBar.style.width = (clearTotalCnt ? Math.round((doneCnt / clearTotalCnt) * 100) : 0) + "%";

        const warn = document.getElementById("csWarn");
        if (warn) {
          if (vacCnt > 0) {
            warn.style.display = "block";
            warn.textContent = "완료했지만 한도 밖인 " + vacCnt + "개(" + fmtCompact(vacVal) + ")는 위 완료 수익에 안 잡혔어요.";
          } else {
            warn.style.display = "none";
            warn.textContent = "";
          }
        }
      })();

      const byChar = {};
      chars.forEach(function (ch) {
        let cc = 0, pc = 0;
        Object.keys(ch.bosses || {}).forEach(function (bk) {
          const cfg = ch.bosses[bk];
          if (!cfg || cfg.on === false) return;
          pc += 1;
          if (cfg.cleared === true) cc += 1;
        });
        if (ch.monthly && ch.monthly.on === true) {
          pc += 1;
          if (ch.monthly.cleared === true) cc += 1;
        }
        byChar[ch.id] = {
          cnt: 0, total: 0, selCnt: 0, selTotal: 0,
          bm: 0, bmOn: false, bmCounted: false, bmParty: 1,
          clearCnt: cc, planCnt: pc
        };
      });
      ranked.forEach(function (c) {
        const b = byChar[c.chId];
        if (!b) return;
        if (c.kind === "bm") {
          b.bm = c.value;
          b.bmOn = true;
          b.bmCounted = !!c.counted;
          b.bmParty = c.party || 1;
          return;
        }
        b.selCnt += 1;
        b.selTotal += c.value;
        if (c.counted) {
          b.cnt += 1;
          b.total += c.value;
        }
      });
      Object.keys(byChar).forEach(function (id) {
        const b = byChar[id];
        /* 캐릭터 카드·현황의 금액은 검마(한도 안에 들어간 경우)까지 포함 */
        b.totalAll = b.total + (b.bmCounted ? b.bm : 0);
        b.selTotalAll = b.selTotal + (b.bmOn ? b.bm : 0);
      });

      document.querySelectorAll(".char-card").forEach(function (card) {
        const b = byChar[card.dataset.id];
        if (!b) return;
        const cntEl = card.querySelector('[data-role="cnt"]');
        const sumEl = card.querySelector('[data-role="sum"]');
        const exactEl = card.querySelector('[data-role="exact"]');
        const badge = card.querySelector('[data-role="badge"]');
        const bmEl = card.querySelector('[data-role="bm"]');
        const listCnt = card.querySelector('[data-role="listcount"]');

        if (badge) {
          badge.textContent = b.selCnt + " / " + CHAR_WEEKLY_LIMIT + "개";
          badge.classList.toggle("full", b.selCnt >= CHAR_WEEKLY_LIMIT);
        }
        if (listCnt) {
          listCnt.textContent = b.selCnt + " / " + CHAR_WEEKLY_LIMIT + "개";
          listCnt.style.color = b.selCnt >= CHAR_WEEKLY_LIMIT ? "var(--gem)" : "";
        }
        if (cntEl) {
          cntEl.textContent = b.cnt !== b.selCnt
            ? b.selCnt + "개 중 " + b.cnt + "개 반영 · " + (b.selCnt - b.cnt) + "개 계정 한도초과"
            : b.selCnt + "개";
        }
        if (sumEl) {
          sumEl.textContent = fmtEokMan(b.totalAll) + " 메소";
          if (b.cnt !== b.selCnt) {
            sumEl.textContent += " (선택 " + fmtCompact(b.selTotalAll) + ")";
          }
        }
        if (exactEl) {
          exactEl.textContent = b.totalAll > 0 ? fmtNum(b.totalAll) + " 메소" : "";
        }
        if (bmEl) {
          bmEl.textContent = b.bmOn
            ? "🌑 검마 " + (b.bmParty || 1) + "인 · " + fmtCompact(b.bm) + (b.bmCounted ? " 포함" : " 초과")
            : "";
          bmEl.classList.toggle("off", !b.bmOn);
          bmEl.title = b.bmOn
            ? "월간 검은 마법사 " + (b.bmParty || 1) + "인 · 1인당 " + fmtNum(b.bm) + " 메소 · " +
              (b.bmCounted ? "90개 한도 안에 포함" : "90개 한도 밖(제외)")
            : "";
        }

        const bmBlock = card.querySelector('[data-role="bmblock"]');
        const bmCap = card.querySelector('[data-role="bmcap"]');
        if (bmBlock) bmBlock.classList.toggle("off-cap", b.bmOn && !b.bmCounted);
        if (bmCap) bmCap.style.display = (b.bmOn && !b.bmCounted) ? "inline-block" : "none";

        const clearStat = card.querySelector('[data-role="clearstat"]');
        if (clearStat) {
          clearStat.textContent = b.planCnt ? "✔ " + b.clearCnt + "/" + b.planCnt + " 클리어" : "";
          clearStat.classList.toggle("off", b.clearCnt === 0);
          clearStat.style.display = b.planCnt ? "" : "none";
          clearStat.title = "이번 주 클리어 " + b.clearCnt + "개 / 계획 " + b.planCnt + "개";
        }

        const bmClear = card.querySelector('[data-role="bmclear"]');
        if (bmClear) {
          const mm = chById[card.dataset.id] && chById[card.dataset.id].monthly;
          const isC = !!(mm && mm.cleared === true);
          bmClear.classList.toggle("on", isC);
          bmClear.textContent = isC ? "✓ 완료" : "완료";
          bmClear.setAttribute("aria-pressed", isC ? "true" : "false");
          if (bmBlock) bmBlock.classList.toggle("cleared", isC);
        }
      });

      /* 본캐 · 부캐 현황 (오른쪽 패널) */
      const roster = document.getElementById("rosterList");
      if (roster) {
        roster.innerHTML = "";
        const activeId = crystal.active[crystal.tab];
        chars.forEach(function (ch) {
          const b = byChar[ch.id];
          const row = document.createElement("button");
          row.type = "button";
          row.className = "roster-row" + (ch.id === activeId ? " active" : "");
          row.dataset.id = ch.id;

          const name = el("span", "roster-name", ch.name || "캐릭터");
          const who = el("span", "roster-who");
          who.appendChild(makeAvatar(imgOf(ch), ch.name, "sm"));
          who.appendChild(name);
          const cnt = el("span", "roster-count" + (b.selCnt >= CHAR_WEEKLY_LIMIT ? " full" : ""),
            b.selCnt + " / " + CHAR_WEEKLY_LIMIT + "개");
          const money = el("span", "roster-money", b.totalAll > 0 ? fmtEokMan(b.totalAll) + " 메소" : "0 메소");
          const bm = el("span", "roster-bm" + (b.bmOn ? "" : " off"),
            b.bmOn ? "🌑 검마 " + (b.bmParty || 1) + "인 · " + fmtCompact(b.bm) : "");

          row.appendChild(who);
          row.appendChild(cnt);
          row.appendChild(money);
          row.appendChild(bm);
          row.title = (ch.name || "캐릭터") + " · 주간 " + b.selCnt + "/" + CHAR_WEEKLY_LIMIT +
            "개 · " + fmtNum(b.totalAll) + " 메소" + (b.bmOn ? " (검마 " + (b.bmParty || 1) + "인 " + fmtNum(b.bm) + " 포함)" : "");
          row.addEventListener("click", function () { focusChar(ch.id); });
          roster.appendChild(row);
        });
        if (!chars.length) {
          roster.appendChild(el("div", "roster-empty", "캐릭터를 추가해 보세요."));
        }
      }


      document.querySelectorAll(".boss-row").forEach(function (row) {
        const chId = row.dataset.char;
        const bk = row.dataset.boss;
        let target = null;
        for (let i = 0; i < chars.length; i++) {
          if (chars[i].id === chId) { target = chars[i]; break; }
        }
        if (!target) return;
        const boss = BOSS_MAP[bk];
        if (!boss) return;
        const cfg = target.bosses[bk];
        const on = !!(cfg && cfg.on !== false);
        row.classList.toggle("on", on);

        const d = diffOf(boss, cfg ? cfg.d : boss.diffs[0][0]);
        const party = Math.min(Math.max(Number(cfg && cfg.p) || 1, 1), boss.max);
        const valEl = row.querySelector(".boss-val");
        if (valEl) valEl.textContent = fmtCompact(Math.floor(d[2] / party));

        const excluded = on && !countedSet[chId + "|" + bk];
        row.classList.toggle("off-cap", excluded);
        const tag = row.querySelector(".cap-tag");
        if (tag) tag.style.display = excluded ? "inline-block" : "none";

        const isC = !!(cfg && cfg.cleared === true);
        row.classList.toggle("cleared", isC);
        const pill = row.querySelector('[data-role="clear"]');
        if (pill) {
          pill.classList.toggle("on", isC);
          pill.textContent = isC ? "✓ 완료" : "완료";
          pill.setAttribute("aria-pressed", isC ? "true" : "false");
        }

        const bc = byChar[chId];
        row.classList.toggle("locked", !on && !!bc && bc.selCnt >= CHAR_WEEKLY_LIMIT);
      });

      /* ---- 전체 서버 합산 (일반 + 챌린저스) ---- */
      const normalStats = crystal.tab === "normal" ? stats : limitStats("normal");
      const chalStats = crystal.tab === "challengers" ? stats : limitStats("challengers");
      const comboTotal = normalStats.total + chalStats.total;

      const combTotalEl = document.getElementById("combinedTotal");
      if (combTotalEl) {
        combTotalEl.textContent = fmtEokMan(comboTotal) + " 메소";
        combTotalEl.title = fmtNum(comboTotal) + " 메소";
      }
      const combNormalEl = document.getElementById("combNormal");
      const combChalEl = document.getElementById("combChal");
      if (combNormalEl) {
        combNormalEl.textContent = fmtEokMan(normalStats.total) + " 메소";
        combNormalEl.title = fmtNum(normalStats.total) + " 메소 · " + normalStats.count + "개";
      }
      if (combChalEl) {
        combChalEl.textContent = fmtEokMan(chalStats.total) + " 메소";
        combChalEl.title = fmtNum(chalStats.total) + " 메소 · " + chalStats.count + "개";
      }
      const combRowN = document.getElementById("combRowNormal");
      const combRowC = document.getElementById("combRowChal");
      if (combRowN) combRowN.classList.toggle("active", crystal.tab === "normal");
      if (combRowC) combRowC.classList.toggle("active", crystal.tab === "challengers");
      const combNote = document.getElementById("combinedNote");
      if (combNote) {
        combNote.textContent = "서버마다 90개 한도가 따로 적용돼요 · 일반 " + normalStats.count +
          "개 + 챌린저스 " + chalStats.count + "개 (검마 포함)";
      }

      /* 🎛️ 빠른 리모콘도 같은 값으로 맞춘다 */
      refreshQuickRemote();
    }

    /* ============================================================
       🔑 넥슨 API 연동 (https://open.api.nexon.com)
       - 키는 이 브라우저 localStorage에만, 요청은 넥슨 도메인으로만
       ============================================================ */
    const API_KEY_STORE = STORAGE_PREFIX + "nexon_api_key";
    const API_CACHE_STORE = STORAGE_PREFIX + "nexon_char_cache";
    const NEXON_BASE = "https://open.api.nexon.com/maplestory/v1";
    const SYNC_GAP_MS = 280;
    const SYNC_PARTY_NOTE = "넥슨 API에는 파티 인원 정보가 없어 새로 추가된 보스·검마는 1인으로 들어갑니다. 다인격 보스는 인원을 맞춰 주세요.";

    const NEXON_ERR_TXT = {
      OPENAPI00001: "넥슨 서버에 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.",
      OPENAPI00002: "권한이 없어요. 키에 메이플스토리 서비스 권한이 있는지 확인해 주세요.",
      OPENAPI00003: "조회할 수 없는 캐릭터예요 (비활성·미접속 또는 이 키의 계정 캐릭터가 아님).",
      OPENAPI00004: "요청이 거부됐어요 (잘못된 파라미터). 잠시 뒤 다시 시도해 주세요.",
      OPENAPI00005: "API 키가 올바르지 않아요. 발급받은 키를 다시 확인해 주세요.",
      OPENAPI00006: "요청 한도를 넘었어요. 잠시 뒤 다시 시도해 주세요.",
      OPENAPI00007: "허용되지 않은 IP예요. 키 설정의 허용 IP를 확인해 주세요."
    };

    function getApiKey() {
      try { return localStorage.getItem(API_KEY_STORE) || ""; } catch (e) { return ""; }
    }

    function storeApiKey(k) {
      try {
        if (k) localStorage.setItem(API_KEY_STORE, k);
        else localStorage.removeItem(API_KEY_STORE);
      } catch (e) {}
      renderApiBits();
    }

    async function nexonGet(path, key) {
      let res;
      try {
        res = await fetch(NEXON_BASE + path, {
          method: "GET",
          headers: { "x-nxopen-api-key": key },
          cache: "no-store"
        });
      } catch (e) {
        const err = new Error("넥슨 서버에 연결하지 못했어요. 네트워크를 확인해 주세요. (Pickle 앱 화면은 외부 통신이 막혀 있어 브라우저에서 열어야 합니다)");
        err.code = "NETWORK";
        throw err;
      }
      let body = null;
      try { body = await res.json(); } catch (e) { body = null; }
      if (!res.ok) {
        const name = body && body.error && body.error.name ? String(body.error.name) : "";
        const raw = body && body.error && body.error.message ? String(body.error.message) : "";
        const err = new Error(NEXON_ERR_TXT[name] || raw || ("요청 실패 (HTTP " + res.status + ")"));
        err.code = name || ("HTTP" + res.status);
        err.status = res.status;
        throw err;
      }
      return body || {};
    }

    function sleep(ms) {
      return new Promise(function (r) { setTimeout(r, ms); });
    }

    /* ---- 보스 이름·난이도 정규화 (영문 enum + 한글 모두 수용) ---- */
    const NEXON_DIFF = {
      easy: "easy", normal: "normal", hard: "hard", chaos: "chaos", extreme: "extreme",
      "이지": "easy", "노멀": "normal", "노말": "normal", "하드": "hard", "카오스": "chaos", "익스트림": "extreme"
    };

    const BOSS_ALIAS = {
      "검은마법사": "blackMage", "검마": "blackMage", "블랙메이지": "blackMage",
      "진힐라": "verusHilla", "세렌": "seren", "선택받은세렌": "seren",
      "칼로스": "kalos", "감시자칼로스": "kalos", "대적자": "adversary", "최초의대적자": "adversary",
      "슬라임": "slime", "가디언엔젤슬라임": "slime", "흉성": "hyungseong", "찬란한흉성": "hyungseong",
      "카링": "kaling", "벨로나": "bellona", "림보": "limbo", "유피테르": "jupiter", "발드릭스": "baldrix",
      "듄켈": "dunkel", "윌": "will", "더스크": "dusk", "루시드": "lucid", "스우": "suu", "데미안": "damien",
      "파풀라투스": "papulatus", "벨룸": "vellum", "매그너스": "magnus", "피에르": "pierre", "반반": "vonbon",
      "블러디퀸": "crimsonqueen", "자쿰": "zakum"
    };

    function normBossName(s) {
      let t = String(s || "");
      t = t.replace(/\[[^\]]*\]/g, " ").replace(/\([^)]*\)/g, " ");
      t = t.replace(/\s+/g, " ").trim();
      t = t.replace(/^(주간|월간|일일)\s*/, "").replace(/^보스\s*/, "");
      t = t.replace(/(하드|노멀|노말|이지|카오스|익스트림|easy|normal|hard|chaos|extreme)/gi, " ");
      return t.replace(/\s+/g, "").toLowerCase();
    }

    const BOSS_NAME_INDEX = {};
    BOSSES.forEach(function (b) { BOSS_NAME_INDEX[normBossName(b.name)] = b.k; });

    function normDiff(d) {
      const raw = String(d || "").trim();
      if (!raw) return "";
      return NEXON_DIFF[raw.toLowerCase()] || NEXON_DIFF[raw] || (NEXON_DIFF[raw.replace(/\s+/g, "")] || "");
    }

    function matchBossKey(name) {
      const n = normBossName(name);
      if (!n) return null;
      if (BOSS_NAME_INDEX[n]) return BOSS_NAME_INDEX[n];
      if (BOSS_ALIAS[n]) return BOSS_ALIAS[n];
      const keys = Object.keys(BOSS_NAME_INDEX);
      for (let i = 0; i < keys.length; i++) {
        if (keys[i].length >= 2 && n.length > keys[i].length && n.slice(-keys[i].length) === keys[i]) {
          return BOSS_NAME_INDEX[keys[i]];
        }
      }
      for (const k in BOSS_ALIAS) {
        if (n.length > k.length && n.slice(-k.length) === k) return BOSS_ALIAS[k];
      }
      return null;
    }

    /* ---- 스케줄러 응답 → 캐릭터 완료 표시 ---- */
    /* 보스 주기: bossDaily / bossWeekly / bossMonthly, 한글(일일·일간·매일·주간·월간)도 받는다 */
    function cycleKind(item) {
      const raw = String((item && (item.cycle || item.cycle_type || item.content_cycle)) || "").trim();
      if (!raw) return "";
      const low = raw.toLowerCase();
      if (low.indexOf("daily") >= 0 || raw.indexOf("일일") >= 0 || raw.indexOf("일간") >= 0 || raw.indexOf("매일") >= 0) return "daily";
      if (low.indexOf("monthly") >= 0 || raw.indexOf("월간") >= 0) return "monthly";
      if (low.indexOf("weekly") >= 0 || raw.indexOf("주간") >= 0) return "weekly";
      return "";
    }

    function applyStateToChar(ch, data) {
      const res = {
        matched: 0, cleared: 0, auto: [], capped: [], swapped: [], unknown: [],
        daily: 0, bmPending: false, bmSkipped: false
      };
      const list = Array.isArray(data && data.boss_contents) ? data.boss_contents : [];
      /* 이 캐릭터의 완료 표시는 스케줄러가 기준 (먼저 모두 내림) */
      Object.keys(ch.bosses || {}).forEach(function (bk) {
        if (ch.bosses[bk]) ch.bosses[bk].cleared = false;
      });
      if (ch.monthly) ch.monthly.cleared = false;

      /* 같은 보스가 난이도별로 여러 줄 들어올 수 있다 (등록한 난이도와 실제로 잡은 난이도가 다르면 둘 다 옴).
         보스 단위로 묶어서 '한 줄이라도 완료'면 완료로 본다 — 뒤따르는 미완료 줄이 완료를 덮어쓰지 않게. */
      const groups = new Map();
      const order = [];

      list.forEach(function (item) {
        const bk = matchBossKey(item && item.content_name);
        const complete = String(item && item.complete_flag) === "true";
        const kind = cycleKind(item);

        /* 일일 보스(자쿰·매그너스·힐라 등)는 주간 12개 집계와 무관 — 통째로 건너뛴다 */
        if (kind === "daily") {
          if (bk && complete) res.daily += 1;
          return;
        }
        if (!bk) {
          if (item && item.content_name && complete) res.unknown.push(String(item.content_name));
          return;
        }
        res.matched += 1;

        /* 검은 마법사는 월간 — 주간/일일로 찍혀 오면 무시 */
        if (bk === "blackMage" && kind && kind !== "monthly") return;
        /* 일반 보스는 주간(또는 주기 미표기)만 — 월간으로 찍혀 오면 무시 */
        if (bk !== "blackMage" && kind === "monthly") return;

        let g = groups.get(bk);
        if (!g) { g = { bk: bk, complete: [] }; groups.set(bk, g); order.push(bk); }
        if (complete) g.complete.push(item);
      });

      order.forEach(function (bk) {
        const g = groups.get(bk);
        const anyComplete = g.complete.length > 0;

        if (bk === "blackMage") {
          if (!anyComplete) return;
          const m = ch.monthly || (ch.monthly = newMonthly());
          /* 완료된 줄이 여러 난이도면 더 비싼 난이도로 */
          let bmDk = "";
          g.complete.forEach(function (it) {
            const d = normDiff(it && it.difficulty);
            if (!d || !BLACK_MAGE.diffs.some(function (x) { return x[0] === d; })) return;
            if (!bmDk || monthlyValue({ d: d, p: 1 }) > monthlyValue({ d: bmDk, p: 1 })) bmDk = d;
          });
          const validBm = !!bmDk;
          if (m.on === true) {
            m.cleared = true;
            m.pending = null;
            if (validBm) m.d = bmDk;
            res.cleared += 1;
            return;
          }
          if (m.decided === "skip") { res.bmSkipped = true; return; }
          /* 정하지 않았으면 조용히 켜지 않고 선택창으로 넘긴다 (90개 한도에 몰래 넣지 않는다) */
          m.pending = { d: validBm ? bmDk : (m.d || "hard"), at: new Date().toISOString() };
          res.bmPending = true;
          return;
        }

        const boss = BOSS_MAP[bk];
        if (!boss) return;
        let cfg = ch.bosses[bk];
        if (!anyComplete) {
          if (cfg) cfg.cleared = false;
          return;
        }
        res.cleared += 1;

        /* 실제로 잡은 난이도 — 완료된 줄들 중 가장 비싼 난이도 (노멀로 잡았으면 노멀, 하드로 잡았으면 하드) */
        let dk = "";
        g.complete.forEach(function (it) {
          const d = normDiff(it && it.difficulty);
          if (!d || !boss.diffs.some(function (x) { return x[0] === d; })) return;
          if (!dk || diffOf(boss, d)[2] > diffOf(boss, dk)[2]) dk = d;
        });
        const validD = !!dk;
        /* 새로 추가되는 보스만 1인으로 시작 — 이미 맞춰 둔 인원(cfg.p)은 그대로 둔다 */
        const keepP = cfg ? Math.min(Math.max(Number(cfg.p) || 1, 1), boss.max) : 1;
        if (!cfg) cfg = ch.bosses[bk] = { d: boss.diffs[0][0], p: 1, on: false, cleared: false };
        cfg.cleared = true;
        cfg.p = keepP;
        if (validD) cfg.d = dk;
        if (!boss.diffs.some(function (x) { return x[0] === cfg.d; })) cfg.d = boss.diffs[0][0];
        if (cfg.on === true) return;

        const onKeys = onBossKeys(ch);
        if (onKeys.length >= CHAR_WEEKLY_LIMIT) {
          const newVal = bossValueOf(bk, cfg);
          /* 12개가 차 있으면: 아직 안 잡은(cleared 아님) 보스 중 새 보스보다 싼 가장 싼 것을 교체 */
          let victim = null, victimVal = Infinity;
          onKeys.forEach(function (k) {
            const c = ch.bosses[k];
            if (!c || c.cleared === true) return;
            const v = bossValueOf(k, c);
            if (v < newVal && v < victimVal) { victimVal = v; victim = k; }
          });
          /* 없으면 12개 전체에서 가장 싼 것보다 새 보스가 비쌀 때만 교체 */
          if (!victim) {
            onKeys.forEach(function (k) {
              const v = bossValueOf(k, ch.bosses[k]);
              if (v < newVal && v < victimVal) { victimVal = v; victim = k; }
            });
          }
          if (victim) {
            ch.bosses[victim].on = false;
            cfg.on = true;
            res.swapped.push({ out: BOSS_MAP[victim].name, "in": boss.name });
            return;
          }
          res.capped.push(boss.name);
          return;
        }
        cfg.on = true;
        res.auto.push(boss.name);
      });
      capCharBosses(ch);
      return res;
    }

    /* ---- 검은 마법사 — 동기화로 "감지됨" 상태인 캐릭터 ---- */
    function findCharIn(server, id) {
      const list = crystal.chars[server] || [];
      for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    }

    function pendingBmChars() {
      const out = [];
      ["normal", "challengers"].forEach(function (server) {
        (crystal.chars[server] || []).forEach(function (ch) {
          const m = ch && ch.monthly;
          if (!m || m.on === true || !m.pending) return;
          out.push({ server: server, ch: ch, d: m.pending.d === "extreme" ? "extreme" : "hard" });
        });
      });
      return out;
    }

    function renderBmPendingBar() {
      const bar = document.getElementById("bmPendingBar");
      const txt = document.getElementById("bmPendingTxt");
      if (!bar || !txt) return;
      const list = pendingBmChars();
      if (!list.length) { bar.style.display = "none"; return; }
      const names = list.map(function (it) { return it.ch.name || "캐릭터"; });
      txt.textContent = "";
      txt.appendChild(document.createTextNode("🌑 검은 마법사 클리어 "));
      txt.appendChild(el("b", "", list.length + "명"));
      txt.appendChild(document.createTextNode(" 감지 · 이번 주 계산에 넣을지 골라 주세요"));
      txt.appendChild(el("span", "bm-pending-sub", names.join(", ")));
      bar.style.display = "";
    }

    /* ---- 검은 마법사 추가 선택 모달 ---- */
    const bmModalState = { items: [] };

    function renderBmModalList() {
      const box = document.getElementById("bmModalList");
      if (!box) return;
      box.textContent = "";
      if (!bmModalState.items.length) {
        box.appendChild(el("div", "bm-empty", "추가할 캐릭터가 없어요."));
        return;
      }
      bmModalState.items.forEach(function (it) {
        const row = el("div", "bm-item");
        row.appendChild(makeAvatar(it.img, it.name, ""));

        const who = el("div", "bm-who");
        who.appendChild(el("div", "bm-nm", it.name));
        who.appendChild(el("div", "bm-sub", (it.server === "challengers" ? "챌린저스" : "일반") + " · 스케줄러 클리어 감지"));
        row.appendChild(who);

        const opts = el("div", "bm-diff");
        opts.appendChild(el("span", "bm-diff-lb", "난이도"));
        const dSel = document.createElement("select");
        dSel.setAttribute("aria-label", it.name + " " + BLACK_MAGE.name + " 난이도");
        BLACK_MAGE.diffs.slice().reverse().forEach(function (d) {
          const o = document.createElement("option");
          o.value = d[0];
          o.textContent = d[1];
          if (d[0] === it.d) o.selected = true;
          dSel.appendChild(o);
        });
        dSel.addEventListener("change", function () { it.d = dSel.value; });
        opts.appendChild(dSel);
        opts.appendChild(el("span", "bm-val", fmtCompact(monthlyValue({ d: it.d, p: 1 })) + " · 1인 기준"));
        row.appendChild(opts);

        const choice = el("div", "bm-choice");
        const addBtn = el("button", "bm-pick add", "이번 주 계산에 추가");
        const skipBtn = el("button", "bm-pick skip", "추가 안 함 (제외)");
        addBtn.type = "button";
        skipBtn.type = "button";
        function syncUI() {
          const add = it.choice === "add";
          addBtn.classList.toggle("on", add);
          skipBtn.classList.toggle("on", !add);
          addBtn.setAttribute("aria-pressed", add ? "true" : "false");
          skipBtn.setAttribute("aria-pressed", add ? "false" : "true");
          row.classList.toggle("skip", !add);
        }
        addBtn.addEventListener("click", function () { it.choice = "add"; syncUI(); });
        skipBtn.addEventListener("click", function () { it.choice = "skip"; syncUI(); });
        choice.appendChild(addBtn);
        choice.appendChild(skipBtn);
        row.appendChild(choice);
        syncUI();

        box.appendChild(row);
      });
    }

    function openBmModal() {
      const modal = document.getElementById("bmModal");
      if (!modal) return;
      bmModalState.items = pendingBmChars().map(function (it) {
        return {
          server: it.server,
          chId: it.ch.id,
          name: it.ch.name || "캐릭터",
          img: imgOf(it.ch),
          d: it.d,
          choice: "add"
        };
      });
      renderBmModalList();
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
      document.body.classList.add("bm-lock");
    }

    function closeBmModal() {
      const modal = document.getElementById("bmModal");
      if (!modal) return;
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("bm-lock");
    }

    function bmModalSetAll(choice) {
      bmModalState.items.forEach(function (it) { it.choice = choice; });
      renderBmModalList();
    }

    function applyBmChoices() {
      let added = 0, skipped = 0;
      bmModalState.items.forEach(function (it) {
        const ch = findCharIn(it.server, it.chId);
        if (!ch) return;
        const m = ch.monthly || (ch.monthly = newMonthly());
        m.pending = null;
        if (it.choice === "add") {
          m.on = true;
          m.cleared = true;
          m.d = it.d === "extreme" ? "extreme" : "hard";
          m.decided = "add";
          added += 1;
        } else {
          m.on = false;
          m.cleared = false;
          m.decided = "skip";
          skipped += 1;
        }
      });
      saveChars("normal");
      saveChars("challengers");
      closeBmModal();
      renderCrystal();

      let over = 0;
      ["normal", "challengers"].forEach(function (s) { over += (limitStats(s).over || []).length; });
      let msg = "";
      if (added) msg += "검은 마법사 " + added + "명을 이번 주 계산에 넣었어요";
      if (skipped) msg += (msg ? " · " : "") + skipped + "명은 제외";
      if (added && over) msg += " · 계정 90개 한도 초과 " + over + "개는 계산에서 빠져요";
      if (!msg) msg = "바뀐 것이 없어요";
      showToast(msg, false, added ? 5200 : 3000);
    }

    /* ---- 동기화 실행 ---- */
    const syncState = { busy: false };
    let lastSyncInfo = "";

    function syncTargets() {
      const out = [];
      const seen = {};
      ["normal", "challengers"].forEach(function (server) {
        (crystal.chars[server] || []).forEach(function (ch) {
          if (!ch || !ch.ocid) return;
          if (seen[ch.ocid]) return;
          seen[ch.ocid] = true;
          out.push({ server: server, ch: ch });
        });
      });
      return out;
    }

    async function runBossSync(where) {
      const key = getApiKey();
      const logEl = document.getElementById("apiSyncLog");
      const hintEl = document.getElementById("csApiHint");

      function log(kind, name, msg) {
        if (where === "api" && logEl) {
          const row = el("div", "log-row " + kind);
          row.appendChild(el("span", "log-nm", name));
          row.appendChild(el("span", "log-msg", msg));
          logEl.appendChild(row);
          logEl.scrollTop = logEl.scrollHeight;
        }
      }
      function progress(txt) {
        if (hintEl) hintEl.textContent = txt;
      }

      if (!key) {
        showToast("API 키를 먼저 저장해 주세요", false);
        setView("api");
        apiMsg("apiMsg", "API 키를 먼저 저장해 주세요", "err");
        return;
      }
      if (syncState.busy) { showToast("이미 동기화 중이에요", false); return; }

      const targets = syncTargets();
      if (where === "api" && logEl) logEl.innerHTML = "";
      if (!targets.length) {
        const msg = "ocid가 저장된 캐릭터가 없어요. 위에서 계정 캐릭터를 먼저 불러와 넣어 주세요.";
        if (where === "api") { log("skip", "안내", msg); apiMsg("apiImportMsg", msg, "err"); }
        else { lastSyncInfo = msg; renderApiBits(); showToast(msg, false); }
        return;
      }

      syncState.busy = true;
      const btn = document.getElementById("syncNowBtn");
      const apiBtn = document.getElementById("apiSyncBtn");
      if (btn) btn.disabled = true;
      if (apiBtn) apiBtn.disabled = true;

      let ok = 0, skipped = 0, clearedTotal = 0, autoTotal = 0, swapTotal = 0, dailyTotal = 0, bmFound = 0, errMsg = "";
      try {
        for (let i = 0; i < targets.length; i++) {
          const t = targets[i];
          const nm = t.ch.name || "캐릭터";
          if (i > 0) await sleep(SYNC_GAP_MS);
          progress("동기화 중… " + (i + 1) + " / " + targets.length);
          let data = null;
          try {
            data = await nexonGet("/scheduler/character-state?ocid=" + encodeURIComponent(t.ch.ocid), key);
          } catch (e1) {
            if (e1.status === 429) {
              await sleep(1400);
              try { data = await nexonGet("/scheduler/character-state?ocid=" + encodeURIComponent(t.ch.ocid), key); }
              catch (e2) { e1 = e2; }
            }
            if (!data) {
              skipped += 1;
              errMsg = (e1 && e1.message) ? e1.message : "조회 실패";
              log("skip", nm, "건너뜀 · " + errMsg);
              if (e1 && e1.code === "NETWORK") {
                /* 네트워크가 막힌 경우(앱 화면 등)는 나머지도 똑같이 실패 — 한 번만 알리고 멈춘다 */
                skipped += targets.length - i - 1;
                break;
              }
              continue;
            }
          }
          const r = applyStateToChar(t.ch, data);
          ok += 1;
          clearedTotal += r.cleared;
          autoTotal += r.auto.length;
          swapTotal += r.swapped.length;
          bmFound += r.bmPending ? 1 : 0;
          if (r.cleared > 0 || r.swapped.length || r.bmPending || r.bmSkipped) {
            let msg = "완료 " + r.cleared + "개";
            if (r.auto.length) msg += " · 자동 추가 " + r.auto.length + "개(" + r.auto.join(", ") + ")";
            if (r.swapped.length) {
              msg += " · 12개 교체 " + r.swapped.map(function (s) { return s.out + " → " + s.in; }).join(", ");
            }
            if (r.bmPending) msg += " · " + BLACK_MAGE.name + " 선택 대기";
            if (r.bmSkipped) msg += " · " + BLACK_MAGE.name + " 제외(직접 고른 값 유지)";
            if (r.capped.length) msg += " · 12개 초과로 제외: " + r.capped.join(", ");
            log("ok", nm, msg);
          } else {
            log("", nm, "완료한 보스 없음 (조회 " + r.matched + "개)");
          }
          if (r.daily) {
            dailyTotal += r.daily;
            log("note", nm, "일일 보스 " + r.daily + "개는 주간 집계에서 제외");
          }
          if (r.unknown.length) log("skip", nm, "이 계산기에 없는 보스: " + r.unknown.join(", "));
        }
        saveChars("normal");
        saveChars("challengers");
        renderCrystal();

        const syncStamp = hhmm(new Date().toISOString());
        if (!ok) {
          lastSyncInfo = "마지막 동기화 실패 " + syncStamp + " · " + (errMsg || "조회 결과 없음");
        } else {
          lastSyncInfo = "마지막 동기화 " + syncStamp +
            " · " + ok + "명 반영" + (clearedTotal ? " · 완료 " + clearedTotal + "개" : "") +
            (swapTotal ? " · 12개 교체 " + swapTotal + "개" : "") +
            (skipped ? " · " + skipped + "명 건너뜀" : "") +
            (autoTotal ? " · 새로 추가 " + autoTotal + "개는 1인 기준" : "");
        }
        renderApiBits();
        if (autoTotal > 0) {
          /* API에 인원 정보가 없어서 새로 들어온 보스는 1인으로 계산된다 — 그대로 알려 준다 */
          log("note", "안내", SYNC_PARTY_NOTE);
        }

        /* 캐릭터 얼굴 — 아직 없는 캐릭터만 찔끔 받아 캐시 */
        const needImg = targets.map(function (t) { return t.ch; }).filter(function (c) { return !imgOf(c); });
        if (ok > 0 && needImg.length) {
          progress("캐릭터 얼굴 불러오는 중… " + needImg.length + "명");
          const got = await fetchCharImages(needImg);
          if (got) renderCrystal();
          renderApiBits();   /* 진행 문구를 동기화 요약으로 되돌림 */
          if (got && where === "api") log("note", "얼굴", "캐릭터 얼굴 " + got + "개 저장됨");
        }

        if (where === "api") {
          log(ok ? "ok" : "skip", "결과", lastSyncInfo);
        } else if (!ok) {
          showToast("동기화 실패 · " + (errMsg || "조회 결과 없음"), false, 5200);
        } else {
          let doneMsg = "동기화 완료 · " + ok + "명 반영";
          if (swapTotal) doneMsg += " · 12개 교체 " + swapTotal;
          if (skipped) doneMsg += " · " + skipped + "명 건너뜀";
          showToast(autoTotal > 0 ? doneMsg + " · " + SYNC_PARTY_NOTE : doneMsg, false, autoTotal > 0 ? 6500 : undefined);
        }

        /* 검은 마법사는 조용히 넣지 않고 선택창을 띄운다 (이번 동기화가 실패했으면 띄우지 않는다) */
        if (ok > 0 && pendingBmChars().length) openBmModal();
      } finally {
        syncState.busy = false;
        if (btn) btn.disabled = false;
        if (apiBtn) apiBtn.disabled = false;
      }
    }

    /* ---- API 화면: 키 / 캐릭터 목록 / 넣기 ---- */
    const apiState = {
      tab: "normal",
      chars: [],
      loaded: false,
      sel: { normal: [], challengers: [] },
      world: "all",          /* 서버 탭 안에서 월드로 한 번 더 걸러내기 */
      q: "",                 /* 캐릭터 이름·직업 검색어 */
      sort: (function () {
        try { return localStorage.getItem(STORAGE_PREFIX + "api_sort") === "name" ? "name" : "level"; }
        catch (e) { return "level"; }
      })()
    };

    /* ---- 대표 캐릭터 (⭐) ---- */
    const MAIN_OCID_STORE = STORAGE_PREFIX + "main_ocid";
    const MAIN_INFO_STORE = STORAGE_PREFIX + "main_char";
    const mainState = { info: null, loading: false, err: "" };

    function getMainOcid() {
      try { return localStorage.getItem(MAIN_OCID_STORE) || ""; } catch (e) { return ""; }
    }

    function setMainOcid(ocid) {
      try {
        if (ocid) localStorage.setItem(MAIN_OCID_STORE, String(ocid));
        else localStorage.removeItem(MAIN_OCID_STORE);
      } catch (e) {}
    }

    function getCachedMainInfo() {
      try {
        const raw = JSON.parse(localStorage.getItem(MAIN_INFO_STORE));
        return raw && raw.ocid ? raw : null;
      } catch (e) { return null; }
    }

    function cacheMainInfo(info) {
      try {
        if (info && info.ocid) localStorage.setItem(MAIN_INFO_STORE, JSON.stringify(info));
        else localStorage.removeItem(MAIN_INFO_STORE);
      } catch (e) {}
    }

    /* 아바타 이미지가 안 뜨면(앱 화면·이미지 차단 등) 이모지로 대체 */
    function fillAvatar(box, info, fallback) {
      if (!box) return;
      box.innerHTML = "";
      if (info && info.img) {
        const img = document.createElement("img");
        img.alt = "";
        img.src = info.img;
        img.addEventListener("error", function () {
          box.innerHTML = "";
          box.textContent = fallback;
        });
        box.appendChild(img);
      } else {
        box.textContent = fallback;
      }
    }

    function renderMainBadges(info) {
      const name = info && info.name ? info.name : "";
      const side = document.getElementById("sideMain");
      if (side) {
        side.classList.toggle("show", !!name);
        side.title = name ? "대표 캐릭터 · " + name : "대표 캐릭터";
        fillAvatar(document.getElementById("smAv"), info, "⭐");
        const nm = document.getElementById("smName");
        if (nm) nm.textContent = name || "대표 캐릭터";
        const lv = document.getElementById("smLv");
        if (lv) lv.textContent = name ? [info.world, "Lv." + info.level].filter(Boolean).join(" · ") : "";
      }
      const top = document.getElementById("topMain");
      if (top) {
        top.classList.toggle("show", !!name);
        top.textContent = name ? "⭐ " + name + (info.level ? " Lv." + info.level : "") : "";
        top.title = name ? "대표 캐릭터 · " + name : "";
      }
    }

    function renderMainChar() {
      const card = document.getElementById("mainCharCard");
      if (!card) return;
      const info = mainState.info;
      const name = info && info.name ? info.name : "";
      if (!name) {
        card.setAttribute("data-state", "empty");
        renderMainBadges(null);
        return;
      }
      card.setAttribute("data-state", "ready");
      fillAvatar(document.getElementById("mcAvatar"), info, "🍁");

      const nm = document.getElementById("mcName");
      if (nm) {
        nm.innerHTML = "";
        nm.appendChild(el("span", "", name));
        if (info.world) nm.appendChild(el("span", "mc-world", info.world));
      }
      const meta = document.getElementById("mcMeta");
      if (meta) {
        const parts = [];
        if (info.level) parts.push("Lv." + info.level);
        if (info.cls) parts.push(info.cls);
        if (info.guild) parts.push("길드 " + info.guild);
        meta.textContent = parts.join(" · ") || "정보 없음";
      }
      const hint = document.getElementById("mcHint");
      if (hint) hint.textContent = mainState.loading ? "불러오는 중…" : "";
      const note = document.getElementById("mcNote");
      if (note) {
        note.className = "mc-note" + (mainState.err ? " err" : "");
        note.textContent = mainState.err
          ? "캐릭터 정보를 못 불러왔어요 — " + mainState.err
          : "목록에서 ☆를 누르면 대표 캐릭터를 바꿀 수 있어요 · 외형·길드는 넥슨 API에서 가져옵니다";
      }
      renderMainBadges(info);
    }

    function setMainChar(c) {
      if (!c || !c.ocid) return;
      setMainOcid(c.ocid);
      mainState.err = "";
      mainState.info = {
        ocid: c.ocid,
        name: c.name || "",
        world: c.world || "",
        level: Number(c.level) || 0,
        cls: c.cls || "",
        guild: "",
        img: ""
      };
      renderMainChar();
      renderApiChars();
      showToast((c.name || "캐릭터") + " 대표 캐릭터로 지정했어요", false);
      fetchMainChar({ force: true, ocid: c.ocid });
    }

    /* character/basic (date 없이) → 대표 캐릭터 외형·길드 */
    async function fetchMainChar(opts) {
      opts = opts || {};
      const key = getApiKey();
      if (!key) {
        mainState.info = null;
        mainState.loading = false;
        renderMainChar();
        return;
      }
      if (!apiState.loaded) loadCachedChars();
      const chars = apiState.chars;
      let ocid = String(opts.ocid || getMainOcid() || "");
      const found = ocid ? chars.filter(function (c) { return c.ocid === ocid; })[0] : null;
      if (ocid && chars.length && !found) ocid = "";   /* 저장된 ocid가 이 계정에 없음 */
      if (!ocid && chars.length) {
        const top = chars.slice().sort(function (a, b) { return b.level - a.level; })[0];
        ocid = top ? top.ocid : "";
      }
      if (!ocid) {
        mainState.info = null;
        renderMainChar();
        return;
      }
      setMainOcid(ocid);

      const meta = chars.filter(function (c) { return c.ocid === ocid; })[0];
      const cached = getCachedMainInfo();
      if (!opts.force && cached && cached.ocid === ocid) {
        mainState.info = cached;
      } else if (!mainState.info || mainState.info.ocid !== ocid) {
        mainState.info = {
          ocid: ocid,
          name: meta ? meta.name : "",
          world: meta ? meta.world : "",
          level: meta ? meta.level : 0,
          cls: meta ? meta.cls : "",
          guild: "",
          img: ""
        };
      }
      mainState.err = "";
      mainState.loading = true;
      renderMainChar();

      try {
        const data = await nexonGet("/character/basic?ocid=" + encodeURIComponent(ocid), key);
        const info = {
          ocid: ocid,
          name: String(data.character_name || (meta ? meta.name : "")),
          world: String(data.world_name || (meta ? meta.world : "")),
          level: Number(data.character_level) || (meta ? meta.level : 0),
          cls: String(data.character_class || (meta ? meta.cls : "")),
          guild: String(data.character_guild_name || ""),
          img: String(data.character_image || ""),
          at: new Date().toISOString()
        };
        mainState.info = info;
        cacheMainInfo(info);
        if (info.img) { imgCache[ocid] = info.img; saveImgCache(); }
      } catch (e) {
        mainState.err = e && e.message ? e.message : "불러오지 못했어요";
      } finally {
        mainState.loading = false;
        renderMainChar();
      }
    }

    function apiMsg(id, text, kind) {
      const box = typeof id === "string" ? document.getElementById(id) : id;
      if (!box) return;
      box.textContent = text || "";
      box.className = "api-msg" + (kind ? " " + kind : "");
    }

    function worldServer(world) {
      return /챌린저스/.test(String(world || "")) ? "challengers" : "normal";
    }

    function flattenAccount(data) {
      const out = [];
      const accounts = Array.isArray(data && data.account_list) ? data.account_list : [];
      accounts.forEach(function (acc) {
        const list = Array.isArray(acc && acc.character_list) ? acc.character_list : [];
        list.forEach(function (c) {
          if (!c || !c.ocid) return;
          out.push({
            ocid: String(c.ocid),
            name: String(c.character_name || ""),
            world: String(c.world_name || (acc.world_name || "")),
            cls: String(c.character_class || ""),
            level: Number(c.character_level) || 0,
            server: worldServer(c.world_name || acc.world_name)
          });
        });
      });
      return out;
    }

    function charsOfServer(server) {
      return apiState.chars.filter(function (c) { return c.server === server; });
    }

    function saveCachedChars() {
      try { localStorage.setItem(API_CACHE_STORE, JSON.stringify(apiState.chars)); } catch (e) {}
    }

    function loadCachedChars() {
      try {
        const raw = JSON.parse(localStorage.getItem(API_CACHE_STORE));
        if (Array.isArray(raw) && raw.length) {
          apiState.chars = raw.filter(function (c) { return c && c.ocid; });
          apiState.loaded = apiState.chars.length > 0;
          return apiState.loaded;
        }
      } catch (e) {}
      return false;
    }

    function findCalcCharByName(server, name) {
      const list = crystal.chars[server] || [];
      for (let i = 0; i < list.length; i++) {
        if ((list[i].name || "") === name) return list[i];
      }
      return null;
    }

    function apiWorlds(server) {
      const map = {};
      charsOfServer(server).forEach(function (c) {
        const w = c.world || "월드 미상";
        map[w] = (map[w] || 0) + 1;
      });
      return Object.keys(map).map(function (w) {
        return { world: w, n: map[w] };
      }).sort(function (x, y) {
        return y.n - x.n || x.world.localeCompare(y.world, "ko");
      });
    }

    /* 지금 서버 탭 + 월드 + 검색어 + 정렬을 적용한 목록 */
    function filteredApiChars() {
      const q = String(apiState.q || "").trim().toLowerCase();
      let list = charsOfServer(apiState.tab).slice();
      if (apiState.world !== "all") {
        list = list.filter(function (c) { return (c.world || "월드 미상") === apiState.world; });
      }
      if (q) {
        list = list.filter(function (c) {
          return (String(c.name || "") + " " + String(c.cls || "")).toLowerCase().indexOf(q) >= 0;
        });
      }
      if (apiState.sort === "name") {
        list.sort(function (x, y) { return String(x.name || "").localeCompare(String(y.name || ""), "ko"); });
      } else {
        list.sort(function (x, y) {
          return (y.level - x.level) || String(x.name || "").localeCompare(String(y.name || ""), "ko");
        });
      }
      return list;
    }

    function renderApiWorldChips() {
      const box = document.getElementById("apiWorldChips");
      if (!box) return;
      const worlds = apiWorlds(apiState.tab);
      if (apiState.world !== "all" && !worlds.some(function (w) { return w.world === apiState.world; })) {
        apiState.world = "all";
      }
      box.innerHTML = "";
      function chip(label, value, n) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "world-chip" + (apiState.world === value ? " active" : "");
        b.setAttribute("aria-pressed", apiState.world === value ? "true" : "false");
        b.appendChild(document.createTextNode(label));
        b.appendChild(el("span", "wc-n", "(" + n + ")"));
        b.addEventListener("click", function () {
          apiState.world = value;
          renderApiChars();
        });
        box.appendChild(b);
      }
      chip("전체", "all", charsOfServer(apiState.tab).length);
      worlds.forEach(function (w) { chip(w.world, w.world, w.n); });
    }

    /* 지금 보이는(필터된) 캐릭터만 한 번에 체크 */
    function apiSelectAllFiltered() {
      const list = filteredApiChars();
      const sel = apiState.sel[apiState.tab] || (apiState.sel[apiState.tab] = []);
      let added = 0, skipped = 0;
      list.forEach(function (c) {
        if (sel.indexOf(c.ocid) >= 0) return;
        if (sel.length >= MAX_CHARS) { skipped += 1; return; }
        sel.push(c.ocid);
        added += 1;
      });
      renderApiChars();
      if (skipped) showToast(added + "개 선택 · 서버당 " + MAX_CHARS + "개까지만 넣을 수 있어 " + skipped + "개는 제외됐어요", false);
      else if (added) showToast(added + "개 선택했어요", false);
      else showToast("이미 다 선택돼 있어요", false);
    }

    function renderApiChars() {
      const box = document.getElementById("apiCharList");
      const row = document.getElementById("apiImportRow");
      const filters = document.getElementById("apiFilters");
      if (!box) return;
      const sel = apiState.sel[apiState.tab] || [];
      box.innerHTML = "";

      document.querySelectorAll("#apiServerTabs button").forEach(function (b) {
        b.classList.toggle("active", b.dataset.server === apiState.tab);
        const cnt = (apiState.sel[b.dataset.server] || []).length;
        b.textContent = (b.dataset.server === "normal" ? "일반 서버" : "챌린저스 서버") +
          (apiState.loaded ? " " + charsOfServer(b.dataset.server).length : "") +
          (cnt ? " · 선택 " + cnt : "");
      });

      if (filters) filters.classList.toggle("show", !!apiState.loaded);

      if (!apiState.loaded) {
        box.appendChild(el("div", "api-empty", "API 키를 저장하고 ‘불러오기’를 누르면 이 계정 캐릭터가 나옵니다."));
        if (row) row.style.display = "none";
        return;
      }

      renderApiWorldChips();

      const all = charsOfServer(apiState.tab);
      const list = filteredApiChars();

      const search = document.getElementById("apiSearch");
      if (search && search.value !== apiState.q) search.value = apiState.q;
      document.querySelectorAll("#apiSortSeg button").forEach(function (b) {
        b.classList.toggle("active", b.dataset.sort === apiState.sort);
      });

      const cnt = document.getElementById("apiFilterCount");
      if (cnt) cnt.textContent = "표시 " + list.length + " / " + all.length + "명 · 선택 " + sel.length + " / " + MAX_CHARS;
      const selAllBtn = document.getElementById("apiSelectAll");
      if (selAllBtn) selAllBtn.disabled = !list.length;
      const selNoneBtn = document.getElementById("apiSelectNone");
      if (selNoneBtn) selNoneBtn.disabled = !sel.length;

      if (!all.length) {
        box.appendChild(el("div", "api-empty", apiState.tab === "challengers"
          ? "챌린저스 서버 캐릭터가 없어요."
          : "일반 서버 캐릭터가 없어요."));
        if (row) row.style.display = "none";
        return;
      }
      if (!list.length) {
        box.appendChild(el("div", "api-empty", "조건에 맞는 캐릭터가 없어요. 월드를 ‘전체’로 바꾸거나 검색어를 지워 보세요."));
        if (row) row.style.display = "";
        apiMsg("apiImportMsg", "고를 캐릭터가 없어요", "");
        const importBtn0 = document.getElementById("apiImportBtn");
        if (importBtn0) importBtn0.disabled = !sel.length;
        return;
      }

      const mainOcid = getMainOcid();
      list.forEach(function (c) {
        const inCalc = findCalcCharByName(c.server, c.name);
        const isSel = sel.indexOf(c.ocid) >= 0;
        const full = sel.length >= MAX_CHARS && !isSel;
        const isMain = c.ocid === mainOcid;
        const item = document.createElement("label");
        item.className = "api-char" + (isSel ? " sel" : "") + (full ? " off" : "");

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = isSel;
        cb.disabled = full;
        cb.addEventListener("change", function () {
          const arr = apiState.sel[apiState.tab] || (apiState.sel[apiState.tab] = []);
          const at = arr.indexOf(c.ocid);
          if (cb.checked && at < 0) {
            if (arr.length >= MAX_CHARS) { cb.checked = false; showToast("서버당 최대 " + MAX_CHARS + "개까지 넣을 수 있어요", false); return; }
            arr.push(c.ocid);
          } else if (!cb.checked && at >= 0) {
            arr.splice(at, 1);
          }
          renderApiChars();
        });

        const main = el("div", "api-char-main");
        main.appendChild(el("b", "", c.name));
        main.appendChild(el("span", "", [c.world, c.cls, "Lv." + c.level].filter(Boolean).join(" · ")));

        const tag = el("span", "api-char-tag" + (inCalc ? " on" : ""), inCalc ? "✓ 등록됨" : "새로 추가");
        tag.title = inCalc ? "이미 계산기에 들어 있는 캐릭터" : "계산기에 아직 없음";

        const star = document.createElement("button");
        star.type = "button";
        star.className = "api-main-btn" + (isMain ? " on" : "");
        star.textContent = isMain ? "★" : "☆";
        star.title = isMain ? "지금 대표 캐릭터" : "대표 캐릭터로 지정";
        star.setAttribute("aria-label", (c.name || "캐릭터") + " 대표 캐릭터로 지정");
        star.setAttribute("aria-pressed", isMain ? "true" : "false");
        star.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (isMain) { showToast("이미 대표 캐릭터예요", false); return; }
          setMainChar(c);
        });

        item.appendChild(cb);
        item.appendChild(makeAvatar(imgOfOcid(c.ocid), c.name, "sm"));
        item.appendChild(main);
        item.appendChild(tag);
        item.appendChild(star);
        box.appendChild(item);
      });

      if (row) row.style.display = "";
      const totalSel = (apiState.sel.normal || []).length + (apiState.sel.challengers || []).length;
      apiMsg("apiImportMsg", totalSel ? "선택 " + totalSel + "개 (서버당 최대 " + MAX_CHARS + ")" : "넣을 캐릭터를 체크해 주세요", "");
      const importBtn = document.getElementById("apiImportBtn");
      if (importBtn) importBtn.disabled = totalSel === 0;
    }

    function importApiChars() {
      let added = 0, linked = 0;
      const fullServers = [];
      ["normal", "challengers"].forEach(function (server) {
        const sel = apiState.sel[server] || [];
        if (!sel.length) return;
        const list = crystal.chars[server] || (crystal.chars[server] = []);
        sel.forEach(function (ocid) {
          const meta = apiState.chars.filter(function (c) { return c.ocid === ocid; })[0];
          if (!meta) return;
          const exist = findCalcCharByName(server, meta.name);
          if (exist) {
            const changed = exist.ocid !== meta.ocid || exist.world !== meta.world;
            exist.ocid = meta.ocid;
            exist.world = meta.world;
            if (changed) linked += 1;
            return;
          }
          if (list.length >= MAX_CHARS) {
            if (fullServers.indexOf(server) < 0) fullServers.push(server);
            return;
          }
          const ch = makeChar(meta.name);
          ch.ocid = meta.ocid;
          ch.world = meta.world;
          list.push(ch);
          added += 1;
        });
        crystal.active[server] = undefined;
        saveChars(server);
      });

      renderCrystal();
      renderApiChars();
      lastSyncInfo = "";
      renderApiBits();

      let msg = added || linked
        ? "계산기에 넣었어요 · 새로 " + added + "개, 연결 " + linked + "개"
        : "새로 넣을 캐릭터가 없어요 (이미 다 들어 있음)";
      if (fullServers.length) {
        msg += " · " + fullServers.map(function (s) { return s === "normal" ? "일반" : "챌린저스"; }).join("·") + " 서버는 10개가 꽉 찼어요";
      }
      apiMsg("apiImportMsg", msg, added || linked ? "ok" : "");
      showToast(msg, false);

      /* 넣은 캐릭터의 얼굴을 한 번만 받아 와서 캐시 (다음부터는 저장된 걸 그대로 쓴다) */
      if (getApiKey()) {
        const needImg = [];
        ["normal", "challengers"].forEach(function (server) {
          (crystal.chars[server] || []).forEach(function (ch) {
            if (ch.ocid && !imgOf(ch)) needImg.push(ch);
          });
        });
        if (needImg.length) {
          apiMsg("apiImportMsg", msg + " · 캐릭터 얼굴 불러오는 중…", "busy");
          fetchCharImages(needImg.slice(0, 20)).then(function (n) {
            renderCrystal();
            renderApiChars();
            apiMsg("apiImportMsg", msg + (n ? " · 얼굴 " + n + "개 준비됨" : ""), "ok");
          });
        }
      }
    }

    function renderApiBits() {
      const key = getApiKey();
      const dot = document.getElementById("apiNavDot");
      if (dot) {
        dot.classList.toggle("on", !!key);
        dot.title = key ? "API 키 저장됨" : "API 키 없음";
      }
      const st = document.getElementById("apiStatus");
      if (st) {
        st.textContent = key ? "키 저장됨" : "키 없음";
        st.className = "api-status" + (key ? " on" : "");
      }
      const syncBtn = document.getElementById("syncNowBtn");
      if (syncBtn) syncBtn.style.display = key ? "" : "none";
      const hint = document.getElementById("csApiHint");
      if (hint) {
        if (!key) {
          hint.innerHTML = 'API 키를 저장하면 인게임 클리어가 자동 반영돼요 · <a id="csApiLink">🔑 넥슨 API 연동</a>';
        } else if (lastSyncInfo) {
          hint.textContent = lastSyncInfo;
        } else {
          hint.textContent = "ocid가 있는 캐릭터를 스케줄러와 맞춰요 (캐릭터당 약 0.3초)";
        }
      }
      const delBtn = document.getElementById("apiDeleteBtn");
      if (delBtn) delBtn.disabled = !key;
    }

    function renderApiView() {
      const input = document.getElementById("apiKeyInput");
      if (input) {
        const key = getApiKey();
        if (key && !input.value) input.value = key;
        input.type = "password";
        const tg = document.getElementById("apiKeyToggle");
        if (tg) tg.textContent = "보기";
      }
      if (!apiState.loaded && getApiKey()) loadCachedChars();
      if (getApiKey() && !mainState.info) {
        const cached = getCachedMainInfo();
        if (cached) mainState.info = cached;
      }
      if (!getApiKey()) {
        mainState.info = null;
        mainState.err = "";
      }
      renderApiBits();
      renderMainChar();
      renderApiChars();
    }

    async function apiSaveAndTest() {
      const input = document.getElementById("apiKeyInput");
      const key = input ? String(input.value || "").trim() : "";
      if (!key) { apiMsg("apiMsg", "키를 먼저 붙여넣어 주세요", "err"); return; }
      apiMsg("apiMsg", "연결 확인 중…", "busy");
      const btn = document.getElementById("apiSaveBtn");
      if (btn) btn.disabled = true;
      try {
        const data = await nexonGet("/character/list", key);
        storeApiKey(key);
        apiState.chars = flattenAccount(data);
        apiState.loaded = true;
        apiState.sel = { normal: [], challengers: [] };
        apiState.world = "all";
        apiState.q = "";
        apiState.tab = apiState.chars.some(function (c) { return c.server === "normal"; }) ? "normal" : "challengers";
        saveCachedChars();
        renderApiChars();
        const n = apiState.chars.length;
        apiMsg("apiMsg", n ? "연결 성공 · 캐릭터 " + n + "개를 찾았어요" : "연결 성공 · 이 계정에 캐릭터가 없어요", "ok");
        renderApiBits();
        showToast("API 연결 성공", false);
        fetchMainChar({ force: true });
      } catch (e) {
        apiMsg("apiMsg", e.message || "연결에 실패했어요", "err");
        const st = document.getElementById("apiStatus");
        if (st) { st.textContent = "연결 실패"; st.className = "api-status err"; }
      } finally {
        if (btn) btn.disabled = false;
      }
    }

    async function apiFetchChars() {
      const key = getApiKey();
      if (!key) { apiMsg("apiMsg", "API 키를 먼저 저장해 주세요", "err"); return; }
      const btn = document.getElementById("apiListBtn");
      if (btn) btn.disabled = true;
      apiMsg("apiImportMsg", "불러오는 중…", "busy");
      try {
        const data = await nexonGet("/character/list", key);
        apiState.chars = flattenAccount(data);
        apiState.loaded = true;
        apiState.sel = { normal: [], challengers: [] };
        apiState.world = "all";
        saveCachedChars();
        renderApiChars();
        apiMsg("apiMsg", "캐릭터 " + apiState.chars.length + "개를 불러왔어요", "ok");
        fetchMainChar({ force: true });
      } catch (e) {
        apiMsg("apiMsg", e.message || "불러오지 못했어요", "err");
      } finally {
        if (btn) btn.disabled = false;
      }
    }

    /* ---- 클리어 초기화 (이 서버 탭 전체) ---- */
    function resetClears() {
      const server = crystal.tab;
      const list = crystal.chars[server] || [];
      const items = [];
      let n = 0;
      list.forEach(function (ch) {
        const flags = {};
        let hit = false;
        Object.keys(ch.bosses || {}).forEach(function (bk) {
          const cfg = ch.bosses[bk];
          if (!cfg) return;
          flags[bk] = cfg.cleared === true;
          if (cfg.cleared === true) { cfg.cleared = false; hit = true; }
        });
        const mCleared = !!(ch.monthly && ch.monthly.cleared === true);
        if (mCleared) {
          ch.monthly.cleared = false;
          hit = true;
        }
        if (hit) n += 1;
        items.push({ server: server, chId: ch.id, flags: flags, monthly: mCleared });
      });
      if (!n) {
        showToast("초기화할 클리어 표시가 없어요", false);
        return;
      }
      lastUndo = { type: "clear", items: items };
      saveChars(server);
      renderCrystal();
      showToast("클리어 표시를 초기화했어요 · " + (server === "normal" ? "일반" : "챌린저스") + " " + n + "캐릭터", true);
    }

    /* ---- 프리셋 / 되돌리기 ---- */
    let lastUndo = null;
    let toastTimer = null;

    function showToast(msg, canUndo, holdMs) {
      const toast = document.getElementById("toast");
      document.getElementById("toastText").textContent = msg;
      document.getElementById("toastUndo").style.display = canUndo && lastUndo ? "inline-block" : "none";
      toast.classList.add("show");
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toast.classList.remove("show");
      }, holdMs || (canUndo ? 5200 : 2600));
    }

    function applyPreset(ch, preset) {
      lastUndo = { chId: ch.id, bosses: JSON.parse(JSON.stringify(ch.bosses)) };
      if (preset.mode === "replace") {
        Object.keys(ch.bosses).forEach(function (bk) { ch.bosses[bk].on = false; });
      }
      Object.keys(preset.set).forEach(function (bk) {
        const boss = BOSS_MAP[bk];
        if (!boss) return;
        const p = Math.min(Math.max(preset.set[bk][1] || 1, 1), boss.max);
        /* 이미 완료한 보스의 클리어 표시는 프리셋을 바꿔도 유지 */
        const wasCleared = !!(ch.bosses[bk] && ch.bosses[bk].cleared === true);
        ch.bosses[bk] = { d: preset.set[bk][0], p: p, on: true, cleared: wasCleared };
      });
      crystal.active[crystal.tab] = ch.id;
      saveChars(crystal.tab);
      renderCrystal();
      showToast(preset.name + " 적용됨", true);
    }

    /* 오른쪽 현황에서 캐릭터를 누르면 왼쪽 해당 캐릭터로 이동 */
    function focusChar(id) {
      crystal.active[crystal.tab] = id;
      renderCrystal();
      const card = document.querySelector('.char-card[data-id="' + id + '"]');
      if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    /* 90개 초과 목록 펼치기/접기 */
    const capToggleBtn = document.getElementById("capToggle");
    if (capToggleBtn) {
      capToggleBtn.addEventListener("click", function () {
        crystal.capOpen = !crystal.capOpen;
        refreshCrystal();
      });
    }

    document.getElementById("toastUndo").addEventListener("click", function () {
      if (!lastUndo) return;
      if (lastUndo.type === "bm-off") {
        const list = crystal.chars[lastUndo.server] || [];
        (lastUndo.items || []).forEach(function (it) {
          for (let i = 0; i < list.length; i++) {
            if (list[i].id !== it.id) continue;
            list[i].monthly = it.monthly;
            break;
          }
        });
        saveChars(lastUndo.server);
        lastUndo = null;
        renderCrystal();
        document.getElementById("toast").classList.remove("show");
        showToast("검마 설정을 되돌렸어요", false);
        return;
      }
      if (lastUndo.type === "clear") {
        (lastUndo.items || []).forEach(function (it) {
          const list = crystal.chars[it.server] || [];
          for (let i = 0; i < list.length; i++) {
            if (list[i].id !== it.chId) continue;
            const ch = list[i];
            Object.keys(it.flags || {}).forEach(function (bk) {
              if (ch.bosses[bk]) ch.bosses[bk].cleared = it.flags[bk] === true;
            });
            if (ch.monthly) ch.monthly.cleared = it.monthly === true;
            break;
          }
          saveChars(it.server);
        });
        renderCrystal();
        lastUndo = null;
        document.getElementById("toast").classList.remove("show");
        return;
      }
      const chars = crystal.chars[crystal.tab];
      let target = null;
      for (let i = 0; i < chars.length; i++) {
        if (chars[i].id === lastUndo.chId) { target = chars[i]; break; }
      }
      if (target) {
        target.bosses = lastUndo.bosses;
        if (lastUndo.monthly) target.monthly = lastUndo.monthly;
        saveChars(crystal.tab);
        renderCrystal();
      }
      lastUndo = null;
      document.getElementById("toast").classList.remove("show");
    });

    /* ============================================================
       🎛️ 빠른 리모콘 — 활성 캐릭터 검마 원클릭 + 실행 버튼
       ============================================================ */
    const QR_COLLAPSE_KEY = STORAGE_PREFIX + "remoteCollapsed";
    let qrAvaKey = "";

    /* 리모콘이 조작할 캐릭터: 지금 펼쳐 둔(활성) 캐릭터, 없으면 첫 캐릭터 */
    function qrChar() {
      const chars = crystal.chars[crystal.tab] || [];
      const id = crystal.active[crystal.tab];
      for (let i = 0; i < chars.length; i++) if (chars[i].id === id) return chars[i];
      return chars[0] || null;
    }

    function qrBmText(m) {
      if (!m || m.on !== true) return "검마 끔";
      return (m.d === "extreme" ? "익스트림" : "하드") + " " + monthlyParty(m) + "인 · " + fmtCompact(monthlyValue(m));
    }

    function refreshQuickRemote() {
      const box = document.getElementById("quickRemote");
      if (!box) return;
      const ch = qrChar();
      const chars = crystal.chars[crystal.tab] || [];
      const m = ch ? (ch.monthly || newMonthly()) : newMonthly();
      const on = !!ch && m.on === true;
      const party = monthlyParty(m);

      const srv = document.getElementById("qrSrv");
      if (srv) srv.textContent = crystal.tab === "challengers" ? "챌린저스" : "일반";

      const nm = document.getElementById("qrName");
      if (nm) nm.textContent = ch ? (ch.name || "캐릭터") : "캐릭터 없음";

      const meta = document.getElementById("qrMeta");
      if (meta) {
        if (!ch) {
          meta.textContent = "캐릭터를 먼저 추가해 주세요";
        } else {
          const keys = onBossKeys(ch);
          const done = keys.filter(function (bk) { return ch.bosses[bk] && ch.bosses[bk].cleared === true; }).length;
          meta.textContent = (ch.world ? ch.world + " · " : "") + "주간 " + keys.length + "/" + CHAR_WEEKLY_LIMIT +
            (done ? " · 완료 " + done : "");
        }
      }

      const val = document.getElementById("qrVal");
      if (val) {
        val.textContent = qrBmText(m);
        val.classList.toggle("off", !on);
        val.title = on ? "검마 1인당 " + fmtNum(monthlyValue(m)) + " 메소" : "이번 주 검마 계산에서 빠졌어요";
      }

      /* 얼굴 — 캐릭터나 이미지가 바뀌 때만 다시 그린다(입력할 때마다 깜박이지 않게) */
      const ava = document.getElementById("qrAva");
      if (ava) {
        const url = ch ? imgOf(ch) : "";
        const key = (ch ? ch.id : "-") + "|" + url;
        if (key !== qrAvaKey) {
          qrAvaKey = key;
          ava.innerHTML = "";
          ava.className = "qr-ava char-av";
          if (url) {
            const img = document.createElement("img");
            img.alt = "";
            img.decoding = "async";
            img.addEventListener("error", function () {
              img.remove();
              ava.textContent = initialOf(ch && ch.name);
            });
            img.src = url;
            ava.appendChild(img);
          } else {
            ava.textContent = initialOf(ch && ch.name);
          }
        }
      }

      const led = document.getElementById("qrLed");
      if (led) led.classList.toggle("on", on);

      document.querySelectorAll("#qrDiffKeys .qr-key[data-bm]").forEach(function (b) {
        const k = b.dataset.bm;
        const act = k === "off" ? (!!ch && !on) : (!!ch && on && m.d === k);
        b.classList.toggle("on", act);
        b.setAttribute("aria-pressed", act ? "true" : "false");
        b.disabled = !ch;
      });

      document.querySelectorAll("#qrPartyKeys .qr-key").forEach(function (b) {
        const act = !!ch && on && Number(b.dataset.party) === party;
        b.classList.toggle("on", act);
        b.setAttribute("aria-pressed", act ? "true" : "false");
        b.disabled = !ch;
      });

      const clr = document.getElementById("qrClear");
      if (clr) {
        const act = !!ch && m.cleared === true;
        clr.classList.toggle("on", act);
        clr.setAttribute("aria-pressed", act ? "true" : "false");
        clr.title = act ? "이번 주 검은 마법사 완료 표시됨 — 누르면 해제" : "이번 주 검은 마법사 처치 완료 표시";
        clr.disabled = !ch;
      }

      const allOff = document.getElementById("qrAllOff");
      if (allOff) {
        const n = chars.filter(function (c) { return c.monthly && c.monthly.on === true; }).length;
        allOff.disabled = n === 0;
        allOff.title = n
          ? "이 서버에서 검마를 켜둔 " + n + "명 전부 끄기 (토스트에서 되돌릴 수 있어요)"
          : "이 서버에 켜둔 검마가 없어요";
      }
    }

    function qrToastBm(ch, suffix) {
      showToast((ch.name || "캐릭터") + " · " + suffix, false);
    }

    /* 끄기 / 하드 / 익스트림 */
    function qrBmSet(dk) {
      if (dk !== "off" && dk !== "hard" && dk !== "extreme") return;
      const ch = qrChar();
      if (!ch) return;
      const m = ch.monthly || (ch.monthly = newMonthly());
      if (dk === "off") {
        m.on = false;
        m.decided = "skip";
        m.pending = null;
        saveChars(crystal.tab);
        renderCrystal();
        qrToastBm(ch, "검마 끄기");
        return;
      }
      m.d = dk === "extreme" ? "extreme" : "hard";
      m.on = true;
      m.decided = "add";
      m.pending = null;
      saveChars(crystal.tab);
      renderCrystal();
      qrToastBm(ch, (m.d === "extreme" ? "익스트림" : "하드") + " " + monthlyParty(m) + "인 · 1인당 " + fmtCompact(monthlyValue(m)));
    }

    /* 검마 인원 */
    function qrBmParty(p) {
      const ch = qrChar();
      if (!ch) return;
      const m = ch.monthly || (ch.monthly = newMonthly());
      m.p = Math.min(Math.max(Number(p) || 1, 1), BLACK_MAGE.max);
      m.on = true;
      m.decided = "add";
      m.pending = null;
      saveChars(crystal.tab);
      renderCrystal();
      qrToastBm(ch, (m.d === "extreme" ? "익스트림" : "하드") + " " + monthlyParty(m) + "인 · 1인당 " + fmtCompact(monthlyValue(m)));
    }

    /* 검마 완료 토글 */
    function qrBmClear() {
      const ch = qrChar();
      if (!ch) return;
      const m = ch.monthly || (ch.monthly = newMonthly());
      if (m.on !== true) m.on = true;
      m.decided = "add";
      m.pending = null;
      m.cleared = !(m.cleared === true);
      saveChars(crystal.tab);
      refreshCrystal();
      qrToastBm(ch, m.cleared ? "검마 완료 ✓" : "검마 완료 해제");
    }

    /* 이 서버에서 검마를 켜둔 캐릭터 전체 끄기 (되돌리기 가능) */
    function qrAllBmOff() {
      const server = crystal.tab;
      const list = crystal.chars[server] || [];
      const items = [];
      list.forEach(function (ch) {
        if (!ch.monthly || ch.monthly.on !== true) return;
        items.push({ id: ch.id, monthly: JSON.parse(JSON.stringify(ch.monthly)) });
        ch.monthly.on = false;
        ch.monthly.decided = "skip";
        ch.monthly.pending = null;
      });
      if (!items.length) {
        showToast("이 서버에 검마를 켜둔 캐릭터가 없어요", false);
        return;
      }
      lastUndo = { type: "bm-off", server: server, items: items };
      saveChars(server);
      renderCrystal();
      showToast("검마 켜둔 " + items.length + "명 끄기 · " + (server === "normal" ? "일반" : "챌린저스"), true);
    }

    function setQrCollapsed(v) {
      const box = document.getElementById("quickRemote");
      const btn = document.getElementById("qrFold");
      if (!box || !btn) return;
      box.classList.toggle("collapsed", !!v);
      btn.textContent = v ? "펼치기 ▾" : "접기 ▴";
      btn.setAttribute("aria-expanded", v ? "false" : "true");
      btn.setAttribute("aria-label", v ? "빠른 리모콘 펼치기" : "빠른 리모콘 접기");
      try { localStorage.setItem(QR_COLLAPSE_KEY, v ? "1" : ""); } catch (e) {}
    }

    (function initQuickRemote() {
      const box = document.getElementById("quickRemote");
      if (!box) return;

      let collapsed = false;
      try { collapsed = localStorage.getItem(QR_COLLAPSE_KEY) === "1"; } catch (e) {}
      setQrCollapsed(collapsed);

      document.getElementById("qrFold").addEventListener("click", function () {
        setQrCollapsed(!box.classList.contains("collapsed"));
      });

      document.getElementById("qrWho").addEventListener("click", function () {
        const ch = qrChar();
        if (!ch) return;
        setQrCollapsed(false);
        focusChar(ch.id);
      });
      document.getElementById("qrWho").addEventListener("keydown", function (e) {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        this.click();
      });

      document.querySelectorAll("#qrDiffKeys .qr-key[data-bm]").forEach(function (b) {
        b.addEventListener("click", function () { qrBmSet(b.dataset.bm); });
      });
      document.querySelectorAll("#qrPartyKeys .qr-key[data-party]").forEach(function (b) {
        b.addEventListener("click", function () { qrBmParty(Number(b.dataset.party)); });
      });

      document.getElementById("qrClear").addEventListener("click", qrBmClear);
      document.getElementById("qrAllOff").addEventListener("click", qrAllBmOff);
      document.getElementById("qrSync").addEventListener("click", function () { runBossSync("panel"); });
      document.getElementById("qrReset").addEventListener("click", resetClears);
      document.getElementById("qrTop").addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      refreshQuickRemote();
    })();

    /* ============================================================
       🔑 API 연동 / 클리어 이벤트
       ============================================================ */
    document.querySelectorAll("#apiServerTabs button").forEach(function (b) {
      b.addEventListener("click", function () {
        apiState.tab = b.dataset.server;
        renderApiChars();
      });
    });

    (function initApiView() {
      const saveBtn = document.getElementById("apiSaveBtn");
      if (saveBtn) saveBtn.addEventListener("click", apiSaveAndTest);

      const toggle = document.getElementById("apiKeyToggle");
      const input = document.getElementById("apiKeyInput");
      if (toggle && input) {
        toggle.addEventListener("click", function () {
          const showing = input.type === "text";
          input.type = showing ? "password" : "text";
          toggle.textContent = showing ? "보기" : "가리기";
        });
      }
      if (input) {
        input.addEventListener("keydown", function (e) {
          if (e.key === "Enter") { e.preventDefault(); apiSaveAndTest(); }
        });
      }

      let delArm = 0;
      const delBtn = document.getElementById("apiDeleteBtn");
      if (delBtn) {
        delBtn.addEventListener("click", function () {
          if (!getApiKey()) { showToast("저장된 키가 없어요", false); return; }
          if (!delArm || Date.now() - delArm > 4500) {
            delArm = Date.now();
            delBtn.textContent = "한 번 더 누르면 삭제";
            setTimeout(function () {
              if (Date.now() - delArm >= 4500) delBtn.textContent = "키 삭제";
            }, 4600);
            return;
          }
          delArm = 0;
          delBtn.textContent = "키 삭제";
          storeApiKey("");
          if (input) input.value = "";
          try { localStorage.removeItem(API_CACHE_STORE); } catch (e) {}
          apiState.chars = [];
          apiState.loaded = false;
          apiState.sel = { normal: [], challengers: [] };
          apiState.world = "all";
          apiState.q = "";
          mainState.info = null;
          mainState.err = "";
          cacheMainInfo(null);
          setMainOcid("");
          renderMainChar();
          renderApiChars();
          apiMsg("apiMsg", "키를 삭제했어요. 계산기의 캐릭터·클리어 표시는 그대로 남습니다.", "");
          showToast("API 키를 삭제했어요", false);
        });
      }

      const listBtn = document.getElementById("apiListBtn");
      if (listBtn) listBtn.addEventListener("click", apiFetchChars);

      const search = document.getElementById("apiSearch");
      if (search) {
        search.addEventListener("input", function () {
          apiState.q = String(search.value || "");
          renderApiChars();
        });
        search.addEventListener("search", function () {
          apiState.q = String(search.value || "");
          renderApiChars();
        });
      }

      document.querySelectorAll("#apiSortSeg button").forEach(function (b) {
        b.addEventListener("click", function () {
          apiState.sort = b.dataset.sort === "name" ? "name" : "level";
          try { localStorage.setItem(STORAGE_PREFIX + "api_sort", apiState.sort); } catch (e) {}
          renderApiChars();
        });
      });

      const selAll = document.getElementById("apiSelectAll");
      if (selAll) selAll.addEventListener("click", apiSelectAllFiltered);

      const selNone = document.getElementById("apiSelectNone");
      if (selNone) selNone.addEventListener("click", function () {
        if (!(apiState.sel[apiState.tab] || []).length) { showToast("선택한 캐릭터가 없어요", false); return; }
        apiState.sel[apiState.tab] = [];
        renderApiChars();
        showToast("선택을 해제했어요", false);
      });

      const importBtn = document.getElementById("apiImportBtn");
      if (importBtn) importBtn.addEventListener("click", importApiChars);

      const apiSyncBtn = document.getElementById("apiSyncBtn");
      if (apiSyncBtn) apiSyncBtn.addEventListener("click", function () { runBossSync("api"); });

      const panelSyncBtn = document.getElementById("syncNowBtn");
      if (panelSyncBtn) panelSyncBtn.addEventListener("click", function () { runBossSync("panel"); });

      const resetBtn = document.getElementById("clearResetBtn");
      if (resetBtn) resetBtn.addEventListener("click", resetClears);

      /* 요약 패널 안의 ‘넥슨 API 연동’ 링크 */
      document.addEventListener("click", function (e) {
        const t = e.target;
        if (t && t.id === "csApiLink") {
          e.preventDefault();
          setView("api");
        }
      });

      /* 앱을 열 때 이미 연결된 키가 있으면 캐시된 대표 캐릭터를 바로 보여줌 */
      if (getApiKey() && !mainState.info) {
        const cached = getCachedMainInfo();
        if (cached) mainState.info = cached;
      }
      renderMainChar();
    })();

    /* ---- 이벤트 ---- */
    document.querySelectorAll("#serverTabs button").forEach(function (b) {
      b.addEventListener("click", function () {
        crystal.tab = b.dataset.server;
        localStorage.setItem(CRY_PREFIX + "tab", crystal.tab);
        renderCrystal();
      });
    });

    document.getElementById("addCharBtn").addEventListener("click", function () {
      const chars = crystal.chars[crystal.tab];
      if (chars.length >= MAX_CHARS) {
        showToast("캐릭터는 최대 10개까지예요", false);
        return;
      }
      const ch = makeChar("캐릭터 " + (chars.length + 1));
      chars.push(ch);
      crystal.active[crystal.tab] = ch.id;
      saveChars(crystal.tab);
      renderCrystal();
      const cards = document.querySelectorAll(".char-card");
      if (cards.length) {
        cards[cards.length - 1].scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    /* ============================================================
       저장 · 백업
       ============================================================ */
    const LAST_SAVED_KEY = CRY_PREFIX + "lastSaved";
    let lastBackupUrl = null;

    function hhmm(iso) {
      const t = new Date(iso);
      if (isNaN(t.getTime())) return "";
      const h = String(t.getHours()).padStart(2, "0");
      const mi = String(t.getMinutes()).padStart(2, "0");
      const sameDay = t.toDateString() === new Date().toDateString();
      return (sameDay ? "" : (t.getMonth() + 1) + "/" + t.getDate() + " ") + h + ":" + mi;
    }

    function markSaved() {
      let iso = "";
      try {
        iso = new Date().toISOString();
        localStorage.setItem(LAST_SAVED_KEY, iso);
      } catch (e) { return; }
      const t = document.getElementById("saveTime");
      if (t) {
        t.textContent = "저장됨 · " + hhmm(iso);
        t.classList.add("saved");
      }
    }

    function saveAll() {
      saveChars("normal");
      saveChars("challengers");
      try { localStorage.setItem(CRY_PREFIX + "tab", crystal.tab); } catch (e) {}
      markSaved();
    }

    function backupPayload() {
      return {
        app: "maple-boss-split",
        kind: "crystal-backup",
        version: 1,
        exportedAt: new Date().toISOString(),
        tab: crystal.tab,
        chars: {
          normal: crystal.chars.normal || [],
          challengers: crystal.chars.challengers || []
        },
        mesolog: (typeof window.mesoLogBackup === "function" ? window.mesoLogBackup() : null)
      };
    }

    function openExportPanel() {
      const panel = document.getElementById("exportPanel");
      const other = document.getElementById("importPanel");
      const opening = !panel.classList.contains("open");
      other.classList.remove("open");
      panel.classList.toggle("open", opening);
      if (!opening) return;

      const text = JSON.stringify(backupPayload());
      document.getElementById("backupBox").value = text;
      const a = document.getElementById("downloadBackup");
      try {
        if (lastBackupUrl) URL.revokeObjectURL(lastBackupUrl);
        lastBackupUrl = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        a.href = lastBackupUrl;
        a.download = "메이플-결정-백업-" + new Date().toISOString().slice(0, 10) + ".json";
      } catch (e) {}
    }

    function legacyCopy(box) {
      let ok = false;
      try {
        box.focus();
        box.select();
        ok = !!(document.execCommand && document.execCommand("copy"));
      } catch (e) { ok = false; }
      showToast(ok ? "백업 코드를 복사했어요" : "코드가 선택됐어요 · 길게 눌러 복사해 주세요", false);
    }

    function copyBackup() {
      const box = document.getElementById("backupBox");
      if (!box.value) openExportPanel();
      const text = box.value;
      if (!text) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          showToast("백업 코드를 복사했어요", false);
        }).catch(function () { legacyCopy(box); });
      } else {
        legacyCopy(box);
      }
    }

    function openImportPanel() {
      const panel = document.getElementById("importPanel");
      const other = document.getElementById("exportPanel");
      other.classList.remove("open");
      panel.classList.toggle("open");
      if (panel.classList.contains("open")) {
        const box = document.getElementById("importBox");
        box.value = "";
        setTimeout(function () { try { box.focus(); } catch (e) {} }, 60);
      }
    }

    function applyBackup(raw) {
      let data = null;
      try { data = JSON.parse(String(raw || "").trim()); } catch (e) { data = null; }
      if (data && data.mesolog) {
        try { if (typeof window.mesoLogRestore === "function") window.mesoLogRestore(data.mesolog); } catch (e) {}
      }
      const src = data && data.chars ? data.chars : (Array.isArray(data) ? { normal: data } : null);
      if (!src) {
        showToast("백업 코드를 읽지 못했어요 (JSON 형식 확인)", false);
        return;
      }
      let count = 0;
      ["normal", "challengers"].forEach(function (server) {
        const list = Array.isArray(src[server]) ? src[server].slice(0, MAX_CHARS) : [];
        if (!list.length) return;
        const chars = list.map(normalizeChar);
        chars.forEach(function (ch) { capCharBosses(ch); });
        crystal.chars[server] = chars;
        crystal.active[server] = undefined;
        count += chars.length;
      });
      if (!count) {
        showToast("불러올 캐릭터가 없어요", false);
        return;
      }
      if (data.tab === "normal" || data.tab === "challengers") {
        crystal.tab = data.tab;
        try { localStorage.setItem(CRY_PREFIX + "tab", crystal.tab); } catch (e) {}
      }
      saveAll();
      renderCrystal();
      document.getElementById("importPanel").classList.remove("open");
      document.getElementById("exportPanel").classList.remove("open");
      document.getElementById("importBox").value = "";
      showToast("백업을 불러왔어요 · 캐릭터 " + count + "개", false);
    }

    document.getElementById("saveNowBtn").addEventListener("click", function () {
      saveAll();
      const t = document.getElementById("saveTime");
      showToast("지금 저장했어요" + (t ? " · " + t.textContent.replace("저장됨 · ", "") : ""), false);
    });
    document.getElementById("exportBtn").addEventListener("click", openExportPanel);
    document.getElementById("importBtn").addEventListener("click", openImportPanel);
    document.getElementById("copyBackupBtn").addEventListener("click", copyBackup);
    document.getElementById("cancelImportBtn").addEventListener("click", function () {
      document.getElementById("importPanel").classList.remove("open");
    });
    document.getElementById("applyImportBtn").addEventListener("click", function () {
      applyBackup(document.getElementById("importBox").value);
    });
    document.getElementById("importFile").addEventListener("change", function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        const txt = String(reader.result || "");
        document.getElementById("importBox").value = txt;
        applyBackup(txt);
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    (function initSaveLabel() {
      const t = document.getElementById("saveTime");
      if (!t) return;
      let iso = "";
      try { iso = localStorage.getItem(LAST_SAVED_KEY) || ""; } catch (e) {}
      if (iso) {
        t.textContent = "저장됨 · " + hhmm(iso);
        t.classList.add("saved");
      } else {
        t.textContent = "아직 저장 기록 없음";
      }
    })();

    /* ============================================================
       맨 위로 버튼
       ============================================================ */
    (function initToTop() {
      const btn = document.getElementById("toTop");
      if (!btn) return;
      function sync() {
        btn.classList.toggle("show", window.scrollY > 300);
      }
      window.addEventListener("scroll", sync, { passive: true });
      document.addEventListener("scroll", sync, { passive: true, capture: true });
      btn.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      sync();
    })();

    /* ---- 검은 마법사 선택 모달 ---- */
    (function initBmModal() {
      const modal = document.getElementById("bmModal");
      if (!modal) return;
      /* 제목 앞 아이콘 — 앱의 검은 마법사 아이콘을 그대로 쓴다 */
      const ico = modal.querySelector(".bm-ico");
      if (ico) {
        ico.textContent = "";
        ico.appendChild(makeBossIcon("blackMage", BLACK_MAGE.name));
      }
      document.getElementById("bmModalX").addEventListener("click", closeBmModal);
      document.getElementById("bmLater").addEventListener("click", closeBmModal);
      document.getElementById("bmApply").addEventListener("click", applyBmChoices);
      document.getElementById("bmAllAdd").addEventListener("click", function () { bmModalSetAll("add"); });
      document.getElementById("bmAllSkip").addEventListener("click", function () { bmModalSetAll("skip"); });
      const openBtn = document.getElementById("bmPendingOpen");
      if (openBtn) openBtn.addEventListener("click", openBmModal);
      modal.addEventListener("click", function (e) {
        if (e.target === modal) closeBmModal();
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && modal.classList.contains("open")) closeBmModal();
      });
    })();

    /* ---- 시작 ---- */
    renderApiBits();
    renderCrystal();
    setView(localStorage.getItem(STORAGE_PREFIX + "view") || "split");
  