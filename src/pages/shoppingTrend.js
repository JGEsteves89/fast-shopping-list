import { useMemo, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';

import useStore from '../store/store.js';
import { StockStatus } from '../components/newItemBottomSheet.js';
import { stockLabel } from '../core/list.mjs';
import strings from '../strings.js';
import './shoppingTrend.css';
import '../pages/shoppingList.css';

const rank = (i) => {
	const l = stockLabel(i.stock);
	return l === 'out' ? 0 : l === 'low' ? 1 : 2;
};

// "A acabar": items that probably need to be bought, with a + button to put them on the list.
function ShoppingTrend() {
	const itemsList = useStore((s) => s.itemsList);
	const shoppingList = useStore((s) => s.shoppingList);
	const addShoppingItem = useStore((s) => s.addShoppingItem);
	const notify = useStore((s) => s.notify);
	const [added, setAdded] = useState([]);

	const onList = useMemo(() => new Set(shoppingList.filter((e) => !e.bought).map((e) => e.itemId)), [shoppingList]);
	const { withData, noData } = useMemo(() => {
		const hasData = (i) => i.stock != null && !Number.isNaN(+i.stock);
		const sorted = [...itemsList].sort((a, b) => rank(a) - rank(b) || (a.stock ?? 0) - (b.stock ?? 0));
		return { withData: sorted.filter(hasData), noData: sorted.filter((i) => !hasData(i)) };
	}, [itemsList]);

	const row = (i) => {
		const isOn = onList.has(i.id) || added.includes(i.id);
		const week = i.avgWeek ? Math.round(i.avgWeek * 10) / 10 : 0;
		return (
			<div className="trend-row" key={i.id}>
				<div className="trend-info">
					<div className="trend-name">{i.name}</div>
					<div className="trend-meta">
						<StockStatus stock={i.stock} />
						{week > 0 && <span>{strings.perWeek(String(week).replace('.', ','))}</span>}
					</div>
				</div>
				{isOn ? (
					<span className="on-list">{strings.onList}</span>
				) : (
					<IconButton
						color="primary"
						sx={{ width: 44, height: 44, border: '1px solid #74b9c2' }}
						aria-label={strings.addToList(i.name)}
						onClick={() => {
							setAdded([...added, i.id]);
							addShoppingItem(i.name);
							notify(strings.added(i.name));
						}}>
						<AddIcon />
					</IconButton>
				)}
			</div>
		);
	};

	return (
		<Box className="shopping-list-container">
			<Typography variant="h6" component="h2">
				{strings.lowTitle}
			</Typography>
			<Typography variant="body2" sx={{ mb: 1 }}>
				{strings.lowHint}
			</Typography>
			{withData.map(row)}
			{noData.length > 0 && <div className="trend-divider">{strings.noData}</div>}
			{noData.map(row)}
			<div className="version">{strings.version}</div>
		</Box>
	);
}

export default ShoppingTrend;
