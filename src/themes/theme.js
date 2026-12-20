import { createTheme } from '@mui/material/styles';
// Same dark blue colours as the first version of the app.
const defaultTheme = createTheme({
	palette: {
		mode: 'dark',
		primary: { main: '#9fd6dd', contrastText: '#16304f' },
		secondary: { main: '#74b9c2' },
		error: { main: '#ff9b94' },
		background: { default: '#22416c', paper: '#2c548c' },
		text: { primary: '#ddebe7', secondary: '#9fd6dd', disabled: '#b7c8cc' },
		divider: 'rgba(255,255,255,0.14)',
	},
	typography: {
		fontSize: 16,
		h6: { fontSize: '1.25rem', fontWeight: 600 },
		subtitle1: { fontSize: '1.0625rem' },
		body2: { fontSize: '0.8125rem' },
	},
});
export default defaultTheme;
