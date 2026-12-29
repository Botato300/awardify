import { error, fail, redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { findAward } from "#/models/awards.server.ts";
import { createAwardSlug } from "#/utils/award-url.ts";
import {
	AwardError,
	closeManagedAward,
	createCategory,
	createNominee,
	publishManagedAward,
	removeCategory,
	removeNominee,
	renameCategory,
	renameNominee,
	reopenManagedAward
} from "#/services/awards.server.ts";

export const load: PageServerLoad = ({ locals, params, url }) => {
	const user = locals.user!;

	const award = findAward(user.id, params.awardId);
	if (!award)
		error(404, "No se encontró el award.");

	const publicUrl = award.public_token
		? new URL(`/vote/${award.public_token}/${createAwardSlug(award.name)}`, url.origin).href
		: null;
	const winnersUrl = award.public_token
		? new URL(`/winners/${award.public_token}/${createAwardSlug(award.name)}`, url.origin).href
		: null;

	return { award, publicUrl, winnersUrl };
};

export const actions: Actions = {
	publish: async ({ locals, params }) => {
		try {
			await publishManagedAward(locals.user!.id, params.awardId);
		} catch (error) {
			if (error instanceof AwardError)
				return fail(400, { publishMessage: error.message });

			console.error("Award publication failed:", error);
			return fail(500, { publishMessage: "No se pudo publicar el award. Intenta de nuevo." });
		}

		redirect(303, `/awards/${params.awardId}`);
	},
	closeVoting: ({ locals, params }) => {
		try {
			closeManagedAward(locals.user!.id, params.awardId);
		} catch (error) {
			if (error instanceof AwardError)
				return fail(400, { closeMessage: error.message });

			console.error("Award closing failed:", error);
			return fail(500, { closeMessage: "No se pudo cerrar la votación. Intenta de nuevo." });
		}

		redirect(303, `/awards/${params.awardId}`);
	},
	reopenVoting: async ({ locals, params }) => {
		try {
			await reopenManagedAward(locals.user!.id, params.awardId);
		} catch (error) {
			if (error instanceof AwardError)
				return fail(400, { reopenMessage: error.message });

			console.error("Award reopening failed:", error);
			return fail(500, { reopenMessage: "No se pudo reabrir la votación. Intenta de nuevo." });
		}

		redirect(303, `/awards/${params.awardId}`);
	},
	createCategory: async ({ locals, params, request }) => {
		const user = locals.user!;

		const formData = await request.formData();
		const name = String(formData.get("name") ?? "");
		try {
			createCategory(user.id, params.awardId, name);
		} catch (error) {
			if (error instanceof AwardError)
				return fail(400, { categoryCreateMessage: error.message });

			console.error("Category creation failed:", error);

			return fail(500, { categoryCreateMessage: "No se pudo crear la categoría. Intenta de nuevo." });
		}
	},
	deleteCategory: async ({ locals, params, request }) => {
		const user = locals.user!;

		const formData = await request.formData();
		const categoryId = String(formData.get("categoryId") ?? "");
		if (!categoryId)
			return fail(400, { categoryDeleteMessage: "No se indicó qué categoría eliminar." });

		if (!await removeCategory(user.id, params.awardId, categoryId))
			return fail(404, { categoryDeleteMessage: "No se encontró la categoría o no tienes permiso para eliminarla." });

		return { categoryDeleted: true };
	},
	editCategory: async ({ locals, params, request }) => {
		const user = locals.user!;

		const formData = await request.formData();
		const categoryId = String(formData.get("categoryId") ?? "");
		const name = String(formData.get("name") ?? "");
		if (!categoryId)
			return fail(400, { categoryEditMessage: "No se indicó qué categoría editar." });

		try {
			renameCategory(user.id, params.awardId, categoryId, name);
			return { category: { id: categoryId, name: name.trim() } };
		} catch (error) {
			if (error instanceof AwardError)
				return fail(400, { categoryEditMessage: error.message });

			console.error("Category update failed:", error);
			return fail(500, { categoryEditMessage: "No se pudo actualizar la categoría. Intenta de nuevo." });
		}
	},
	createNominee: async ({ locals, request }) => {
		const user = locals.user!;

		const formData = await request.formData();
		const categoryId = String(formData.get("categoryId") ?? "");
		const name = String(formData.get("name") ?? "");
		if (formData.get("videoSelected") !== "true")
			return fail(400, { message: "Selecciona un video o una imagen para continuar." });

		try {
			const nominee = createNominee(user.id, categoryId, name);
			return { nominee };
		} catch (error) {
			if (error instanceof AwardError)
				return fail(400, { message: error.message });

			console.error("Nominee creation failed:", error);

			return fail(500, { message: "No se pudo crear el nominado. Intenta de nuevo." });
		}
	},
	editNominee: async ({ locals, params, request }) => {
		const user = locals.user!;

		const formData = await request.formData();
		const nomineeId = String(formData.get("nomineeId") ?? "");
		const name = String(formData.get("name") ?? "");
		if (!nomineeId)
			return fail(400, { nomineeEditMessage: "No se indicó qué nominado editar." });

		try {
			renameNominee(user.id, params.awardId, nomineeId, name);
			return { nominee: { id: nomineeId, name: name.trim() } };
		} catch (error) {
			if (error instanceof AwardError)
				return fail(400, { nomineeEditMessage: error.message });

			console.error("Nominee update failed:", error);
			return fail(500, { nomineeEditMessage: "No se pudo actualizar el nominado. Intenta de nuevo." });
		}
	},
	deleteNominee: async ({ locals, params, request }) => {
		const user = locals.user!;

		const formData = await request.formData();
		const nomineeId = String(formData.get("nomineeId") ?? "");
		if (!nomineeId)
			return fail(400, { message: "No se indicó qué nominado eliminar." });

		if (!await removeNominee(user.id, params.awardId, nomineeId))
			return fail(404, { message: "No se encontró el nominado o no tienes permiso para eliminarlo." });

		return { success: true };
	}
};
