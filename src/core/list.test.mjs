// Run: npm run test:core
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as core from './list.mjs';

const h = (date, qty = 1, itemId = 'milk') => ({ itemId, qty, date });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('no estimate with fewer than 2 purchase days', () => {
	assert.deepEqual(core.trendStats('milk', [], '2026/12/08'), { avgWeek: null, expectedStock: null });
	assert.deepEqual(core.trendStats('milk', [h('2026/12/01')], '2026/12/08'), { avgWeek: null, expectedStock: null });
	// two records on the same day count as one purchase day
	assert.deepEqual(core.trendStats('milk', [h('2026/12/01'), h('2026/12/01')], '2026/12/08'), { avgWeek: null, expectedStock: null });
});

test('weekly purchase of 7 = 7 per week; stock goes down by 1 a day', () => {
	const hist = [h('2026/11/10', 7), h('2026/11/17', 7), h('2026/11/24', 7), h('2026/12/01', 7)];
	const s = core.trendStats('milk', hist, '2026/12/04');
	close(s.avgWeek, 7);
	close(s.expectedStock, 4);
});

test('bought today: stock is the full last purchase (old bug: rate jumped up)', () => {
	const hist = [h('2026/11/24', 2), h('2026/12/01', 2), h('2026/12/08', 2)];
	const s = core.trendStats('milk', hist, '2026/12/08');
	close(s.avgWeek, 2);
	close(s.expectedStock, 2);
});

test('history order does not matter, other items are ignored', () => {
	const hist = [h('2026/12/01', 7), h('2026/11/10', 7, 'eggs'), h('2026/11/24', 7)];
	const s = core.trendStats('milk', hist, '2026/12/01');
	close(s.avgWeek, 7);
});

test('uses only the last 6 purchase days', () => {
	const old = [h('2025/01/01', 100)];
	const recent = ['2026/10/27', '2026/11/03', '2026/11/10', '2026/11/17', '2026/11/24', '2026/12/01'].map((d) => h(d, 1));
	close(core.trendStats('milk', [...old, ...recent], '2026/12/01').avgWeek, 1);
});

test('item not bought for a long time: no stock estimate (not suggested)', () => {
	const hist = [h('2026/01/01'), h('2026/01/08')];
	const s = core.trendStats('milk', hist, '2026/12/08');
	assert.equal(s.expectedStock, null);
	assert.ok(s.avgWeek > 0);
});

test('daylight-saving change does not break day counts', () => {
	assert.equal(core.daysBetween('2026/03/28', '2026/03/30'), 2);
	assert.equal(core.daysBetween('2026/10/24', '2026/10/26'), 2);
});

const data = () => ({
	itemsList: [
		{ id: 'milk', name: 'Leite', order: 5000 },
		{ id: 'eggs', name: 'Ovos', order: 5001 },
		{ id: 'bread', name: 'Pão', order: 2000 },
	],
	shoppingList: [],
	shoppingHistory: [h('2026/11/24', 7), h('2026/12/01', 7), h('2026/11/01', 1, 'eggs'), h('2026/12/07', 1, 'eggs')],
});

test('suggestions: running-out items, lowest stock first, not those already on the list', () => {
	const d = data();
	assert.deepEqual(core.suggestions(d, '2026/12/08').map((i) => i.id), ['milk']); // 7 - 7 = 0 left
	const withMilk = core.addItems(d, 'leite');
	assert.deepEqual(core.suggestions(withMilk, '2026/12/08'), []);
});

test('add: finds existing item ignoring accents/case, splits several names, creates new ones', () => {
	const d = core.addItems(data(), 'pao e LEITE, Banana');
	assert.equal(d.itemsList.length, 4);
	assert.deepEqual(core.listView(d).map((s) => s.name), ['Pão', 'Leite', 'Banana']);
	assert.equal(core.addItems(d, 'Leite').shoppingList.length, 3); // no duplicate
});

test('add an item that is ticked on the list puts it back as to-buy (old bug: nothing happened)', () => {
	let d = core.addItems(data(), 'Leite');
	d = core.setBought(d, d.shoppingList[0].id, true, '2026/12/08');
	d = core.addItems(d, 'Leite');
	assert.equal(d.shoppingList.length, 1);
	assert.equal(d.shoppingList[0].bought, false);
});

test('tick and untick: history added then removed; input data not changed', () => {
	const start = core.addItems(data(), 'Ovos');
	const id = start.shoppingList[0].id;
	const before = JSON.stringify(start);
	const ticked = core.setBought(start, id, true, '2026/12/08');
	assert.equal(JSON.stringify(start), before);
	assert.ok(ticked.shoppingHistory.some((x) => x.itemId === 'eggs' && x.date === '2026/12/08'));
	const unticked = core.setBought(ticked, id, false, '2026/12/08');
	assert.ok(!unticked.shoppingHistory.some((x) => x.itemId === 'eggs' && x.date === '2026/12/08'));
});

