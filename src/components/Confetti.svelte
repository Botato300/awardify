<script lang="ts">
	import { onMount } from "svelte";

	type ConfettiPiece = {
		id: number;
		x: number;
		delay: number;
		duration: number;
		rotation: number;
		spin: number;
		width: number;
		height: number;
		color: string;
		shape: "rect" | "circle" | "pill";
	};
	type BurstPiece = {
		id: number;
		x: number;
		y: number;
		delay: number;
		duration: number;
		dx: number;
		dy: number;
		rotation: number;
		spin: number;
		width: number;
		height: number;
		color: string;
	};
	type Props = { burstOrigin?: HTMLElement; burstReady?: boolean; fadeOut?: boolean };

	let { burstOrigin, burstReady = true, fadeOut = false }: Props = $props();

	const colors = ["#f4a261", "#ffd166", "#fff1c1", "#f7f5f0", "#e76f51", "#2a9d8f"];
	const colorPacks = [
		["#f4a261", "#ffd166"],
		["#f4a261", "#f7f5f0"],
		["#2a9d8f", "#fff1c1"],
		["#e76f51", "#ffd166"],
		["#8b5cf6", "#f4a261"],
	] as const;
	let pieces = $state<ConfettiPiece[]>([]);
	let burstPieces = $state<BurstPiece[]>([]);

	onMount(() => {
		if (!burstOrigin) return;

		pieces = Array.from({ length: 300 }, (_, id) => {
			const delay = Math.random() * 1.8;
			const shapeRoll = Math.random();

			return {
				id,
				x: Math.random() * 104 - 2,
				delay,
				duration: 2.2 + Math.random() * 1,
				rotation: Math.random() * 360,
				spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 1080),
				width: 4 + Math.random() * 7,
				height: 8 + Math.random() * 10,
				color: colors[Math.floor(Math.random() * colors.length)],
				shape: shapeRoll < 0.18 ? "circle" : shapeRoll < 0.36 ? "pill" : "rect",
			};
		});
	});

	$effect(() => {
		if (!burstReady || !burstOrigin) {
			burstPieces = [];
			return;
		}

		const explosionPoints = [
			[0.16, 0.24],
			[0.8, 0.2],
			[0.5, 0.43],
			[0.2, 0.72],
			[0.82, 0.7],
			[0.51, 0.91],
		] as const;
		const piecesPerExplosion = 32;
		burstPieces = explosionPoints.flatMap(([xRatio, yRatio], explosionIndex) => {
			const colorPack = colorPacks[explosionIndex % colorPacks.length];
			const x = window.innerWidth * xRatio;
			const y = window.innerHeight * yRatio;
			const explosionDelay = explosionIndex * 0.22 + Math.random() * 0.08;

			return Array.from({ length: piecesPerExplosion }, (_, pieceIndex) => {
				const angle = Math.random() * Math.PI * 2;
				const distance = 110 + Math.random() * Math.min(window.innerWidth, window.innerHeight) * 0.3;
				const id = explosionIndex * piecesPerExplosion + pieceIndex;

				return {
					id,
					x,
					y,
					delay: explosionDelay,
					duration: 1.5 + Math.random() * 1.1,
					dx: Math.cos(angle) * distance,
					dy: Math.sin(angle) * distance,
					rotation: Math.random() * 360,
					spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 1080),
					width: 4 + Math.random() * 7,
					height: 8 + Math.random() * 10,
					color: colorPack[Math.floor(Math.random() * colorPack.length)],
				};
			});
		});
	});
</script>

<div class="confetti-layer" class:is-fading={fadeOut} aria-hidden="true">
	{#each pieces as piece (piece.id)}
		<span
			class="confetti-piece {piece.shape}"
			style={`--x:${piece.x}vw;--delay:${piece.delay}s;--duration:${piece.duration}s;--rotation:${piece.rotation}deg;--spin:${piece.spin}deg;--piece-width:${piece.width}px;--piece-height:${piece.height}px;--piece-color:${piece.color}`}
		></span>
	{/each}
</div>
<div class="burst-layer" class:is-fading={fadeOut} aria-hidden="true">
	{#each burstPieces as piece (piece.id)}
		<span
			class="burst-piece"
			style={`--x:${piece.x}px;--y:${piece.y}px;--delay:${piece.delay}s;--duration:${piece.duration}s;--dx:${piece.dx}px;--dy:${piece.dy}px;--rotation:${piece.rotation}deg;--spin:${piece.spin}deg;--piece-width:${piece.width}px;--piece-height:${piece.height}px;--piece-color:${piece.color}`}
		></span>
	{/each}
</div>

<style>
	.confetti-layer {
		position: fixed;
		z-index: 100;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		transition: opacity 700ms ease-out;
	}
	.confetti-layer.is-fading,
	.burst-layer.is-fading {
		opacity: 0;
	}
	.confetti-piece {
		position: absolute;
		top: -1.5rem;
		left: var(--x);
		width: var(--piece-width);
		height: var(--piece-height);
		background: var(--piece-color);
		opacity: 0;
		animation: confetti-fall var(--duration) linear var(--delay) infinite both;
	}
	.circle {
		border-radius: 50%;
	}
	.pill {
		border-radius: 999px;
	}
	.burst-layer {
		position: fixed;
		z-index: 1002;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		transition: opacity 700ms ease-out;
	}
	.burst-piece {
		position: absolute;
		top: var(--y);
		left: var(--x);
		width: var(--piece-width);
		height: var(--piece-height);
		background: var(--piece-color);
		opacity: 0;
		animation: confetti-burst var(--duration) cubic-bezier(0.12, 0.72, 0.22, 1) var(--delay) both;
	}
	.burst-piece:nth-child(3n) {
		border-radius: 50%;
	}
	.burst-piece:nth-child(3n + 1) {
		border-radius: 999px;
	}
	@keyframes confetti-fall {
		0% {
			opacity: 0;
			transform: translate3d(0, -5vh, 0) rotate(var(--rotation));
		}
		7% {
			opacity: 1;
		}
		50% {
			opacity: 0.8;
		}
		100% {
			opacity: 0;
			transform: translate3d(0, 110vh, 0) rotate(var(--spin));
		}
	}
	@keyframes confetti-burst {
		0% {
			opacity: 0;
			transform: translate3d(0, 0, 0) rotate(var(--rotation));
		}
		8% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate3d(var(--dx), var(--dy), 0) rotate(var(--spin));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.confetti-piece {
			animation: none;
		}
		.confetti-layer,
		.burst-layer {
			transition: none;
		}
	}
</style>
