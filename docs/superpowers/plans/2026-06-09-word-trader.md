# Word Trader Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 영어 문장 경매 학습 게임(중학 저학년용)을 Google Apps Script 웹앱으로 구현한다.

**Architecture:** 순수 게임 로직은 DOM/서버 비의존 모듈(`gameLogic.html`)로 작성해 브라우저와 node 테스트가 공유한다. 경매는 브라우저에서 라이브로 진행하고, 라운드 종료 시에만 `google.script.run`으로 Google Sheets에 영속화한다. UI는 화면별 HTML include 파일로 분리한다.

**Tech Stack:** Google Apps Script(HtmlService, V8), Google Sheets(DB), clasp(로컬↔GAS), node:test(순수 로직 TDD, 의존성 0), Google Fonts(Fredoka·Nunito).

---

## 파일 구조

| 파일 | 책임 |
|------|------|
| `appsscript.json` | GAS 매니페스트(웹앱 설정, V8) |
| `package.json` | node 테스트 스크립트 |
| `src/Code.js` | 서버: `doGet`, `include`, Sheets CRUD(저장/목록/로드/삭제/상태영속) |
| `src/index.html` | HtmlService 템플릿(셸 + include 순서) |
| `src/styles.html` | `<style>` 테마·폰트·애니메이션·전 화면 CSS |
| `src/gameLogic.html` | `<script>` 순수 게임 로직(브라우저+테스트 공유 단일 출처) |
| `src/app.html` | `<script>` 코어: `run()` 프로미스 래퍼, `App` 상태, 라우터 `render()`, 토스트 |
| `src/home.html` | `<script>` 홈 화면(게임 목록/새 게임/불러오기/삭제) |
| `src/setup.html` | `<script>` 셋업(팀·문장·설정 + 검증) |
| `src/play.html` | `<script>` 플레이(렌더·입찰·컨트롤·잔액모달·애니) |
| `src/result.html` | `<script>` 결과(우승·잔액 공개·confetti) |
| `test/loadGameLogic.js` | `gameLogic.html`에서 로직 추출(vm)하는 테스트 로더 |
| `test/gameLogic.test.js` | 순수 로직 단위 테스트 |

**게임 상태 객체(state) 형태** — 전 태스크 공통 계약:

```js
state = {
  settings: { startMoney, winTarget, openingBid:100, bidStep:10, maxBid:1500 },
  teams:     [ { teamId, name, color, emoji, money, ownedCount } ],
  sentences: [ { sentenceId, text, providerTeamId, status:'pool'|'owned'|'removed', ownerTeamId, soldPrice } ],
  order:     [sentenceId, ...],   // 셔플된 경매 순서
  cursor:    0,                   // 다음 경매 인덱스
  auction:   { sentenceId, highBid, leaderTeamId, active } | null,
  winnerTeamId: null, winReason: null,
  status:   'playing'|'finished'
}
```

---

## Task 1: 프로젝트 스캐폴딩 (node 테스트 + 매니페스트)

**Files:**
- Create: `package.json`
- Create: `appsscript.json`
- Create: `src/.gitkeep`, `test/.gitkeep`

- [ ] **Step 1: `package.json` 작성**

```json
{
  "name": "word-trader",
  "version": "0.1.0",
  "private": true,
  "type": "commonjs",
  "scripts": {
    "test": "node --test"
  }
}
```

- [ ] **Step 2: `appsscript.json` 작성**

```json
{
  "timeZone": "Asia/Seoul",
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "webapp": {
    "executeAs": "USER_DEPLOYING",
    "access": "ANYONE_ANONYMOUS"
  }
}
```

> `ANYONE_ANONYMOUS` = URL만 알면 누구나 접속(교실 PC 편의). 데이터는 배포자(선생) Sheet에 저장. 프라이버시 원하면 `MYSELF`로 바꾼다.

- [ ] **Step 3: 빈 디렉토리 유지 파일**

```bash
mkdir -p src test
touch src/.gitkeep test/.gitkeep
```

- [ ] **Step 4: node 버전 확인 (node:test 사용 가능해야)**

Run: `node --version`
Expected: v18 이상 (예: `v20.x`). 미만이면 node 업그레이드.

- [ ] **Step 5: 커밋**

```bash
git add package.json appsscript.json src/.gitkeep test/.gitkeep
git commit -m "chore: scaffold node test + GAS manifest"
```

---

## Task 2: clasp 개발 워크플로 셋업 (수동, 1회)

**Files:** Create: `.clasp.json`(clasp가 생성), `.claspignore`

> clasp = 로컬 코드를 GAS로 push. 이미 GAS 에디터에 붙여넣기 선호하면 이 태스크는 건너뛰고 각 파일을 GAS 에디터에 직접 만들어도 된다(파일명 동일하게).

- [ ] **Step 1: clasp 설치 + 로그인 (사용자 터미널)**

```bash
npm install -g @google/clasp
clasp login
```
Expected: 브라우저 인증 → "Logged in" 출력.

- [ ] **Step 2: Apps Script API 활성화**

브라우저: https://script.google.com/home/usersettings → "Google Apps Script API" **ON**.

- [ ] **Step 3: 새 GAS 프로젝트 생성(웹앱)**

```bash
clasp create --type webapp --title "Word Trader" --rootDir ./src
```
Expected: `.clasp.json`(scriptId 포함) 생성. `appsscript.json`은 `src/`로 옮긴다:

```bash
mv appsscript.json src/appsscript.json
```

- [ ] **Step 4: `.claspignore` 작성** (테스트/문서 push 제외)

```
**/**
!appsscript.json
!*.js
!*.html
```

- [ ] **Step 5: 커밋** (`.clasp.json`의 scriptId는 비밀 아님이나, 협업 아니면 무방)

```bash
git add .clasp.json .claspignore src/appsscript.json
git rm --cached appsscript.json 2>/dev/null || true
git commit -m "chore: set up clasp webapp project"
```

---

## Task 3: gameLogic 부트스트랩 + 테스트 로더 + createGame (TDD)

**Files:**
- Create: `src/gameLogic.html`
- Create: `test/loadGameLogic.js`
- Create: `test/gameLogic.test.js`

- [ ] **Step 1: 테스트 로더 작성** (`gameLogic.html`의 `<script>` 본문을 vm으로 실행해 `GameLogic` 반환)

`test/loadGameLogic.js`:
```js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadGameLogic() {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'gameLogic.html'), 'utf8');
  const code = html.replace(/<\/?script[^>]*>/g, '');
  const context = { module: { exports: {} }, Math, JSON, Object, String, Array };
  vm.createContext(context);
  vm.runInContext(code, context);
  return context.GameLogic || context.module.exports;
}

module.exports = { loadGameLogic };
```

- [ ] **Step 2: 실패 테스트 작성** (`createGame` 초기화)

`test/gameLogic.test.js`:
```js
const test = require('node:test');
const assert = require('node:assert');
const { loadGameLogic } = require('./loadGameLogic');
const GL = loadGameLogic();

function teams() {
  return [
    { teamId: 'A', name: 'Ruby',  color: '#f87171', emoji: '🍎' },
    { teamId: 'B', name: 'Azure', color: '#3b82f6', emoji: '💧' },
    { teamId: 'C', name: 'Jade',  color: '#34d399', emoji: '🌿' }
  ];
}
function sentences() {
  return [
    { sentenceId: 's1', text: 'She have been to Paris.', providerTeamId: 'A' },
    { sentenceId: 's2', text: 'He goes to school.',      providerTeamId: 'B' }
  ];
}
// rng:()=>0 → 결정적 셔플(테스트용)
function newGame(settings) {
  return GL.createGame(teams(), sentences(), settings || {}, { rng: () => 0 });
}

test('createGame: 팀에 시작자금/0 소유, 문장 pool, order는 순열', () => {
  const g = newGame();
  assert.strictEqual(g.teams.length, 3);
  g.teams.forEach(t => { assert.strictEqual(t.money, 1800); assert.strictEqual(t.ownedCount, 0); });
  g.sentences.forEach(s => assert.strictEqual(s.status, 'pool'));
  assert.strictEqual(g.order.length, 2);
  assert.deepStrictEqual([...g.order].sort(), ['s1', 's2']);
  assert.strictEqual(g.status, 'playing');
  assert.strictEqual(g.auction, null);
});
```

