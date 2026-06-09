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
