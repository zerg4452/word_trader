/** Word Trader — GAS server: web app entry + Google Sheets persistence. */

var DB_PROP_KEY = 'WT_DB_ID';
var DB_SPREADSHEET_ID = ''; // Optional: paste the fixed Google Sheet ID here.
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
  var ss = SpreadsheetApp.openById(getDbId_());
  ensureDbSheets_(ss);
  return ss;
}

function getDbId_() {
  var fixedId = String(DB_SPREADSHEET_ID || '').trim();
  if (fixedId) return fixedId;

  var propId = String(PropertiesService.getScriptProperties().getProperty(DB_PROP_KEY) || '').trim();
  if (propId) return propId;

  throw new Error('fixed-db-id-not-configured');
}

function ensureDbSheets_(ss) {
  Object.keys(HEADERS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) sh.appendRow(HEADERS[name]);
  });
  var def = ss.getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0) ss.deleteSheet(def);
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
