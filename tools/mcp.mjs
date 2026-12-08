#!/usr/bin/env node
// MCP server: lets Claude read and change the Fast Shopping List. Same data and logic as the web app.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import * as core from '../src/core/list.mjs';
import * as db from './db.mjs';

const server = new McpServer({ name: 'fast-shopping-list', version: '1.0.0' });
const text = (t) => ({ content: [{ type: 'text', text: t }] });
const fail = (t) => ({ content: [{ type: 'text', text: t }], isError: true });
const view = (data) => JSON.stringify(core.listView(data).map(({ name, qty, bought, section }) => ({ name, qty, bought, section })));

server.tool('list_items', 'Show the shopping list, in Lidl store order. Bought items last.', {}, async () => text(view(await db.read())));

server.tool(
	'add_items',
	'Add one or more items to the shopping list. Several items: separate with commas.',
	{ names: z.string().describe('e.g. "Leite, Ovos, Pão"') },
	async ({ names }) => text(view(await db.mutate((d) => core.addItems(d, names))))
);

const onEntry = (desc, change) => async ({ name }) => {
	const e = core.findListEntry(await db.read(), name);
	if (!e) return fail(`"${name}" is not on the list.`);
	return text(`${desc}: ${e.name}\n` + view(await db.mutate((d) => change(d, e.id))));
};
server.tool('remove_item', 'Remove an item from the shopping list.', { name: z.string() }, onEntry('Removed', core.removeEntry));
server.tool(
	'set_bought',
	'Tick (bought=true) or untick (bought=false) an item on the list.',
	{ name: z.string(), bought: z.boolean().default(true) },
	async ({ name, bought }) => onEntry(bought ? 'Bought' : 'Not bought', (d, id) => core.setBought(d, id, bought))({ name })
);
server.tool('suggestions', 'Items that are probably running out at home (estimated from purchase history) and are not on the list.', {}, async () =>
	text(JSON.stringify(core.suggestions(await db.read()).map((i) => ({ name: i.name, estimatedStock: +i.expectedStock.toFixed(2), perWeek: +i.avgWeek.toFixed(2) }))))
);

await server.connect(new StdioServerTransport());
