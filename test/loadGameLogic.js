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
