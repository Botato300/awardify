<script lang="ts">
	import { enhance, type SubmitFunction } from "$app/forms";

	import PencilSimpleIcon from "phosphor-svelte/lib/PencilSimpleIcon";
	import NomineeVideoField from "./NomineeVideoField.svelte";

	import type { Nominee, Video } from "#/models/award.ts";

	import { MAX_IMAGE_SIZE, MAX_VIDEO_SIZE } from "#/services/video-upload-limits.ts";

	let {
		category,
		nominee,
		videos,
		disabled,
		disabledTitle,
		onEdited,
	}: {
		category: { id: string; name: string };
		nominee: Nominee;
		videos: Video[];
		disabled: boolean;
		disabledTitle?: string;
		onEdited: (nominee: { id: string; name: string }, video: File | null) => void;
	} = $props();

	let dialog: HTMLDialogElement;
	let nomineeName = $state("");
	let selectedVideo = $state<File | null>(null);
	let message = $state("");

	function openDialog(): void {
		nomineeName = nominee.name;
		selectedVideo = null;
		message = "";
		dialog.showModal();
	}

	function resetForm(): void {
		selectedVideo = null;
		message = "";
	}

	const enhanceNomineeUpdate: SubmitFunction = ({ cancel }) => {
		if (selectedVideo && selectedVideo.size > (selectedVideo.type.startsWith("image/") ? MAX_IMAGE_SIZE : MAX_VIDEO_SIZE)) {
			message = selectedVideo.type.startsWith("image/") ? "La imagen supera el límite de 5 MB." : "El video supera el límite de 300 MB.";
			cancel();
			return;
		}

		message = "";

		return async ({ result, update }) => {
			if (result.type === "success") {
				const data = result.data as { nominee: { id: string; name: string } };
				onEdited(data.nominee, selectedVideo);
				dialog.close();
			} else if (result.type === "failure") {
				const data = result.data as { nomineeEditMessage?: string };
				message = data.nomineeEditMessage ?? "No se pudo actualizar el nominado.";
			}

			await update({ refreshAll: false });
		};
	};
</script>

<button class="btn btn-ghost btn-sm shrink-0" type="button" {disabled} title={disabledTitle} aria-label={`Editar nominado ${nominee.name}`} onclick={openDialog}>
	<PencilSimpleIcon size="1rem" />
</button>

<dialog bind:this={dialog} class="modal" aria-labelledby={`edit-nominee-title-${nominee.id}`} onclose={resetForm}>
	<div class="modal-box">
		<h2 id={`edit-nominee-title-${nominee.id}`} class="text-lg font-bold">Editar nominado</h2>
		<p class="mt-1 truncate text-sm">Pertenece a la categoría <b>{category.name}</b></p>

		{#if message}
			<p class="alert alert-error mt-4" role="alert">{message}</p>
		{/if}

		<form method="POST" action="?/editNominee" use:enhance={enhanceNomineeUpdate} class="mt-4 flex flex-col gap-4">
			<input type="hidden" name="nomineeId" value={nominee.id} />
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
			<NomineeVideoField
				bind:selectedVideo
				{videos}
				showCurrentVideos
				buttonLabel="Cambiar medio"
				selectedLabel="Vista previa del nuevo medio"
			/>
			<div class="modal-action flex-wrap">
				<button class="btn" type="button" onclick={() => dialog.close()}>Cancelar</button>
				<button class="btn btn-primary" type="submit" disabled={!nomineeName.trim() || Boolean(selectedVideo && selectedVideo.size > (selectedVideo.type.startsWith("image/") ? MAX_IMAGE_SIZE : MAX_VIDEO_SIZE))}>
					Guardar cambios
				</button>
			</div>
		</form>
	</div>
	<form method="dialog" class="modal-backdrop">
		<button aria-label="Cerrar diálogo">Cerrar</button>
	</form>
</dialog>