- [ ] **Step 3: 실패 확인**

Run: `node --test`
Expected: FAIL — `loadGameLogic`이 빈 객체 반환 → `GL.createGame is not a function`.

- [ ] **Step 4: gameLogic 최소 구현** (`createGame` + 헬퍼)

`src/gameLogic.html`:
```html
<script>
// Word Trader — pure game logic. No DOM/server deps. Shared by browser + node tests.
var GameLogic = (function () {
  var DEFAULTS = { startMoney: 1800, winTarget: 8, openingBid: 100, bidStep: 10, maxBid: 1500 };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor((rng ? rng() : Math.random()) * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function createGame(teams, sentences, settings, opts) {
    opts = opts || {};
    var s = Object.assign({}, DEFAULTS, settings || {});
    var st = {
      settings: s,
      teams: teams.map(function (t) {
        return { teamId: t.teamId, name: t.name, color: t.color, emoji: t.emoji || '',
                 money: s.startMoney, ownedCount: 0 };
      }),
      sentences: sentences.map(function (x) {
        return { sentenceId: x.sentenceId, text: x.text, providerTeamId: x.providerTeamId,
                 status: 'pool', ownerTeamId: null, soldPrice: null };
      }),
      order: [], cursor: 0, auction: null,
      winnerTeamId: null, winReason: null, status: 'playing'
    };
    st.order = shuffle(st.sentences.map(function (x) { return x.sentenceId; }), opts.rng);
    return st;
  }

  function teamById(st, id) {
    for (var i = 0; i < st.teams.length; i++) if (st.teams[i].teamId === id) return st.teams[i];
    return null;
  }
  function sentenceById(st, id) {
    for (var i = 0; i < st.sentences.length; i++) if (st.sentences[i].sentenceId === id) return st.sentences[i];
    return null;
  }
  function poolRemaining(st) {
    return st.sentences.filter(function (x) { return x.status === 'pool'; }).length;
  }
  function nextSentenceId(st) {
    return st.cursor < st.order.length ? st.order[st.cursor] : null;
  }

  return {
    DEFAULTS: DEFAULTS,
    createGame: createGame,
    teamById: teamById, sentenceById: sentenceById,
    poolRemaining: poolRemaining, nextSentenceId: nextSentenceId,
    _shuffle: shuffle, _clone: clone
  };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = GameLogic; }
</script>
```

- [ ] **Step 5: 통과 확인**

Run: `node --test`
Expected: PASS (1 test).

- [ ] **Step 6: 커밋**

```bash
git add src/gameLogic.html test/loadGameLogic.js test/gameLogic.test.js
git commit -m "feat(logic): createGame + test harness"
```

---

## Task 4: 경매 입찰 로직 placeBid/startAuction (TDD)

**Files:** Modify: `src/gameLogic.html`, `test/gameLogic.test.js`

- [ ] **Step 1: 실패 테스트 추가** (`test/gameLogic.test.js` 끝에 append)

```js
function bidWinner(g, teamId) { const r = GL.placeBid(g, teamId); return r; }

test('startAuction: order[0] 문장으로 경매 시작, highBid 0/leader null/active', () => {
  let g = newGame();
  g = GL.startAuction(g);
  assert.strictEqual(g.auction.sentenceId, g.order[0]);
  assert.strictEqual(g.auction.highBid, 0);
  assert.strictEqual(g.auction.leaderTeamId, null);
  assert.strictEqual(g.auction.active, true);
  assert.strictEqual(g.cursor, 1);
});

test('placeBid: 첫 입찰 100, 다음 팀 110', () => {
  let g = GL.startAuction(newGame());
  const first = g.order[0];
  const provider = GL.sentenceById(g, first).providerTeamId;
  const bidder = ['A', 'B', 'C'].find(t => t !== provider);
  let r = GL.placeBid(g, bidder);
  assert.strictEqual(r.accepted, true);
  assert.strictEqual(r.bid, 100);
  assert.strictEqual(r.state.auction.leaderTeamId, bidder);

  const second = ['A', 'B', 'C'].find(t => t !== provider && t !== bidder);
  r = GL.placeBid(r.state, second);
  assert.strictEqual(r.accepted, true);
  assert.strictEqual(r.bid, 110);
});

test('placeBid: 자기 자신 재입찰 거부(already-leading)', () => {
  let g = GL.startAuction(newGame());
  const provider = GL.sentenceById(g, g.order[0]).providerTeamId;
  const bidder = ['A', 'B', 'C'].find(t => t !== provider);
  let r = GL.placeBid(g, bidder);
  r = GL.placeBid(r.state, bidder);
  assert.strictEqual(r.accepted, false);
  assert.strictEqual(r.reason, 'already-leading');
});

test('placeBid: 제공팀은 자기 문장 입찰 불가(provider)', () => {
  let g = GL.startAuction(newGame());
  const provider = GL.sentenceById(g, g.order[0]).providerTeamId;
  const r = GL.placeBid(g, provider);
  assert.strictEqual(r.accepted, false);
  assert.strictEqual(r.reason, 'provider');
});

test('placeBid: 상한 도달 시 거부(max)', () => {
  let g = GL.startAuction(newGame({ maxBid: 130 }));
  const provider = GL.sentenceById(g, g.order[0]).providerTeamId;
  const order = ['A', 'B', 'C'].filter(t => t !== provider); // 2팀 번갈아
  let cur = g, i = 0, last;
  // 100,110,120,130 까지 4번 수락
  for (let k = 0; k < 4; k++) {
    last = GL.placeBid(cur, order[i % order.length]);
    assert.strictEqual(last.accepted, true, 'bid ' + k);
    cur = last.state; i++;
  }
  assert.strictEqual(cur.auction.highBid, 130);
  const r = GL.placeBid(cur, order[i % order.length]);
  assert.strictEqual(r.accepted, false);
  assert.strictEqual(r.reason, 'max');
});
```

> 주의: `maxBid:130`로 100→110→120→130 4스텝. 2팀이 번갈아 입찰(자기재입찰 금지 회피).

- [ ] **Step 2: 실패 확인**

Run: `node --test`
Expected: FAIL — `GL.startAuction`/`GL.placeBid` 미정의.

- [ ] **Step 3: 구현 추가** (`src/gameLogic.html`의 `return {...}` 위에 함수 추가, return 객체에 등록)

함수 추가:
```js
  function startAuction(state) {
    var st = clone(state);
    var id = nextSentenceId(st);
    if (id === null) { return finalize(st); }
    st.cursor += 1;
    st.auction = { sentenceId: id, highBid: 0, leaderTeamId: null, active: true };
    return st;
  }

  function placeBid(state, teamId) {
    var st = clone(state);
    var a = st.auction;
    if (!a || !a.active) return { state: st, accepted: false, bid: null, reason: 'no-auction' };
    var sent = sentenceById(st, a.sentenceId);
    if (teamId === sent.providerTeamId) return { state: st, accepted: false, bid: null, reason: 'provider' };
    if (teamId === a.leaderTeamId)      return { state: st, accepted: false, bid: null, reason: 'already-leading' };
    if (!teamById(st, teamId))          return { state: st, accepted: false, bid: null, reason: 'no-team' };
    var newBid = a.leaderTeamId === null ? st.settings.openingBid : a.highBid + st.settings.bidStep;
    if (newBid > st.settings.maxBid)    return { state: st, accepted: false, bid: null, reason: 'max' };
    a.highBid = newBid; a.leaderTeamId = teamId;
    return { state: st, accepted: true, bid: newBid, reason: null };
  }
```

`finalize`는 Task 6에서 정의하지만 startAuction이 참조하므로, 임시 stub을 지금 추가(Task 6에서 본 구현으로 교체):
```js
  function finalize(st) { return st; }  // TEMP — Task 6에서 승리 판정 포함 구현
```

return 객체에 추가: `startAuction: startAuction, placeBid: placeBid,`

- [ ] **Step 4: 통과 확인**

Run: `node --test`
Expected: PASS (이전 + 신규 5 테스트).

- [ ] **Step 5: 커밋**

