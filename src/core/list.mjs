// Shared shopping-list logic. Pure functions on the data stored in Firebase at /api.
// Used by the web app (src/store/store.js), the CLI (tools/fsl.mjs) and the MCP server (tools/mcp.mjs).

export const NEW_ITEM_ORDER = 1000000;
// An item is suggested when its estimated stock is below this value.
export const SUGGEST_BELOW = 0.5;
// Ignore the estimate when the last purchase is older than this many times the usual gap between purchases.
export const STALE_FACTOR = 2;
const MAX_PURCHASES = 6;

export const normalizeString = (str) =>
	String(str)
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.trim();

/* global globalThis */
const newId = () =>
	globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

export const todayStr = (date = new Date()) =>
	`${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`;

const parseDay = (str) => new Date(+str.slice(0, 4), +str.slice(5, 7) - 1, +str.slice(8, 10));
// Whole days from a to b (dates as 'YYYY/MM/DD'). Math.round absorbs daylight-saving hours.
export const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);

// Firebase drops empty arrays and may return arrays with holes as objects.
const asArray = (v) => (Array.isArray(v) ? v.filter(Boolean) : v && typeof v === 'object' ? Object.values(v).filter(Boolean) : []);

export const normalizeData = (data) => ({
	itemsList: asArray(data?.itemsList),
	shoppingList: asArray(data?.shoppingList),
	shoppingHistory: asArray(data?.shoppingHistory),
});

const clone = (data) => JSON.parse(JSON.stringify(normalizeData(data)));

// ---------- Prediction ----------

// Usage per week and estimated stock left for one item, from its purchase history.
// Rate = everything bought before the last purchase, divided by the days between the first and the last purchase
// (the last purchase is still in stock, so it is not counted as used).
export const trendStats = (itemId, history, today = todayStr()) => {
	const byDay = new Map();
	for (const h of history) {
		if (h.itemId !== itemId || !h.date) continue;
		byDay.set(h.date, (byDay.get(h.date) || 0) + (+h.qty || 0));
	}
	const purchases = [...byDay.entries()]
		.sort((a, b) => a[0].localeCompare(b[0]))
		.slice(-MAX_PURCHASES)
		.map(([date, qty]) => ({ date, qty }));

	if (purchases.length < 2) return { avgWeek: null, expectedStock: null };

	const first = purchases[0];
	const last = purchases[purchases.length - 1];
	const spanDays = daysBetween(first.date, last.date);
	const used = purchases.slice(0, -1).reduce((sum, p) => sum + p.qty, 0);
	const perDay = used / spanDays;
	const avgWeek = perDay * 7;

	const daysSinceLast = Math.max(0, daysBetween(last.date, today));
	const avgGapDays = spanDays / (purchases.length - 1);
	if (daysSinceLast > STALE_FACTOR * avgGapDays) return { avgWeek, expectedStock: null };

	return { avgWeek, expectedStock: last.qty - daysSinceLast * perDay };
};

// Items that are probably running out and are not already on the list (lowest stock first).
export const suggestions = (data, today = todayStr()) => {
	const d = normalizeData(data);
	const onList = new Set(d.shoppingList.filter((s) => !s.bought).map((s) => s.itemId));
	return d.itemsList
		.filter((i) => !onList.has(i.id))
		.map((i) => ({ ...i, ...trendStats(i.id, d.shoppingHistory, today) }))
		.filter((i) => i.expectedStock !== null && i.expectedStock < SUGGEST_BELOW)
		.sort((a, b) => a.expectedStock - b.expectedStock);
};

// ---------- Views ----------

// Shopping list joined with item name/order: not bought first, then store order.
export const listView = (data) => {
	const d = normalizeData(data);
	const items = new Map(d.itemsList.map((i) => [i.id, i]));
	return d.shoppingList
		.map((s) => {
			const item = items.get(s.itemId);
			return { ...s, name: item ? item.name : s.name, order: item ? item.order : s.order, section: item ? item.section : undefined };
		})
		.sort((a, b) => (a.bought === b.bought ? a.order - b.order : a.bought ? 1 : -1));
};

