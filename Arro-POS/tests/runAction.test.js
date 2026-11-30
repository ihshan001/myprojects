"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const runAction_1 = require("../src/lib/runAction");
(0, node_test_1.test)('success clears busy and reports no error', async () => {
    const states = [];
    let shown = 'stale';
    const r = await (0, runAction_1.runAction)(async () => { }, { setBusy: (v) => states.push(v), onError: (m) => { shown = m; } });
    strict_1.default.deepEqual(states, [true, false]);
    strict_1.default.equal(shown, 'stale', 'a success must not touch the error slot');
    strict_1.default.deepEqual(r, { ok: true, error: null });
});
(0, node_test_1.test)('a throw still clears busy and surfaces the message', async () => {
    const states = [];
    let shown = null;
    const r = await (0, runAction_1.runAction)(async () => { throw new Error('disk is full'); }, {
        setBusy: (v) => states.push(v),
        onError: (m) => { shown = m; },
    });
    strict_1.default.deepEqual(states, [true, false], 'busy must clear even on failure');
    strict_1.default.equal(shown, 'disk is full');
    strict_1.default.deepEqual(r, { ok: false, error: 'disk is full' });
});
(0, node_test_1.test)('non-Error throws are turned into a readable message', async () => {
    // SQLite rejects with plain objects/strings on some platforms.
    let shown = '';
    await (0, runAction_1.runAction)(async () => { throw 'constraint failed'; }, { onError: (m) => { shown = m; } });
    strict_1.default.equal(shown, 'constraint failed');
    let fallback = '';
    await (0, runAction_1.runAction)(async () => { throw { code: 19 }; }, { onError: (m) => { fallback = m; }, fallback: 'Could not save' });
    strict_1.default.equal(fallback, 'Could not save');
});
(0, node_test_1.test)('detail is returned so a caller can branch on it', async () => {
    const r = await (0, runAction_1.runAction)(async () => { throw new Error('unique constraint: barcode'); });
    strict_1.default.equal(r.ok, false);
    strict_1.default.match(r.error ?? '', /unique constraint/);
});
