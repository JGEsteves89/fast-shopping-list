import { useState, useEffect, useMemo } from 'react';
import { Box, Button, Dialog, DialogTitle, DialogActions, Typography } from '@mui/material';
import ShoppingBasketOutlinedIcon from '@mui/icons-material/ShoppingBasketOutlined';

import useStore from '../store/store.js';
import ShoppingItem from '../components/shoppingItem';
import ItemSheet from '../components/itemSheet.js';
import { groupBySection } from '../core/list.mjs';
import strings from '../strings.js';
import './shoppingList.css';

const HINT_KEY = 'fsl-hint-seen';
const COLLAPSE_OVER = 5;

function ShoppingList({ goToLow }) {
	const entries = useStore((s) => s.shoppingList);
	const highlight = useStore((s) => s.highlight);
	const clearHighlight = useStore((s) => s.clearHighlight);
	const clearBought = useStore((s) => s.clearBought);
	const clearList = useStore((s) => s.clearList);
	const [optionsFor, setOptionsFor] = useState(null);
	const [confirm, setConfirm] = useState(false);
	const [showBought, setShowBought] = useState(null); // null = automatic (collapsed when more than 5)
	const [hint, setHint] = useState(() => {
		try {
			return !localStorage.getItem(HINT_KEY);
		} catch (e) {
			return false;
		}
	});

	const open = useMemo(() => entries.filter((e) => !e.bought), [entries]);
	const bought = useMemo(() => entries.filter((e) => e.bought), [entries]);
	const groups = useMemo(() => groupBySection(open, strings.other), [open]);
	const boughtShown = showBought === null ? bought.length <= COLLAPSE_OVER : showBought;

	// Flash and scroll to the rows that were just added.
	useEffect(() => {
		if (!highlight.length) return;
		const first = document.querySelector(`[data-entry-id="${highlight[0]}"]`);
		if (first && first.scrollIntoView) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
		const t = setTimeout(clearHighlight, 1000);
		return () => clearTimeout(t);
	}, [highlight, clearHighlight]);

	const dismissHint = () => {
		try {
			localStorage.setItem(HINT_KEY, '1');
		} catch (e) {}
		setHint(false);
	};
	const row = (item) => <ShoppingItem key={item.id} item={item} flash={highlight.includes(item.id)} onOptions={setOptionsFor} />;

	if (entries.length === 0) {
		return (
			<Box className="shopping-list-container empty-state">
				<ShoppingBasketOutlinedIcon sx={{ fontSize: 64, color: '#9fd6dd' }} />
				<Typography variant="h6" component="h2">
					{strings.emptyTitle}
				</Typography>
				<Typography sx={{ mb: 2 }}>{strings.emptyHint}</Typography>
				<Button variant="outlined" onClick={goToLow} sx={{ minHeight: 44 }}>
					{strings.seeLow}
				</Button>
			</Box>
		);
	}

	return (
		<Box className="shopping-list-container">
			{hint && (
				<div className="hint-card" role="note">
					<div>{strings.hint}</div>
					<Button onClick={dismissHint} sx={{ mt: 0.5, minHeight: 44 }}>
						{strings.hintOk}
					</Button>
				</div>
			)}
			{groups.map((g) => (
				<div key={g.name} data-section={g.name === strings.other ? '' : g.name}>
					<div className="section-heading">{g.name}</div>
					{g.entries.map(row)}
				</div>
			))}
			{bought.length > 0 && (
				<>
					<div className="basket-divider">
						<span>{strings.inBasket(bought.length)}</span>
						<span>
							{bought.length > COLLAPSE_OVER && (
								<Button size="small" onClick={() => setShowBought(!boughtShown)} sx={{ minHeight: 44 }}>
									{boughtShown ? strings.hide : strings.show}
								</Button>
							)}
							<Button size="small" onClick={() => setConfirm(true)} sx={{ minHeight: 44 }}>
								{strings.clearBasket}
							</Button>
						</span>
					</div>
					{boughtShown && bought.map(row)}
				</>
			)}
			<ItemSheet key={optionsFor} entryId={optionsFor} onClose={() => setOptionsFor(null)} />
			<Dialog open={confirm} onClose={() => setConfirm(false)} fullWidth maxWidth="xs">
				<DialogTitle>{strings.clearTitle}</DialogTitle>
				<DialogActions sx={{ flexDirection: 'column', alignItems: 'stretch', gap: 1, p: 2, '& > :not(:first-of-type)': { ml: 0 } }}>
					<Button
						variant="contained"
						disabled={bought.length === 0}
						sx={{ minHeight: 48 }}
						onClick={() => {
							setConfirm(false);
							clearBought();
						}}>
						{strings.removeBought(bought.length)}
					</Button>
					<Button
						variant="outlined"
						color="error"
						sx={{ minHeight: 48 }}
						onClick={() => {
							setConfirm(false);
							clearList();
						}}>
						{strings.removeAll(entries.length)}
					</Button>
					<Button sx={{ minHeight: 48 }} onClick={() => setConfirm(false)}>
						{strings.cancel}
					</Button>
				</DialogActions>
			</Dialog>
		</Box>
	);
}

export default ShoppingList;