export const splitNames = (text) =>
	String(text || '')
		.split(/ e | and |, |;|\n/)
		.map((s) => s.trim())
		.filter(Boolean);

// Find a shopping-list entry by id or by (partial) name.
export const findListEntry = (data, query) => {
	const list = listView(data);
	const q = normalizeString(query);
	return (
		list.find((s) => s.id === query) ||
		list.find((s) => normalizeString(s.name) === q) ||
		list.find((s) => normalizeString(s.name).startsWith(q)) ||
		list.find((s) => normalizeString(s.name).includes(q))
	);
};

// ---------- Changes (each returns a new data object) ----------

export const addItems = (data, text) => {
	const d = clone(data);
	for (const name of splitNames(text)) {
		const key = normalizeString(name);
		let item = d.itemsList.find((i) => normalizeString(i.name) === key);
		if (!item) {
			item = { id: newId(), name, searchable: key, order: NEW_ITEM_ORDER };
			d.itemsList.push(item);
		}
		const entry = d.shoppingList.find((s) => s.itemId === item.id);
		if (!entry) {
			d.shoppingList.push({ id: newId(), itemId: item.id, qty: 1, bought: false, name: item.name, order: item.order });
		} else if (entry.bought) {
			// Already bought before and still on the list: put it back as "to buy".
			entry.bought = false;
			entry.qty = 1;
		}
	}
	return d;
};

export const setBought = (data, entryId, bought, today = todayStr()) => {
	const d = clone(data);
	const entry = d.shoppingList.find((s) => s.id === entryId);
	if (!entry || entry.bought === bought) return d;
	entry.bought = bought;
	if (bought) {
		const already = d.shoppingHistory.find((h) => h.itemId === entry.itemId && h.date === today);
		if (already) already.qty += entry.qty;
		else d.shoppingHistory.push({ itemId: entry.itemId, qty: entry.qty, date: today });
		// New items have no place in the store yet: learn it from the items bought just before.
		const item = d.itemsList.find((i) => i.id === entry.itemId);
		if (item && item.order === NEW_ITEM_ORDER) {
			const boughtIds = new Set(d.shoppingList.filter((s) => s.bought && s.id !== entryId).map((s) => s.itemId));
			const orders = d.itemsList.filter((i) => boughtIds.has(i.id) && i.order !== NEW_ITEM_ORDER).map((i) => i.order);
			item.order = orders.length ? Math.max(...orders) + 0.5 : 1;
			entry.order = item.order;
		}
	} else {
		const i = d.shoppingHistory.findIndex((h) => h.itemId === entry.itemId && h.date === today);
		if (i >= 0) {
			d.shoppingHistory[i].qty -= entry.qty;
			if (d.shoppingHistory[i].qty <= 0) d.shoppingHistory.splice(i, 1);
		}
	}
	return d;
};

export const changeQty = (data, entryId, delta, today = todayStr()) => {
	const d = clone(data);
	const entry = d.shoppingList.find((s) => s.id === entryId);
	if (!entry || entry.qty + delta < 1) return d;
	entry.qty += delta;
	if (entry.bought) {
		const h = d.shoppingHistory.find((x) => x.itemId === entry.itemId && x.date === today);
		if (h) h.qty = Math.max(1, h.qty + delta);
	}
	return d;
};

export const removeEntry = (data, entryId) => {
	const d = clone(data);
	d.shoppingList = d.shoppingList.filter((s) => s.id !== entryId);
	return d;
};

export const clearList = (data) => ({ ...clone(data), shoppingList: [] });

export const renameItem = (data, itemId, name) => {
	const d = clone(data);
	const item = d.itemsList.find((i) => i.id === itemId);
	if (!item || !name || !name.trim()) return d;
	item.name = name.trim();
	item.searchable = normalizeString(name);
	for (const s of d.shoppingList) if (s.itemId === itemId) s.name = item.name;
	return d;
};

