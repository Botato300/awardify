<script lang="ts">
	import { onMount } from "svelte";
	import { refreshAll } from "$app/navigation";

	import type { NomineeMedia } from "#/models/award.ts";

	import { MAX_IMAGE_SIZE, MAX_VIDEO_SIZE } from "#/services/upload-limits.ts";

	class UploadRequestError extends Error {}

	let {
		nomineeId,
		media,
		initialFile = null,
		onUploadingChange,
		onInitialUploadFinished,
	}: {
		nomineeId: string;
		media: NomineeMedia[];
		initialFile?: File | null;
		onUploadingChange?: (nomineeId: string, isUploading: boolean) => void;
		onInitialUploadFinished?: (nomineeId: string) => void;
	} = $props();

	let isUploading = $state(false);
	let isBusy = $derived(isUploading || Boolean(initialFile));
	let progress = $state(0);
	let message = $state("");
	let previewUrl = $state<string | null>(null);

	let lastInitialFile: File | null = null;

	$effect(() => {
		const file = initialFile;
		if (!file || file === lastInitialFile) return;

		lastInitialFile = file;
		setPreview(file);
		void uploadFile(file, true);
	});

	onMount(() => clearPreview);

	async function readError(response: Response): Promise<string> {
		const result = (await response.json().catch(() => null)) as { message?: string } | null;
		return result?.message ?? "No se pudo completar la operación.";
	}

	function setPreview(file: File): void {
		clearPreview();
		previewUrl = URL.createObjectURL(file);
	}

	function clearPreview(): void {
		if (previewUrl) URL.revokeObjectURL(previewUrl);

		previewUrl = null;
	}

	async function uploadFile(file: File, initialUpload = false): Promise<void> {
		const isImage = file.type.startsWith("image/");
		const maxSize = isImage ? MAX_IMAGE_SIZE : MAX_VIDEO_SIZE;
		if (file.size > maxSize) {
			message = isImage ? "El tamaño máximo permitido por imagen es 8 MB." : "El tamaño máximo permitido por video es 300 MB.";
			clearPreview();
			isUploading = false;
			onUploadingChange?.(nomineeId, false);

			if (initialUpload) {
				await refreshAll().catch(() => undefined);
				onInitialUploadFinished?.(nomineeId);
			}

			return;
		}

		isUploading = true;
		onUploadingChange?.(nomineeId, true);
		progress = 0;
		message = "Preparando la subida...";
		let uploadId: string | null = null;
		let completed = false;
		let pageRefreshed = false;

		try {
			const createResponse = await fetch("/api/uploads", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					nomineeId,
					fileSize: file.size,
				}),
			});
			if (!createResponse.ok) throw new UploadRequestError(await readError(createResponse));

			const upload = (await createResponse.json()) as { id: string; chunkSize: number; chunkCount: number };
			uploadId = upload.id;
			message = isImage ? "Subiendo imagen..." : "Subiendo video...";

			for (let index = 0; index < upload.chunkCount; index++) {
				const start = index * upload.chunkSize;
				const chunk = file.slice(start, Math.min(start + upload.chunkSize, file.size));
				const response = await fetch(`/api/uploads/${upload.id}/${index}`, {
					method: "PUT",
					headers: { "Content-Type": "application/octet-stream" },
					body: chunk,
				});
				if (!response.ok) throw new UploadRequestError(await readError(response));

				progress = Math.round(((index + 1) / upload.chunkCount) * 100);
			}

			message = isImage ? "Verificando imagen..." : "Verificando video...";
			const completeResponse = await fetch(`/api/uploads/${upload.id}/complete`, {
				method: "POST",
			});

			if (!completeResponse.ok) throw new UploadRequestError(await readError(completeResponse));

			completed = true;
			message = "";
			await refreshAll();
			pageRefreshed = true;
		} catch (error) {
			message = completed
				? "El archivo se subió, pero no se pudo actualizar la página. Recárgala para ver los cambios."
				: error instanceof UploadRequestError
					? error.message
					: "No se pudo subir el video. Comprueba tu conexión e inténtalo de nuevo.";
		} finally {
			if (uploadId && !completed) await fetch(`/api/uploads/${uploadId}`, { method: "DELETE" }).catch(() => undefined);

			if (initialUpload) {
				if (!pageRefreshed) {
					await refreshAll().catch(() => undefined);
					pageRefreshed = true;
				}
				onInitialUploadFinished?.(nomineeId);
			}

			isUploading = false;
			onUploadingChange?.(nomineeId, false);
		}
	}
</script>

<div class="media-uploader flex min-w-0 w-full flex-col">
	{#if previewUrl && initialFile}
		{#if initialFile?.type.startsWith("image/")}
			<img width="300" height="168" class="media-preview rounded-box object-contain" src={previewUrl} alt="Vista previa de la imagen seleccionada" />
		{:else}<video
				width="300"
				height="168"
				class="media-preview rounded-box bg-black"
				controls
				controlslist="nodownload noplaybackrate"
				disablepictureinpicture
				preload="metadata"
				aria-label="Vista previa del video seleccionado"
			>
				<source src={previewUrl} />
			</video>{/if}
	{:else if media.length > 0}
		{#each media as video (video.id)}
			{#if video.mime_type.startsWith("image/")}
				<img width="300" height="168" class="media-preview rounded-box object-contain" src={`/media/${video.id}`} alt="Imagen del nominado" />
			{:else}<video
					width="300"
					height="168"
					class="media-preview rounded-box bg-black"
					controls
					controlslist="nodownload noplaybackrate"
					disablepictureinpicture
					preload="metadata"
					aria-label="Archivo de video del nominado"
				>
					<source src={`/media/${video.id}`} type={video.mime_type} />
				</video>{/if}
		{/each}
	{:else if !isBusy}
		<p class="text-sm text-gray-500 text-center">Todavía no tiene un archivo asignado.</p>
	{/if}

	{#if isBusy}
		<div class="flex items-center gap-3">
			<progress class="progress progress-primary w-full" value={progress} max="100"></progress>
			<span class="text-sm">{progress}%</span>
		</div>
	{/if}

	{#if message}
		<p class="text-sm" aria-live="polite">{message}</p>
	{/if}
</div>

<style>
	.media-uploader {
		flex: 1;
		min-height: 0;
		gap: 0.25rem;
		overflow: hidden;
	}
	.media-preview {
		display: block;
		width: 100%;
		max-width: 100%;
		aspect-ratio: 16 / 9;
		height: auto;
		object-fit: contain;
		background: #000;
	}
</style>
