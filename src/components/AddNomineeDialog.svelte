<script lang="ts">
	import { enhance, type SubmitFunction } from "$app/forms";

	import PlusIcon from "phosphor-svelte/lib/PlusIcon";
	import NomineeVideoField from "./NomineeVideoField.svelte";

	import type { Nominee } from "#/models/award.ts";

	import { MAX_IMAGE_SIZE, MAX_VIDEO_SIZE } from "#/services/video-upload-limits.ts";

	let {
		category,
		onCreated,
	}: {
		category: { id: string; name: string };
		onCreated: (nominee: Nominee, video: File) => void;
	} = $props();

	let dialog: HTMLDialogElement;
	let nomineeName = $state("");
	let selectedVideo = $state<File | null>(null);
	let message = $state("");

	function openDialog(): void {
		resetForm();
		dialog.showModal();
	}

	function resetForm(): void {
		nomineeName = "";
		selectedVideo = null;
		message = "";
	}

	const enhanceNomineeCreation: SubmitFunction = ({ formData, cancel }) => {
		const video = selectedVideo;
		if (!video) {
			message = "Selecciona un video o una imagen para continuar.";
			cancel();
			return;
		}

		if (video.size > (video.type.startsWith("image/") ? MAX_IMAGE_SIZE : MAX_VIDEO_SIZE)) {
			message = video.type.startsWith("image/") ? "La imagen supera el límite de 5 MB." : "El video supera el límite de 300 MB.";
			cancel();
			return;
		}

		formData.delete("video");
		message = "";

		return async ({ result, update }) => {
			if (result.type === "success") {
				const data = result.data as { nominee: Nominee };
				onCreated(data.nominee, video);
				dialog.close();
			} else if (result.type === "failure") {
				const data = result.data as { message?: string };
				message = data.message ?? "No se pudo crear el nominado.";
			}

			await update();
		};
	};
</script>

<button class="btn btn-secondary btn-sm shrink-0 items-center" type="button" onclick={openDialog}>
	<PlusIcon size="1rem" />
	Agregar nominado
</button>

<dialog bind:this={dialog} class="modal" aria-labelledby={`add-nominee-title-${category.id}`} onclose={resetForm}>
	<div class="modal-box">
		<h2 id={`add-nominee-title-${category.id}`} class="text-lg font-bold">Agregar nominado</h2>
		<p class="mt-1 truncate text-sm">Se agregará a la categoría <b>{category.name}</b></p>

		{#if message}
			<p class="alert alert-error mt-4" role="alert">{message}</p>
		{/if}

		<form method="POST" action="?/createNominee" enctype="multipart/form-data" use:enhance={enhanceNomineeCreation} class="mt-4 flex flex-col gap-4">
			<input type="hidden" name="categoryId" value={category.id} />
			<input type="hidden" name="videoSelected" value={selectedVideo ? "true" : "false"} />
			<label class="form-control w-full">
				<span class="block mb-1">Nombre del nominado</span>
				<input
					class="input input-bordered w-full"
					type="text"
					name="name"
					placeholder="Escribe el nombre del nominado"
					bind:value={nomineeName}
					required
					maxlength="100"
				/>
			</label>
			<NomineeVideoField bind:selectedVideo />
			<div class="modal-action flex-wrap">
				<button class="btn" type="button" onclick={() => dialog.close()}>Cancelar</button>
				<button class="btn btn-primary" type="submit" disabled={!nomineeName.trim() || !selectedVideo || selectedVideo.size > (selectedVideo.type.startsWith("image/") ? MAX_IMAGE_SIZE : MAX_VIDEO_SIZE)}>
					Crear nominado
				</button>
			</div>
		</form>
	</div>
	<form method="dialog" class="modal-backdrop">
		<button aria-label="Cerrar diálogo">Cerrar</button>
	</form>
</dialog>
