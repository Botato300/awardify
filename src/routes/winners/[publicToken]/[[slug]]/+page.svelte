<script lang="ts">
	import { onDestroy } from "svelte";
	import Confetti from "#/components/Confetti.svelte";
	import FallingParticles from "#/components/FallingParticles.svelte";
	import WinnerResult from "#/components/WinnerResult.svelte";
	import WinnerSummary from "#/components/WinnerSummary.svelte";
	import TrophyIcon from "phosphor-svelte/lib/TrophyIcon";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	let currentCategoryIndex = $state(0);
	let revealPhase = $state<"expectation" | "suspense" | "result">("expectation");
	let isFlashing = $state(false);
	let showConfetti = $state(false);
	let isConfettiFading = $state(false);
	let burstReady = $state(false);
	let confettiTimeout: ReturnType<typeof setTimeout> | undefined;
	let revealStage = $state<HTMLElement>();
	let isFinished = $state(false);
	let currentCategory = $derived(data.award.categories[currentCategoryIndex]);
	let winners = $derived(currentCategory ? getCategoryWinners(currentCategory) : []);

	function getCategoryWinners(category: PageProps["data"]["award"]["categories"][number]) {
		const highestVotes = Math.max(0, ...category.nominees.map((nominee) => nominee.votes));
		return category.nominees.filter((nominee) => nominee.votes === highestVotes && highestVotes > 0);
	}

	let winnerSummaryCategories = $derived(
		data.award.categories.map((category) => ({
			id: category.id,
			name: category.name,
			winners: getCategoryWinners(category),
		})),
	);

	function clearConfettiTimeout(): void {
		if (confettiTimeout !== undefined) {
			clearTimeout(confettiTimeout);
			confettiTimeout = undefined;
		}
	}

	function startConfetti(): void {
		clearConfettiTimeout();
		burstReady = false;
		isConfettiFading = false;
		showConfetti = true;
		confettiTimeout = setTimeout(stopConfetti, 3000);
	}

	function stopConfetti(): void {
		clearConfettiTimeout();
		burstReady = false;
		if (!showConfetti) return;

		isConfettiFading = true;
		confettiTimeout = setTimeout(() => {
			showConfetti = false;
			isConfettiFading = false;
			confettiTimeout = undefined;
		}, 700);
	}

	function handleRevealStageTransitionEnd(event: TransitionEvent): void {
		if (event.target === event.currentTarget && event.propertyName === "scale" && revealPhase === "result") {
			burstReady = true;
		}
	}

	onDestroy(clearConfettiTimeout);

	async function revealNext(): Promise<void> {
		if (revealPhase === "expectation") {
			revealPhase = "suspense";
			isFlashing = true;

			const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
			const buildupDuration = reducedMotion ? 100 : 850;

			await new Promise((resolve) => setTimeout(resolve, buildupDuration));

			if (revealPhase !== "suspense") return;
			revealPhase = "result";

			if (!reducedMotion) {
				startConfetti();
			}

			await new Promise((resolve) => setTimeout(resolve, reducedMotion ? 100 : 750));

			isFlashing = false;

			return;
		}

		if (revealPhase === "suspense") return;

		if (currentCategoryIndex + 1 >= data.award.categories.length) {
			isFinished = true;
			return;
		}

		currentCategoryIndex += 1;
		revealPhase = "expectation";
		isFlashing = false;
		stopConfetti();
	}

	function restartReveal(): void {
		currentCategoryIndex = 0;
		revealPhase = "expectation";
		isFlashing = false;
		stopConfetti();
		isFinished = false;
	}
</script>

<svelte:head>
	<meta name="theme-color" content="#f4a261" />
	<title>Ganadores de {data.award.name} | Awardify</title>
	<meta name="description" content={`Revelación de ganadores de ${data.award.name}.`} />
</svelte:head>

