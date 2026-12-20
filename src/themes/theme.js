import { createTheme } from '@mui/material/styles';
// Light, flat look. Blue (#22416c) is used for the header and as the accent colour.
const defaultTheme = createTheme({
	palette: {
		mode: 'light',
		primary: { main: '#22416c', contrastText: '#ffffff' },
		secondary: { main: '#22416c' },
		error: { main: '#b3261e' },
		background: { default: '#f4f6f9', paper: '#ffffff' },
		text: { primary: '#1b2a3a', secondary: '#4a5b6b', disabled: '#6b7b88' },
		divider: '#dde3ea',
	},
	typography: {
		fontSize: 16,
		h6: { fontSize: '1.25rem', fontWeight: 600 },
		subtitle1: { fontSize: '1.0625rem' },
		body2: { fontSize: '0.8125rem' },
	},
});
export default defaultTheme;
