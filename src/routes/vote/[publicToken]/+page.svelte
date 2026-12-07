<script lang="ts">
	import type { PageProps } from "./$types";

	let { data, form }: PageProps = $props();
	let isSubmitted = $derived(data.hasVoted || form?.submitted === true);
</script>

<svelte:head>
	<title>Vota por {data.award.name} | Awardify</title>
	<meta name="description" content={`Vota en ${data.award.name} en Awardify.`} />
</svelte:head>

<section class="mx-auto min-w-0 w-full max-w-4xl flex-1 p-6 md:p-10">
	<header class="mb-8 text-center">
		<p class="text-sm font-semibold uppercase tracking-wide text-primary">Awardify</p>
		<h1 class="mt-2 text-3xl font-bold sm:text-4xl">{data.award.name}</h1>
		<p class="mt-3 text-base-content/70">
			{#if data.award.status === "closed"}
				La votación está cerrada.
			{:else if isSubmitted}
				Gracias por participar. Tu voto quedó registrado.
			{:else}
				Elige un nominado en cada categoría y envía tu voto.
			{/if}
		</p>
	</header>

	{#if form?.message}
		<p class="alert alert-error mb-6" role="alert">{form.message}</p>
	{/if}

	{#if data.award.status === "closed"}
		<div class="alert alert-info" role="status">Este award ya no acepta votos.</div>
	{:else if isSubmitted}
		<div class="card border border-success/30 bg-base-100 shadow-sm">
			<div class="card-body items-center py-10 text-center">
				<h2 class="card-title">¡Voto registrado!</h2>
				<p>Ya recibimos tu boleta para este award.</p>
			</div>
		</div>
	{:else}
		<form method="POST" action="?/vote" class="flex flex-col gap-6">
			{#each data.award.categories as category (category.id)}
				<div class="card border border-base-300 bg-base-100 shadow-sm">
					<fieldset class="min-w-0 border-0 p-0">
						<legend class="m-0 block px-6 pt-6 text-lg font-bold">{category.name}</legend>
						<div class="card-body gap-4 pt-4">
							<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
								{#each category.nominees as nominee (nominee.id)}
									<article class="card border border-base-300 bg-base-100 transition hover:border-primary">
										<div class="card-body gap-3 p-4">
											{#each nominee.videos as video (video.id)}
												<video class="w-full rounded-box" controls preload="metadata" aria-label={`Video del nominado ${nominee.name}`}>
													<source src={`/media/${video.id}`} type={video.mime_type} />
													Tu navegador no puede reproducir este video.
												</video>
											{/each}
											<label class="flex cursor-pointer items-center gap-3 rounded-box p-2 font-medium focus-within:outline-primary">
												<input class="radio radio-primary" type="radio" name={`vote:${category.id}`} value={nominee.id} required />
												{nominee.name}
											</label>
										</div>
									</article>
								{/each}
							</div>
						</div>
					</fieldset>
				</div>
			{/each}

			<div class="sticky bottom-4 z-10 flex justify-center">
				<button class="btn btn-primary btn-lg shadow-lg" type="submit">Enviar mi voto</button>
			</div>
		</form>
	{/if}
</section>
