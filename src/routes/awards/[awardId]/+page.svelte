<script lang="ts">
	import { enhance, type SubmitFunction } from "$app/forms";
	import { tick } from "svelte";

	import ArrowLeftIcon from "phosphor-svelte/lib/ArrowLeftIcon";
	import PencilSimpleIcon from "phosphor-svelte/lib/PencilSimpleIcon";
	import DotsThreeVerticalIcon from "phosphor-svelte/lib/DotsThreeVerticalIcon";
	import CopyIcon from "phosphor-svelte/lib/CopyIcon";
	import TrashIcon from "phosphor-svelte/lib/TrashIcon";

	import type { PageProps } from "./$types";
	import type { Nominee, NomineeMedia } from "#/models/award.ts";

	import Dropdown from "#/components/Dropdown.svelte";
	import EditNomineeDialog from "#/components/EditNomineeDialog.svelte";
	import AddNomineeDialog from "#/components/AddNomineeDialog.svelte";
	import MediaUploader from "#/components/MediaUploader.svelte";
	import ToastNotification from "#/components/ToastNotification.svelte";

	type ManagedNominee = Nominee & { media: NomineeMedia[] };
	type PendingNominee = { categoryId: string; nominee: Nominee; file: File };
	type PendingMediaReplacement = { nomineeId: string; file: File };
	type DisplayNominee = ManagedNominee & { initialFile: File | null };
	type CategoryWithNominees = { id: string; nominees: ManagedNominee[] };

	let { data, form }: PageProps = $props();
	let deleteDialog: HTMLDialogElement;
	let deleteCategoryDialog: HTMLDialogElement;
	let publishDialog: HTMLDialogElement;
	let closeVotingDialog: HTMLDialogElement;
	let reopenVotingDialog: HTMLDialogElement;
	let toastNotification: ToastNotification;
	let categoryNameInput = $state<HTMLInputElement | undefined>(undefined);
	let publishErrorSummary = $state<HTMLElement | undefined>(undefined);
	let publishAttempted = $state(false);
	let highlightedCategoryId = $state<string | null>(null);
	let highlightTimeout: ReturnType<typeof setTimeout>;
	let nomineeToDelete = $state<{ id: string; name: string } | null>(null);
	let categoryToDelete = $state<{ id: string; name: string } | null>(null);
	let categoryToEdit = $state<string | null>(null);
	let categoryEditName = $state("");
	let categoryEditMessage = $state("");
	let reopenMessage = $state("");
	let reopenValidationAttempted = $state(false);
	let categoryNameOverrides = $state<Record<string, string>>({});
	let pendingNominees = $state<PendingNominee[]>([]);
	let pendingMediaReplacements = $state<PendingMediaReplacement[]>([]);
	let nomineeNameOverrides = $state<Record<string, string>>({});
	let uploadingNomineeIds = $state<string[]>([]);
	let isDraft = $derived(data.award.status === "draft");
	let canEditContents = $derived(data.award.status !== "open");
	let incompleteCategories = $derived(data.award.categories.filter((category) => category.nominees.length < 2));

	async function startPublishing(): Promise<void> {
		publishAttempted = true;
		if (data.award.categories.length === 0 || incompleteCategories.length > 0 || uploadingNomineeIds.length > 0) {
			await tick();
			publishErrorSummary?.focus();
			return;
		}

		publishDialog.showModal();
	}

	async function highlightCategory(categoryId: string): Promise<void> {
		clearTimeout(highlightTimeout);
		highlightedCategoryId = null;
		await tick();
		highlightedCategoryId = categoryId;
		highlightTimeout = setTimeout(() => (highlightedCategoryId = null), 1500);
	}

	async function copyLink(url: string | null, linkName: string): Promise<void> {
		if (!url) return;

		try {
			await navigator.clipboard.writeText(url);
			toastNotification.success(`Enlace de ${linkName} copiado`);
		} catch {
			toastNotification.error("No se pudo copiar el enlace");
		}
	}

	function confirmDeleteNominee(nominee: { id: string; name: string }): void {
		nomineeToDelete = nominee;
		deleteDialog.showModal();
	}

	function confirmDeleteCategory(category: { id: string; name: string }): void {
		categoryToDelete = category;
		deleteCategoryDialog.showModal();
	}

	async function startEditingCategory(categoryId: string, name: string): Promise<void> {
		categoryToEdit = categoryId;
		categoryEditName = name;
		categoryEditMessage = "";
		await tick();
		categoryNameInput?.focus();
	}

	function cancelEditingCategory(): void {
		categoryToEdit = null;
		categoryEditName = "";
		categoryEditMessage = "";
	}

	function addPendingNominee(categoryId: string, nominee: Nominee, file: File): void {
		publishAttempted = false;
		pendingNominees = [...pendingNominees, { categoryId, nominee, file }];
		setNomineeUploading(nominee.id, true);
	}

	function getVisibleNominees(category: CategoryWithNominees): DisplayNominee[] {
		const nominees = category.nominees.map((nominee) => ({
			...nominee,
			name: nomineeNameOverrides[nominee.id] ?? nominee.name,
			initialFile:
				pendingNominees.find((pending) => pending.nominee.id === nominee.id)?.file ??
				pendingMediaReplacements.find((pending) => pending.nomineeId === nominee.id)?.file ??
				null,
		}));

		for (const pending of pendingNominees) {
			if (pending.categoryId === category.id && !nominees.some((nominee) => nominee.id === pending.nominee.id))
				nominees.push({ ...pending.nominee, media: [], initialFile: pending.file });
		}

		return nominees;
	}

	function setNomineeUploading(nomineeId: string, isUploading: boolean): void {
		if (isUploading && !uploadingNomineeIds.includes(nomineeId)) uploadingNomineeIds = [...uploadingNomineeIds, nomineeId];

		if (!isUploading) uploadingNomineeIds = uploadingNomineeIds.filter((id) => id !== nomineeId);
	}

	const enhanceVotingReopen: SubmitFunction = ({ cancel }) => {
		if (incompleteCategories.length > 0) {
			reopenMessage = "";
			reopenValidationAttempted = true;
			cancel();
			reopenVotingDialog.close();
			return;
		}

		if (uploadingNomineeIds.length > 0) {
			reopenMessage = "Hay una subida de archivo en curso. Espera a que termine antes de reabrir.";
			cancel();
			return;
		}

		reopenMessage = "";
		return async ({ result, update }) => {
			if (result.type === "failure") reopenMessage = result.data?.reopenMessage ?? "No se pudo reabrir la votación. Intenta de nuevo.";
			else if (result.type === "redirect") reopenVotingDialog.close();

			await update({ reset: false, invalidateAll: false });
		};
	};

	function finishInitialUpload(nomineeId: string): void {
		pendingNominees = pendingNominees.filter((pending) => pending.nominee.id !== nomineeId);
		pendingMediaReplacements = pendingMediaReplacements.filter((pending) => pending.nomineeId !== nomineeId);
		setNomineeUploading(nomineeId, false);
	}

	function updateNominee(nominee: { id: string; name: string }, video: File | null): void {
		publishAttempted = false;
		nomineeNameOverrides = { ...nomineeNameOverrides, [nominee.id]: nominee.name };
		if (!video) return;

		pendingMediaReplacements = [...pendingMediaReplacements.filter((pending) => pending.nomineeId !== nominee.id), { nomineeId: nominee.id, file: video }];
		setNomineeUploading(nominee.id, true);
	}

	const enhanceNomineeDeletion: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === "success") deleteDialog.close();

			await update();
		};
	};

	const enhanceCategoryDeletion: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === "success") {
				deleteCategoryDialog.close();
				categoryToDelete = null;
			}

			await update();
		};
	};

	const enhanceCategoryEdit: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === "success" && result.data?.category) {
				publishAttempted = false;
				const category = result.data.category;
				categoryNameOverrides = { ...categoryNameOverrides, [category.id]: category.name };
				categoryToEdit = null;
				categoryEditName = "";
				categoryEditMessage = "";
				await update({ refreshAll: false });
				return;
			}

			if (result.type === "failure") categoryEditMessage = result.data?.categoryEditMessage ?? "No se pudo actualizar la categoría. Intenta de nuevo.";

			await update({ refreshAll: false });
		};
	};

	const enhanceCategoryCreate: SubmitFunction = () => {
		publishAttempted = false;
	};
