const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadServerCode(overrides) {
  const code = fs.readFileSync(path.join(__dirname, '..', 'src', 'Code.js'), 'utf8');
  const context = Object.assign({
    console,
    Date,
    Error,
    Number,
    Object,
    String
  }, overrides || {});
  vm.createContext(context);
  vm.runInContext(code, context);
  return context;
}

module.exports = { loadServerCode };
