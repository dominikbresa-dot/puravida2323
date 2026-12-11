// Kleine Einstellungen im Browser merken. Falls der Speicher gesperrt ist, läuft alles trotzdem.
export const prefs = {
	get(key) {
		try {
			return localStorage.getItem(key);
		} catch {
			return null;
		}
	},
	set(key, value) {
		try {
			localStorage.setItem(key, value);
		} catch {
			/* egal */
		}
	}
};