</script>

<svelte:head>
	<title>{data.award.name} | Awardify</title>
</svelte:head>

<section class="mx-auto min-w-0 w-full max-w-5xl flex-1 p-6 md:p-10">
	<a href="/" class="link no-underline flex gap-2 items-center max-w-max">
		<ArrowLeftIcon size="1rem" />
		Ir atrás
	</a>
	<div class="mt-4 flex flex-wrap items-center justify-between gap-4">
		<h1 class="min-w-0 flex-1 truncate text-3xl font-bold" title={data.award.name}>{data.award.name}</h1>
		<span class="badge {data.award.status === 'open' ? 'badge-success' : data.award.status === 'closed' ? 'badge-error' : 'badge-info'}">
			{data.award.status === "open" ? "Votación abierta" : data.award.status === "closed" ? "Votación cerrada" : "Sin publicar"}
		</span>
	</div>

	{#if isDraft}
		<section class="card mt-6 border border-base-300 bg-base-100 shadow-sm" aria-labelledby="publication-title">
			<div class="card-body gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<h2 id="publication-title" class="card-title">Publica tu award</h2>
					<p class="text-sm text-base-content/70">Publica tu award para que la gente pueda votar.</p>
					{#if publishAttempted && (data.award.categories.length === 0 || incompleteCategories.length > 0 || uploadingNomineeIds.length > 0)}
						<div bind:this={publishErrorSummary} class="alert alert-error mt-2" role="alert" tabindex="-1">
							<div>
								<p class="font-semibold">No se puede publicar todavía</p>
								{#if data.award.categories.length === 0}
									<p>Agrega al menos una categoría para publicar el award.</p>
								{:else}
									{#if incompleteCategories.length > 0}
										<p>Estas categorías necesitan al menos 2 nominados:</p>
										<ul class="list-inside list-disc">
											{#each incompleteCategories as category (category.id)}
												<li>
													<a class="link" href={`#category-${category.id}`} onclick={() => highlightCategory(category.id)}>
														{categoryNameOverrides[category.id] ?? category.name}
													</a>
												</li>
											{/each}
										</ul>
									{/if}
									{#if uploadingNomineeIds.length > 0}<p>Espera a que terminen las subidas de archivos.</p>{/if}
								{/if}
							</div>
						</div>
					{/if}
				</div>
				<button class="btn btn-primary shrink-0" type="button" onclick={startPublishing}>Publicar award</button>
			</div>
		</section>
	{:else}
		<section class="card mt-6 border border-base-300 bg-base-100 shadow-sm" aria-labelledby="public-link-title">
			<div class="card-body gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div class="min-w-0">
					<h2 id="public-link-title" class="card-title">{data.award.status === "open" ? "Comparte el enlace de votación" : "Enlace del award"}</h2>

					{#if data.publicUrl}
						<div class="flex items-center gap-2">
							<a class="min-w-0 break-all text-sm link" target="_blank" href={data.publicUrl}>{data.publicUrl}</a>
							<button
								class="btn btn-ghost btn-sm btn-square shrink-0"
								type="button"
								aria-label="Copiar enlace de votación"
								onclick={() => copyLink(data.publicUrl, "votación")}
							>
								<CopyIcon size={18} aria-hidden="true" />
							</button>
						</div>
					{/if}

					{#if data.award.status === "open"}
						<p class="text-sm text-base-content/70">Las categorías y los nominados están bloqueados mientras la votación esté abierta.</p>
					{/if}

					{#if data.winnersUrl}
						<div class="mt-3">
							<h2 class="card-title">Enlace para ver ganadores</h2>
							<div class="flex items-center gap-2">
								<a class="min-w-0 break-all text-sm link" target="_blank" href={data.winnersUrl}>{data.winnersUrl}</a>
								<button
									class="btn btn-ghost btn-sm btn-square shrink-0"
									type="button"
									aria-label="Copiar enlace de ganadores"
									onclick={() => copyLink(data.winnersUrl, "ganadores")}
								>
									<CopyIcon size={18} aria-hidden="true" />
								</button>
							</div>
						</div>
					{/if}

					{#if form?.closeMessage}<p class="text-sm text-error" role="alert">{form.closeMessage}</p>{/if}
					{#if form?.reopenMessage}<p class="text-sm text-error" role="alert">{form.reopenMessage}</p>{/if}
					{#if reopenValidationAttempted && incompleteCategories.length > 0}
						<div class="alert alert-error mt-3" role="alert">
							<div>
								<p class="font-semibold">No se puede publicar todavía</p>
								<p>Estas categorías necesitan al menos 2 nominados:</p>
								<ul class="list-inside list-disc">
									{#each incompleteCategories as category (category.id)}
										<li>
											<a class="link" href={`#category-${category.id}`} onclick={() => highlightCategory(category.id)}>
												{categoryNameOverrides[category.id] ?? category.name}
											</a>
										</li>
									{/each}
								</ul>
							</div>
						</div>
					{/if}
				</div>
				<div class="flex shrink-0 flex-wrap gap-2">
					{#if data.award.status === "open"}
						<button class="btn btn-error btn-outline" type="button" onclick={() => closeVotingDialog.showModal()}>Cerrar votación</button>
					{:else}
						<button
							class="btn btn-primary"
							type="button"
							onclick={() => {
								reopenMessage = "";
								reopenValidationAttempted = false;
								reopenVotingDialog.showModal();
							}}
						>
							Reabrir votación
						</button>
					{/if}
				</div>
			</div>
		</section>
	{/if}

	{#if canEditContents}
		<form method="POST" action="?/createCategory" use:enhance={enhanceCategoryCreate} class="card mt-8 border border-base-300 bg-base-100 shadow-sm">
			<div class="card-body gap-4">
				<h2 class="card-title">Crear categoría</h2>
				{#if form?.categoryCreateMessage}
					<p class="alert alert-error" role="alert">{form.categoryCreateMessage}</p>
				{/if}
				<div class="flex flex-col gap-3 sm:flex-row">
					<input class="input input-bordered w-full" type="text" name="name" placeholder="Escribe el nombre de la categoría" required maxlength="100" />
					<button class="btn btn-primary sm:w-auto" type="submit">Crear categoría</button>
				</div>
			</div>
		</form>
	{/if}

	{#if data.award.categories.length === 0}
		<div class="card mt-8 border border-base-300 bg-base-100 shadow-sm">
			<div class="card-body items-center py-12 text-center">
				<h2 class="card-title">Todavía no hay categorías</h2>
				<p>Crea una categoría para empezar a agregar nominados.</p>
			</div>
		</div>
	{:else}
		<div class="mt-8 flex flex-col gap-6">
			{#each data.award.categories as category (category.id)}
				{@const visibleNominees = getVisibleNominees(category)}
				{@const isCategoryUploading = visibleNominees.some((nominee) => uploadingNomineeIds.includes(nominee.id))}
				<section
					id={`category-${category.id}`}
					class="card min-w-0 w-full border border-base-300 bg-base-100 shadow-sm"
					class:category-highlight={highlightedCategoryId === category.id}
				>
					<div class="card-body min-w-0 gap-5">
						<div class="flex flex-wrap items-center justify-between gap-4">
							{#if canEditContents && categoryToEdit === category.id}
								<form method="POST" action="?/editCategory" use:enhance={enhanceCategoryEdit} class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
									<input type="hidden" name="categoryId" value={category.id} />
									<label class="sr-only" for={`category-name-${category.id}`}>Escribe el nombre de la categoría</label>
									<input
										bind:this={categoryNameInput}
										id={`category-name-${category.id}`}
										class="input input-bordered input-sm min-w-0 flex-1"
										type="text"
										name="name"
										bind:value={categoryEditName}
										required
										maxlength="100"
									/>
									<button class="btn btn-secondary btn-sm" type="submit">Guardar</button>
									<button class="btn btn-ghost btn-sm" type="button" onclick={cancelEditingCategory}>Cancelar</button>
									{#if categoryEditMessage}
										<p class="w-full text-sm text-error" role="alert">{categoryEditMessage}</p>
									{/if}
								</form>
							{:else}
								<div class="flex min-w-0 flex-1 items-center gap-2">
									<h2 class="card-title min-w-0 flex-1">
										<span class="block min-w-0 truncate">{categoryNameOverrides[category.id] ?? category.name}</span>
									</h2>
								</div>
							{/if}
							<div class="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
								{#if canEditContents}
									<AddNomineeDialog
										{category}
										categoryName={categoryNameOverrides[category.id] ?? category.name}
										onCreated={(nominee, file) => addPendingNominee(category.id, nominee, file)}
									/>
									<Dropdown label={`Opciones de la categoría ${categoryNameOverrides[category.id] ?? category.name}`}>
										{#snippet trigger()}
											<DotsThreeVerticalIcon size="1.3rem" weight="bold" />
										{/snippet}
										{#snippet menu(close)}
											<li>
												<button
													type="button"
													onclick={() => {
														close();
														startEditingCategory(category.id, categoryNameOverrides[category.id] ?? category.name);
													}}
													class="p-2"
												>
													<PencilSimpleIcon size="1rem" />
													Cambiar nombre
												</button>
											</li>
											<li>
												<button
													class="text-error p-2"
													type="button"
													disabled={isCategoryUploading}
													onclick={() => {
														close();
														confirmDeleteCategory(category);
													}}
												>
													<TrashIcon size="1rem" />
													Eliminar categoría
												</button>
											</li>
										{/snippet}
									</Dropdown>
								{/if}
							</div>
						</div>

						{#if visibleNominees.length === 0}
							<p class="text-sm text-gray-500">Todavía no hay nominados.</p>
						{:else}
							<div class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
								{#each visibleNominees as nominee (nominee.id)}
									<article class="card nominee-admin-card min-w-0 w-full border border-base-300 bg-base-100 shadow-sm">
										<div class="card-body nominee-admin-card-body min-w-0 gap-2 p-3">
											<div class="flex items-start justify-between gap-3">
												<h3 class="card-title min-w-0 flex-1 text-base">
													<span class="block min-w-0 truncate" title={nominee.name}>{nominee.name}</span>
												</h3>
												<EditNomineeDialog
													{category}
													{nominee}
													media={nominee.media}
													disabled={!canEditContents || uploadingNomineeIds.includes(nominee.id)}
													disabledTitle={!canEditContents ? "No se permite editar cuando la votación está abierta." : undefined}
													onEdited={updateNominee}
												/>
												<button
													class="btn btn-ghost btn-sm shrink-0 text-error"
													type="button"
													disabled={!canEditContents || uploadingNomineeIds.includes(nominee.id)}
													title={!canEditContents ? "No se permite eliminar nominados cuando la votación está abierta." : undefined}
													aria-label={`Eliminar nominado ${nominee.name}`}
													onclick={() => confirmDeleteNominee(nominee)}
												>
													<TrashIcon size="1rem" />
												</button>
											</div>
											<MediaUploader
												nomineeId={nominee.id}
												media={nominee.media}
												initialFile={canEditContents ? nominee.initialFile : null}
												onUploadingChange={setNomineeUploading}
												onInitialUploadFinished={finishInitialUpload}
											/>
										</div>
									</article>
								{/each}
							</div>
						{/if}
					</div>
				</section>
			{/each}
		</div>
	{/if}
</section>

<ToastNotification bind:this={toastNotification} />

<dialog bind:this={publishDialog} class="modal" aria-labelledby="publish-award-title">
	<div class="modal-box">
		<h2 id="publish-award-title" class="text-lg font-bold">Publicar award</h2>
		<p class="mt-2">Mientras la votación esté abierta, no podrás editar las categorías ni los nominados.</p>
		{#if form?.publishMessage}<p class="alert alert-error mt-4" role="alert">{form.publishMessage}</p>{/if}
		<div class="modal-action flex-wrap">
			<form method="dialog"><button class="btn" type="submit">Cancelar</button></form>
			<form method="POST" action="?/publish">
				<button class="btn btn-primary" type="submit">Confirmar publicación</button>
			</form>
		</div>
	</div>
	<form method="dialog" class="modal-backdrop"><button aria-label="Cerrar diálogo">Cerrar</button></form>
</dialog>

<dialog bind:this={closeVotingDialog} class="modal" aria-labelledby="close-voting-title">
	<div class="modal-box">
		<h2 id="close-voting-title" class="text-lg font-bold">Cerrar votación</h2>
		<p class="pt-4">Al cerrar la votación, nadie podrá enviar nuevos votos.</p>
		<p>Una vez cerrada, los resultados se revelarán.</p>
		<div class="modal-action flex-wrap">
			<form method="dialog"><button class="btn" type="submit">Seguir recibiendo votos</button></form>
			<form method="POST" action="?/closeVoting"><button class="btn btn-error" type="submit">Cerrar votación</button></form>
		</div>
	</div>
	<form method="dialog" class="modal-backdrop"><button aria-label="Cerrar diálogo">Cerrar</button></form>
</dialog>

<dialog bind:this={reopenVotingDialog} class="modal" aria-labelledby="reopen-voting-title">
	<div class="modal-box">
		<h2 id="reopen-voting-title" class="text-lg font-bold">Reabrir votación</h2>
		<p class="pt-4">Al reabrir, se eliminarán todos los votos registrados y comenzará una nueva ronda desde cero.</p>
		{#if reopenMessage}
			<p class="alert alert-error mt-4" role="alert">{reopenMessage}</p>
		{/if}
		<div class="modal-action flex-wrap">
			<form method="dialog"><button class="btn" type="submit">Cancelar</button></form>
			<form method="POST" action="?/reopenVoting" use:enhance={enhanceVotingReopen}>
				<button class="btn btn-primary" type="submit">Borrar votos y reabrir</button>
			</form>
		</div>
	</div>
	<form method="dialog" class="modal-backdrop"><button aria-label="Cerrar diálogo">Cerrar</button></form>
</dialog>

<dialog bind:this={deleteCategoryDialog} class="modal" aria-labelledby="delete-category-title">
	<div class="modal-box">
		<h2 id="delete-category-title" class="text-lg font-bold">Eliminar categoría</h2>

		<p class="pt-4">Categoría a eliminar: <span class="truncate font-semibold">{categoryToDelete?.name}</span></p>
		<p>También se eliminarán todos sus nominados y archivos.</p>

		{#if form?.categoryDeleteMessage}
			<p class="alert alert-error" role="alert">{form.categoryDeleteMessage}</p>
		{/if}

		<div class="modal-action flex-wrap">
			<form method="dialog">
				<button class="btn" type="submit">Cancelar</button>
			</form>
			<form method="POST" action="?/deleteCategory" use:enhance={enhanceCategoryDeletion}>
				<input type="hidden" name="categoryId" value={categoryToDelete?.id ?? ""} />
				<button class="btn btn-error" type="submit" disabled={!categoryToDelete}>Eliminar</button>
			</form>
		</div>
	</div>
	<form method="dialog" class="modal-backdrop">
		<button aria-label="Cerrar diálogo">Cerrar</button>
	</form>
</dialog>

<dialog bind:this={deleteDialog} class="modal" aria-labelledby="delete-nominee-title">
	<div class="modal-box">
		<h2 id="delete-nominee-title" class="text-lg font-bold">Eliminar nominado</h2>

		<p class="pt-4">Nominado a eliminar: <span class="truncate font-semibold">{nomineeToDelete?.name}</span></p>
		<p>También se eliminará el archivo asociado.</p>

		<div class="modal-action flex-wrap">
			<form method="dialog">
				<button class="btn" type="submit">Cancelar</button>
			</form>
			<form method="POST" action="?/deleteNominee" use:enhance={enhanceNomineeDeletion}>
				<input type="hidden" name="nomineeId" value={nomineeToDelete?.id ?? ""} />
				<button class="btn btn-error" type="submit" disabled={!nomineeToDelete}>Eliminar</button>
			</form>
		</div>
	</div>
	<form method="dialog" class="modal-backdrop">
		<button aria-label="Cerrar diálogo">Cerrar</button>
	</form>
</dialog>

<style>
	section[id^="category-"] {
		scroll-margin-block: 1rem;
	}

	.category-highlight {
		@media (prefers-reduced-motion: no-preference) {
			animation: category-highlight 1.5s ease-out;
		}

		@media (prefers-reduced-motion: reduce) {
			outline: 3px solid var(--color-primary);
			outline-offset: 3px;
		}
	}

	.nominee-admin-card {
		box-sizing: border-box;
		width: 100%;
		max-width: 300px;
		height: 238px;
		max-height: 238px;
		justify-self: center;
		overflow: hidden;
	}

	.nominee-admin-card-body {
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		min-height: 0;
		flex: 1 1 auto;
		overflow: hidden;
	}

	@keyframes category-highlight {
		0%,
		100% {
			outline: 3px solid transparent;
			outline-offset: 3px;
			box-shadow: 0 0 0 0 transparent;
		}
		15%,
		65% {
			outline-color: var(--color-primary);
			box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-primary) 18%, transparent);
		}
	}
</style>