```bash
git add src/gameLogic.html test/gameLogic.test.js
git commit -m "feat(logic): startAuction + placeBid with guards/cap"
```

---

## Task 5: 낙찰 정산 stopAuction/resolveAuction/passSentence (TDD)

**Files:** Modify: `src/gameLogic.html`, `test/gameLogic.test.js`

- [ ] **Step 1: 실패 테스트 추가**

```js
// 헬퍼: 경매 시작 후 bidder가 amount까지 끌어올린 상태 반환
function auctionWith(g, opts) {
  g = GL.startAuction(g);
  const sid = g.auction.sentenceId;
  const provider = GL.sentenceById(g, sid).providerTeamId;
  const bidder = ['A', 'B', 'C'].find(t => t !== provider);
  let r = GL.placeBid(g, bidder);            // 100
  return { state: r.state, bidder, provider, sid, price: r.bid };
}

test('resolveAuction 정답: 입찰팀 돈-, 제공팀 돈+, ownedCount+1, 문장 owned', () => {
  let { state, bidder, provider, sid, price } = auctionWith(newGame());
  state = GL.stopAuction(state);
  assert.strictEqual(state.auction.active, false);
  state = GL.resolveAuction(state, true);
  assert.strictEqual(GL.teamById(state, bidder).money, 1800 - price);
  assert.strictEqual(GL.teamById(state, provider).money, 1800 + price);
  assert.strictEqual(GL.teamById(state, bidder).ownedCount, 1);
  const s = GL.sentenceById(state, sid);
  assert.strictEqual(s.status, 'owned');
  assert.strictEqual(s.ownerTeamId, bidder);
  assert.strictEqual(s.soldPrice, price);
  assert.strictEqual(state.auction, null);
});

test('resolveAuction 오답: 돈은 이동(입찰팀-, 제공팀+) 소유권 없음, 문장 removed', () => {
  let { state, bidder, provider, sid, price } = auctionWith(newGame());
  state = GL.resolveAuction(state, false);
  assert.strictEqual(GL.teamById(state, bidder).money, 1800 - price);
  assert.strictEqual(GL.teamById(state, provider).money, 1800 + price);
  assert.strictEqual(GL.teamById(state, bidder).ownedCount, 0);
  const s = GL.sentenceById(state, sid);
  assert.strictEqual(s.status, 'removed');
  assert.strictEqual(s.ownerTeamId, null);
});

test('passSentence: 입찰 없으면 돈 변동 없이 문장 removed', () => {
  let g = GL.startAuction(newGame());
  const sid = g.auction.sentenceId;
  g = GL.passSentence(g);
  assert.strictEqual(GL.sentenceById(g, sid).status, 'removed');
  g.teams.forEach(t => assert.strictEqual(t.money, 1800));
  assert.strictEqual(g.auction, null);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test`
Expected: FAIL — `stopAuction`/`resolveAuction`/`passSentence` 미정의.

- [ ] **Step 3: 구현 추가** (return 위에)

```js
  function stopAuction(state) {
    var st = clone(state);
    if (st.auction) st.auction.active = false;
    return st;
  }

  function resolveAuction(state, isCorrect) {
    var st = clone(state);
    var a = st.auction;
    if (!a) return st;
    var sent = sentenceById(st, a.sentenceId);
    if (a.leaderTeamId === null) {        // 입찰 없음 → 유찰
      sent.status = 'removed';
      st.auction = null;
      return finalize(st);
    }
    var winner = teamById(st, a.leaderTeamId);
    var provider = teamById(st, sent.providerTeamId);
    var price = a.highBid;
    winner.money -= price;                 // 돈은 정/오 무관 항상 이동
    if (provider) provider.money += price;
    sent.soldPrice = price;
    if (isCorrect) {
      sent.status = 'owned'; sent.ownerTeamId = winner.teamId; winner.ownedCount += 1;
    } else {
      sent.status = 'removed'; sent.ownerTeamId = null;
    }
    st.auction = null;
    return finalize(st);
  }

  function passSentence(state) { return resolveAuction(state, false); }
```

return 객체에 추가: `stopAuction: stopAuction, resolveAuction: resolveAuction, passSentence: passSentence,`

- [ ] **Step 4: 통과 확인**

Run: `node --test`
Expected: PASS (신규 3 포함). `finalize`는 아직 stub이라 winner 미설정이어도 정산 테스트는 통과.

- [ ] **Step 5: 커밋**

```bash
git add src/gameLogic.html test/gameLogic.test.js
git commit -m "feat(logic): stop/resolve/pass auction settlement"
```

---

## Task 6: 승리 판정 checkWinner + finalize 본구현 (TDD)

**Files:** Modify: `src/gameLogic.html`, `test/gameLogic.test.js`

- [ ] **Step 1: 실패 테스트 추가**

```js
test('checkWinner: winTarget 도달 팀 즉시 우승(target)', () => {
  let g = newGame({ winTarget: 2 });
  GL.teamById(g, 'C').ownedCount = 2;
  const w = GL.checkWinner(g);
  assert.strictEqual(w.winnerTeamId, 'C');
  assert.strictEqual(w.reason, 'target');
});

test('checkWinner: 문장 소진 시 최고 자금 우승(exhausted)', () => {
  let g = newGame({ winTarget: 8 });
  g.sentences.forEach(s => s.status = 'removed');   // pool 0
  GL.teamById(g, 'A').money = 1500;
  GL.teamById(g, 'B').money = 2000;                 // 최고
  GL.teamById(g, 'C').money = 1000;
  const w = GL.checkWinner(g);
  assert.strictEqual(w.winnerTeamId, 'B');
  assert.strictEqual(w.reason, 'exhausted');
});

test('finalize: resolve가 winTarget 채우면 status finished + winnerTeamId', () => {
  let g = newGame({ winTarget: 1 });
  let { state } = auctionWith(g);
  state = GL.resolveAuction(state, true);            // 낙찰팀 ownedCount 1 == target
  assert.strictEqual(state.status, 'finished');
  assert.ok(state.winnerTeamId);
  assert.strictEqual(state.winReason, 'target');
});

test('finalize: 마지막 문장 소진되면 exhausted 우승 확정', () => {
  let g = newGame({ winTarget: 8 });   // 문장 2개, 아무도 8 못 채움
  // 1번 문장 정산
  let a1 = auctionWith(g); let s = GL.resolveAuction(a1.state, true);
  assert.strictEqual(s.status, 'playing');           // 아직 pool 1개
  // 2번 문장 정산 → pool 0
  let a2 = auctionWith(s); s = GL.resolveAuction(a2.state, true);
  assert.strictEqual(GL.poolRemaining(s), 0);
  assert.strictEqual(s.status, 'finished');
  assert.strictEqual(s.winReason, 'exhausted');
});

test('resumeGame: 저장 데이터로 라이브 복구(돈/소유 보존, 남은 pool만 경매)', () => {
  const loaded = {
    settings: { startMoney: 1800, winTarget: 8 },
    teams: [
      { teamId: 'A', name: 'Ruby',  color: '#f87171', emoji: '🍎', money: 1500, ownedCount: 2 },
      { teamId: 'B', name: 'Azure', color: '#3b82f6', emoji: '💧', money: 2100, ownedCount: 1 }
    ],
    sentences: [
      { sentenceId: 's1', text: 'a', providerTeamId: 'A', status: 'owned', ownerTeamId: 'B', soldPrice: 300 },
      { sentenceId: 's2', text: 'b', providerTeamId: 'B', status: 'pool',  ownerTeamId: null, soldPrice: null }
    ]
  };
  const st = GL.resumeGame(loaded, { rng: () => 0 });
  assert.strictEqual(GL.teamById(st, 'A').money, 1500);
  assert.strictEqual(GL.teamById(st, 'A').ownedCount, 2);
  assert.strictEqual(GL.poolRemaining(st), 1);
  assert.deepStrictEqual(st.order, ['s2']);   // 남은 pool만 경매
  assert.strictEqual(st.status, 'playing');
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test`
Expected: FAIL — `checkWinner` 미정의 + finalize stub이라 status 'playing' 유지로 finished 단언 실패.

- [ ] **Step 3: `checkWinner` 추가 + `finalize` stub 교체**

