<script lang="ts">
	import UploadSimpleIcon from "phosphor-svelte/lib/UploadSimpleIcon";
	import type { Video } from "#/models/award.ts";
	import { MAX_VIDEO_SIZE } from "#/services/video-upload-limits.ts";

	let {
		selectedVideo = $bindable<File | null>(null),
		videos = [],
		buttonLabel = "Seleccionar video",
		selectedLabel = "Video seleccionado",
		currentVideoLabel = "Video actual",
		emptyLabel = "Este nominado todavía no tiene un video.",
		showCurrentVideos = false,
	}: {
		selectedVideo?: File | null;
		videos?: Video[];
		buttonLabel?: string;
		selectedLabel?: string;
		currentVideoLabel?: string;
		emptyLabel?: string;
		showCurrentVideos?: boolean;
	} = $props();

	let videoInput: HTMLInputElement;
	let previewUrl = $state<string | null>(null);

	$effect(() => {
		const file = selectedVideo;
		const objectUrl = file ? URL.createObjectURL(file) : null;
		previewUrl = objectUrl;
		if (!file && videoInput) videoInput.value = "";

		return () => {
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	});

	function selectVideo(event: Event): void {
		selectedVideo = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
	}
</script>

<input bind:this={videoInput} class="hidden" type="file" accept="video/mp4,video/webm,.mp4,.webm" onchange={selectVideo} />
<div class="flex flex-col gap-2">
	{#if selectedVideo}
		<p class="text-sm text-gray-500">{selectedLabel}</p>
		{#if previewUrl}
			<video class="aspect-video w-full rounded-box bg-black" controls controlslist="nodownload noplaybackrate" disablepictureinpicture preload="metadata" aria-label="Vista previa del video seleccionado">
				<source src={previewUrl} />
			</video>
		{/if}
	{:else if showCurrentVideos && videos.length > 0}
		<p class="text-sm text-gray-500">{currentVideoLabel}</p>
		{#each videos as video (video.id)}
			<video class="aspect-video w-full rounded-box bg-black" controls controlslist="nodownload noplaybackrate" disablepictureinpicture preload="metadata" aria-label="Video actual del nominado">
				<source src={`/media/${video.id}`} type={video.mime_type} />
			</video>
		{/each}
	{:else if showCurrentVideos}
		<p class="text-sm text-gray-500">{emptyLabel}</p>
	{/if}

	<button class="btn btn-outline self-center items-center" type="button" onclick={() => videoInput.click()}>
		<UploadSimpleIcon size="1.2rem" />
		{buttonLabel}
	</button>
	<p class="text-center text-sm text-gray-500">Solo se permiten videos en formato .mp4 o .webm de hasta 300 MB</p>
</div>
