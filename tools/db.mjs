// Firebase connection for the CLI and the MCP server. Reads the same settings as the web app from ../.env
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase/app';
import { getDatabase, ref, get, onValue, runTransaction, goOffline } from 'firebase/database';
import { normalizeData } from '../src/core/list.mjs';

const envFile = fileURLToPath(new URL('../.env', import.meta.url));
const env = Object.fromEntries(
	readFileSync(envFile, 'utf8')
		.split('\n')
		.map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/))
		.filter(Boolean)
		.map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')])
);
const databaseURL = process.env.FSL_DATABASE_URL || env.REACT_APP_DATABASE_URL;
if (!databaseURL) throw new Error(`No database URL. Put REACT_APP_DATABASE_URL in ${envFile}`);

const app = initializeApp({ apiKey: env.REACT_APP_API_KEY, projectId: env.REACT_APP_PROJECT_ID, databaseURL });
const db = getDatabase(app);
const apiRef = ref(db, process.env.FSL_PATH || 'api');

export const read = async () => normalizeData((await get(apiRef)).val());

// Applies change(data) on the newest server copy (safe when the app is open at the same time).
export const mutate = async (change) => {
	const res = await runTransaction(apiRef, (current) => change(normalizeData(current)));
	if (!res.committed) throw new Error('Change not saved');
	return normalizeData(res.snapshot.val());
};

export const watch = (onData) => onValue(apiRef, (s) => onData(normalizeData(s.val())));

export const close = () => goOffline(db);
