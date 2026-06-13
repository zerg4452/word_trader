const test = require('node:test');
const assert = require('node:assert');
const { loadServerCode } = require('./loadServerCode');

function sheet(name, lastRow) {
  return {
    name,
    rows: [],
    deleted: false,
    getLastRow() {
      return lastRow == null ? this.rows.length : lastRow;
    },
    appendRow(row) {
      this.rows.push(row);
      lastRow = this.rows.length;
    },
    getDataRange() {
      return { getValues: () => this.rows };
    }
  };
}

function workbook() {
  return {
    sheets: { Sheet1: sheet('Sheet1', 0) },
    getSheetByName(name) {
      return this.sheets[name] || null;
    },
    insertSheet(name) {
      const sh = sheet(name, 0);
      this.sheets[name] = sh;
      return sh;
    },
    deleteSheet(sh) {
      sh.deleted = true;
      delete this.sheets[sh.name];
    }
  };
}

test('getDb_ opens the configured fixed spreadsheet and prepares expected tabs', () => {
  const openedIds = [];
  const ss = workbook();
  const context = loadServerCode({
    PropertiesService: {
      getScriptProperties() {
        return { getProperty: key => key === 'WT_DB_ID' ? 'fixed-sheet-id' : '' };
      }
    },
    SpreadsheetApp: {
      openById(id) {
        openedIds.push(id);
        return ss;
      },
      create() {
        throw new Error('SpreadsheetApp.create should not be called');
      }
    },
    HtmlService: {}
  });

  assert.strictEqual(context.getDb_(), ss);
  assert.deepStrictEqual(openedIds, ['fixed-sheet-id']);
  assert.deepStrictEqual(ss.sheets.Games.rows, [context.HEADERS.Games]);
  assert.deepStrictEqual(ss.sheets.Teams.rows, [context.HEADERS.Teams]);
  assert.deepStrictEqual(ss.sheets.Sentences.rows, [context.HEADERS.Sentences]);
  assert.strictEqual(ss.sheets.Sheet1, undefined);
});

test('getDb_ fails clearly instead of creating a new spreadsheet when no fixed id is configured', () => {
  const context = loadServerCode({
    PropertiesService: {
      getScriptProperties() {
        return { getProperty: () => '' };
      }
    },
    SpreadsheetApp: {
      openById() {
        throw new Error('SpreadsheetApp.openById should not be called');
      },
      create() {
        throw new Error('SpreadsheetApp.create should not be called');
      }
    },
    HtmlService: {}
  });

  assert.throws(() => context.getDb_(), /fixed-db-id-not-configured/);
});
