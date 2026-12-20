import { Paper, IconButton, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import Slide from '@mui/material/Slide';
import strings from '../strings.js';
import './bottomSheet.css';

// A sheet that slides up from the bottom. A tap on the dark area outside closes it.
function BottomSheet({ show, setShow, title, children, label }) {
	if (!show) return null;
	return (
		<>
			<div className="sheet-backdrop" onClick={() => setShow(false)} />
			<Slide in={show} direction="up" appear>
				<Paper className="bottom-sheet" elevation={8} role="dialog" aria-label={label || title}>
					<div className="sheet-header">
						<Typography variant="h6" component="h2" noWrap sx={{ flex: 1 }}>
							{title}
						</Typography>
						<IconButton onClick={() => setShow(false)} aria-label={strings.close} sx={{ width: 44, height: 44 }}>
							<CloseIcon />
						</IconButton>
					</div>
					{children}
				</Paper>
			</Slide>
		</>
	);
}
export default BottomSheet;
