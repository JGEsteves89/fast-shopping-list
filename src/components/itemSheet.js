import { useState } from 'react';
import { Button, IconButton, TextField, Typography, Divider } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';

import BottomSheet from './bottomSheet.js';
import useStore from '../store/store.js';
import strings from '../strings.js';

// The "⋯" sheet of one list entry: quantity, rename, move, remove.
function ItemSheet({ entryId, onClose }) {
	const item = useStore((s) => s.shoppingList.find((e) => e.id === entryId));
	const changeQty = useStore((s) => s.addShoppingItemQuantity);
	const rename = useStore((s) => s.changeItemName);
	const move = useStore((s) => s.moveShoppingItem);
	const remove = useStore((s) => s.deleteShoppingItem);
	const [name, setName] = useState(null); // null = not renaming

	if (!item) return null;
	const save = () => {
		if (name && name.trim()) {
			if (name.trim() !== item.name) rename(item.itemId, name.trim());
			setName(null);
		}
	};
	const btn = { width: 44, height: 44, border: '1px solid #74b9c2' };
	return (
		<BottomSheet show setShow={() => onClose()} title={item.name} label={strings.optionsOf(item.name)}>
			<div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.5rem 0' }}>
				<Typography sx={{ flex: 1 }}>{strings.quantity}</Typography>
				<IconButton sx={btn} aria-label={strings.lessQty} disabled={item.qty <= 1} onClick={() => changeQty(item.id, -1)}>
					<RemoveIcon />
				</IconButton>
				<Typography sx={{ minWidth: '2rem', textAlign: 'center', fontWeight: 600 }} aria-live="polite">
					{item.qty}
				</Typography>
				<IconButton sx={btn} aria-label={strings.moreQty} onClick={() => changeQty(item.id, 1)}>
					<AddIcon />
				</IconButton>
			</div>
			<Divider />
			{name === null ? (
				<Button fullWidth sx={{ justifyContent: 'flex-start', minHeight: 48 }} onClick={() => setName(item.name)}>
					{strings.rename}
				</Button>
			) : (
				<div style={{ padding: '0.75rem 0' }}>
					<TextField
						autoFocus
						fullWidth
						size="small"
						value={name}
						onChange={(e) => setName(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === 'Enter') save();
							if (e.key === 'Escape') setName(null);
						}}
						helperText={strings.renameHelp}
						inputProps={{ 'aria-label': strings.rename }}
					/>
					<div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', justifyContent: 'flex-end' }}>
						<Button onClick={() => setName(null)} sx={{ minHeight: 44 }}>
							{strings.cancel}
						</Button>
						<Button variant="contained" disabled={!name.trim()} onClick={save} sx={{ minHeight: 44 }}>
							{strings.save}
						</Button>
					</div>
				</div>
			)}
			<Divider />
			<Button fullWidth sx={{ justifyContent: 'flex-start', minHeight: 48 }} onClick={() => move(item.id, -1)}>
				{strings.moveUp}
			</Button>
			<Button fullWidth sx={{ justifyContent: 'flex-start', minHeight: 48 }} onClick={() => move(item.id, 1)}>
				{strings.moveDown}
			</Button>
			<Divider />
			<Button
				fullWidth
				color="error"
				sx={{ justifyContent: 'flex-start', minHeight: 48 }}
				onClick={() => {
					onClose();
					remove(item.id);
				}}>
				{strings.remove}
			</Button>
		</BottomSheet>
	);
}
export default ItemSheet;
