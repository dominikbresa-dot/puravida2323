<script>
	// Einfache Linien-Icons, alle im selben Stil
	let { name, size = 20 } = $props();
	const paths = {
		logo: 'M4 18 L10 12 L14 15 L20 7 M15 7 H20 V12',
		home: 'M4 11 L12 4 L20 11 V20 H14 V14 H10 V20 H4 Z',
		check: 'M4 6 H14 M4 12 H14 M4 18 H11 M16 16 L18 18 L22 13',
		calendar: 'M4 6 H20 V20 H4 Z M4 10 H20 M8 3 V7 M16 3 V7',
		timeline: 'M4 6 H14 M8 12 H20 M4 18 H12',
		folder: 'M3 7 H9 L11 9 H21 V19 H3 Z',
		people: 'M9 11 A3 3 0 1 0 9 5 A3 3 0 1 0 9 11 M3 20 C3 16 6 14 9 14 C12 14 15 16 15 20 M16 5 A3 3 0 0 1 16 11 M18 14 C20 15 21 17 21 20',
		logout: 'M15 4 H20 V20 H15 M10 8 L6 12 L10 16 M6 12 H16',
		plus: 'M12 5 V19 M5 12 H19',
		close: 'M6 6 L18 18 M18 6 L6 18',
		list: 'M8 6 H20 M8 12 H20 M8 18 H20 M4 6 H4.01 M4 12 H4.01 M4 18 H4.01',
		board: 'M4 4 H9 V20 H4 Z M10 4 H15 V14 H10 Z M16 4 H21 V17 H16 Z',
		tick: 'M5 12 L10 17 L19 7',
		trash: 'M5 7 H19 M10 7 V4 H14 V7 M7 7 L8 20 H16 L17 7',
		note: 'M5 4 H15 L19 8 V20 H5 Z M15 4 V8 H19 M8 12 H16 M8 16 H13',
		doc: 'M6 3 H14 L18 7 V21 H6 Z M14 3 V7 H18 M9 12 H15 M9 16 H15',
		pin: 'M12 17 V22 M8 3 H16 L15 9 L18 13 H6 L9 9 Z',
		arrow: 'M5 12 H19 M13 6 L19 12 L13 18'
	};
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
	<path d={paths[name] ?? ''} />
</svg>