test('new item learns its place from the item bought before it', () => {
	let d = core.addItems(data(), 'Pão, Coisa nova');
	const [bread, thing] = d.shoppingList;
	d = core.setBought(d, bread.id, true, '2026/12/08');
	d = core.setBought(d, thing.id, true, '2026/12/08');
	assert.equal(d.itemsList.find((i) => i.name === 'Coisa nova').order, 2000.5);
});

test('quantity never goes below 1; remove and clear', () => {
	let d = core.addItems(data(), 'Leite, Ovos');
	const id = d.shoppingList[0].id;
	assert.equal(core.changeQty(d, id, -1).shoppingList[0].qty, 1);
	assert.equal(core.changeQty(d, id, 2).shoppingList[0].qty, 3);
	assert.equal(core.removeEntry(d, id).shoppingList.length, 1);
	assert.equal(core.clearList(d).shoppingList.length, 0);
	assert.equal(core.clearList(d).itemsList.length, 3); // items are kept
});

test('Firebase data with missing or object lists is read safely', () => {
	assert.deepEqual(core.normalizeData(null), { itemsList: [], shoppingList: [], shoppingHistory: [] });
	assert.equal(core.normalizeData({ shoppingList: { 0: { id: 'a' }, 2: { id: 'b' } } }).shoppingList.length, 2);
});

test('route: orders items by section, keeps unknown items, never deletes', () => {
	const route = { sections: [{ name: 'Padaria', items: ['Pão'] }, { name: 'Lacticínios', items: ['Ovos', 'Leite'] }] };
	const d0 = data();
	d0.itemsList.push({ id: 'x', name: 'Unknown', order: 7 });
	const { data: d, missing } = core.applyRoute(d0, route);
	assert.deepEqual(missing, ['Unknown']);
	assert.equal(d.itemsList.length, 4);
	assert.deepEqual(d.itemsList.map((i) => i.order), [2001, 2000, 1000, 7]);
});

test('move up/down: changes the saved place of the item, stays after reload', () => {
	let d = core.addItems(data(), 'Pão, Leite, Ovos'); // orders 2000, 5000, 5001
	const names = (x) => core.listView(x).map((s) => s.name);
	const ovos = d.shoppingList.find((s) => s.name === 'Ovos').id;
	d = core.moveItem(d, ovos, -1);
	assert.deepEqual(names(d), ['Pão', 'Ovos', 'Leite']);
	d = core.moveItem(d, ovos, -1);
	assert.deepEqual(names(d), ['Ovos', 'Pão', 'Leite']);
	assert.deepEqual(names(core.moveItem(d, ovos, -1)), ['Ovos', 'Pão', 'Leite']); // already first
	d = core.moveItem(d, ovos, 1);
	assert.deepEqual(names(d), ['Pão', 'Ovos', 'Leite']);
	// next time: clear the list, add again -> same place
	d = core.addItems(core.clearList(d), 'Leite, Ovos, Pão');
	assert.deepEqual(names(d), ['Pão', 'Ovos', 'Leite']);
});

test('move works with equal places (new items) and only inside not-bought items', () => {
	let d = core.addItems(data(), 'Nova A, Nova B, Leite');
	const b = d.shoppingList.find((s) => s.name === 'Nova B').id;
	d = core.moveItem(d, b, -1);
	assert.deepEqual(core.listView(d).map((s) => s.name), ['Leite', 'Nova B', 'Nova A']);
	d = core.addItems(d, 'Nova C');
	const c = d.shoppingList.find((s) => s.name === 'Nova C').id;
	d = core.moveItem(d, c, -1); // three items with the same place: moves exactly one step
	assert.deepEqual(core.listView(d).map((s) => s.name), ['Leite', 'Nova B', 'Nova C', 'Nova A']);
	const leite = d.shoppingList.find((s) => s.name === 'Leite').id;
	d = core.setBought(d, leite, true, '2026/12/08');
	assert.equal(core.listView(core.moveItem(d, leite, -1)).at(-1).name, 'Leite');
});

// ---------- UX review ----------
const sample = () => ({
	itemsList: [
		{ id: 'a', name: 'Leite', order: 1 },
		{ id: 'b', name: 'Ovos', order: 2 },
		{ id: 'c', name: 'Pão', order: 3 },
	],
	shoppingList: [
		{ id: 'e1', itemId: 'a', qty: 2, bought: true },
		{ id: 'e2', itemId: 'b', qty: 1, bought: false },
		{ id: 'e3', itemId: 'c', qty: 1, bought: true },
	],
	shoppingHistory: [],
});

test('clearBought keeps only the open entries', () => {
	const d = core.clearBought(sample());
	assert.deepEqual(d.shoppingList.map((s) => s.id), ['e2']);
	assert.equal(d.itemsList.length, 3); // the item catalogue is not touched
});

test('restoreEntries puts entries back once, with the same data', () => {
	const before = sample();
	const after = core.clearBought(before);
	const restored = core.restoreEntries(after, before.shoppingList.filter((s) => s.bought));
	assert.equal(restored.shoppingList.length, 3);
	assert.deepEqual(restored.shoppingList.find((s) => s.id === 'e1'), before.shoppingList[0]);
	assert.equal(core.restoreEntries(restored, before.shoppingList).shoppingList.length, 3);
});

