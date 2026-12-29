<script lang="ts">
	import { enhance } from "$app/forms";
	import { tick } from "svelte";

	import FallingParticles from "#/components/FallingParticles.svelte";

	import PlayIcon from "phosphor-svelte/lib/PlayIcon";
	import CaretLeftIcon from "phosphor-svelte/lib/CaretLeftIcon";
	import CaretRightIcon from "phosphor-svelte/lib/CaretRightIcon";
	import TrophyIcon from "phosphor-svelte/lib/TrophyIcon";
	import XIcon from "phosphor-svelte/lib/XIcon";

	import type { PageProps } from "./$types";

	let { data, form }: PageProps = $props();
	let isSubmitted = $derived(data.hasVoted || form?.submitted === true);
	let currentStep = $state(0);
	let selectedNominees = $state<Record<string, string>>({});
	let activeNomineeIndex = $state(0);
	let activeNomineeCategoryIndex = $state(0);
	let mediaDialog = $state<HTMLDialogElement>();
	let dialogVideo = $state<HTMLVideoElement>();
	let stepHeading = $state<HTMLHeadingElement>();
	let activeNominee = $derived(data.award.categories[activeNomineeCategoryIndex]?.nominees[activeNomineeIndex]);
	let isReviewStep = $derived(currentStep === data.award.categories.length);
	let reviewMedia = $derived(
		data.award.categories.flatMap((category, categoryIndex) => {
			const nomineeIndex = category.nominees.findIndex((nominee) => nominee.id === selectedNominees[category.id]);
			return nomineeIndex < 0 ? [] : [{ categoryIndex, nomineeIndex }];
		}),
	);

	async function goToStep(step: number): Promise<void> {
		currentStep = step;
		await tick();
		stepHeading?.focus();
		window.scrollTo({ top: 0, behavior: "smooth" });
	}

	async function loadActiveMedia(): Promise<void> {
		await tick();
		try {
			dialogVideo?.load();
			await dialogVideo?.play();
		} catch {
			// Playback can be blocked by the browser; the dialog still exposes native controls.
		}
	}

	async function openMedia(index: number, categoryIndex = currentStep): Promise<void> {
		activeNomineeIndex = index;
		activeNomineeCategoryIndex = categoryIndex;
		mediaDialog?.showModal();
		await loadActiveMedia();
	}

	async function changeMedia(offset: number): Promise<void> {
		if (isReviewStep) {
			const currentIndex = reviewMedia.findIndex((video) => video.categoryIndex === activeNomineeCategoryIndex && video.nomineeIndex === activeNomineeIndex);
			if (currentIndex < 0 || reviewMedia.length < 2) return;

			const nextNominee = reviewMedia[(currentIndex + offset + reviewMedia.length) % reviewMedia.length];
			activeNomineeCategoryIndex = nextNominee.categoryIndex;
			activeNomineeIndex = nextNominee.nomineeIndex;
			await loadActiveMedia();
			return;
		}

		const nominees = data.award.categories[activeNomineeCategoryIndex]?.nominees ?? [];
		activeNomineeIndex = (activeNomineeIndex + offset + nominees.length) % nominees.length;
		await loadActiveMedia();
	}

	function handleMediaDialogKeydown(event: KeyboardEvent): void {
		if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;

		const target = event.target;
		if (
			target instanceof HTMLVideoElement ||
			target instanceof HTMLInputElement ||
			target instanceof HTMLTextAreaElement ||
			target instanceof HTMLSelectElement ||
			(target instanceof HTMLElement && target.isContentEditable)
		)
			return;

		if (event.key === "ArrowLeft") {
			event.preventDefault();
			void changeMedia(-1);
		} else if (event.key === "ArrowRight") {
			event.preventDefault();
			void changeMedia(1);
		}
	}

	function closeMediaDialog(): void {
		dialogVideo?.pause();
	}

	async function selectActiveNominee(): Promise<void> {
		const category = data.award.categories[activeNomineeCategoryIndex];
		if (!category || !activeNominee) return;

		selectedNominees[category.id] = activeNominee.id;
		mediaDialog?.close();
		await tick();
		document.getElementById(`nominee-${category.id}-${activeNominee.id}`)?.scrollIntoView({
			behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
			block: "center",
		});
	}