<div class="winners-page">
	<div class="winners-content">
		<header class="winners-heading">
			<h1>
				<TrophyIcon size={28} weight="regular" color="var(--color-primary)" aria-hidden="true" />
				<span>{data.award.name}</span>
			</h1>
		</header>
		<hr />

		{#if data.award.status === "open"}
			<section class="winners-panel" role="status">
				<h2>Los ganadores aún no se han revelado</h2>
				<p>El administrador debe cerrar la votación para revelar los resultados.</p>
			</section>
		{:else if data.award.categories.length === 0}
			<section class="winners-panel" role="status">
				<h2>Este award no tiene categorías</h2>
				<p>No hay ganadores para revelar.</p>
			</section>
		{:else if isFinished}
			<WinnerSummary categories={winnerSummaryCategories} onRestart={restartReveal} />
		{:else}
			<section
				bind:this={revealStage}
				class="reveal-stage"
				class:is-shaking={revealPhase === "suspense"}
				aria-live="polite"
				ontransitionend={handleRevealStageTransitionEnd}
			>
				<div class="reveal-content">
					{#if revealPhase === "expectation" || revealPhase === "suspense"}
						<p class="winners-eyebrow">Categoría</p>
						<h2 class="category-announcement">{currentCategory.name}</h2>
					{:else}
						<WinnerResult categoryName={currentCategory.name} {winners} />
					{/if}
				</div>
				<button class="reveal-button" type="button" onclick={revealNext} disabled={revealPhase === "suspense"}>
					{#if revealPhase === "expectation"}Revelar ganador{:else if revealPhase === "suspense"}Revelando...{:else if currentCategoryIndex + 1 === data.award.categories.length}Ver
						todos los ganadores{:else}Continuar{/if}
				</button>
			</section>
		{/if}
	</div>
	<FallingParticles count={60} />
</div>
{#if isFlashing}
	<div class="flashbang-overlay" aria-hidden="true"></div>
{/if}
{#if showConfetti}
	<Confetti burstOrigin={revealStage} {burstReady} fadeOut={isConfettiFading} />
{/if}

<style>
	:global(html:has(.winners-page)) {
		scrollbar-color: #f4a261 #071011;
		scrollbar-width: thin;
	}
	:global(html:has(.winners-page)::-webkit-scrollbar) {
		width: 0.7rem;
	}
	:global(html:has(.winners-page)::-webkit-scrollbar-track) {
		background: #071011;
	}
	:global(html:has(.winners-page)::-webkit-scrollbar-thumb) {
		border: 2px solid #071011;
		border-radius: 999px;
		background: #f4a261;
	}
	.winners-page {
		--color-background: #071011;
		--color-surface: #101c1e;
		--color-primary: #f4a261;
		--color-text: #f7f5f0;
		min-height: 100%;
		flex: 1;
		position: relative;
		isolation: isolate;
		background: var(--color-background);
		color: var(--color-text);
		font-family: "Poppins", sans-serif;
	}
	:global(h1, h2, h3, h4, h5, h6) {
		font-family: "Lora", Georgia, serif;
	}
	.winners-content {
		display: flex;
		min-height: 100svh;
		flex-direction: column;
		position: relative;
		z-index: 1;
		width: min(100% - 2rem, 92rem);
		margin: 0 auto;
		padding: clamp(1.5rem, 3vh, 2rem) 0;
	}
	.winners-heading {
		margin-bottom: clamp(1.25rem, 3vh, 2rem);
		text-align: left;
	}
	.winners-eyebrow {
		color: var(--color-primary);
		font-size: 1.25rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}
	.winners-heading h1 {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		flex-wrap: wrap;
		margin: 0;
		font-size: clamp(1rem, 5vw, 2rem);
		font-weight: 700;
		line-height: 1;
	}
	.winners-content > hr {
		border: none;
		border-top: 1px solid rgb(244 162 97 / 10%);
	}
	.winners-panel,
	.reveal-stage {
		border: 1px solid rgb(244 162 97 / 36%);
		background: linear-gradient(145deg, rgb(16 28 30 / 98%), rgb(7 16 17 / 98%));
		text-align: center;
	}
	.winners-panel {
		width: 100%;
		max-width: 800px;
		margin: 4rem auto 0;
		padding: clamp(1rem, 2vw, 2rem);
	}
	.winners-panel p {
		color: rgb(247 245 240 / 75%);
	}
	.winners-panel h2,
	.reveal-stage h2 {
		margin: 0.65rem auto 1rem;
		font-size: clamp(2rem, 6vw, 4rem);
		line-height: 1.05;
	}
	.winners-panel h2 {
		font-size: 2rem;
	}
	.reveal-stage {
		align-self: center;
		width: min(100%, 78rem);
		min-height: min(58svh, 36rem);
		margin-block: auto;
		padding: clamp(1.25rem, 2.5vh, 2rem);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		position: relative;
		isolation: isolate;
		scale: 1;
		transition: scale 350ms cubic-bezier(0.16, 1, 0.3, 1);
	}
	.reveal-stage.is-shaking {
		animation: stage-shake 150ms linear infinite;
		scale: 1.05;
		transition-duration: 850ms;
	}
	.flashbang-overlay {
		position: fixed;
		z-index: 1000;
		inset: 0;
		background: #f4a261;
		pointer-events: none;
		animation: slow-flash 1.6s cubic-bezier(0.65, 0, 0.35, 1) both;
	}
	.reveal-content {
		display: flex;
		width: 100%;
		flex-direction: column;
		align-items: center;
		position: relative;
		z-index: 1;
		animation: reveal 850ms cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	.reveal-stage > .reveal-button {
		position: relative;
		z-index: 3;
	}
	.category-announcement {
		max-width: 16ch;
		font-size: clamp(2.5rem, 8vw, 5rem) !important;
		font-weight: 500;
		text-transform: uppercase;
	}
	.reveal-button {
		min-height: 3.25rem;
		margin-top: 1.25rem;
		border: 1px solid var(--color-primary);
		background: var(--color-primary);
		padding: 0.7rem 1.3rem;
		color: #101010;
		font-weight: 850;
		text-transform: uppercase;
		cursor: pointer;
	}
	.reveal-button:hover {
		filter: brightness(1.08);
	}
	.reveal-button:disabled {
		opacity: 0.65;
		cursor: wait;
	}
	.reveal-button:focus-visible {
		outline: 2px dashed #ffffff;
	}
	@keyframes reveal {
		from {
			opacity: 0;
			transform: translateY(1rem) scale(0.98);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}
	@keyframes stage-shake {
		0%,
		100% {
			transform: translate(0, 0);
		}
		12.5% {
			transform: translate(4px, -3px);
		}
		25% {
			transform: translate(-5px, 4px);
		}
		37.5% {
			transform: translate(6px, -4px);
		}
		50% {
			transform: translate(-6px, 3px);
		}
		62.5% {
			transform: translate(5px, 4px);
		}
		75% {
			transform: translate(-4px, -5px);
		}
		87.5% {
			transform: translate(3px, 5px);
		}
	}
	@keyframes slow-flash {
		0% {
			opacity: 0;
		}
		40% {
			opacity: 0.2;
		}
		45% {
			opacity: 0.3;
		}
		50% {
			opacity: 0.4;
		}
		58% {
			opacity: 0.5;
		}
		60% {
			opacity: 0.6;
		}
		62% {
			opacity: 0.7;
		}
		65% {
			opacity: 0.8;
		}
		100% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.reveal-content {
			animation: none;
		}
		.reveal-stage.is-shaking {
			animation: none;
			scale: 1;
			transition: none;
		}
		.flashbang-overlay {
			animation-duration: 200ms;
		}
	}
	@media (max-width: 520px) {
		.reveal-stage {
			padding: 1.25rem;
		}
	}
</style>
