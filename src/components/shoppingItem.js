import { useRef, useState } from 'react';
import { IconButton } from '@mui/material';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import TaskAltSharpIcon from '@mui/icons-material/TaskAltSharp';
import PanoramaFishEyeSharpIcon from '@mui/icons-material/PanoramaFishEyeSharp';

import useStore from '../store/store.js';
import strings from '../strings.js';
import { startDrag } from './dragItem.js';
import './shoppingItem.css';

const SWIPE = 90; // pixels

// One row: tick circle, name, quantity badge, drag handle and the "⋯" button. Swipe left = remove.
// Only the circle ticks the item.
function ShoppingItem({ item, flash, onOptions }) {
	const setItemBought = useStore((s) => s.setItemBought);
	const deleteShoppingItem = useStore((s) => s.deleteShoppingItem);
	const placeShoppingItem = useStore((s) => s.placeShoppingItem);
	const [dx, setDx] = useState(0);
	const start = useRef(null);
	const toggle = () => setItemBought(item.id, !item.bought);

	const onTouchStart = (e) => {
		if (e.target.closest('.drag-handle')) return;
		const t = e.touches[0];
		start.current = { x: t.clientX, y: t.clientY, lock: false };
	};
	const onTouchMove = (e) => {
		const s = start.current;
		if (!s) return;
		const t = e.touches[0];
		const mx = t.clientX - s.x;
		const my = t.clientY - s.y;
		if (!s.lock && Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.5) s.lock = true;
		if (s.lock) setDx(Math.max(-140, Math.min(0, mx)));
	};
	const onTouchEnd = () => {
		const s = start.current;
		start.current = null;
		if (s && s.lock) {
			if (dx < -SWIPE) deleteShoppingItem(item.id);
		}
		setDx(0);
	};

	return (
		<div
			className={'item-row' + (item.bought ? ' item-row-bought' : '') + (flash ? ' item-row-flash' : '')}
			data-entry-id={item.id}
			style={dx ? { transform: `translateX(${dx}px)` } : undefined}
			onTouchStart={onTouchStart}
			onTouchMove={onTouchMove}
			onTouchEnd={onTouchEnd}
			onTouchCancel={onTouchEnd}>
			<IconButton
				className="tick"
				role="checkbox"
				aria-checked={item.bought}
				aria-label={item.name}
				onClick={toggle}
				color={item.bought ? 'primary' : 'default'}>
				{item.bought ? <TaskAltSharpIcon className="tick-icon-on" /> : <PanoramaFishEyeSharpIcon />}
			</IconButton>
			<div className="item-name">
				<span className="item-name-text">{item.name}</span>
				{item.qty > 1 && <span className="item-qty">×{item.qty}</span>}
			</div>
			{!item.bought && (
				<span
					className="drag-handle"
					role="button"
					aria-label={strings.dragItem(item.name)}
					onPointerDown={(e) => startDrag(e, (section, beforeId) => placeShoppingItem(item.id, section, beforeId))}>
					<DragIndicatorIcon />
				</span>
			)}
			<IconButton className="tick" aria-label={strings.optionsOf(item.name)} onClick={() => onOptions(item.id)}>
				<MoreHorizIcon />
			</IconButton>
		</div>
	);
}

export default ShoppingItem;
