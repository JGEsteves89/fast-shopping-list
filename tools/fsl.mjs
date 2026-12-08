#!/usr/bin/env node
// Fast Shopping List from the terminal. Same data and logic as the web app.
import { readFileSync } from 'node:fs';
import * as core from '../src/core/list.mjs';
import * as db from './db.mjs';

const HELP = `Usage: node tools/fsl.mjs <command>
  list                     show the shopping list (store order)
  add "<names>"            add items (several: "milk, eggs" or "milk e eggs")
  remove <name>            remove an item from the list
  bought <name>            tick an item as bought
  unbought <name>          untick an item
  suggest                  items that are probably running out
  watch                    print the list every time it changes (Ctrl+C to stop)
  apply-route              re-order all items using tools/lidl-route.json`;

const fmtList = (data) => {
	const list = core.listView(data);
	if (!list.length) return 'The list is empty.';
	return list.map((s) => `${s.bought ? '[x]' : '[ ]'} ${s.name}${s.qty !== 1 ? ` x${s.qty}` : ''}${s.section ? `  (${s.section})` : ''}`).join('\n');
};
const fmtSuggest = (data) => {
	const list = core.suggestions(data);
	if (!list.length) return 'No suggestions.';
	return list.map((i) => `${i.name}  (stock ~${i.expectedStock.toFixed(1)}, uses ~${i.avgWeek.toFixed(2)}/week)`).join('\n');
};

const entryOrFail = (data, name) => {
	const e = core.findListEntry(data, name);
	if (!e) throw new Error(`"${name}" is not on the list.`);
	return e;
};

const run = async (cmd, args) => {
	const arg = args.join(' ').trim();
	switch (cmd) {
		case 'list':
			return fmtList(await db.read());
		case 'add':
			if (!arg) throw new Error('Say what to add.');
			return fmtList(await db.mutate((d) => core.addItems(d, arg)));
		case 'remove': {
			const e = entryOrFail(await db.read(), arg);
			await db.mutate((d) => core.removeEntry(d, e.id));
			return `Removed: ${e.name}`;
		}
		case 'bought':
		case 'unbought': {
			const e = entryOrFail(await db.read(), arg);
			await db.mutate((d) => core.setBought(d, e.id, cmd === 'bought'));
			return `${cmd === 'bought' ? 'Bought' : 'Not bought'}: ${e.name}`;
		}
		case 'suggest':
			return fmtSuggest(await db.read());
		case 'apply-route': {
			const route = JSON.parse(readFileSync(new URL('./lidl-route.json', import.meta.url), 'utf8'));
			let missing = [];
			const d = await db.mutate((data) => {
				const r = core.applyRoute(data, route);
				missing = r.missing;
				return r.data;
			});
			return `Ordered ${d.itemsList.length - missing.length} of ${d.itemsList.length} items.` + (missing.length ? `\nNot in the route (kept their place): ${missing.join(', ')}` : '');
		}
		case 'watch':
			db.watch((d) => console.log(`\n--- ${new Date().toLocaleTimeString()} ---\n${fmtList(d)}`));
			return null;
		default:
			return HELP;
	}
};

const [cmd, ...args] = process.argv.slice(2);
run(cmd, args)
	.then((out) => {
		if (out === null) return; // watch keeps running
		console.log(out);
		db.close();
		process.exit(0);
	})
	.catch((e) => {
		console.error(e.message);
		process.exit(1);
	});