</script>

<svelte:head>
	<meta name="theme-color" content="#f4a261" />
	<title>Votación de {data.award.name} | Awardify</title>
	<meta name="description" content={`Vota para los awards de ${data.award.name}.`} />
</svelte:head>

<section class="vote-page min-w-0 w-full flex-1" class:vote-page-submitted={isSubmitted}>
	<div class="vote-content">
		<header class="vote-heading">
			<h1 class="award-title">
				<TrophyIcon size={28} weight="regular" color="var(--color-primary)" aria-hidden="true" />
				<span>{data.award.name}</span>
			</h1>
		</header>

		<hr />

		{#if form?.message}
			<p class="vote-error" role="alert">{form.message}</p>
		{/if}

		{#if data.award.status === "closed"}
			<div class="vote-status-panel" role="status">
				<div class="vote-status-panel-body">
					<h2 class="card-title">Votación cerrada</h2>
					<p>Este award ya no acepta votos.</p>
				</div>
			</div>
		{:else if isSubmitted}
			<div class="vote-status-panel">
				<div class="vote-status-panel-body">
					<h2 class="card-title">¡Votos registrados!</h2>
					<p>Ya recibimos tus votos para este award.</p>
				</div>
			</div>
		{:else}
			<form method="POST" action="?/vote" use:enhance class="vote-form">
				{#if !isReviewStep}
					{@const category = data.award.categories[currentStep]}

					<fieldset class="min-w-0">
						<div>
							<legend class="category-header">
								<h2 class="category-title" bind:this={stepHeading} tabindex="-1">{category.name}</h2>
								<p class="category-prompt">Elige un nominado</p>
							</legend>
						</div>
						<div class="nominee-grid">
							{#each category.nominees as nominee, nomineeIndex (nominee.id)}
								<article
									id={`nominee-${category.id}-${nominee.id}`}
									class={`nominee-card transition-colors ${selectedNominees[category.id] === nominee.id ? "is-selected" : "is-unselected"}`}
								>
									<div class="nominee-media">
										{#if nominee.media[0]}
											{#if nominee.media[0].mime_type.startsWith("image/")}<img
													width="264"
													height="148"
													class="nominee-media object-cover"
													src={`/media/${nominee.media[0].id}`}
													alt=""
													aria-hidden="true"
												/>{:else}
												<video width="264" height="148" class="nominee-media" preload="metadata" muted playsinline aria-hidden="true">
													<source src={`/media/${nominee.media[0].id}`} type={nominee.media[0].mime_type} />
												</video>
											{/if}
											<div class="media-overlay">
												<button
													class="play-button"
													type="button"
													aria-label={`${nominee.media[0].mime_type.startsWith("image/") ? "Ver imagen" : "Ver video"} de ${nominee.name}`}
													onclick={() => openMedia(nomineeIndex)}
												>
													<PlayIcon size="1rem" weight="fill" aria-hidden="true" />
													{nominee.media[0].mime_type.startsWith("image/") ? "Ver imagen" : "Ver video"}
												</button>
											</div>
										{:else}
											<div class="flex size-full items-center justify-center text-sm text-base-content/60">Sin archivo</div>
										{/if}
									</div>
									<label class="nominee-choice">
										<input
											class="radio radio-warning radio-sm shrink-0"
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

					<div class="step-navigation">
						<div class="flex min-w-0 flex-1 items-center gap-2">
							<span class="step-count">
								Categoría {currentStep + 1} de {data.award.categories.length}
							</span>
							<span class="step-count-mobile">{currentStep + 1}/{data.award.categories.length}</span>
							<progress
								class="vote-progress"
								value={currentStep + 1}
								max={data.award.categories.length}
								aria-label={`Progreso: categoría ${currentStep + 1} de ${data.award.categories.length}`}
							></progress>
						</div>
						<div class="flex shrink-0 items-center gap-2">
							{#if currentStep > 0}
								<button class="vote-button vote-button-secondary" type="button" onclick={() => goToStep(currentStep - 1)}>Anterior</button>
							{/if}
							<button
								class="vote-button vote-button-primary"
								type="button"
								onclick={() => goToStep(currentStep + 1)}
								disabled={!selectedNominees[category.id]}
							>
								Siguiente
							</button>
						</div>
					</div>
				{:else}
					<div>
						<h2 bind:this={stepHeading} class="review-title" tabindex="-1">Revisa tus votos</h2>
						<p class="review-description">Revisa tus nominados votados antes de enviar.</p>
					</div>
					<div class="review-grid">
						{#each data.award.categories as category, categoryIndex (category.id)}
							{@const nominee = category.nominees.find((item) => item.id === selectedNominees[category.id])}
							{@const nomineeIndex = category.nominees.findIndex((item) => item.id === selectedNominees[category.id])}
							<input type="hidden" name={`vote:${category.id}`} value={selectedNominees[category.id]} />
							<article class="review-card">
								<div class="nominee-media">
									{#if nominee?.media[0]}
										{#if nominee.media[0].mime_type.startsWith("image/")}<img
												width="264"
												height="148"
												class="block aspect-video w-full max-w-full object-contain bg-gray-950"
												src={`/media/${nominee.media[0].id}`}
												alt=""
												aria-hidden="true"
											/>{:else}
											<video
												width="264"
												height="148"
												class="block aspect-video w-full max-w-full object-contain bg-gray-950"
												preload="metadata"
												muted
												playsinline
												aria-hidden="true"
											>
												<source src={`/media/${nominee.media[0].id}`} type={nominee.media[0].mime_type} />
											</video>
										{/if}
										<div class="media-overlay">
											<button
												class="play-button"
												type="button"
												aria-label={`${nominee.media[0].mime_type.startsWith("image/") ? "Ver imagen" : "Ver video"} de ${nominee.name}`}
												onclick={() => openMedia(nomineeIndex, categoryIndex)}
											>
												<PlayIcon size="1rem" weight="fill" aria-hidden="true" />
												{nominee.media[0].mime_type.startsWith("image/") ? "Ver imagen" : "Ver video"}
											</button>
										</div>
									{:else}
										<div class="flex aspect-video items-center justify-center text-sm text-base-content/60">Sin archivo</div>
									{/if}
								</div>
								<div class="p-3">
									<h3 class="text-sm font-medium text-base-content/70">{category.name}</h3>
									<p class="mt-1 font-semibold uppercase">{nominee?.name}</p>
								</div>
							</article>
						{/each}
					</div>

					<div class="step-navigation review-navigation">
						<button class="vote-button vote-button-primary" type="submit">Enviar mis votos</button>
						<button class="vote-button vote-button-secondary" type="button" onclick={() => goToStep(0)}> Volver a elegir </button>
					</div>
				{/if}
			</form>
		{/if}
	</div>
	<FallingParticles count={40} />
</section>

<dialog bind:this={mediaDialog} class="modal vote-modal" aria-labelledby="nominee-media-title" onclose={closeMediaDialog} onkeydown={handleMediaDialogKeydown}>
	{#if activeNominee}
		<div class="modal-box vote-modal-box">
			<div class="mb-4 flex items-start justify-between gap-3">
				<div class="min-w-0">
					<p class="truncate text-sm font-extrabold uppercase text-(--color-primary)">
						{data.award.categories[activeNomineeCategoryIndex].name}
					</p>
					<h2 id="nominee-media-title" class="mt-1 uppercase truncate text-xl font-bold text-(--color-text)">
						{activeNominee.name}
					</h2>
				</div>
				<button class="vote-button vote-button-secondary" type="button" onclick={() => mediaDialog?.close()} aria-label="Cerrar video">
					<XIcon size="1.1rem" aria-hidden="true" />
				</button>
			</div>
			<div class="media-dialog-frame">
				{#key activeNominee.id}
					{#if activeNominee.media[0]?.mime_type.startsWith("image/")}
						<img class="size-full object-contain" src={`/media/${activeNominee.media[0].id}`} alt={`Imagen de ${activeNominee.name}`} />
					{:else}<video
							bind:this={dialogVideo}
							width="1280"
							height="720"
							class="size-full object-contain"
							controls
							controlslist="nodownload noplaybackrate"
							disablepictureinpicture
							playsinline
						>
							{#each activeNominee.media as video (video.id)}
								<source src={`/media/${video.id}`} type={video.mime_type} />
							{/each}
							Tu navegador no puede reproducir este video.
						</video>{/if}
				{/key}
			</div>
			<div class="modal-action media-navigation">
				<button
					class="vote-button vote-button-outline"
					type="button"
					onclick={() => changeMedia(-1)}
					disabled={(isReviewStep ? reviewMedia.length : data.award.categories[activeNomineeCategoryIndex].nominees.length) < 2}
				>
					<CaretLeftIcon size="1rem" aria-hidden="true" />
					Anterior
				</button>
				{#if !isReviewStep}
					<button class="vote-button vote-button-primary" type="button" onclick={selectActiveNominee}> Elegir nominado </button>
				{/if}
				<button
					class="vote-button vote-button-outline"
					type="button"
					onclick={() => changeMedia(1)}
					disabled={(isReviewStep ? reviewMedia.length : data.award.categories[activeNomineeCategoryIndex].nominees.length) < 2}
				>
					Siguiente
					<CaretRightIcon size="1rem" aria-hidden="true" />
				</button>
			</div>
		</div>
		<form method="dialog" class="modal-backdrop"><button aria-label="Cerrar video">Cerrar</button></form>
	{/if}
</dialog>

<style>
	:global(html:has(.vote-page)) {
		scrollbar-color: #f4a261 #071011;
		scrollbar-width: thin;
	}
	:global(html:has(.vote-page)::-webkit-scrollbar) {
		width: 0.7rem;
	}
	:global(html:has(.vote-page)::-webkit-scrollbar-track) {
		background: #071011;
	}
	:global(html:has(.vote-page)::-webkit-scrollbar-thumb) {
		border: 2px solid #071011;
		border-radius: 999px;
		background: #f4a261;
	}
	.vote-page {
		--color-background: #071011;
		--color-surface: #101c1e;
		--color-primary: #f4a261;
		--color-text: #f7f5f0;
		scrollbar-color: var(--color-primary) var(--color-background);
		scrollbar-width: thin;
		position: relative;
		isolation: isolate;
		color: var(--color-text);
		background: var(--color-background);
		font-family: "Poppins", sans-serif;
	}
	:global(h1, h2, h3, h4, h5, h6) {
		font-family: "Lora", Georgia, serif;
	}
	:global(hr) {
		border: none;
		border-top: 1px solid rgba(244, 162, 97, 0.1);
	}
	.vote-page::-webkit-scrollbar {
		width: 0.7rem;
	}
	.vote-page::-webkit-scrollbar-track {
		background: var(--color-background);
	}
	.vote-page::-webkit-scrollbar-thumb {
		border: 2px solid var(--color-background);
		border-radius: 999px;
		background: var(--color-primary);
	}
	.vote-content {
		position: relative;
		z-index: 1;
		width: 100%;
		max-width: 1440px;
		margin-inline: auto;
		padding: 1rem 1.25rem 2rem;
	}
	.vote-page-submitted .vote-content {
		display: flex;
		min-height: 100dvh;
		flex-direction: column;
		padding-bottom: 4rem;
	}
	.vote-heading {
		width: 100%;
		margin: 0 0 2rem;
		padding: 1.25rem 0 0;
		text-align: left;
	}
	.vote-eyebrow {
		color: var(--color-primary);
		font-family: inherit;
		font-size: 0.75rem;
		font-weight: 800;
		text-transform: uppercase;
	}
	.award-title {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		flex-wrap: wrap;
		margin: 0.25rem 0 0;
		font-size: clamp(1rem, 5vw, 2rem);
		font-weight: 750;
		line-height: 1.2;
		text-transform: uppercase;
	}
	.award-title-icon {
		flex: 0 0 auto;
		width: clamp(1.25rem, 3vw, 1.75rem);
		height: auto;
		color: var(--color-primary);
	}
	.vote-subtitle {
		margin-top: 0.5rem;
		color: rgb(247 245 240 / 65%);
	}
	.vote-form {
		display: flex;
		flex-direction: column;
		gap: 2.5rem;
	}
	.category-header {
		display: block;
		width: 100%;
		margin-bottom: 2rem;
		padding-top: 1.5rem;
	}
	.category-title,
	.review-title {
		margin: 0;
		font-size: clamp(2.5rem, 6vw, 4.5rem);
		font-weight: 700;
		line-height: 1.02;
		text-transform: uppercase;
	}
	.category-prompt,
	.review-description {
		margin-top: 0.75rem;
		color: rgb(247 245 240 / 75%);
		font-size: 1rem;
	}
	.nominee-grid {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1.25rem;
		padding: 0.75rem 0.15rem 1.5rem;
	}
	.nominee-card {
		min-width: 0;
		width: 100%;
		max-width: 300px;
		overflow: hidden;
		border: 1px solid rgb(255 255 255 / 12%);
		background: #0a1112;
		transition:
			opacity 0.2s ease,
			transform 0.2s ease,
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.nominee-card:hover {
		transform: translateY(-4px);
	}
	.nominee-card.is-unselected {
		border-color: rgb(255 255 255 / 10%);
	}
	.nominee-card.is-selected {
		border-color: var(--color-primary);
		box-shadow: 0 0 30px rgb(244 162 97 / 27%);
	}
	.nominee-media {
		position: relative;
		overflow: hidden;
		user-select: none;
		background: #030607;
	}
	.nominee-media {
		display: block;
		width: 100%;
		aspect-ratio: 16 / 9;
		object-fit: contain;
		background: #030607;
	}
	.media-overlay {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background: rgb(0 0 0 / 30%);
	}
	.play-button {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		user-select: text;
		border: 0;
		border-radius: 2px;
		background: var(--color-primary);
		padding: 0.7rem 1rem;
		color: #111;
		font-size: 0.8rem;
		font-weight: 800;
		text-transform: uppercase;
		cursor: pointer;
		transition:
			filter 0.2s ease,
			transform 0.2s ease;
	}
	.play-button:hover {
		filter: brightness(1.08);
		transform: scale(1.04);
	}
	.nominee-choice {
		display: flex;
		min-height: 4.5rem;
		align-items: center;
		gap: 0.75rem;
		padding: 0.9rem;
		color: var(--color-text);
		font-weight: 750;
		text-transform: uppercase;
		cursor: pointer;
	}
	.step-navigation {
		position: sticky;
		bottom: 1rem;
		z-index: 10;
		display: flex;
		align-items: center;
		gap: 1rem;
		border: 1px solid rgb(255 255 255 / 12%);
		background: rgb(8 16 17 / 94%);
		padding: 0.8rem 1rem;
		box-shadow: 0 12px 35px rgb(0 0 0 / 45%);
		backdrop-filter: blur(14px);
	}
	.step-count {
		white-space: nowrap;
		color: rgb(247 245 240 / 75%);
		font-size: 0.85rem;
		font-weight: 700;
	}
	.step-count-mobile {
		display: none;
	}
	.vote-progress {
		min-width: 2rem;
		height: 0.45rem;
		flex: 1;
		overflow: hidden;
		border-radius: 0;
		accent-color: var(--color-primary);
	}
	.vote-progress::-webkit-progress-bar {
		background: #233133;
	}
	.vote-progress::-webkit-progress-value {
		background: var(--color-primary);
	}
	.vote-progress::-moz-progress-bar {
		background: var(--color-primary);
	}
	.vote-button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		min-height: 2.7rem;
		border: 1px solid var(--color-primary);
		border-radius: 2px;
		padding: 0.55rem 1rem;
		font-weight: 800;
		text-transform: uppercase;
		cursor: pointer;
	}
	.vote-button-primary {
		background: var(--color-primary);
		color: #101010;
	}
	.vote-button-secondary,
	.vote-button-outline {
		background: transparent;
		color: var(--color-text);
	}
	.vote-button:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
	.review-title {
		margin-bottom: 0.5rem;
	}
	.review-grid {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1rem;
	}
	.review-card {
		width: 100%;
		max-width: 500px;
		flex: 1 1 280px;
		overflow: hidden;
		border: 1px solid rgb(255 255 255 / 13%);
		background: var(--color-surface);
	}
	.review-card .nominee-media {
		background: #030607;
	}
	.review-card > div:last-child {
		padding: 1rem;
	}
	.review-card h3 {
		color: var(--color-primary);
		font-size: 0.75rem;
		font-weight: 800;
		text-transform: uppercase;
	}
	.review-card p {
		margin-top: 0.35rem;
		font-size: 1.1rem;
		font-weight: 750;
	}
	.vote-error,
	.vote-closed,
	.vote-status-panel {
		border: 1px solid rgb(244 162 97 / 40%);
		background: var(--color-surface);
		padding: 1.25rem;
		color: var(--color-text);
		max-width: 800px;
		margin: 0 auto;
	}
	.vote-error {
		margin-bottom: 1.5rem;
		border-color: #d56558;
	}
	.vote-status-panel-body {
		padding: 3rem 1.5rem;
		text-align: center;
	}
	.vote-status-panel-body h2 {
		width: 100%;
		justify-content: center;
		text-align: center;
		font-size: 2rem;
		text-transform: uppercase;
	}
	.vote-status-panel-body p {
		width: 100%;
		text-align: center;
		color: rgb(247 245 240 / 75%);
	}
	.vote-page-submitted .vote-status-panel {
		width: 100%;
		margin: 4rem auto 0;
	}
	.vote-modal::backdrop {
		background: rgb(0 0 0 / 82%);
		backdrop-filter: blur(8px);
	}
	.vote-modal-box {
		--color-primary: #f4a261;
		--color-text: #f7f5f0;
		width: min(94vw, 60rem);
		max-width: 60rem;
		border: 1px solid rgb(244 162 97 / 45%);
		border-radius: 0;
		background: #0a1112;
		color: var(--color-text);
	}
	.media-dialog-frame {
		width: 100%;
		max-height: 72vh;
		overflow: hidden;
		aspect-ratio: 16 / 9;
		background: #000;
	}
	.vote-modal-box .vote-button-secondary,
	.vote-modal-box .vote-button-outline {
		background: transparent;
		color: var(--color-text);
	}
	.vote-modal-box .vote-button-primary:hover:not(:disabled) {
		background: var(--color-primary);
		color: #101010;
	}
	.vote-modal-box .vote-button-secondary:hover:not(:disabled),
	.vote-modal-box .vote-button-outline:hover:not(:disabled) {
		background: rgb(244 162 97 / 14%);
		color: var(--color-text);
	}
	.media-navigation {
		display: flex;
		flex-wrap: nowrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.media-navigation .vote-button {
		min-width: 0;
		padding-inline: 0.65rem;
		white-space: nowrap;
	}
	.review-navigation {
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		position: static;
		background: transparent;
		border: 0;
		box-shadow: none;
		backdrop-filter: none;
	}
	.review-navigation .vote-button {
		width: min(100%, 22rem);
	}
	@media (max-width: 640px) {
		.vote-content {
			padding-inline: 1rem;
		}
		.vote-heading {
			margin-bottom: 2rem;
			padding-top: 1.25rem;
		}
		.step-count {
			display: none;
		}
		.step-count-mobile {
			display: inline;
			white-space: nowrap;
			color: rgb(247 245 240 / 75%);
			font-size: 0.8rem;
			font-weight: 700;
		}
		.step-navigation {
			gap: 0.6rem;
			padding: 0.65rem;
		}
		.vote-button {
			padding: 0.5rem 0.7rem;
			font-size: 0.72rem;
		}
		.vote-modal-box {
			width: 96vw;
			padding: 1rem;
		}
		.media-navigation {
			gap: 0.35rem;
		}
		.media-navigation .vote-button {
			min-height: 2.4rem;
			padding-inline: 0.45rem;
			font-size: 0.65rem;
		}
		.media-dialog-frame {
			max-height: 60vh;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nominee-card,
		.play-button {
			transition: none;
		}
	}
</style>