`finalize` stub 삭제하고 아래로 교체, `checkWinner` 추가:
```js
  function checkWinner(st) {
    var reached = st.teams.filter(function (t) { return t.ownedCount >= st.settings.winTarget; });
    if (reached.length) {
      reached.sort(function (x, y) { return y.ownedCount - x.ownedCount; });
      return { winnerTeamId: reached[0].teamId, reason: 'target' };
    }
    if (poolRemaining(st) === 0) {
      var ranked = st.teams.slice().sort(function (x, y) {
        if (y.money !== x.money) return y.money - x.money;
        if (y.ownedCount !== x.ownedCount) return y.ownedCount - x.ownedCount;
        return String(x.teamId).localeCompare(String(y.teamId));
      });
      return { winnerTeamId: ranked[0].teamId, reason: 'exhausted' };
    }
    return { winnerTeamId: null, reason: null };
  }

  function finalize(st) {
    var w = checkWinner(st);
    if (w.winnerTeamId !== null) {
      st.winnerTeamId = w.winnerTeamId; st.winReason = w.reason; st.status = 'finished';
    }
    return st;
  }

  // 저장된 게임(money/ownedCount/status 포함)으로 라이브 상태 복구. 남은 pool 문장만 셔플해 경매.
  function resumeGame(loaded, opts) {
    opts = opts || {};
    var s = Object.assign({}, DEFAULTS, loaded.settings || {});
    var st = {
      settings: s,
      teams: loaded.teams.map(function (t) {
        return { teamId: t.teamId, name: t.name, color: t.color, emoji: t.emoji || '',
                 money: t.money, ownedCount: t.ownedCount };
      }),
      sentences: loaded.sentences.map(function (x) {
        return { sentenceId: x.sentenceId, text: x.text, providerTeamId: x.providerTeamId,
                 status: x.status || 'pool', ownerTeamId: x.ownerTeamId || null,
                 soldPrice: x.soldPrice != null ? x.soldPrice : null };
      }),
      order: [], cursor: 0, auction: null,
      winnerTeamId: null, winReason: null, status: 'playing'
    };
    var pool = st.sentences.filter(function (x) { return x.status === 'pool'; })
                           .map(function (x) { return x.sentenceId; });
    st.order = shuffle(pool, opts.rng);
    return finalize(st);   // 이미 목표 달성/소진 상태면 finished로 마감
  }
```

return 객체에 추가: `checkWinner: checkWinner, resumeGame: resumeGame,`

- [ ] **Step 4: 통과 확인**

Run: `node --test`
Expected: PASS (전체 테스트 통과).

- [ ] **Step 5: 커밋**

```bash
git add src/gameLogic.html test/gameLogic.test.js
git commit -m "feat(logic): checkWinner + finalize (target/exhausted)"
```

---

## Task 7: 서버 데이터 계층 Code.js (Sheets CRUD)

**Files:** Create: `src/Code.js`

> GAS 코드는 node 단위테스트 불가 → 구현 후 **GAS 에디터 수동 스모크**로 검증.

- [ ] **Step 1: `src/Code.js` 작성**

```js
/** Word Trader — GAS server: web app entry + Google Sheets persistence. */

var DB_PROP_KEY = 'WT_DB_ID';
var HEADERS = {
  Games:     ['id', 'name', 'startMoney', 'winTarget', 'status', 'createdAt'],
  Teams:     ['gameId', 'teamId', 'name', 'color', 'emoji', 'money', 'ownedCount'],
  Sentences: ['gameId', 'sentenceId', 'text', 'providerTeamId', 'status', 'ownerTeamId', 'soldPrice']
};

function doGet() {
  return HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('Word Trader')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

function getDb_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(DB_PROP_KEY), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { id = null; } }
  if (!ss) { ss = SpreadsheetApp.create('Word Trader DB'); props.setProperty(DB_PROP_KEY, ss.getId()); }
  Object.keys(HEADERS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) sh.appendRow(HEADERS[name]);
  });
  var def = ss.getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0) ss.deleteSheet(def);
  return ss;
}

function rows_(sh) {
  var v = sh.getDataRange().getValues();
  if (v.length < 2) return [];
  var head = v[0];
  return v.slice(1).map(function (r) { var o = {}; head.forEach(function (h, i) { o[h] = r[i]; }); return o; });
}

function deleteByKey_(sh, key) {
  var v = sh.getDataRange().getValues();
  for (var i = v.length - 1; i >= 1; i--) if (v[i][0] === key) sh.deleteRow(i + 1);
}

function listGames() {
  return rows_(getDb_().getSheetByName('Games')).map(function (g) {
    return { id: g.id, name: g.name, startMoney: Number(g.startMoney),
             winTarget: Number(g.winTarget), status: g.status, createdAt: g.createdAt };
  });
}

function saveGame(payload) {
  // payload: { id?, name, settings:{startMoney,winTarget}, status?, teams:[], sentences:[] }
  var ss = getDb_();
  var id = payload.id || ('g' + Date.now());
  deleteByKey_(ss.getSheetByName('Games'), id);
  deleteByKey_(ss.getSheetByName('Teams'), id);
  deleteByKey_(ss.getSheetByName('Sentences'), id);
  ss.getSheetByName('Games').appendRow([id, payload.name, payload.settings.startMoney,
    payload.settings.winTarget, payload.status || 'setup', new Date().toISOString()]);
  var tsh = ss.getSheetByName('Teams');
  payload.teams.forEach(function (t) {
    tsh.appendRow([id, t.teamId, t.name, t.color, t.emoji || '',
      t.money != null ? t.money : payload.settings.startMoney, t.ownedCount || 0]);
  });
  var ssh = ss.getSheetByName('Sentences');
  payload.sentences.forEach(function (s) {
    ssh.appendRow([id, s.sentenceId, s.text, s.providerTeamId, s.status || 'pool',
      s.ownerTeamId || '', s.soldPrice != null ? s.soldPrice : '']);
  });
  return id;
}

function loadGame(gameId) {
  var ss = getDb_();
  var g = rows_(ss.getSheetByName('Games')).filter(function (x) { return x.id === gameId; })[0];
  if (!g) throw new Error('game-not-found');
  var teams = rows_(ss.getSheetByName('Teams')).filter(function (x) { return x.gameId === gameId; })
    .map(function (t) {
      return { teamId: t.teamId, name: t.name, color: t.color, emoji: t.emoji,
               money: Number(t.money), ownedCount: Number(t.ownedCount) };
    });
  var sentences = rows_(ss.getSheetByName('Sentences')).filter(function (x) { return x.gameId === gameId; })
    .map(function (s) {
      return { sentenceId: s.sentenceId, text: s.text, providerTeamId: s.providerTeamId,
               status: s.status || 'pool', ownerTeamId: s.ownerTeamId || null,
               soldPrice: s.soldPrice === '' ? null : Number(s.soldPrice) };
    });
  return { id: g.id, name: g.name, status: g.status,
           settings: { startMoney: Number(g.startMoney), winTarget: Number(g.winTarget) },
           teams: teams, sentences: sentences };
}

function deleteGame(gameId) {
  var ss = getDb_();
  ['Games', 'Teams', 'Sentences'].forEach(function (n) { deleteByKey_(ss.getSheetByName(n), gameId); });
  return true;
}

function persistState(gameId, teams, sentences, status) {
  var ss = getDb_();
  var gsh = ss.getSheetByName('Games'), gv = gsh.getDataRange().getValues();
  for (var i = 1; i < gv.length; i++) if (gv[i][0] === gameId) gsh.getRange(i + 1, 5).setValue(status);
  deleteByKey_(ss.getSheetByName('Teams'), gameId);
  deleteByKey_(ss.getSheetByName('Sentences'), gameId);
  var tsh = ss.getSheetByName('Teams');
  teams.forEach(function (t) { tsh.appendRow([gameId, t.teamId, t.name, t.color, t.emoji || '', t.money, t.ownedCount]); });
  var ssh = ss.getSheetByName('Sentences');
  sentences.forEach(function (s) {
    ssh.appendRow([gameId, s.sentenceId, s.text, s.providerTeamId, s.status,
      s.ownerTeamId || '', s.soldPrice != null ? s.soldPrice : '']);
  });
  return true;
}
```

