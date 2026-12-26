<script lang="ts">
	type Props = { count?: number };

	let { count = 32 }: Props = $props();
	let particles = $derived(
		Array.from({ length: Math.max(0, Math.floor(count)) }, (_, index) => ({
			id: index,
			x: 2 + ((index * 37) % 96),
			drift: (((index * 17) % 25) - 12) / 10,
			size: 0.18 + ((index * 3) % 8) * 0.02,
			duration: 10 + ((index * 5) % 7),
			delay: -((index * 7) % 12),
		})),
	);
</script>

<div class="falling-particles" aria-hidden="true">
	{#each particles as particle (particle.id)}
		<span
			class="falling-particle"
			style={`--particle-x:${particle.x}%;--particle-drift:${particle.drift}rem;--particle-size:${particle.size}rem;--particle-duration:${particle.duration}s;--particle-delay:${particle.delay}s`}
		></span>
	{/each}
</div>

<style>
	.falling-particles {
		position: fixed;
		inset: 0;
		z-index: 0;
		overflow: clip;
		pointer-events: none;
	}
	.falling-particle {
		position: absolute;
		top: -1rem;
		left: var(--particle-x);
		width: var(--particle-size);
		height: var(--particle-size);
		border-radius: 50%;
		background: #fff1c1;
		box-shadow: 0 0 0.45rem 0.1rem rgb(244 162 97 / 55%);
		opacity: 0;
		animation: particle-fall var(--particle-duration) linear var(--particle-delay) infinite;
	}
	@keyframes particle-fall {
		0% {
			opacity: 0;
			transform: translate3d(0, -1rem, 0) scale(0.6);
		}
		10% {
			opacity: 0.8;
		}
		85% {
			opacity: 0.55;
		}
		100% {
			opacity: 0;
			transform: translate3d(var(--particle-drift), calc(100dvh + 1rem), 0) scale(0.25);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.falling-particle {
			animation: none;
		}
	}
</style>
