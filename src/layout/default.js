import React, { useEffect } from 'react';
import { CssBaseline, Box, Paper, BottomNavigation, BottomNavigationAction, CircularProgress, Button, Snackbar, Typography } from '@mui/material';
import UndoIcon from '@mui/icons-material/Undo';
import AddIcon from '@mui/icons-material/Add';
import ShoppingBasketOutlinedIcon from '@mui/icons-material/ShoppingBasketOutlined';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';

import ShoppingList from '../pages/shoppingList.js';
import ShoppingTrend from '../pages/shoppingTrend.js';
import NewItemBottomSheet from '../components/newItemBottomSheet.js';
import useStore from '../store/store.js';
import strings from '../strings.js';
import './default.css';

const SLOW_MS = 10000;

function DefaultLayout() {
	const loading = useStore((s) => s.loading);
	const connected = useStore((s) => s.connected);
	const open = useStore((s) => s.shoppingList.filter((e) => !e.bought).length);
	const snackbar = useStore((s) => s.snackbar);
	const closeSnackbar = useStore((s) => s.closeSnackbar);
	const canUndo = useStore((s) => s.undoSteps.length > 0);
	const undo = useStore((s) => s.undo);
	const [page, setPage] = React.useState(0);
	const [showAddItem, setShowAddItem] = React.useState(false);
	const [slow, setSlow] = React.useState(false);

	useEffect(() => {
		window.scrollTo(0, 0);
	}, [page]);

	useEffect(() => {
		if (!loading) return;
		const t = setTimeout(() => setSlow(true), SLOW_MS);
		return () => clearTimeout(t);
	}, [loading]);

	let content;
	if (loading) {
		content = slow ? (
			<div className="center-message" role="alert">
				<Typography>{strings.noConnection}</Typography>
				<Button variant="contained" onClick={() => window.location.reload()} sx={{ minHeight: 48 }}>
					{strings.retry}
				</Button>
			</div>
		) : (
			<div className="center-message" role="status">
				<CircularProgress color="primary" />
				<Typography>{strings.loading}</Typography>
			</div>
		);
	} else {
		content = page === 1 ? <ShoppingTrend /> : <ShoppingList goToLow={() => setPage(1)} />;
	}

	return (
		<Box className="app-body">
			<CssBaseline />
			<header className="app-header">
				<h1>{page === 1 ? strings.lowTitle : strings.appTitle}</h1>
				<span className="app-header-end">
					{page === 0 && !loading && <span className="app-counter">{strings.toBuy(open)}</span>}
					{canUndo && (
						<Button variant="outlined" color="inherit" startIcon={<UndoIcon />} onClick={() => undo()} sx={{ minHeight: 44 }}>
							{strings.undo}
						</Button>
					)}
				</span>
			</header>
			{!connected && (
				<div className="status-bar" role="status">
					{strings.offlineBar}
				</div>
			)}
			<main className="app-content">{content}</main>
			<NewItemBottomSheet show={showAddItem} setShow={setShowAddItem} />
			<Snackbar
				key={snackbar ? snackbar.id : 'none'}
				open={!!snackbar}
				autoHideDuration={5000}
				onClose={(e, reason) => reason !== 'clickaway' && closeSnackbar()}
				message={snackbar?.message}
				sx={{ zIndex: 1500 }}
				action={
					snackbar?.undo && (
						<Button
							color="inherit"
							sx={{ minHeight: 44, color: '#1f5f8f', fontWeight: 700 }}
							onClick={() => {
								snackbar.undo();
								closeSnackbar();
							}}>
							{strings.undo}
						</Button>
					)
				}
			/>
			<Paper className="bottom-bar" elevation={3}>
				<BottomNavigation
					showLabels
					value={page}
					onChange={(event, v) => {
						if (v !== 'add') setPage(v);
					}}>
					<BottomNavigationAction value={0} label={strings.tabList} icon={<ShoppingBasketOutlinedIcon />} />
					<BottomNavigationAction
						value="add"
						onClick={() => setShowAddItem(true)}
						id="add-button"
						aria-label={strings.addButton}
						icon={<AddIcon id="add-button-icon" />}
					/>
					<BottomNavigationAction value={1} label={strings.tabLow} icon={<TrendingUpOutlinedIcon />} />
				</BottomNavigation>
			</Paper>
		</Box>
	);
}

export default DefaultLayout;
