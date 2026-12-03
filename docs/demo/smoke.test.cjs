const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { test } = require('node:test');

function startDemo(html) {
  const match = html.match(/<script>([\s\S]+)<\/script>/);
  assert.ok(match, 'the demo includes a script');
  assert.doesNotMatch(html, /(?:\bfetch\(|XMLHttpRequest|<script src|<iframe|<link)/i);
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((hit) => hit[1]);
  assert.equal(new Set(ids).size, ids.length, 'DOM IDs must be unique');
  function element() {
    return {
      children: [], disabled: false, attributes: new Map(),
      addEventListener(event, callback) { this[event] = callback; },
      setAttribute(key, value) { this.attributes.set(key, value); },
      replaceChildren(...children) { this.children = children; }
    };
  }
  const dom = Object.fromEntries(ids.map((id) => [id, element()]));
  const document = {
    getElementById(id) { assert.ok(dom[id], id); return dom[id]; },
    createElement() { return element(); }
  };
  vm.runInNewContext(match[1], { document }, { timeout: 500 });
  return { dom, click(id) { assert.equal(dom[id].disabled, false, id); dom[id].click(); } };
}

test('the demo blocks completion until quality is accepted and can reset', () => {
  const { dom, click } = startDemo(readFileSync(join(__dirname, 'index.html'), 'utf8'));
  assert.match(dom.stock.textContent, /250/);
  click('complete');
  assert.equal(dom['order-status'].textContent, 'В производстве');
  assert.match(dom.feedback.textContent, /нельзя/);
  click('approve');
  assert.match(dom.feedback.textContent, /устраните/);
  click('supply');
  assert.equal(dom.stock.textContent, 'Сырья достаточно');
  click('complete');
  assert.match(dom.feedback.textContent, /нельзя/);
  click('approve');
  click('complete');
  assert.equal(dom['order-status'].textContent, 'Завершён');
  click('reset');
  assert.match(dom.stock.textContent, /250/);
});
