<script lang="ts">
	import { enhance, type SubmitFunction } from "$app/forms";

	import DotsThreeVerticalIcon from "phosphor-svelte/lib/DotsThreeVerticalIcon";
	import GearSixIcon from "phosphor-svelte/lib/GearSixIcon";
	import PencilSimpleIcon from "phosphor-svelte/lib/PencilSimpleIcon";
	import TrashIcon from "phosphor-svelte/lib/TrashIcon";
	import PlusIcon from "phosphor-svelte/lib/PlusIcon";

	import type { PageProps } from "./$types";
	import Dropdown from "#/components/Dropdown.svelte";

	let { data, form }: PageProps = $props();
	let deleteDialog: HTMLDialogElement;
	let editDialog: HTMLDialogElement;
	let awardToDelete = $state<{ id: string; name: string } | null>(null);
	let awardToEdit = $state<{ id: string; name: string } | null>(null);
	let awardName = $state("");
	let awardEditMessage = $state("");
	let awardNameOverrides = $state<Record<string, string>>({});

	function updateAwardName(award: { id: string; name: string }): void {
		awardNameOverrides = { ...awardNameOverrides, [award.id]: award.name };
	}

	function confirmDeleteAward(award: { id: string; name: string }): void {
		awardToDelete = award;
		deleteDialog.showModal();
	}

	function startEditingAward(award: { id: string; name: string }, closeMenu: () => void): void {
		closeMenu();
		awardToEdit = award;
		awardName = award.name;
		awardEditMessage = "";
		editDialog.showModal();
	}

	const enhanceAwardUpdate: SubmitFunction = () => {
		awardEditMessage = "";

		return async ({ result, update }) => {
			if (result.type === "success" && result.data?.award) {
				const resultData = result.data as { award: { id: string; name: string } };
				updateAwardName(resultData.award);
				editDialog.close();
			} else if (result.type === "failure") {
				const resultData = result.data as { awardEditMessage?: string } | undefined;
				awardEditMessage = resultData?.awardEditMessage ?? "No se pudo actualizar el award. Intenta de nuevo.";
			}

			await update({ refreshAll: false });
		};
	};

	const enhanceAwardDeletion: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === "success") {
				deleteDialog.close();
				awardToDelete = null;
			}

			await update();
		};
	};
</script>

<svelte:head>
	<title>Mis awards | Awardify</title>
</svelte:head>

