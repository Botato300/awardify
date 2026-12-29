<script lang="ts">
	import UploadSimpleIcon from "phosphor-svelte/lib/UploadSimpleIcon";
	import type { NomineeMedia } from "#/models/award.ts";
	import { MAX_IMAGE_SIZE, MAX_VIDEO_SIZE } from "#/services/upload-limits.ts";

	let {
		selectedFile = $bindable<File | null>(null),
		media = [],
		buttonLabel = "Seleccionar archivo",
		selectedLabel = "Archivo seleccionado",
		currentMediaLabel = "Archivo asignado",
		emptyLabel = "Este nominado todavía no tiene un archivo asignado.",
		showCurrentMedia = false,
	}: {
		selectedFile?: File | null;
		media?: NomineeMedia[];
		buttonLabel?: string;
		selectedLabel?: string;
		currentMediaLabel?: string;
		emptyLabel?: string;
		showCurrentMedia?: boolean;
	} = $props();

	let fileInput: HTMLInputElement;
	let previewUrl = $state<string | null>(null);
	let selectionError = $state("");
	const allowedMimeTypes = ["video/mp4", "video/webm", "image/png", "image/jpeg", "image/webp", "image/avif"];
	let sizeError = $derived(
		selectedFile && selectedFile.size > (selectedFile.type.startsWith("image/") ? MAX_IMAGE_SIZE : MAX_VIDEO_SIZE)
			? selectedFile.type.startsWith("image/")
				? "La imagen supera el límite de 8 MB. Selecciona una imagen más pequeña."
				: "El video supera el límite de 300 MB. Selecciona un video más pequeño."
			: "",
	);

	$effect(() => {
		const file = selectedFile;
		const objectUrl = file ? URL.createObjectURL(file) : null;
		previewUrl = objectUrl;
		if (!file && fileInput) fileInput.value = "";

		return () => {
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	});

	function selectFile(event: Event): void {
		const file = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
		selectionError = "";

		if (file && !allowedMimeTypes.includes(file.type)) {
			selectedFile = null;
			selectionError = "Formato no permitido. Selecciona una imagen PNG, JPG, WEBP o AVIF, o un video MP4 o WEBM.";
			return;
		}

		selectedFile = file;
	}
</script>

<input
	bind:this={fileInput}
	class="hidden"
	type="file"
	accept="video/mp4,video/webm,image/png,image/jpeg,image/webp,image/avif,.mp4,.webm,.png,.jpg,.jpeg,.webp,.avif"
	onchange={selectFile}
/>
<div class="flex flex-col gap-2">
	{#if selectedFile}
		<p class="text-sm text-gray-500">{selectedLabel}</p>
		{#if previewUrl}
			{#if selectedFile.type.startsWith("image/")}<img
					class="max-h-80 w-full rounded-box bg-black object-contain"
					src={previewUrl}
					alt="Vista previa de la imagen seleccionada"
				/>{:else}<video
					class="aspect-video w-full rounded-box bg-black"
					src={previewUrl}
					controls
					controlslist="nodownload noplaybackrate"
					disablepictureinpicture
					preload="metadata"
					aria-label="Vista previa del video seleccionado"
				></video>{/if}
		{/if}
	{:else if showCurrentMedia && media.length > 0}
		<p class="text-sm text-gray-500">{currentMediaLabel}</p>
		{#each media as video (video.id)}
			{#if video.mime_type.startsWith("image/")}<img
					class="max-h-80 w-full rounded-box bg-black object-contain"
					src={`/media/${video.id}`}
					alt="Imagen asignada al nominado"
				/>{:else}<video
					class="aspect-video w-full rounded-box bg-black"
					controls
					controlslist="nodownload noplaybackrate"
					disablepictureinpicture
					preload="metadata"
					aria-label="Archivo de video asignado al nominado"
				>
					<source src={`/media/${video.id}`} type={video.mime_type} />
				</video>{/if}
		{/each}
	{:else if showCurrentMedia}
		<p class="text-sm text-gray-500">{emptyLabel}</p>
	{/if}
	{#if selectionError}<p class="text-error text-sm" role="alert">{selectionError}</p>{/if}
	{#if sizeError}<p class="text-error text-sm" role="alert">{sizeError}</p>{/if}

	<button class="btn btn-outline self-center items-center" type="button" onclick={() => fileInput.click()}>
		<UploadSimpleIcon size="1.2rem" />
		{buttonLabel}
	</button>
</div>
