import { useMemo, useRef, useState } from 'react';
import { InputBase, IconButton, Button, ListItemButton, ListItemText, List, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';

import useStore from '../store/store.js';
import BottomSheet from './bottomSheet.js';
import { fuzzySort } from '../utils/utils.js';
import { containsInOrder, closeItem, splitNames, normalizeString, stockLabel } from '../core/list.mjs';
import strings from '../strings.js';

import './newItemBottomSheet.css';

const MAX_WITH_TEXT = 8;
const MAX_EMPTY = 30;

export const StockStatus = ({ stock }) => {
	const label = stockLabel(stock);
	if (!label) return null;
	return (
		<span className={'stock-status stock-' + label}>
			<span className="stock-dot" aria-hidden="true" />
			{label === 'out' ? strings.out : strings.low}
		</span>
	);
};

function NewItemBottomSheet({ show, setShow }) {
	const addFromSheet = useStore((s) => s.addFromSheet);
	const flushHighlight = useStore((s) => s.flushHighlight);
	const allItems = useStore((s) => s.itemsList);
	const shoppingList = useStore((s) => s.shoppingList);
	const [text, setText] = useState('');
	const input = useRef(null);

	const onList = useMemo(() => new Set(shoppingList.filter((e) => !e.bought).map((e) => e.itemId)), [shoppingList]);
	const typed = text.trim();
	const names = splitNames(text);
	// While typing a list ("Leite, Ovos") the results follow the last piece.
	const lastPiece = text.split(/,|;|\n/).pop().trim();

	const results = useMemo(() => {
		if (!lastPiece) return [...allItems].sort((a, b) => (a.stock == null ? 100 : a.stock) - (b.stock == null ? 100 : b.stock)).slice(0, MAX_EMPTY);
		const matching = allItems.filter((i) => containsInOrder(i.name, lastPiece));
		return fuzzySort(matching, lastPiece, (i) => i.searchable).slice(0, MAX_WITH_TEXT);
	}, [allItems, lastPiece]);

	const exact = typed && allItems.some((i) => normalizeString(i.name) === normalizeString(typed));
	const close = typed && names.length === 1 && !exact ? closeItem(allItems, typed) : null;

	const close_ = () => {
		setText('');
		setShow(false);
		flushHighlight();
	};
	const add = (value) => {
		if (!value.trim()) return;
		addFromSheet(value);
		setText('');
		input.current?.focus();
	};

	return (
		<BottomSheet show={show} setShow={(v) => (v ? setShow(true) : close_())} title={strings.addTitle}>
			<div className="search">
				<InputBase
					autoFocus
					inputRef={input}
					value={text}
					onKeyDown={(e) => e.key === 'Enter' && add(text)}
					onChange={(e) => setText(e.target.value)}
					sx={{ ml: 1, flex: 1, minHeight: 48 }}
					placeholder={strings.addPlaceholder}
					inputProps={{ 'aria-label': strings.addPlaceholder, enterKeyHint: 'done', style: { fontSize: '1rem' } }}
				/>
				<IconButton onClick={() => add(text)} disabled={!typed} color="primary" aria-label={strings.add} sx={{ width: 48, height: 48 }}>
					<AddIcon />
				</IconButton>
				<Button onClick={close_} sx={{ minHeight: 48 }}>
					{strings.done}
				</Button>
			</div>
			<Typography variant="body2" color="text.secondary" sx={{ px: 1, pt: 0.5 }}>
				{strings.addHelp}
			</Typography>
			<List component="div" sx={{ width: '100%', pb: 0 }}>
				{typed && !exact && close && (
					<ListItemButton className="add-row" onClick={() => add(close.name)}>
						<ListItemText primary={strings.addClose(close.name)} primaryTypographyProps={{ fontWeight: 700 }} />
					</ListItemButton>
				)}
				{typed && !exact && (
					<ListItemButton className="add-row" onClick={() => add(text)}>
						<ListItemText
							primary={'➕ ' + (names.length > 1 ? strings.addMany(names.length, names) : strings.addOne(typed))}
							primaryTypographyProps={{ fontWeight: 700 }}
						/>
					</ListItemButton>
				)}
				{results.map((item) => {
					const already = onList.has(item.id);
					return (
						<ListItemButton key={item.id} className={'list-item' + (already ? ' list-item-on' : '')} onClick={() => add(item.name)}>
							<ListItemText primary={item.name} secondary={already ? strings.alreadyOnList : <StockStatus stock={item.stock} />} secondaryTypographyProps={{ component: 'div' }} />
						</ListItemButton>
					);
				})}
			</List>
		</BottomSheet>
	);
}

export default NewItemBottomSheet;
