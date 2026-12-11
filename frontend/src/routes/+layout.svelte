<script>
	import '@fontsource/inter/400.css';
	import '@fontsource/inter/500.css';
	import '@fontsource/inter/600.css';
	import '@fontsource/space-grotesk/600.css';
	import '@fontsource/space-grotesk/700.css';
	import '../app.css';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { app, loadAll, logout } from '#lib/store.svelte.js';
	import { displayName, initials, DEMO } from '#lib/pb.js';
	import { resetDemo } from '#lib/demo/pb.js';
	import Icon from '#lib/Icon.svelte';

	let { children } = $props();

	const nav = [
		{ href: '/', label: 'Start', icon: 'home' },
		{ href: '/aufgaben', label: 'Aufgaben', icon: 'check' },
		{ href: '/kalender', label: 'Kalender', icon: 'calendar' },
		{ href: '/kontakte', label: 'Kontakte', icon: 'people' },
		{ href: '/notizen', label: 'Notizen', icon: 'note' },
		{ href: '/dateien', label: 'Dateien', icon: 'folder' },
		{ href: '/projekte', label: 'Projekte', icon: 'timeline' },
		{ href: '/protokolle', label: 'Protokolle', icon: 'doc' }
	];

	const isLogin = $derived(page.url.pathname.startsWith('/login'));

	$effect(() => {
		if (!app.user && !isLogin) {
			goto('/login', { replace: true });
		} else if (app.user && !app.loaded) {
			loadAll();
		}
	});

	function active(href) {
		if (!href) return false;
		const h = href.replace(/^#/, '');
		return h === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(h);
	}

	async function doLogout() {
		logout();
		await goto('/login', { replace: true });
	}
</script>

{#if isLogin}
	{@render children()}
{:else if app.user}
	<div class="shell">
		<nav class="side" aria-label="Hauptnavigation">
			<a class="brand" href="/">
				<span class="logo" aria-hidden="true"><Icon name="logo" size={20} /></span>
				<span>SynerGrow</span>
			</a>
			<ul>
				{#each nav as item (item.label)}
					<li>
						{#if item.href}
							<a href={item.href} class:active={active(item.href)} aria-current={active(item.href) ? 'page' : undefined}>
								<Icon name={item.icon} size={18} />
								{item.label}
							</a>
						{:else}
							<span class="soon" title="Kommt in einer der nächsten Etappen">
								<Icon name={item.icon} size={18} />
								{item.label}
								<small>bald</small>
							</span>
						{/if}
					</li>
				{/each}
			</ul>
			<a class="promo" href="/protokolle">
				<span class="k">Wochencall</span>
				<span class="t">Protokoll hochladen, Aufgaben entstehen automatisch</span>
				<span class="soonpill">PDF hochladen</span>
			</a>
			<div class="me">
				<span class="avatar" aria-hidden="true">{initials(app.user)}</span>
				<span class="who">{displayName(app.user)}</span>
				<button class="out" onclick={doLogout} aria-label="Abmelden" title="Abmelden">
					<Icon name="logout" size={18} />
				</button>
			</div>
		</nav>
		<main class="content">
			{#if DEMO}
				<div class="demo" role="note">
					<span><strong>Demo mit Beispieldaten.</strong> Alles klickbar. Änderungen bleiben nur in diesem Browser, hochgeladene Dateien bis zum Neuladen.</span>
					<button class="btn ghost small" onclick={resetDemo}>Demo zurücksetzen</button>
				</div>
			{/if}
			{#if app.error}
				<p class="error" role="alert">{app.error}</p>
			{/if}
			{@render children()}
		</main>
	</div>
{/if}

<style>
	.demo { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; background: #fbf0d9; color: #4a3608; border-radius: 14px; padding: 10px 14px; margin-bottom: 18px; font-size: 14px; }
	.demo .small { min-height: 38px; font-size: 13px; }
	.shell {
		min-height: 100vh;
		display: flex;
		flex-wrap: wrap;
	}
	.side {
		flex: 1 1 220px;
		max-width: 100%;
		background: var(--forest);
		color: #e6efea;
		padding: 24px 18px;
		display: flex;
		flex-direction: column;
		gap: 24px;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		color: #fff;
		text-decoration: none;
		font-family: var(--display);
		font-weight: 700;
		font-size: 20px;
	}
	.logo {
		width: 36px;
		height: 36px;
		border-radius: 10px;
		background: var(--mint);
		color: var(--forest);
		display: flex;
		align-items: center;
		justify-content: center;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	ul a,
	ul .soon {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 44px;
		padding: 0 14px;
		border-radius: 10px;
		color: #c9dad1;
		text-decoration: none;
		font-weight: 500;
	}
	ul a:hover {
		background: var(--forest-2);
		color: #fff;
	}
	ul a.active {
		background: var(--mint);
		color: var(--forest);
		font-weight: 600;
	}
	.soon {
		opacity: 0.55;
		cursor: default;
	}
	.soon small {
		margin-left: auto;
		font-size: 11px;
		border: 1px solid #3c5a4c;
		border-radius: 6px;
		padding: 0 6px;
	}
	.promo {
		margin-top: auto;
		background: var(--forest-2);
		border-radius: 14px;
		padding: 16px;
		display: flex;
		flex-direction: column;
		gap: 8px;
		color: #fff;
		text-decoration: none;
	}
	.promo:hover {
		box-shadow: 0 0 0 2px var(--mint);
	}
	.promo .k {
		font-size: 13px;
		color: #a9c2b6;
	}
	.promo .t {
		font-weight: 600;
		font-size: 15px;
	}
	.soonpill {
		align-self: flex-start;
		font-size: 12px;
		font-weight: 600;
		border-radius: 6px;
		padding: 3px 9px;
		background: var(--mint);
		color: var(--forest);
	}
	.me {
		display: flex;
		align-items: center;
		gap: 10px;
		background: var(--forest-2);
		border-radius: 14px;
		padding: 10px 10px 10px 12px;
	}
	.avatar {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		background: var(--sand);
		color: #2a1e05;
		display: flex;
		align-items: center;
		justify-content: center;
		font-weight: 700;
		font-size: 13px;
		flex: none;
	}
	.who {
		flex: 1;
		font-weight: 600;
		font-size: 14px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.out {
		width: 44px;
		height: 44px;
		border: 0;
		border-radius: 10px;
		background: transparent;
		color: #c9dad1;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.out:hover {
		background: #29463a;
		color: #fff;
	}
	.content {
		flex: 999 1 560px;
		min-width: 0;
		padding: 32px 36px 48px;
	}
	.error {
		background: var(--late-bg);
		color: var(--late-ink);
		padding: 12px 16px;
		border-radius: 10px;
		font-weight: 600;
	}
	@media (max-width: 700px) {
		.content {
			padding: 20px 16px 40px;
		}
		.side {
			gap: 14px;
			padding: 16px;
		}
		ul {
			flex-direction: row;
			flex-wrap: wrap;
		}
		.soon {
			display: none !important;
		}
		.promo {
			display: none;
		}
	}
</style>
