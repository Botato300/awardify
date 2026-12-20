<script lang="ts">
	import { enhance } from "$app/forms";
	import { tick } from "svelte";
	import PlayIcon from "phosphor-svelte/lib/PlayIcon";
	import CaretLeftIcon from "phosphor-svelte/lib/CaretLeftIcon";
	import CaretRightIcon from "phosphor-svelte/lib/CaretRightIcon";
	import XIcon from "phosphor-svelte/lib/XIcon";
	import type { PageProps } from "./$types";

	let { data, form }: PageProps = $props();
	let isSubmitted = $derived(data.hasVoted || form?.submitted === true);
	let currentStep = $state(0);
	let selectedNominees = $state<Record<string, string>>({});
	let activeVideoIndex = $state(0);
	let activeVideoCategoryIndex = $state(0);
	let videoDialog = $state<HTMLDialogElement>();
	let dialogVideo = $state<HTMLVideoElement>();
	let stepHeading = $state<HTMLHeadingElement>();
	let activeVideo = $derived(data.award.categories[activeVideoCategoryIndex]?.nominees[activeVideoIndex]);
	let totalSteps = $derived(data.award.categories.length + 1);
	let isReviewStep = $derived(currentStep === data.award.categories.length);

	async function goToStep(step: number): Promise<void> {
		currentStep = step;
		await tick();
		stepHeading?.focus();
		window.scrollTo({ top: 0, behavior: "smooth" });
	}

	async function playActiveVideo(): Promise<void> {
		await tick();
		try {
			dialogVideo?.load();
			await dialogVideo?.play();
		} catch {
			// Playback can be blocked by the browser; the dialog still exposes native controls.
		}
	}

	async function openVideo(index: number, categoryIndex = currentStep): Promise<void> {
		activeVideoIndex = index;
		activeVideoCategoryIndex = categoryIndex;
		videoDialog?.showModal();
		await playActiveVideo();
	}

	async function changeVideo(offset: number): Promise<void> {
		const nominees = data.award.categories[activeVideoCategoryIndex]?.nominees ?? [];
		activeVideoIndex = (activeVideoIndex + offset + nominees.length) % nominees.length;
		await playActiveVideo();
	}

	function closeVideoDialog(): void {
		dialogVideo?.pause();
	}
</script>

<svelte:head>
	<title>Vota por {data.award.name} | Awardify</title>
	<meta name="description" content={`Vota en ${data.award.name} en Awardify.`} />
</svelte:head>