- [ ] **Step 2: push + 수동 스모크** (clasp 사용 시)

```bash
clasp push
```
GAS 에디터에서 함수 `getDb_` 선택 → Run → 권한 승인. 이후:
- `saveGame` 실행 대신, 에디터에 임시 테스트 함수 붙여 실행:
```js
function _smoke() {
  var id = saveGame({ name:'T', settings:{startMoney:1800,winTarget:8},
    teams:[{teamId:'A',name:'Ruby',color:'#f87171',emoji:'🍎'}],
    sentences:[{sentenceId:'s1',text:'hi',providerTeamId:'A'}] });
  Logger.log(listGames());
  Logger.log(loadGame(id));
  deleteGame(id);
}
```
Run `_smoke` → 로그에 게임 1건 저장/로드/삭제 확인. "Word Trader DB" 스프레드시트가 드라이브에 생성됐는지 확인.

Expected: 로그에 저장된 게임 객체 + 빈 목록(삭제 후). 에러 없음.

- [ ] **Step 3: 스모크용 임시 함수 제거 후 커밋**

```bash
git add src/Code.js
git commit -m "feat(server): Sheets CRUD + web app entry"
```

---

## Task 8: HTML 셸 템플릿 + 전역 스타일

**Files:** Create: `src/index.html`, `src/styles.html`

- [ ] **Step 1: `src/index.html` 작성** (include 순서 = 의존성 순서)

```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <base target="_top">
  <?!= include('styles'); ?>
</head>
<body>
  <div id="app"></div>
  <div id="toast"></div>
  <?!= include('gameLogic'); ?>
  <?!= include('app'); ?>
  <?!= include('home'); ?>
  <?!= include('setup'); ?>
  <?!= include('play'); ?>
  <?!= include('result'); ?>
  <script> bootstrap(); </script>
</body>
</html>
```

- [ ] **Step 2: `src/styles.html` 작성** (승인된 목업 기반 + 전 화면 확장)

```html
<style>
@import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Nunito:wght@400;600;700;800&display=swap');

:root{
  --ink:#1e293b; --muted:#64748b; --line:#e2e8f0;
  --indigo:#4f46e5; --bg1:#eef3ff; --bg2:#fbeffb;
}
*{box-sizing:border-box}
body{margin:0;font-family:'Nunito',-apple-system,'Segoe UI',sans-serif;color:var(--ink);
  background:linear-gradient(160deg,var(--bg1),var(--bg2));min-height:100vh}
#app{max-width:620px;margin:0 auto;padding:18px}

h1,h2,h3,.disp{font-family:'Fredoka',sans-serif;font-weight:700}
.muted{color:var(--muted)}
.center{text-align:center}

/* generic card / button */
.card{background:#fff;border-radius:20px;padding:16px;box-shadow:0 8px 22px -12px rgba(30,41,59,.25);margin-bottom:14px}
.btn{font-family:'Fredoka';font-weight:600;font-size:16px;border:none;border-radius:16px;
  padding:13px 18px;cursor:pointer;color:#fff;background:var(--indigo);
  box-shadow:0 5px 0 rgba(0,0,0,.18);transition:transform .08s,box-shadow .08s;user-select:none}
.btn:hover{transform:translateY(-2px);box-shadow:0 7px 0 rgba(0,0,0,.18)}
.btn:active{transform:translateY(4px);box-shadow:0 1px 0 rgba(0,0,0,.18)}
.btn.ghost{background:#fff;color:var(--indigo);border:2px solid var(--indigo);box-shadow:0 4px 0 #c7d2fe}
.btn.sm{font-size:13px;padding:8px 12px;border-radius:12px;box-shadow:0 3px 0 rgba(0,0,0,.15)}
.btn.danger{background:#ef4444;box-shadow:0 5px 0 #b91c1c}
.btn.ok{background:#22c55e;box-shadow:0 5px 0 #15803d}
.btn:disabled{opacity:.45;cursor:not-allowed;box-shadow:0 2px 0 rgba(0,0,0,.12);transform:none}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.input,select{font-family:'Nunito';font-size:15px;font-weight:600;padding:11px 13px;border:2px solid var(--line);
  border-radius:14px;width:100%;background:#fff;color:var(--ink)}
.label{font-family:'Fredoka';font-size:12px;color:var(--muted);letter-spacing:.3px}

/* play stage (승인 목업) */
.stage{background:linear-gradient(160deg,#eef3ff,#fbeffb);border-radius:28px;padding:20px;position:relative;overflow:hidden;
  box-shadow:0 18px 50px -18px rgba(99,102,241,.45)}
.coin{position:absolute;font-size:22px;opacity:.5;animation:float 4s ease-in-out infinite}
@keyframes float{0%,100%{transform:translateY(0) rotate(-8deg)}50%{transform:translateY(-12px) rotate(8deg)}}
.sent{background:#fff;border-radius:20px;padding:18px;font-size:20px;font-weight:700;line-height:1.5;
  box-shadow:0 8px 22px -10px rgba(30,41,59,.25);margin-bottom:14px;animation:slidein .5s cubic-bezier(.2,.9,.3,1.3) both}
.sent small{display:block;font-family:'Fredoka';font-weight:500;font-size:12px;color:#94a3b8;margin-bottom:7px}
@keyframes slidein{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}
.bid{display:flex;align-items:center;justify-content:space-between;background:#fff;border-radius:20px;padding:14px 18px;
  box-shadow:0 8px 22px -12px rgba(30,41,59,.25);margin-bottom:16px}
.bidnum{font-family:'Fredoka';font-weight:700;font-size:40px;line-height:1;display:inline-block}
.bidnum.pop{animation:pop .4s ease}
@keyframes pop{0%{transform:scale(1)}45%{transform:scale(1.18)}70%{transform:scale(.96)}100%{transform:scale(1)}}
.up{color:#10b981;font-size:18px}
.leadchip{font-family:'Fredoka';font-weight:600;font-size:15px;color:#fff;background:#3b82f6;padding:6px 14px;
  border-radius:999px;display:inline-block;margin-top:3px;animation:pulse 1.8s ease-in-out infinite}
@keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(59,130,246,.5)}50%{box-shadow:0 0 0 9px rgba(59,130,246,0)}}
.teams{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tbtn{display:flex;align-items:center;justify-content:center;gap:9px;padding:16px 0;border:none;border-radius:18px;
  font-family:'Fredoka';font-weight:600;font-size:17px;color:#fff;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,.18);
  transition:transform .08s,box-shadow .08s;user-select:none}
.tbtn:hover{transform:translateY(-2px);box-shadow:0 7px 0 rgba(0,0,0,.18)}
.tbtn:active{transform:translateY(4px);box-shadow:0 1px 0 rgba(0,0,0,.18)}
.tbtn.lead{outline:4px solid #fde68a;animation:bob 1.6s ease-in-out infinite}
.tbtn:disabled{opacity:.4;cursor:not-allowed;box-shadow:0 2px 0 rgba(0,0,0,.12);transform:none;animation:none;outline:none}
@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
.score{display:flex;gap:8px;justify-content:center;margin-top:16px;flex-wrap:wrap}
.spill{display:flex;align-items:center;gap:6px;background:rgba(255,255,255,.7);border-radius:999px;padding:5px 11px;
  font-family:'Fredoka';font-weight:500;font-size:12px;color:#475569}
.spill b{font-weight:700}
.ctrl{display:flex;gap:7px;justify-content:center;margin-top:14px;flex-wrap:wrap}

/* modal */
.modal-bg{position:fixed;inset:0;background:rgba(15,23,42,.5);display:flex;align-items:center;justify-content:center;z-index:50}
.modal{background:#fff;border-radius:22px;padding:22px;max-width:360px;width:90%;box-shadow:0 20px 60px -20px rgba(0,0,0,.5)}

/* toast */
#toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:80}
.toast{background:#1e293b;color:#fff;font-weight:700;padding:11px 18px;border-radius:14px;margin-top:8px;
  font-size:14px;box-shadow:0 8px 22px -8px rgba(0,0,0,.5);animation:slidein .3s ease}

/* confetti */
.confetti{position:fixed;top:-12px;width:10px;height:14px;border-radius:2px;z-index:70;animation:fall linear forwards}
@keyframes fall{to{transform:translateY(105vh) rotate(720deg);opacity:.9}}
</style>
```

