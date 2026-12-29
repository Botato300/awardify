<script lang="ts">
	import type { Nominee, NomineeMedia } from "#/models/award.ts";
	import TrophyIcon from "phosphor-svelte/lib/TrophyIcon";

	type Winner = Pick<Nominee, "id" | "name"> & {
		media: Pick<NomineeMedia, "id" | "mime_type">[];
	};
	type Props = { categoryName: string; winners: Winner[] };

	let { categoryName, winners }: Props = $props();
	let isTie = $derived(winners.length > 1);
	let winner = $derived(winners[0]);
	let video = $derived(winner?.media[0]);
</script>

<div class="result-content" class:is-tie={isTie}>
	<header class="result-header">
		<h2 class="category-name">{categoryName}</h2>
		<span class="result-badge" class:is-tie={isTie} class:no-votes={winners.length === 0}>
			<TrophyIcon size={16} weight="fill" aria-hidden="true" />
			{isTie ? "Empate" : winners.length === 0 ? "Sin votos" : "Ganador"}
		</span>
	</header>

	{#if isTie}
		<div class="tie-winners">
			{#each winners as tiedWinner (tiedWinner.id)}
				{@const tiedVideo = tiedWinner.media[0]}
				<article class="tie-winner-card">
					{#if tiedVideo}
						{#if tiedVideo.mime_type.startsWith("image/")}<img class="winner-media object-contain" src={`/media/${tiedVideo.id}`} alt={`Imagen de ${tiedWinner.name}`} />{:else}
						<video
							class="winner-media"
							controls
							controlsList="nodownload noplaybackrate"
							disablepictureinpicture
							playsinline
							preload="metadata"
							aria-label={`Video de ${tiedWinner.name}`}
						>
							<source src={`/media/${tiedVideo.id}`} type={tiedVideo.mime_type} />
							Tu navegador no puede reproducir este video.
						</video>
						{/if}
					{:else}
						<p class="media-unavailable">No hay archivo disponible para {tiedWinner.name}.</p>
					{/if}
					<h3 class="tie-winner-name">{tiedWinner.name}</h3>
				</article>
			{/each}
		</div>
	{:else if winner}
		<h3 class="winner-name">{winner.name}</h3>
		{#if video}
			{#if video.mime_type.startsWith("image/")}<img class="winner-media object-contain" src={`/media/${video.id}`} alt={`Imagen de ${winner.name}`} />{:else}
			<video
				class="winner-media"
				controls
				controlsList="nodownload noplaybackrate"
				disablepictureinpicture
				playsinline
				preload="metadata"
				aria-label={`Video de ${winner.name}`}
			>
				<source src={`/media/${video.id}`} type={video.mime_type} />
				Tu navegador no puede reproducir este video.
			</video>
			{/if}
		{:else}
			<p class="media-unavailable">No hay archivo disponible para {winner.name}.</p>
		{/if}
	{/if}
</div>

<style>
	.result-content {
		width: 100%;
		text-align: center;
	}
	.result-header {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.75rem;
	}
	.category-name {
		margin: 0;
		color: var(--color-primary);
		font-size: clamp(1rem, 2.5vw, 1.25rem);
		font-weight: 850;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		overflow-wrap: anywhere;
	}
	.result-badge {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		border: 1px solid #dcba69;
		background: #dcba69;
		padding: 0.3rem 0.6rem;
		color: #101010;
		font-size: 0.7rem;
		font-weight: 800;
		text-transform: uppercase;
	}
	.result-badge.is-tie {
		border-color: #d1d5db;
		background: #d1d5db;
	}
	.result-badge.no-votes {
		border-color: rgb(247 245 240 / 45%);
		background: transparent;
		color: var(--color-text);
	}
	.winner-name {
		margin: 0.8rem 0 1.5rem;
		font-size: clamp(2.4rem, 7vw, 5rem);
		font-weight: 700;
		line-height: 1.05;
		overflow-wrap: anywhere;
		text-transform: uppercase;
	}
	.winner-media {
		display: block;
		width: 100%;
		max-height: 48dvh;
		aspect-ratio: 16 / 9;
		background: #000;
	}
	.tie-winners {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.8rem, 3vw, 1.5rem);
		margin-top: 1.5rem;
	}
	.tie-winner-card {
		min-width: 0;
		overflow: hidden;
		border: 1px solid rgb(244 162 97 / 30%);
		background: rgb(255 255 255 / 3%);
	}
	.tie-winner-name {
		margin: 0;
		padding: 0.9rem 1rem 1rem;
		color: var(--color-text);
		font-size: clamp(1.5rem, 3vw, 2.25rem);
		line-height: 1.1;
		overflow-wrap: anywhere;
		text-align: center;
	}
	.media-unavailable {
		margin: 0;
		padding: 1rem;
		color: rgb(247 245 240 / 60%);
		font-size: 0.9rem;
	}
	@media (max-width: 700px) {
		.tie-winners {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