// Store walk order from tools/lidl-route.json: section n, position p -> order n*1000 + p.
export const applyRoute = (data, route) => {
	const d = clone(data);
	const where = new Map();
	route.sections.forEach((sec, n) => sec.items.forEach((name, p) => where.set(normalizeString(name), { section: sec.name, order: (n + 1) * 1000 + p })));
	const missing = [];
	for (const item of d.itemsList) {
		const w = where.get(normalizeString(item.name));
		if (w) Object.assign(item, w);
		else missing.push(item.name);
	}
	const orders = new Map(d.itemsList.map((i) => [i.id, i.order]));
	for (const s of d.shoppingList) if (orders.has(s.itemId)) s.order = orders.get(s.itemId);
	return { data: d, missing };
};

// Move an item one place up (-1) or down (+1) on the list. The new place is saved on the item,
// so the next time it is on the list it shows in the same place.
export const moveItem = (data, entryId, direction) => {
	const d = clone(data);
	const view = listView(d);
	const me = view.find((s) => s.id === entryId);
	if (!me) return d;
	const group = view.filter((s) => s.bought === me.bought);
	const i = group.findIndex((s) => s.id === entryId);
	const j = i + direction;
	if (j < 0 || j >= group.length) return d;
	[group[i], group[j]] = [group[j], group[i]];
	// New place numbers that follow the new arrangement (strictly growing).
	const orders = group.map((s) => s.order);
	const prev = orders[j - 1];
	const next = orders[j + 1];
	orders[j] = prev === undefined ? next - 1 : next === undefined ? prev + 1 : prev < next ? (prev + next) / 2 : prev;
	for (let k = 1; k < orders.length; k++) if (orders[k] <= orders[k - 1]) orders[k] = orders[k - 1] + 0.001;
	const neighbour = d.itemsList.find((x) => x.id === group[i].itemId); // the item it swapped with
	group.forEach((s, k) => {
		if (orders[k] === s.order) return;
		const item = d.itemsList.find((x) => x.id === s.itemId);
		if (item) item.order = orders[k];
		for (const e of d.shoppingList) if (e.itemId === s.itemId) e.order = orders[k];
	});
	const moved = d.itemsList.find((x) => x.id === me.itemId);
	if (moved && neighbour && neighbour.section) moved.section = neighbour.section;
	return d;
};

// ---------- Added for the UX review ----------

// Keep only the entries that are not bought yet (the "basket" is emptied).
export const clearBought = (data) => {
	const d = clone(data);
	d.shoppingList = d.shoppingList.filter((s) => s.bought === false);
	return d;
};

// Put entries back (used by "Desfazer"). Entries that are already there are not duplicated.
export const restoreEntries = (data, entries) => {
	const d = clone(data);
	const have = new Set(d.shoppingList.map((s) => s.id));
	for (const e of entries) if (!have.has(e.id)) d.shoppingList.push({ ...e });
	return d;
};

// Plain status for an estimated stock number: 'out' (probably out), 'low' (running low) or null (say nothing).
export const stockLabel = (stock) => {
	if (stock == null || Number.isNaN(+stock)) return null;
	if (stock <= 0) return 'out';
	if (stock < 1) return 'low';
	return null;
};

// True when every letter of `typed` is in `name` in the same order (both normalised).
export const containsInOrder = (name, typed) => {
	let i = 0;
	for (const c of normalizeString(name)) if (c === normalizeString(typed)[i]) i++;
	return i >= normalizeString(typed).length;
};

const editDistance = (a, b) => {
	const row = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		let prev = row[0];
		row[0] = i;
		for (let j = 1; j <= b.length; j++) {
			const tmp = row[j];
			row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
			prev = tmp;
		}
	}
	return row[b.length];
};

// An existing item whose name is almost the same as the typed name (1-2 letters different), but not equal.
export const closeItem = (items, typed) => {
	const t = normalizeString(typed);
	if (t.length < 5) return null;
	const max = t.length >= 9 ? 2 : 1;
	let best = null;
	for (const i of items) {
		const n = normalizeString(i.name);
		if (n === t) return null;
		const dist = editDistance(n, t);
		if (dist <= max && (!best || dist < best.dist)) best = { item: i, dist };
	}
	return best ? best.item : null;
};