<section class="mx-auto min-w-0 w-full max-w-6xl flex-1 p-4 sm:p-6 md:p-8">
	<header class="mb-8 text-center">
		<p class="text-sm font-semibold uppercase tracking-wide text-primary">Votación</p>
		<h1 class="mt-2 text-3xl font-bold sm:text-4xl">{data.award.name}</h1>
		<p class="mt-3 text-base-content/70">
			{#if data.award.status === "closed"}
				La votación está cerrada.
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
				<h2 class="card-title">¡Votos registrados!</h2>
				<p>Ya recibimos tus votos para este award.</p>
			</div>
		</div>
	{:else}
		<form method="POST" action="?/vote" use:enhance class="flex flex-col gap-6">
			{#if !isReviewStep}
				{@const category = data.award.categories[currentStep]}

				<fieldset class="min-w-0">
					<div>
						<legend class="mb-4 block text-2xl">
							<h2 class="font-bold mt-1" bind:this={stepHeading} tabindex="-1">{category.name}</h2>
							<p class="text-sm text-base-content/70">Elige un nominado</p>
						</legend>
					</div>
					<div class="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
						{#each category.nominees as nominee, nomineeIndex (nominee.id)}
							<article
								class={`overflow-hidden rounded-box border bg-base-100 shadow-sm transition-colors ${selectedNominees[category.id] === nominee.id ? "border-primary bg-primary/5" : "border-base-300"}`}
							>
								<div class="relative overflow-hidden rounded-t-box bg-base-200">
									{#if nominee.videos[0]}
										<video
											width="264"
											height="148"
											class="block aspect-video w-full max-w-66 object-contain bg-gray-950"
											preload="metadata"
											muted
											playsinline
											aria-hidden="true"
										>
											<source src={`/media/${nominee.videos[0].id}`} type={nominee.videos[0].mime_type} />
										</video>
										<div class="pointer-events-none absolute inset-0 flex items-center justify-center bg-neutral/30">
											<button
												class="pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full bg-base-100/95 px-3 py-2 text-sm font-semibold text-base-content shadow transition hover:bg-base-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
												type="button"
												aria-label={`Reproducir video de ${nominee.name}`}
												onclick={() => openVideo(nomineeIndex)}
											>
												<PlayIcon size="1rem" weight="fill" aria-hidden="true" />
												Ver video
											</button>
										</div>
									{:else}
										<div class="flex size-full items-center justify-center text-sm text-base-content/60">Sin video</div>
									{/if}
								</div>
								<label class="flex min-h-12 cursor-pointer items-center gap-2 p-2 text-sm font-medium">
									<input
										class="radio radio-primary radio-sm shrink-0"
										type="radio"
										name={`vote:${category.id}`}
										value={nominee.id}
										bind:group={selectedNominees[category.id]}
										required
									/>
									<span class="line-clamp-2">{nominee.name}</span>
								</label>
							</article>
						{/each}
					</div>
				</fieldset>

				<div class="sticky bottom-4 z-10 flex items-center gap-2 rounded-box border border-base-300 bg-base-100/95 p-2 shadow-lg backdrop-blur sm:gap-3 sm:p-3">
					<div class="flex min-w-0 flex-1 items-center gap-2">
						<span class="hidden whitespace-nowrap text-sm font-medium text-base-content/70 sm:inline">
							Categoría {currentStep + 1} de {data.award.categories.length}
						</span>
						<span class="whitespace-nowrap text-xs font-medium text-base-content/70 sm:hidden">{currentStep + 1}/{data.award.categories.length}</span>
						<progress
							class="progress progress-primary min-w-8 flex-1"
							value={currentStep + 1}
							max={data.award.categories.length}
							aria-label={`Progreso: categoría ${currentStep + 1} de ${data.award.categories.length}`}
						></progress>
					</div>
					<div class="flex shrink-0 items-center gap-2">
						{#if currentStep > 0}
							<button class="btn btn-ghost btn-sm" type="button" onclick={() => goToStep(currentStep - 1)}>Anterior</button>
						{/if}
						<button class="btn btn-primary btn-sm" type="button" onclick={() => goToStep(currentStep + 1)} disabled={!selectedNominees[category.id]}>
							Siguiente
						</button>
					</div>
				</div>
			{:else}
				<div>
					<h2 bind:this={stepHeading} class="text-2xl font-bold mb-1" tabindex="-1">Revisa tus votos</h2>
					<p class="text-base-content/70">Revisa el nominado y su video en cada categoría antes de enviar.</p>
				</div>
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
					{#each data.award.categories as category, categoryIndex (category.id)}
						{@const nominee = category.nominees.find((item) => item.id === selectedNominees[category.id])}
						{@const nomineeIndex = category.nominees.findIndex((item) => item.id === selectedNominees[category.id])}
						<input type="hidden" name={`vote:${category.id}`} value={selectedNominees[category.id]} />
						<article class="overflow-hidden rounded-box border border-base-300 bg-base-100 shadow-sm">
							<div class="relative overflow-hidden rounded-t-box bg-base-200">
								{#if nominee?.videos[0]}
									<video
										width="264"
										height="148"
										class="block aspect-video w-full max-w-full object-contain bg-gray-950"
										preload="metadata"
										muted
										playsinline
										aria-hidden="true"
									>
										<source src={`/media/${nominee.videos[0].id}`} type={nominee.videos[0].mime_type} />
									</video>
									<div class="pointer-events-none absolute inset-0 flex items-center justify-center bg-neutral/30">
										<button
											class="pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full bg-base-100/95 px-3 py-2 text-sm font-semibold text-base-content shadow transition hover:bg-base-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
											type="button"
											aria-label={`Reproducir video de ${nominee.name}`}
											onclick={() => openVideo(nomineeIndex, categoryIndex)}
										>
											<PlayIcon size="1rem" weight="fill" aria-hidden="true" />
											Ver video
										</button>
									</div>
								{:else}
									<div class="flex aspect-video items-center justify-center text-sm text-base-content/60">Sin video</div>
								{/if}
							</div>
							<div class="p-3">
								<h3 class="text-sm font-medium text-base-content/70">{category.name}</h3>
								<p class="mt-1 font-semibold">{nominee?.name}</p>
							</div>
						</article>
					{/each}
				</div>

				<div class="sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-box border border-base-300 bg-base-100/95 p-3 shadow-lg backdrop-blur">
					<button class="btn btn-ghost" type="button" onclick={() => goToStep(data.award.categories.length - 1)}>Anterior</button>
					<button class="btn btn-primary" type="submit">Enviar mi voto</button>
				</div>
			{/if}
		</form>
	{/if}
</section>

<dialog bind:this={videoDialog} class="modal" aria-labelledby="nominee-video-title" onclose={closeVideoDialog}>
	{#if activeVideo}
		<div class="modal-box w-11/12 max-w-4xl">
			<div class="mb-4 flex items-start justify-between gap-3">
				<div class="min-w-0">
					<p class="text-sm text-base-content/70">{data.award.categories[activeVideoCategoryIndex].name}</p>
					<h2 id="nominee-video-title" class="truncate text-xl font-bold">{activeVideo.name}</h2>
				</div>
				<button class="btn btn-ghost btn-sm" type="button" onclick={() => videoDialog?.close()} aria-label="Cerrar video">
					<XIcon size="1.1rem" aria-hidden="true" />
				</button>
			</div>
			<div class="aspect-video max-h-[65vh] w-full overflow-hidden rounded-box bg-black">
				{#key activeVideo.id}
					<video
						bind:this={dialogVideo}
						width="1280"
						height="720"
						class="size-full object-contain"
						controls
						controlslist="nodownload noplaybackrate"
						disablepictureinpicture
						playsinline
					>
						{#each activeVideo.videos as video (video.id)}
							<source src={`/media/${video.id}`} type={video.mime_type} />
						{/each}
						Tu navegador no puede reproducir este video.
					</video>
				{/key}
			</div>
			<div class="modal-action flex-wrap justify-between">
				<button
					class="btn btn-outline btn-sm"
					type="button"
					onclick={() => changeVideo(-1)}
					disabled={data.award.categories[activeVideoCategoryIndex].nominees.length < 2}
				>
					<CaretLeftIcon size="1rem" aria-hidden="true" />
					Anterior
				</button>
				<button
					class="btn btn-outline btn-sm"
					type="button"
					onclick={() => changeVideo(1)}
					disabled={data.award.categories[activeVideoCategoryIndex].nominees.length < 2}
				>
					Siguiente
					<CaretRightIcon size="1rem" aria-hidden="true" />
				</button>
			</div>
		</div>
		<form method="dialog" class="modal-backdrop"><button aria-label="Cerrar video">Cerrar</button></form>
	{/if}
</dialog>
