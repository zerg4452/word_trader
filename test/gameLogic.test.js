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
  for (let k = 0; k < 4; k++) {                 // 100,110,120,130
    last = GL.placeBid(cur, order[i % order.length]);
    assert.strictEqual(last.accepted, true, 'bid ' + k);
    cur = last.state; i++;
  }
  assert.strictEqual(cur.auction.highBid, 130);
  const r = GL.placeBid(cur, order[i % order.length]);
  assert.strictEqual(r.accepted, false);
  assert.strictEqual(r.reason, 'max');
});
