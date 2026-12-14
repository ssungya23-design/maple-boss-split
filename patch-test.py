import io

src = open('index.html', encoding='utf-8').read()

TEST_JS = r"""
<script>
/* ============================================================
   임시 테스트 하네스 (mock API) — 검증 후 삭제
   ============================================================ */
(function () {
  var FACE = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 64">' +
    '<rect width="48" height="64" fill="#efe2c9"/>' +
    '<circle cx="24" cy="16" r="10" fill="#f6d3ac"/>' +
    '<path d="M13 13c0-8 22-8 22 0 0 3-3 3-4 1-2-4-12-4-14 0-1 2-4 2-4-1z" fill="#31241a"/>' +
    '<rect x="18" y="24" width="12" height="14" rx="4" fill="#f6d3ac"/>' +
    '<path d="M8 64c0-16 8-22 16-22s16 6 16 22z" fill="#3f6fd8"/>' +
    '<path d="M16 44h16v6H16z" fill="#2c4fa8"/>' +
    '</svg>'
  );

  var CHARS = {
    'mock-main': { name: '김동준', world: '스카니아' },
    'mock-sub1': { name: '부캐1', world: '스카니아' },
    'mock-sub2': { name: '부캐2', world: '스카니아' }
  };

  var DAILY = [
    { content_name: '자쿰', difficulty: 'chaos', cycle: 'bossDaily', complete_flag: 'true' },
    { content_name: '매그너스', difficulty: 'hard', cycle: 'bossDaily', complete_flag: 'true' },
    { content_name: '파풀라투스', difficulty: 'chaos', cycle: 'bossDaily', complete_flag: 'true' },
    { content_name: '벨룸', difficulty: 'chaos', cycle: 'bossDaily', complete_flag: 'true' }
  ];

  var STATE = {};

  window.getApiKey = function () { return 'MOCK-KEY-FOR-TEST'; };

  window.nexonGet = function (path) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        var ocid = decodeURIComponent(String(path).split('ocid=')[1] || '');
        if (path.indexOf('/scheduler/character-state') === 0) {
          resolve({ character_name: (CHARS[ocid] || {}).name || '', boss_contents: STATE[ocid] || [] });
          return;
        }
        if (path.indexOf('/character/basic') === 0) {
          resolve({
            character_name: (CHARS[ocid] || {}).name || '캐릭터',
            world_name: (CHARS[ocid] || {}).world || '',
            character_level: 280,
            character_class: '아크메이지(불,독)',
            character_image: FACE
          });
          return;
        }
        resolve({});
      }, 90);
    });
  };

  var TWELVE = ['damien', 'suu', 'lucid', 'dusk', 'slime', 'will', 'dunkel',
                'verusHilla', 'kalos', 'seren', 'adversary', 'kaling'];

  function mkChar(id, ocid, name, keys) {
    var ch = makeChar(name);
    ch.id = id;
    ch.ocid = ocid;
    ch.world = '스카니아';
    ch.bosses = {};
    keys.forEach(function (bk) {
      var boss = BOSS_MAP[bk];
      ch.bosses[bk] = { d: boss.diffs[0][0], p: 1, on: true, cleared: false };
    });
    ch.monthly = newMonthly();
    return ch;
  }

  function seed() {
    crystal.tab = 'normal';
    crystal.chars.normal = [
      mkChar('ch-main', 'mock-main', '김동준', TWELVE),
      mkChar('ch-sub1', 'mock-sub1', '부캐1', ['zakum']),
      mkChar('ch-sub2', 'mock-sub2', '부캐2', [])
    ];
    crystal.chars.challengers = [];
    crystal.active.normal = 'ch-main';
    renderCrystal();
  }

  var out = document.createElement('div');
  out.id = 'mockOut';
  out.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:200;max-height:40vh;overflow:auto;' +
    'background:#161311;color:#f3efe8;font:12px/1.55 "JetBrains Mono",monospace;padding:10px 12px 14px;' +
    'border-top:2px solid #6d28d9;white-space:pre-wrap;';
  document.body.appendChild(out);

  var bar = document.createElement('div');
  bar.id = 'mockBar';
  bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:201;display:flex;gap:6px;flex-wrap:wrap;' +
    'background:#6d28d9;padding:7px 10px;font:700 12px/1.2 Pretendard,sans-serif;';
  function btn(label, fn) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = 'height:30px;padding:0 10px;border:0;border-radius:8px;background:#fff;color:#3b1d8f;' +
      'font:700 12px Pretendard,sans-serif;cursor:pointer;';
    b.addEventListener('click', fn);
    bar.appendChild(b);
    return b;
  }

  function say(t) { out.textContent = t; }
  function line(ok, text) { return (ok ? '✅ ' : '❌ ') + text + '\n'; }
  function S(ch, bk) { return ch.bosses[bk] || null; }

  window.__scenario1 = async function () {
    seed();
    STATE['mock-main'] = DAILY.concat([
      { content_name: '윌', difficulty: 'hard', cycle: 'bossWeekly', complete_flag: 'true' },
      { content_name: '찬란한 흉성', difficulty: 'normal', cycle: 'bossWeekly', complete_flag: 'true' },
      { content_name: '진 힐라', difficulty: 'hard', cycle: 'bossWeekly', complete_flag: 'false' }
    ]);
    STATE['mock-sub1'] = [{ content_name: '윌', difficulty: 'hard', cycle: 'bossWeekly', complete_flag: 'true' }];
    STATE['mock-sub2'] = [];
    await runBossSync('api');
    var ch = crystal.chars.normal[0];
    var sub = crystal.chars.normal[1];
    var t = '';
    t += '시나리오 1 — 일일 보스 무시 / 12개 꽉 참 교체\n\n';
    t += line(!S(ch, 'zakum'), '일일 자쿰(카오스)을 주간 클리어로 안 셈 — cleared=' + !!((S(ch, 'zakum') || {}).cleared));
    t += line(!S(ch, 'magnus'), '일일 매그너스 안 들어옴');
    t += line(!S(ch, 'papulatus') && !S(ch, 'vellum'), '일일 파풀라투스·벨룸도 무시');
    t += line(onBossKeys(ch).length === 12, '캐릭터당 12개 유지 — ' + onBossKeys(ch).length + '개');
    t += line(!!S(ch, 'hyungseong') && S(ch, 'hyungseong').on === true && S(ch, 'hyungseong').cleared === true, '클리어한 찬란한 흉성을 12개에 밀어넣음');
    t += line(!!S(ch, 'suu') && S(ch, 'suu').on === false, '가장 싼 미완료 스우를 빼고 교체 — 스우 on=' + ((S(ch, 'suu') || {}).on));
    t += line(S(ch, 'will').d === 'hard' && S(ch, 'will').cleared === true, '이미 켜둔 윌은 난이도를 하드로 갱신 — d=' + S(ch, 'will').d);
    t += line(!!S(sub, 'will') && S(sub, 'will').on === true, '부캐1은 자리가 남아 윌 자동 추가');
    t += '\n동기화 힌트: ' + document.getElementById('csApiHint').textContent + '\n';
    say(t);
  };

  window.__scenario2 = async function () {
    seed();
    STATE['mock-main'] = [{ content_name: '검은 마법사', difficulty: 'hard', cycle: 'bossMonthly', complete_flag: 'true' }];
    STATE['mock-sub1'] = [{ content_name: '검은 마법사', difficulty: 'extreme', cycle: 'bossMonthly', complete_flag: 'true' }];
    STATE['mock-sub2'] = [];
    await runBossSync('api');
    say('시나리오 2 — 검은 마법사는 조용히 안 넣고 선택창을 띄운다\n\n' +
        line(document.getElementById('bmModal').classList.contains('open'), '선택창이 떴다') +
        line(!crystal.chars.normal[0].monthly.on, '김동준 검마 on 자동 켜짐 없음') +
        line(!crystal.chars.normal[1].monthly.on, '부캐1 검마 on 자동 켜짐 없음') +
        line((limitStats('normal').bmCountedCount || 0) === 0, '90개 집계에 몰래 들어간 검마 0개') +
        '선택 대기(pending): ' + pendingBmChars().length + '명\n');
  };

  window.__scenario3 = async function () {
    seed();
    STATE['mock-main'] = [{ content_name: '검은 마법사', difficulty: 'hard', cycle: 'bossMonthly', complete_flag: 'true' }];
    STATE['mock-sub1'] = [];
    STATE['mock-sub2'] = [];
    await runBossSync('api');
    var opened1 = document.getElementById('bmModal').classList.contains('open');
    bmModalSetAll('skip');
    applyBmChoices();
    var m1 = crystal.chars.normal[0].monthly;
    await runBossSync('api');
    var reopened = document.getElementById('bmModal').classList.contains('open');
    say('시나리오 3 — 제외를 고르면 다시 묻지 않는다\n\n' +
        line(opened1, '처음엔 선택창이 떴다') +
        line(m1.on === false && m1.cleared === false, '제외 선택 → 검마 off 유지') +
        line(!reopened, '재동기화해도 선택창이 다시 안 뜬다') +
        line((limitStats('normal').bmCountedCount || 0) === 0, '90개 집계에 들어간 검마 0개') +
        '히트: ' + document.getElementById('csApiHint').textContent + '\n');
  };

  window.__afterApply = function () {
    var ch = crystal.chars.normal[0];
    var sub = crystal.chars.normal[1];
    document.getElementById('mockOut').textContent += '\n적용 후: 김동준 on=' + !!ch.monthly.on +
      ' clear=' + !!ch.monthly.cleared + ' d=' + ch.monthly.d +
      ' / 부캐1 on=' + !!sub.monthly.on + ' clear=' + !!sub.monthly.cleared + '\n';
  };

  var hideBtn;
  btn('① 일일 보스 무시 · 12개 교체', function () { say('동기화 중…'); window.__scenario1(); });
  btn('② 검은 마법사 선택창', function () { say('동기화 중…'); window.__scenario2(); });
  btn('③ 제외 후 재동기화', function () { say('확인 중…'); window.__scenario3(); });
  btn('④ 선택 적용', function () { applyBmChoices(); setTimeout(window.__afterApply, 60); });
  btn('⑤ 테스트 바 숨기기', function () {
    bar.style.display = 'none';
    out.style.display = 'none';
    document.getElementById('bmModal').style.paddingTop = '0';
  });
  btn('⑥ 처음 상태로', function () { seed(); say('시드 리셋'); });

  document.body.appendChild(bar);
})();
</script>
</body>"""

assert src.count('</body>') == 1
out = src.replace('</body>', TEST_JS, 1)
open('test-mock.html', 'w', encoding='utf-8').write(out)
print('wrote test-mock.html', len(out))
