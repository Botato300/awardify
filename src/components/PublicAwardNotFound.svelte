<script lang="ts">
	import FallingParticles from "#/components/FallingParticles.svelte";
</script>

<svelte:head>
	<meta name="theme-color" content="#071011" />
	<title>Award no encontrado | Awardify</title>
</svelte:head>

<main class="public-error-page">
	<FallingParticles count={60} />
	<section class="error-content" aria-labelledby="public-error-title">
		<h1 id="public-error-title">No encontramos este award</h1>
		<p>El enlace puede ser incorrecto o el award ya no está disponible.</p>
	</section>
</main>

<style>
	.public-error-page {
		position: relative;
		isolation: isolate;
		display: grid;
		min-height: 100dvh;
		place-items: center;
		overflow: hidden;
		padding: 2rem;
		background: #071011;
		color: #f3f4f6;
		font-family: "Poppins", sans-serif;
	}
	.error-content {
		position: relative;
		z-index: 1;
		width: min(100%, 42rem);
		text-align: center;
	}
	h1 {
		margin: 0;
		font-size: clamp(2rem, 7vw, 4rem);
		font-weight: 800;
		line-height: 1.08;
		font-family: "Lora", sans-serif;
	}
	.error-content > p:last-child {
		margin: 1rem 0 0;
		color: #a7b2b2;
		font-size: clamp(1rem, 2.5vw, 1.2rem);
	}
</style>