test('stockLabel: out, low, or nothing', () => {
	assert.equal(core.stockLabel(-1.1), 'out');
	assert.equal(core.stockLabel(0), 'out');
	assert.equal(core.stockLabel(0.4), 'low');
	assert.equal(core.stockLabel(1), null);
	assert.equal(core.stockLabel(3.2), null);
	assert.equal(core.stockLabel(null), null);
	assert.equal(core.stockLabel(undefined), null);
});

test('containsInOrder matches letters in order, ignoring accents and case', () => {
	assert.ok(core.containsInOrder('Pão de forma', 'pao'));
	assert.ok(core.containsInOrder('Leite', 'lei'));
	assert.ok(!core.containsInOrder('Leite', 'xyzzy'));
	assert.ok(!core.containsInOrder('Leite', 'etl'));
});

test('closeItem finds a near-duplicate but not an exact match', () => {
	const items = [{ id: 'x', name: 'Esparguete' }, { id: 'y', name: 'Leite' }];
	assert.equal(core.closeItem(items, 'Espaguete').id, 'x');
	assert.equal(core.closeItem(items, 'Esparguete'), null);
	assert.equal(core.closeItem(items, 'Leit'), null); // too short to guess
	assert.equal(core.closeItem(items, 'Manteiga'), null);
});

test('groupBySection keeps walking order and puts "Outros" last', () => {
	const g = core.groupBySection([{ id: 1 }, { id: 2, section: 'Fruta' }, { id: 3, section: 'Fruta' }, { id: 4, section: 'Pão' }]);
	assert.deepEqual(g.map((x) => [x.name, x.entries.length]), [['Fruta', 2], ['Pão', 1], ['Outros', 1]]);
});

test('drag and drop: new place inside a section and into another section, only that item changes', () => {
	const start = core.addItems(
		{
			itemsList: [
				{ id: 'a', name: 'A', order: 1001, section: 'Fruta' },
				{ id: 'b', name: 'B', order: 1002, section: 'Fruta' },
				{ id: 'c', name: 'C', order: 2001, section: 'Pão' },
			],
		},
		'A, B, C, Nova'
	);
	const id = (d, name) => d.shoppingList.find((s) => s.name === name).id;
	const shape = (d) => core.groupBySection(core.listView(d)).map((g) => `${g.name}:${g.entries.map((e) => e.name).join('')}`);
	let d = core.placeItem(start, id(start, 'Nova'), 'Fruta', id(start, 'B'));
	assert.deepEqual(shape(d), ['Fruta:ANovaB', 'Pão:C']);
	assert.deepEqual(d.itemsList.slice(0, 3), start.itemsList.slice(0, 3)); // the others are untouched
	d = core.placeItem(d, id(d, 'Nova'), 'Fruta', id(d, 'A'));
	assert.deepEqual(shape(d), ['Fruta:NovaAB', 'Pão:C']);
	d = core.placeItem(d, id(d, 'Nova'), 'Pão', null);
	assert.deepEqual(shape(d), ['Fruta:AB', 'Pão:CNova']);
	d = core.placeItem(d, id(d, 'A'), null, null);
	assert.deepEqual(shape(d), ['Fruta:B', 'Pão:CNova', 'Outros:A']);
});

test('drag and drop between items with the same place number', () => {
	let d = core.addItems(data(), 'Nova A, Nova B, Nova C');
	const id = (name) => d.shoppingList.find((s) => s.name === name).id;
	d = core.placeItem(d, id('Nova C'), null, id('Nova B'));
	assert.deepEqual(core.listView(d).map((s) => s.name), ['Nova A', 'Nova C', 'Nova B']);
});

test('undo: tick, add, remove and move are taken back, later changes by others stay', () => {
	const start = core.addItems(data(), 'Pão, Leite');
	const [bread, milk] = start.shoppingList;
	const undone = (change) => {
		const next = change(start);
		return core.revertData(next, core.diffData(start, next));
	};
	const names = (d) => core.listView(d).map((s) => `${s.name}${s.bought ? '*' : ''}${s.qty}`);
	for (const change of [
		(d) => core.setBought(d, bread.id, true, '2026/12/08'),
		(d) => core.addItems(d, 'Ovos, Coisa'),
		(d) => core.changeQty(d, milk.id, 1),
		(d) => core.removeEntry(d, milk.id),
		(d) => core.placeItem(d, milk.id, null, null),
	]) {
		const d = undone(change);
		assert.deepEqual(names(d), names(start));
		assert.deepEqual(d.itemsList, start.itemsList);
		assert.deepEqual(d.shoppingHistory, start.shoppingHistory);
	}
	const ticked = core.setBought(start, bread.id, true, '2026/12/08');
	const other = core.addItems(ticked, 'Ovos');
	assert.deepEqual(names(core.revertData(other, core.diffData(start, ticked))).sort(), ['Leite1', 'Ovos1', 'Pão1']);
});