- [ ] **Step 3: 커밋** (렌더는 다음 태스크에서 검증)

```bash
git add src/index.html src/styles.html
git commit -m "feat(ui): html shell template + global styles"
```

---

## Task 9: 앱 코어 app.html (라우터·서버 래퍼·토스트)

**Files:** Create: `src/app.html`

- [ ] **Step 1: `src/app.html` 작성**

```html
<script>
// ---- 서버 호출 프로미스 래퍼 ----
function run(name) {
  var args = [].slice.call(arguments, 1);
  return new Promise(function (resolve, reject) {
    google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[name].apply(null, args);
  });
}

// ---- 전역 앱 상태 ----
var App = {
  screen: 'home',
  games: [],
  gameId: null,
  meta: null,                 // {name, settings}
  state: null,                // GameLogic state (라이브)
  draft: null                 // 셋업 작성 중 데이터
};

function uid(p) { return p + Math.random().toString(36).slice(2, 8); }

function toast(msg) {
  var t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.getElementById('toast').appendChild(t);
  setTimeout(function () { t.remove(); }, 2600);
}

// ---- 라우터 ----
function render() {
  var el = document.getElementById('app');
  if (App.screen === 'home')   return renderHome(el);
  if (App.screen === 'setup')  return renderSetup(el);
  if (App.screen === 'play')   return renderPlay(el);
  if (App.screen === 'result') return renderResult(el);
}

function go(screen) { App.screen = screen; render(); }

function bootstrap() {
  document.getElementById('app').innerHTML = '<p class="center muted">불러오는 중…</p>';
  run('listGames').then(function (games) {
    App.games = games; go('home');
  }).catch(function (e) {
    document.getElementById('app').innerHTML = '<p class="center">서버 연결 실패: ' + e.message + '</p>';
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
</script>
```

- [ ] **Step 2: 임시 스텁으로 렌더 확인** — home/setup/play/result가 아직 없으므로, 이 태스크 검증은 Task 10에서 home 구현 후 합쳐서 수행. 지금은 push만.

```bash
clasp push
```
Expected: push 성공(문법 에러 없음). (브라우저 확인은 Task 10에서.)

- [ ] **Step 3: 커밋**

```bash
git add src/app.html
git commit -m "feat(ui): app core — router, run() wrapper, toast"
```

---

## Task 10: 홈 화면 home.html

**Files:** Create: `src/home.html`

- [ ] **Step 1: `src/home.html` 작성**

```html
<script>
function renderHome(el) {
  var rows = App.games.map(function (g) {
    return '<div class="card row" style="justify-content:space-between">' +
        '<div><div class="disp" style="font-size:18px">' + escapeHtml(g.name) + '</div>' +
        '<div class="label">상태 ' + g.status + '</div></div>' +
        '<div class="row">' +
          '<button class="btn sm" onclick="openGame(\'' + g.id + '\')">열기</button>' +
          '<button class="btn sm danger" onclick="removeGame(\'' + g.id + '\')">삭제</button>' +
        '</div></div>';
  }).join('');

  el.innerHTML =
    '<h1 class="center" style="font-size:34px">🪙 Word Trader</h1>' +
    '<p class="center muted">영어 문장 경매 게임</p>' +
    '<div class="center" style="margin:18px 0">' +
      '<button class="btn" onclick="newGame()">+ 새 게임 만들기</button>' +
    '</div>' +
    (rows || '<p class="center muted">저장된 게임이 없어요. 새 게임을 만들어보세요!</p>');
}

function newGame() {
  App.gameId = null;
  App.draft = {
    name: '', settings: { startMoney: 1800, winTarget: 8 },
    teams: [], sentences: []
  };
  go('setup');
}

function openGame(id) {
  run('loadGame', id).then(function (g) {
    App.gameId = g.id;
    App.meta = { name: g.name, settings: g.settings };
    if (g.status === 'setup') {   // 아직 시작 안 한 게임 → 편집
      App.draft = { name: g.name, settings: g.settings, teams: g.teams, sentences: g.sentences };
      return go('setup');
    }
    App.state = GameLogic.resumeGame(g);   // 진행/종료 게임 → 라이브 복구
    if (App.state.status === 'finished') return go('result');
    App.state = GameLogic.startAuction(App.state);
    if (App.state.status === 'finished') return go('result');
    go('play');
  }).catch(function (e) { toast('로드 실패: ' + e.message); });
}

function removeGame(id) {
  if (!confirm('이 게임을 삭제할까요?')) return;
  run('deleteGame', id).then(function () {
    App.games = App.games.filter(function (x) { return x.id !== id; });
    render();
  }).catch(function (e) { toast('삭제 실패: ' + e.message); });
}
</script>
```

- [ ] **Step 2: push + 브라우저 스모크**

```bash
clasp push
clasp open --webapp   # 또는: 배포 URL 열기
```
> 최초 1회: GAS 에디터 → 배포 → "새 배포" → 유형 "웹 앱" → 액세스 설정 → 배포. 이후 `clasp deploy`로 갱신.

브라우저 확인:
- "🪙 Word Trader" 헤더 + "새 게임 만들기" 버튼.
- 버튼 hover/누름 애니메이션 작동.
- 저장된 게임 없으면 안내 문구.

Expected: 홈 화면 정상 렌더, 콘솔 에러 없음.

- [ ] **Step 3: 커밋**

```bash
git add src/home.html
git commit -m "feat(ui): home screen — game list, new/open/delete"
```

---

## Task 11: 셋업 화면 setup.html (팀·문장·검증)

**Files:** Create: `src/setup.html`

- [ ] **Step 1: `src/setup.html` 작성**