// Open (not bought) entries grouped by Lidl section, in walking order. Entries without a section go last under "Outros".
export const groupBySection = (entries, otherName = 'Outros') => {
	const groups = [];
	const find = (name) => groups.find((g) => g.name === name);
	for (const e of entries) {
		const name = e.section || otherName;
		let g = find(name);
		if (!g) groups.push((g = { name, entries: [] }));
		g.entries.push(e);
	}
	const other = groups.findIndex((g) => g.name === otherName);
	if (other >= 0 && other !== groups.length - 1) groups.push(groups.splice(other, 1)[0]);
	return groups;
};

// Drag and drop: put a not-bought entry in `section` (null = "Outros"), just before the entry `beforeId`
// (null = at the end of that section). Section and place are saved on the item, like moveItem.
export const placeItem = (data, entryId, section, beforeId = null) => {
	const d = clone(data);
	const open = listView(d).filter((s) => !s.bought);
	const me = open.find((s) => s.id === entryId);
	const item = me && d.itemsList.find((i) => i.id === me.itemId);
	if (!item) return d;
	const rest = open.filter((s) => s.id !== entryId);
	const group = rest.filter((s) => (s.section || null) === section);
	const found = group.findIndex((s) => s.id === beforeId);
	const at = found < 0 ? group.length : found;
	const prev = group[at - 1];
	const next = group[at];
	const all = rest.map((s) => s.order);
	let low = prev?.order;
	let high = next?.order;
	if (!prev && next) low = Math.max(...all.filter((o) => o < next.order), next.order - 2);
	if (prev && !next) high = Math.min(...all.filter((o) => o > prev.order), prev.order + 2);
	const order = low === undefined ? me.order : (low + high) / 2;

	const save = (s, value) => {
		const it = d.itemsList.find((x) => x.id === s.itemId);
		if (it) it.order = value;
		for (const e of d.shoppingList) if (e.itemId === s.itemId) e.order = value;
	};
	save(me, order);
	if (section) item.section = section;
	else delete item.section;
	// Items with the same place number (new items): push the following ones down so the drop position holds.
	let last = order;
	for (const s of group.slice(at)) {
		if (s.order > last) break;
		last += 0.001;
		save(s, last);
	}
	return d;
};

// ---------- Undo ----------

const KEYS = { itemsList: (x) => x.id, shoppingList: (x) => x.id, shoppingHistory: (x) => `${x.itemId}|${x.date}` };

// The records that differ between two versions of the data: [{ list, key, was, is }].
export const diffData = (before, after) => {
	const a = normalizeData(before);
	const b = normalizeData(after);
	const out = [];
	for (const [list, keyOf] of Object.entries(KEYS)) {
		const old = new Map(a[list].map((x) => [keyOf(x), x]));
		const now = new Map(b[list].map((x) => [keyOf(x), x]));
		for (const key of new Set([...old.keys(), ...now.keys()])) {
			const was = old.get(key);
			const is = now.get(key);
			if (JSON.stringify(was) !== JSON.stringify(is)) out.push({ list, key, was, is });
		}
	}
	return out;
};

// Take one change back on the newest data. Only the records and fields that change touched are reverted,
// so what other people did in the meantime stays.
export const revertData = (data, patch) => {
	const d = clone(data);
	for (const { list, key, was, is } of patch) {
		const i = d[list].findIndex((x) => KEYS[list](x) === key);
		if (!was) {
			if (i >= 0) d[list].splice(i, 1);
		} else if (!is) {
			if (i < 0) d[list].push({ ...was });
		} else if (i >= 0) {
			for (const f of new Set([...Object.keys(was), ...Object.keys(is)])) {
				if (was[f] === is[f]) continue;
				if (was[f] === undefined) delete d[list][i][f];
				else d[list][i][f] = was[f];
			}
		} else d[list].push({ ...was });
	}
	return d;
};
