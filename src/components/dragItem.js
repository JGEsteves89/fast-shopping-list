// Drag a row by its handle with finger or mouse. A line shows where it will land.
// Groups are the elements with data-section; rows have data-entry-id.
const EDGE = 110; // pixels from the top / bottom of the screen where the page scrolls by itself

export function startDrag(event, onDrop) {
	if (event.button > 0) return;
	event.preventDefault();
	const handle = event.currentTarget;
	const row = handle.closest('[data-entry-id]');
	const id = event.pointerId;
	const startY = event.clientY + window.scrollY;
	let y = event.clientY;
	let target = null;
	let mark = null;
	let moved = false;
	let frame;

	const clearMark = () => mark?.classList.remove('drop-before', 'drop-end');

	const update = () => {
		const dy = y + window.scrollY - startY;
		if (Math.abs(dy) > 6) moved = true;
		row.style.transform = `translateY(${dy}px)`;
		const groups = [...document.querySelectorAll('[data-section]')];
		if (!moved || !groups.length) return;
		const group = groups.find((g) => y < g.getBoundingClientRect().bottom) || groups[groups.length - 1];
		const rows = [...group.querySelectorAll('[data-entry-id]')].filter((r) => r !== row);
		const before = rows.find((r) => {
			const box = r.getBoundingClientRect();
			return y < box.top + box.height / 2;
		});
		clearMark();
		mark = before || group;
		mark.classList.add(before ? 'drop-before' : 'drop-end');
		target = { section: group.dataset.section || null, beforeId: before ? before.dataset.entryId : null };
	};

	const tick = () => {
		const step = y < EDGE ? -8 : y > window.innerHeight - EDGE ? 8 : 0;
		if (step && moved) {
			window.scrollBy(0, step);
			update();
		}
		frame = requestAnimationFrame(tick);
	};

	const move = (e) => {
		if (e.pointerId !== id) return;
		y = e.clientY;
		update();
	};
	const end = (e) => {
		if (e.pointerId !== id) return;
		cancelAnimationFrame(frame);
		window.removeEventListener('pointermove', move);
		window.removeEventListener('pointerup', end);
		window.removeEventListener('pointercancel', end);
		row.classList.remove('item-row-dragging');
		row.style.transform = '';
		clearMark();
		if (e.type === 'pointerup' && moved && target) onDrop(target.section, target.beforeId);
	};

	row.classList.add('item-row-dragging');
	window.addEventListener('pointermove', move);
	window.addEventListener('pointerup', end);
	window.addEventListener('pointercancel', end);
	frame = requestAnimationFrame(tick);
}
