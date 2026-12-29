<script lang="ts">
	import type { Category, Nominee, NomineeMedia } from "#/models/award.ts";
	import TrophyIcon from "phosphor-svelte/lib/TrophyIcon";

	type Winner = Pick<Nominee, "id" | "name"> & {
		media: Pick<NomineeMedia, "id" | "mime_type">[];
	};
	type WinnerSummaryCategory = Pick<Category, "id" | "name"> & {
		winners: Winner[];
	};
	type Props = {
		categories: WinnerSummaryCategory[];
		onRestart: () => void;
	};

	let { categories, onRestart }: Props = $props();
	let selectedWinnerByCategory = $state<Record<string, string>>({});

	function selectWinner(categoryId: string, winnerId: string): void {
		selectedWinnerByCategory[categoryId] = winnerId;
	}
</script>

<section class="winners-panel finale" aria-live="polite">
	<div class="winner-list">
		{#each categories as category (category.id)}
			{@const activeWinner = category.winners.find((winner) => winner.id === selectedWinnerByCategory[category.id]) ?? category.winners[0] ?? null}
			{@const activeNominee = activeWinner?.media[0] ?? null}
			<article class="winner-card">
				<div class="winner-card-media">
					{#if activeWinner && activeNominee}
						{#key activeNominee.id}
							{#if activeNominee.mime_type.startsWith("image/")}<img class="winner-list-media object-contain" src={`/media/${activeNominee.id}`} alt={`Imagen de ${activeWinner.name}`} />{:else}
							<video
								class="winner-list-media"
								controls
								controlsList="nodownload noplaybackrate"
								disablepictureinpicture
								playsinline
								preload="metadata"
								aria-label={`Video de ${activeWinner.name}`}
							>
								<source src={`/media/${activeNominee.id}`} type={activeNominee.mime_type} />
								Tu navegador no puede reproducir este video.
							</video>
							{/if}
						{/key}
					{:else if activeWinner}
						<p class="media-unavailable">No hay archivo disponible para {activeWinner.name}.</p>
					{:else}
						<div class="winner-media-empty" aria-hidden="true"></div>
					{/if}
				</div>
				<div class="winner-card-content">
					<header class="winner-card-header">
						<p class="category-name">{category.name}</p>
						{#if category.winners.length > 0}
							<span class="winner-status" class:is-tie={category.winners.length > 1}>
								<TrophyIcon size={16} weight="fill" aria-hidden="true" />
								{category.winners.length > 1 ? "Empate" : "Ganador"}
							</span>
						{/if}
					</header>
					{#if category.winners.length === 0}
						<h3 class="no-winner">Sin votos</h3>
					{:else if category.winners.length === 1}
						<h3 class="winner-name">{category.winners[0].name}</h3>
					{:else}
						<div class="tie-winner-options" role="group" aria-label={`Ganadores de ${category.name}`}>
							{#each category.winners as winner (winner.id)}
								<button
									class="reveal-button tie-winner-option"
									class:is-selected={activeWinner?.id === winner.id}
									type="button"
									aria-pressed={activeWinner?.id === winner.id}
									onclick={() => selectWinner(category.id, winner.id)}
								>
									{winner.name}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			</article>
		{/each}
	</div>
	<button class="reveal-button secondary" type="button" onclick={onRestart}>Ver otra vez</button>
</section>

<style>
	.winners-panel {
		border: 1px solid rgb(244 162 97 / 36%);
		background: linear-gradient(145deg, rgb(16 28 30 / 98%), rgb(7 16 17 / 98%));
		padding: clamp(1rem, 2vw, 2rem);
		text-align: center;
	}
	.winner-list {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		width: 100%;
		max-width: 80rem;
		gap: 1rem;
		margin: 1.5rem auto 0;
		text-align: left;
	}
	.winner-card {
		display: grid;
		flex: 0 1 26rem;
		min-width: 0;
		width: 100%;
		max-width: 26rem;
		min-height: 270px;
		grid-template-rows: 170px auto;
		overflow: hidden;
		border: 1px solid rgb(244 162 97 / 36%);
		background: rgb(255 255 255 / 4%);
	}
	.winner-card-media {
		display: grid;
		height: 170px;
		min-height: 0;
		place-items: center;
		overflow: hidden;
		background: #000;
	}
	.winner-card-content {
		display: grid;
		min-width: 0;
		min-height: 0;
		gap: 0.25rem;
		padding: 0.5rem 1rem;
	}
	.winner-card-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.category-name {
		min-width: 0;
		margin: 0;
		color: var(--color-primary);
		font-size: 0.75rem;
		font-weight: 800;
		overflow-wrap: anywhere;
		text-transform: uppercase;
	}
	.winner-status {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 0.35rem;
		border: 1px solid #dcba69;
		background: #dcba69;
		padding: 0.3rem 0.6rem;
		color: #101010;
		font-size: 0.7rem;
		font-weight: 800;
		text-transform: uppercase;
		white-space: nowrap;
	}
	.winner-status.is-tie {
		border-color: #d1d5db;
		background: #d1d5db;
		color: #101010;
	}
	.winner-name,
	.tie-winner-option {
		text-transform: uppercase;
	}
	.winner-name {
		margin: 0;
		color: var(--color-text);
		font-size: clamp(1.2rem, 2.5vw, 1.8rem);
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.no-winner {
		margin: 0;
		color: var(--color-text);
		font-size: 1.1rem;
	}
	.tie-winner-options {
		display: flex;
		min-width: 0;
		gap: 0.5rem;
		overflow-x: auto;
		padding-block: 0.2rem 0.35rem;
	}
	.tie-winner-option {
		flex: 0 0 auto;
		margin-top: 0;
	}
	.tie-winner-option.is-selected {
		box-shadow: inset 0 0 0 2px #101010;
	}
	.tie-winner-option:focus-visible {
		outline: 2px dashed #ffffff;
	}
	.winner-list-media {
		display: block;
		min-width: 0;
		min-height: 0;
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
		background: #000;
	}
	.winner-media-empty {
		width: 100%;
		height: 100%;
	}
	.media-unavailable {
		margin: 0;
		padding: 1rem;
		color: rgb(247 245 240 / 60%);
		font-size: 0.9rem;
		text-align: center;
	}
	.reveal-button {
		min-height: 3.25rem;
		margin-top: 2rem;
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
	.reveal-button.secondary {
		background: transparent;
		color: var(--color-primary);
	}
	.reveal-button.tie-winner-option {
		min-height: 2rem;
		margin-top: 0;
		padding: 0.35rem 0.7rem;
		font-size: 0.85rem;
	}
</style>
