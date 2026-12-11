<script>
	import { goto } from '$app/navigation';
	import { app, login } from '#lib/store.svelte.js';
	import Icon from '#lib/Icon.svelte';

	let email = $state('');
	let password = $state('');
	let busy = $state(false);
	let error = $state('');

	$effect(() => {
		if (app.user) goto('/', { replace: true });
	});

	async function submit(e) {
		e.preventDefault();
		busy = true;
		error = '';
		try {
			await login(email.trim(), password);
			await goto('/', { replace: true });
		} catch {
			error = 'E-Mail oder Passwort stimmt nicht.';
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>Anmelden · SynerGrow</title></svelte:head>

<div class="wrap">
	<form class="box" onsubmit={submit}>
		<div class="brand">
			<span class="logo" aria-hidden="true"><Icon name="logo" size={22} /></span>
			<span>SynerGrow</span>
		</div>
		<h1>Willkommen zurück</h1>
		<p class="muted">Melde dich mit deinem Teamkonto an.</p>
		<label class="field">
			E-Mail
			<input type="email" autocomplete="username" bind:value={email} required />
		</label>
		<label class="field">
			Passwort
			<input type="password" autocomplete="current-password" bind:value={password} required />
		</label>
		{#if error}<p class="err" role="alert">{error}</p>{/if}
		<button class="btn mint" type="submit" disabled={busy}>{busy ? 'Anmelden …' : 'Anmelden'}</button>
	</form>
</div>

<style>
	.wrap {
		min-height: 100vh;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 24px;
		background: var(--forest);
	}
	.box {
		width: 100%;
		max-width: 400px;
		background: #fff;
		border-radius: 22px;
		padding: 32px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		font-family: var(--display);
		font-weight: 700;
		font-size: 20px;
		margin-bottom: 8px;
	}
	.logo {
		width: 40px;
		height: 40px;
		border-radius: 11px;
		background: var(--mint);
		color: var(--forest);
		display: flex;
		align-items: center;
		justify-content: center;
	}
	h1 {
		font-size: 28px;
	}
	p {
		margin: -8px 0 4px;
	}
	.err {
		margin: 0;
		background: var(--late-bg);
		color: var(--late-ink);
		padding: 10px 12px;
		border-radius: 10px;
		font-weight: 600;
		font-size: 14px;
	}
</style>