```html
<script>
var TEAM_COLORS = ['#f87171', '#3b82f6', '#34d399', '#fbbf24', '#a78bfa'];
var TEAM_EMOJIS = ['🍎', '💧', '🌿', '☀️', '🍇'];

function renderSetup(el) {
  var d = App.draft;
  var teamRows = d.teams.map(function (t, i) {
    return '<div class="card row" style="justify-content:space-between">' +
      '<div class="row">' +
        '<span style="font-size:22px">' + (t.emoji || '🎓') + '</span>' +
        '<span style="width:16px;height:16px;border-radius:50%;background:' + t.color + ';display:inline-block"></span>' +
        '<b>' + escapeHtml(t.name) + '</b>' +
      '</div>' +
      '<button class="btn sm danger" onclick="delTeam(' + i + ')">×</button></div>';
  }).join('');

  var opts = d.teams.map(function (t) {
    return '<option value="' + t.teamId + '">' + escapeHtml(t.name) + '</option>';
  }).join('');

  var sentRows = d.sentences.map(function (s, i) {
    var owner = d.teams.filter(function (t) { return t.teamId === s.providerTeamId; })[0];
    var tag = owner ? (owner.emoji + ' ' + escapeHtml(owner.name)) : '⚠️ 제공팀 없음';
    return '<div class="card row" style="justify-content:space-between">' +
      '<div><div>' + escapeHtml(s.text) + '</div><div class="label">' + tag + '</div></div>' +
      '<button class="btn sm danger" onclick="delSent(' + i + ')">×</button></div>';
  }).join('');

  var canStart = d.teams.length >= 2 && d.sentences.length >= 1 &&
                 d.sentences.every(function (s) { return !!s.providerTeamId; });

  el.innerHTML =
    '<div class="row" style="justify-content:space-between"><h2>게임 설정</h2>' +
      '<button class="btn sm ghost" onclick="go(\'home\')">← 홈</button></div>' +

    '<div class="card"><div class="label">게임 이름</div>' +
      '<input class="input" id="gname" value="' + escapeHtml(d.name) + '" placeholder="예: 3반 수요일 경매" oninput="App.draft.name=this.value">' +
      '<div class="row" style="margin-top:10px">' +
        '<div style="flex:1"><div class="label">시작 자금($)</div><input class="input" type="number" id="smoney" value="' + d.settings.startMoney + '" oninput="App.draft.settings.startMoney=Number(this.value)"></div>' +
        '<div style="flex:1"><div class="label">승리 목표(문장)</div><input class="input" type="number" id="wtarget" value="' + d.settings.winTarget + '" oninput="App.draft.settings.winTarget=Number(this.value)"></div>' +
      '</div></div>' +

    '<h3>팀 (최대 5)</h3>' + (teamRows || '<p class="muted">팀을 추가하세요.</p>') +
    (d.teams.length < 5 ?
      '<div class="card row"><input class="input" id="tname" placeholder="팀 이름" style="flex:1">' +
      '<button class="btn sm" onclick="addTeam()">+ 팀</button></div>' : '') +

    '<h3>문장 (무제한)</h3>' + (sentRows || '<p class="muted">문장을 추가하세요.</p>') +
    (d.teams.length ?
      '<div class="card"><input class="input" id="stext" placeholder="영어 문장 (맞거나 틀린)" >' +
      '<div class="row" style="margin-top:10px"><select id="sprov" style="flex:1">' + opts + '</select>' +
      '<button class="btn sm" onclick="addSent()">+ 문장</button></div></div>'
      : '<p class="muted">먼저 팀을 추가해야 문장의 제공팀을 정할 수 있어요.</p>') +

    '<div class="center" style="margin:18px 0">' +
      '<button class="btn ok" ' + (canStart ? '' : 'disabled') + ' onclick="startGame()">▶ 게임 시작</button>' +
      (canStart ? '' : '<div class="label" style="margin-top:8px">팀 2개 이상 + 문장 1개 이상(제공팀 지정) 필요</div>') +
    '</div>';
}

function addTeam() {
  var name = (document.getElementById('tname').value || '').trim();
  if (!name) return toast('팀 이름을 입력하세요');
  var i = App.draft.teams.length;
  App.draft.teams.push({ teamId: uid('t'), name: name, color: TEAM_COLORS[i], emoji: TEAM_EMOJIS[i] });
  render();
}
function delTeam(i) {
  var removed = App.draft.teams[i];
  App.draft.teams.splice(i, 1);
  // 제공팀이 삭제되면 해당 문장의 providerTeamId 무효화
  App.draft.sentences.forEach(function (s) { if (s.providerTeamId === removed.teamId) s.providerTeamId = ''; });
  render();
}
function addSent() {
  var text = (document.getElementById('stext').value || '').trim();
  var prov = document.getElementById('sprov').value;
  if (!text) return toast('문장을 입력하세요');
  if (!prov) return toast('제공팀을 선택하세요');
  App.draft.sentences.push({ sentenceId: uid('s'), text: text, providerTeamId: prov });
  render();
}
function delSent(i) { App.draft.sentences.splice(i, 1); render(); }

function startGame() {
  var d = App.draft;
  d.name = d.name || ('게임 ' + new Date().toLocaleDateString());
  var payload = { id: App.gameId, name: d.name, settings: d.settings, status: 'playing',
                  teams: d.teams, sentences: d.sentences };
  run('saveGame', payload).then(function (id) {
    App.gameId = id;
    App.meta = { name: d.name, settings: d.settings };
    App.state = GameLogic.createGame(d.teams, d.sentences, d.settings);
    App.state = GameLogic.startAuction(App.state);
    if (App.state.status === 'finished') return go('result');
    go('play');
  }).catch(function (e) { toast('저장 실패: ' + e.message); });
}
</script>
```

- [ ] **Step 2: push + 브라우저 스모크**

```bash
clasp push
```
브라우저:
- 새 게임 → 이름 입력, 팀 2~3개 추가(색/이모지 자동), 문장 2~3개 추가(제공팀 드롭다운).
- 팀 5개 되면 "+팀" 입력 사라짐. 팀 0이면 문장 입력 잠김 안내.
- 조건 미달 시 "게임 시작" 비활성 + 안내. 조건 충족 시 활성.

Expected: 팀/문장 추가·삭제 정상, 검증 동작.

- [ ] **Step 3: 커밋**

```bash
git add src/setup.html
git commit -m "feat(ui): setup screen — teams, sentences, validation"
```

---

## Task 12: 플레이 화면 play.html (핵심)

**Files:** Create: `src/play.html`

- [ ] **Step 1: `src/play.html` 작성**

```html
<script>
function curSentence() { return GameLogic.sentenceById(App.state, App.state.auction.sentenceId); }

function renderPlay(el) {
  var st = App.state;
  if (!st.auction) { // 안전망: 경매 없으면 다음 시작
    App.state = GameLogic.startAuction(st);
    if (App.state.status === 'finished') return go('result');
    return renderPlay(el);
  }
  var a = st.auction, sent = curSentence();
  var provider = GameLogic.teamById(st, sent.providerTeamId);
  var leader = a.leaderTeamId ? GameLogic.teamById(st, a.leaderTeamId) : null;

  var teamBtns = st.teams.map(function (t) {
    var isProvider = t.teamId === sent.providerTeamId;
    var isLead = t.teamId === a.leaderTeamId;
    return '<button class="tbtn' + (isLead ? ' lead' : '') + '" style="background:' + t.color + '"' +
      (isProvider || !a.active ? ' disabled' : '') +
      ' onclick="bidUI(\'' + t.teamId + '\')">' + (t.emoji || '') + ' ' + escapeHtml(t.name) +
      (isProvider ? ' (출제)' : '') + '</button>';
  }).join('');

  var score = st.teams.map(function (t) {
    return '<div class="spill">' + (t.emoji || '') + ' ' + escapeHtml(t.name) +
           ' <b>' + t.ownedCount + '</b>/' + st.settings.winTarget + '</div>';
  }).join('');

  var bidDisplay = a.leaderTeamId === null ? '$' + st.settings.openingBid : '$' + a.highBid;

  var controls = a.active ?
      '<button class="btn sm danger" onclick="stopUI()">✋ 경매중지</button>'
    : (a.leaderTeamId ?
        '<button class="btn sm ok" onclick="resolveUI(true)">⭕ 정답→이전</button>' +
        '<button class="btn sm" onclick="resolveUI(false)">❌ 오답→돈만</button>'
      : '<button class="btn sm" onclick="passUI()">유찰→다음</button>');

  el.innerHTML =
    '<div class="row" style="justify-content:space-between;margin-bottom:8px">' +
      '<div class="disp" style="color:#4f46e5">🪙 ' + escapeHtml(App.meta.name) + '</div>' +
      '<button class="btn sm ghost" onclick="showBalances()">👀 잔액</button></div>' +
    '<div class="stage">' +
      '<div class="coin" style="top:14px;right:54px">🪙</div>' +
      '<div class="coin" style="bottom:74px;left:14px;animation-delay:1.4s">✨</div>' +
      '<div class="sent"><small>이 문장, 맞을까? 틀릴까? 🤔 · 출제 ' + (provider ? escapeHtml(provider.name) : '?') + '</small>' +
        escapeHtml(sent.text) + '</div>' +
      '<div class="bid"><div><div class="label">현재 최고가</div>' +
        '<div><span class="bidnum" id="bidnum">' + bidDisplay + '</span> <span class="up">▲</span></div></div>' +
        '<div class="center"><div class="label">선두</div>' +
          (leader ? '<div class="leadchip">' + escapeHtml(leader.name) + ' 🚀</div>' : '<div class="muted">—</div>') +
        '</div></div>' +
      '<div class="teams">' + teamBtns + '</div>' +
      '<div class="score">' + score + '</div>' +
      '<div class="ctrl">' + controls + '</div>' +
    '</div>';
}

function bidUI(teamId) {
  var r = GameLogic.placeBid(App.state, teamId);
  if (!r.accepted) {
    if (r.reason === 'max') toast('상한가($' + App.state.settings.maxBid + ') 도달!');
    else if (r.reason === 'provider') toast('출제팀은 입찰할 수 없어요');
    return;
  }
  App.state = r.state;
  renderPlay(document.getElementById('app'));
  var n = document.getElementById('bidnum');     // 통통 애니 재트리거
  if (n) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
}

function stopUI() { App.state = GameLogic.stopAuction(App.state); renderPlay(document.getElementById('app')); }

function resolveUI(correct) {
  App.state = GameLogic.resolveAuction(App.state, correct);
  saveProgress();
  if (App.state.status === 'finished') return go('result');
  App.state = GameLogic.startAuction(App.state);
  if (App.state.status === 'finished') return go('result');
  renderPlay(document.getElementById('app'));
}

function passUI() {
  App.state = GameLogic.passSentence(App.state);
  saveProgress();
  if (App.state.status === 'finished') return go('result');
  App.state = GameLogic.startAuction(App.state);
  if (App.state.status === 'finished') return go('result');
  renderPlay(document.getElementById('app'));
}

function saveProgress() {
  run('persistState', App.gameId, App.state.teams, App.state.sentences, App.state.status)
    .catch(function () { toast('⚠️ 저장 실패(진행은 계속됨)'); });
}

function showBalances() {
  var list = App.state.teams.map(function (t) {
    return '<div class="row" style="justify-content:space-between;padding:6px 0">' +
      '<span>' + (t.emoji || '') + ' ' + escapeHtml(t.name) + '</span>' +
      '<b class="disp">$' + t.money + '</b></div>';
  }).join('');
  var bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = '<div class="modal"><h3>💰 팀 잔액 (선생 전용)</h3>' + list +
    '<div class="center" style="margin-top:12px"><button class="btn sm" onclick="this.closest(\'.modal-bg\').remove()">닫기</button></div></div>';
  bg.addEventListener('click', function (e) { if (e.target === bg) bg.remove(); });
  document.body.appendChild(bg);
}
</script>
```