<section class="mx-auto min-w-0 w-full max-w-5xl flex-1 p-6 md:p-10">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div class="min-w-0">
			<h1 class="text-3xl font-bold">Mis awards</h1>
			<p class="mt-2 max-w-full truncate">Sesión iniciada como {data.user.email}</p>
		</div>

		<form method="POST" action="?/logout" use:enhance>
			<button class="btn btn-outline" type="submit">Cerrar sesión</button>
		</form>
	</div>

	<div class="mt-8 flex flex-col gap-6">
		<form method="POST" action="?/createAward" use:enhance class="card border border-base-300 bg-base-100 shadow-sm">
			<div class="card-body gap-4">
				<h2 class="card-title">Crear un award</h2>

				{#if form?.message}
					<p class="alert alert-error" role="alert">{form.message}</p>
				{/if}

				<div class="flex flex-col gap-3 sm:flex-row">
					<input class="input input-bordered w-full" type="text" name="name" placeholder="Nombre del award" required maxlength="100" value={form?.name ?? ""} />
					<button class="btn btn-primary sm:w-auto" type="submit">
						<PlusIcon size="1rem" />
						Crear
					</button>
				</div>
			</div>
		</form>

		{#if data.awards.length === 0}
			<div class="card border border-base-300 bg-base-100 shadow-sm">
				<div class="card-body items-center py-14 text-center">
					<h2 class="card-title">Todavía no tienes awards</h2>
					<p>Cuando crees uno, aparecerá aquí.</p>
				</div>
			</div>
		{:else}
			<div class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
				{#each data.awards as award (award.id)}
					{@const visibleAward = { ...award, name: awardNameOverrides[award.id] ?? award.name }}
					<article class="card min-w-0 w-full border border-base-300 bg-base-100 shadow-sm">
						<div class="card-body min-w-0 gap-4">
							<div class="flex items-start justify-between gap-3">
								<div class="min-w-0 flex-1">
										<h2 class="card-title min-w-0 max-w-full"><span class="block min-w-0 max-w-full truncate" title={visibleAward.name}>{visibleAward.name}</span></h2>
									<span
										class="badge badge-soft mt-2 {award.status === 'draft'
											? 'badge-info'
											: award.status === 'open'
												? 'badge-success'
												: 'badge-error'}"
									>
										{award.status === "draft" ? "No publicado" : award.status === "open" ? "Votación abierta" : "Votación cerrada"}
									</span>
								</div>

								<Dropdown label={`Opciones del award ${visibleAward.name}`}>
									{#snippet trigger()}
										<DotsThreeVerticalIcon size="1.3rem" weight="bold" />
									{/snippet}
									{#snippet menu(close)}
										<li>
											<button class="p-2" type="button" onclick={() => startEditingAward(visibleAward, close)}>
												<PencilSimpleIcon size="1rem" />
												Cambiar nombre
											</button>
										</li>
										<li>
											<button
												class="text-error p-2"
												type="button"
												onclick={() => {
													close();
													confirmDeleteAward(visibleAward);
												}}
											>
												<TrashIcon size="1rem" />
												Eliminar
											</button>
										</li>
									{/snippet}
								</Dropdown>
							</div>
							<a class="btn btn-primary btn-md w-full mt-5" href={`/awards/${award.id}`}>
								<GearSixIcon size="1rem" aria-hidden="true" />
								Administrar award
							</a>
						</div>
					</article>
				{/each}
			</div>
		{/if}
	</div>
</section>

<dialog bind:this={editDialog} class="modal" aria-labelledby="edit-award-title" onclose={() => (awardToEdit = null)}>
	<div class="modal-box">
		<h2 id="edit-award-title" class="text-lg font-bold">Cambiar nombre del award</h2>

		{#if awardEditMessage}
			<p class="alert alert-error mt-4" role="alert">{awardEditMessage}</p>
		{/if}

		<form method="POST" action="?/editAward" use:enhance={enhanceAwardUpdate} class="mt-4 flex flex-col gap-4">
			<input type="hidden" name="awardId" value={awardToEdit?.id ?? ""} />
			<label class="form-control w-full">
				<span class="mb-1 block">Nombre del award</span>
				<input class="input input-bordered w-full" type="text" name="name" bind:value={awardName} required maxlength="100" />
			</label>
			<div class="modal-action flex-wrap">
				<button class="btn" type="button" onclick={() => editDialog.close()}>Cancelar</button>
				<button class="btn btn-primary" type="submit" disabled={!awardName.trim()}>Guardar cambios</button>
			</div>
		</form>
	</div>
	<form method="dialog" class="modal-backdrop">
		<button aria-label="Cerrar diálogo">Cerrar</button>
	</form>
</dialog>

<dialog bind:this={deleteDialog} class="modal" aria-labelledby="delete-award-title">
	<div class="modal-box">
		<h2 id="delete-award-title" class="text-lg font-bold">Eliminar award</h2>

		<p class="pt-4">Award a eliminar: <span class="truncate font-semibold">{awardToDelete?.name}</span></p>

		<p>También se eliminarán sus categorías, nominados y archivos.</p>
		{#if form?.deleteMessage}
			<p class="alert alert-error" role="alert">{form.deleteMessage}</p>
		{/if}

		<div class="modal-action flex-wrap">
			<form method="dialog">
				<button class="btn" type="submit">Cancelar</button>
			</form>
			<form method="POST" action="?/deleteAward" use:enhance={enhanceAwardDeletion}>
				<input type="hidden" name="awardId" value={awardToDelete?.id ?? ""} />
				<button class="btn btn-error" type="submit" disabled={!awardToDelete}>Eliminar award</button>
			</form>
		</div>
	</div>
	<form method="dialog" class="modal-backdrop">
		<button aria-label="Cerrar diálogo">Cerrar</button>
	</form>
</dialog>
