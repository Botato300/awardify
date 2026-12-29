<script lang="ts">
	import { enhance } from "$app/forms";
	import EyeIcon from "phosphor-svelte/lib/EyeIcon";
	import EyeSlashIcon from "phosphor-svelte/lib/EyeSlashIcon";
	import type { PageProps } from "./$types";

	let { form }: PageProps = $props();
	let email = $state(form?.email ?? "");
	let password = $state("");
	let confirmPassword = $state("");
	let showPassword = $state(false);
	let showConfirmPassword = $state(false);
	let passwordMismatch = $derived(confirmPassword.length > 0 && password !== confirmPassword);

	function validatePasswords(event: SubmitEvent) {
		if (passwordMismatch) event.preventDefault();
	}
</script>

<svelte:head>
	<title>Crear cuenta | Awardify</title>
</svelte:head>

<section class="flex flex-1 items-center justify-center p-6">
	<form method="POST" use:enhance onsubmit={validatePasswords} class="card bg-base-100 w-full max-w-md shadow-xl">
		<div class="card-body gap-4">
			<h1 class="card-title text-2xl">Crear cuenta</h1>

			<p>Esta invitación permite crear una cuenta para usar la plataforma.</p>

			{#if form?.message}
				<p class="alert alert-error" role="alert">{form.message}</p>
			{/if}

			<label class="form-control w-full">
				<span class="block mb-1">Correo electrónico</span>
				<input
					class="input input-bordered w-full"
					type="email"
					name="email"
					placeholder="Ingrese su correo electrónico"
					autocomplete="email"
					required
					maxlength="254"
					bind:value={email}
				/>
			</label>

			<label class="form-control w-full">
				<span class="block mb-1">Contraseña</span>
				<div class="relative">
					<input
						class="input input-bordered w-full pr-12"
						type={showPassword ? "text" : "password"}
						name="password"
						placeholder="Ingrese su contraseña"
						autocomplete="new-password"
						required
						minlength="4"
						maxlength="1024"
						bind:value={password}
					/>
					<button
						class="btn btn-ghost btn-sm absolute top-1/2 right-1 -translate-y-1/2"
						type="button"
						aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
						aria-pressed={showPassword}
						onclick={() => (showPassword = !showPassword)}
					>
						{#if showPassword}<EyeSlashIcon size={20} />{:else}<EyeIcon size={20} />{/if}
					</button>
				</div>
			</label>

			<label class="form-control w-full">
				<span class="block mb-1">Confirmar contraseña</span>
				<div class="relative">
					<input
						class="input input-bordered w-full pr-12"
						type={showConfirmPassword ? "text" : "password"}
						name="confirmPassword"
						placeholder="Vuelva a ingresar su contraseña"
						autocomplete="new-password"
						required
						minlength="4"
						maxlength="1024"
						bind:value={confirmPassword}
						aria-invalid={passwordMismatch}
					/>
					<button
						class="btn btn-ghost btn-sm absolute top-1/2 right-1 -translate-y-1/2"
						type="button"
						aria-label={showConfirmPassword ? "Ocultar confirmacion" : "Mostrar confirmacion"}
						aria-pressed={showConfirmPassword}
						onclick={() => (showConfirmPassword = !showConfirmPassword)}
					>
						{#if showConfirmPassword}<EyeSlashIcon size={20} />{:else}<EyeIcon size={20} />{/if}
					</button>
				</div>
				{#if passwordMismatch}<span class="text-error text-sm" role="alert">Las contraseñas no coinciden.</span>{/if}
			</label>

			<button class="btn btn-primary mt-2" type="submit" disabled={passwordMismatch}>Crear cuenta</button>
		</div>
	</form>
</section>