- [ ] **Step 2: push + 브라우저 스모크 (전체 플로우)**

```bash
clasp push
```
시나리오:
1. 셋업에서 3팀 + 문장 3개 → 시작.
2. 문장 출제 확인. 출제팀 버튼 비활성 확인.
3. 팀 버튼 클릭 → 최고가 $100, 통통 애니, 선두 칩 표시. 다른 팀 → $110. 같은 팀 재클릭 무반응.
4. `경매중지` → 정답/오답 버튼 등장.
5. `정답→이전` → 점수판 N/8 증가. `잔액` 모달에서 입찰팀 −, 출제팀 + 확인.
6. 다음 문장 자동 출제.
7. 오답 케이스: 돈만 이동, 점수 그대로, 문장 사라짐 확인.
8. 새로고침 → 직전 저장 상태로 복구되는지(홈→열기→시작 흐름은 Task 13 결과 후 확인).

Expected: 입찰·정산·애니메이션·잔액 비공개(메인엔 금액 없음, 모달만) 정상.

- [ ] **Step 3: 커밋**

```bash
git add src/play.html
git commit -m "feat(ui): play screen — bidding, settlement, balance modal, animations"
```

---

## Task 13: 결과 화면 result.html (+ confetti)

**Files:** Create: `src/result.html`

- [ ] **Step 1: `src/result.html` 작성**

```html
<script>
function renderResult(el) {
  var st = App.state;
  var winner = GameLogic.teamById(st, st.winnerTeamId);
  var reasonText = st.winReason === 'target'
    ? ('🎯 ' + st.settings.winTarget + '문장 먼저 달성!')
    : '💰 문장 소진 — 최고 자금 보유!';

  var ranked = st.teams.slice().sort(function (x, y) {
    if (y.ownedCount !== x.ownedCount) return y.ownedCount - x.ownedCount;
    return y.money - x.money;
  });
  var rows = ranked.map(function (t, i) {
    var medal = ['🥇', '🥈', '🥉'][i] || '';
    return '<div class="card row" style="justify-content:space-between">' +
      '<div class="row">' + medal + ' <span style="font-size:20px">' + (t.emoji || '') + '</span> <b>' + escapeHtml(t.name) + '</b></div>' +
      '<div class="row"><span class="spill">📦 ' + t.ownedCount + '문장</span>' +
        '<span class="spill">💵 $' + t.money + '</span></div></div>';
  }).join('');

  el.innerHTML =
    '<div class="center" style="margin-top:10px">' +
      '<div class="disp" style="font-size:18px;color:#64748b">' + reasonText + '</div>' +
      '<div style="font-size:64px">🏆</div>' +
      '<h1 style="font-size:34px;margin:4px 0">' + (winner ? escapeHtml(winner.name) : '?') + ' 우승!</h1>' +
    '</div>' +
    '<h3 class="center">최종 결과 (잔액 공개)</h3>' + rows +
    '<div class="center" style="margin:18px 0">' +
      '<button class="btn ghost" onclick="bootstrap()">홈으로</button></div>';

  confetti();
}

function confetti() {
  var colors = ['#f87171', '#3b82f6', '#34d399', '#fbbf24', '#a78bfa'];
  for (var i = 0; i < 80; i++) {
    var c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = (2 + Math.random() * 2) + 's';
    c.style.animationDelay = (Math.random() * 0.6) + 's';
    document.body.appendChild(c);
    (function (node) { setTimeout(function () { node.remove(); }, 4200); })(c);
  }
}
</script>
```

- [ ] **Step 2: push + 브라우저 스모크**

```bash
clasp push
```
- 승리목표를 낮게(예: 1) 설정해 빨리 우승 트리거 → 결과 화면 + confetti + 잔액 공개 확인.
- "홈으로" → 홈 재로딩, 목록에 게임 status 갱신 확인.

Expected: 우승팀/사유/순위/잔액 표시, confetti 동작.

- [ ] **Step 3: 커밋**

```bash
git add src/result.html
git commit -m "feat(ui): result screen + confetti"
```

---

## Task 14: 통합 스모크 + 배포 + 푸시

**Files:** (없음 — 검증/배포)

- [ ] **Step 1: 전체 테스트 재확인**

Run: `node --test`
Expected: 전체 PASS.

- [ ] **Step 2: 엔드투엔드 시나리오**

브라우저(웹앱 URL):
1. 새 게임 → 3팀 + 6문장(다양한 제공팀) → 시작.
2. 여러 라운드 입찰(상한·자기재입찰·출제팀 차단 모두 시도).
3. 정답/오답/유찰 각각 1회 이상.
4. 라운드 중 새로고침 → 홈 → 열기 → 직전 저장 상태(점수/잔액) 복구 확인. (단, 진행 중이던 호가는 초기화 — 설계상 허용)
5. 한 팀이 목표 도달 → 결과 화면 우승.
6. 별도 게임으로 문장 모두 소진 → 최고 자금 우승 경로 확인.

Expected: 모든 경로 정상, 콘솔 에러 없음.

- [ ] **Step 3: 웹앱 배포 갱신**

```bash
clasp deploy --description "v1"
```
또는 GAS 에디터 → 배포 → 배포 관리 → 편집 → 새 버전.

- [ ] **Step 4: README 상태 갱신 + 최종 푸시**

`README.md`의 "상태"를 `구현 완료, 배포됨`으로 수정 후:
```bash
git add -A
git commit -m "docs: mark implementation complete"
git push
```

Expected: GitHub에 전체 소스 반영.

---

## 구현 후 자가 점검 (스펙 대조)

- [ ] 경매 $100 시작 / +$10 / 상한 $1500 — Task 4 (`placeBid`)
- [ ] 돈은 정/오 무관 항상 이동, 소유권만 정답 — Task 5 (`resolveAuction`)
- [ ] 시작자금 $1800 설정 가능 — Task 1·11 (DEFAULTS·셋업 입력)
- [ ] 잔액 비공개 + 선생 모달 + 소프트한도(버튼 비활성 안 함) — Task 12 (`showBalances`, placeBid 잔액 미체크)
- [ ] 제공팀 자기 문장 입찰 불가 — Task 4·12
- [ ] 8문장 즉시 우승 / 소진 시 최고자금 — Task 6 (`checkWinner`)
- [ ] 최대 5팀 / 무제한 문장 — Task 11
- [ ] 문장 무작위 순서 — Task 3 (`shuffle`)
- [ ] 라이브=클라 / 저장=라운드끝 — Task 12 (`saveProgress`), Task 7 (`persistState`)
- [ ] 새로고침/크래시 복구(돈·소유 보존) — Task 6 (`resumeGame`), Task 10 (`openGame`)
- [ ] Fredoka·Nunito + 애니메이션 + 아기자기 — Task 8 (styles), Task 12·13
- [ ] 홈/셋업/플레이/결과 4화면 — Task 10~13
