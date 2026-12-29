<script lang="ts">
	import { page } from "$app/state";
	import PublicAwardNotFound from "#/components/PublicAwardNotFound.svelte";
</script>

{#if page.status === 404}
	<PublicAwardNotFound />
{:else}
	<section class="flex min-h-[70vh] items-center justify-center p-6">
		<div class="alert alert-error max-w-lg" role="alert">
			<p>No se pudo cargar la página. Intenta de nuevo.</p>
		</div>
	</section>
{/if}
