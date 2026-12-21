import { createHash, randomUUID } from "node:crypto";
import { error, fail, redirect, type Cookies } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { getPublicAward, hasVoterSubmitted, saveBallot } from "#/models/awards.server.ts";
import { createAwardSlug } from "#/utils/award-url.ts";

const VOTER_COOKIE_PREFIX = "awardify_voter_";
const VOTER_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function voterCookieName(publicToken: string): string {
	return `${VOTER_COOKIE_PREFIX}${publicToken}`;
}

function isVoterToken(token: string | undefined): token is string {
	return Boolean(token && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(token));
}

function hashVoterToken(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}

function ensureVoterToken(event: { cookies: Cookies; url: URL }, publicToken: string): string {
	const name = voterCookieName(publicToken);
	const existingToken = event.cookies.get(name);

	if (isVoterToken(existingToken))
		return existingToken;

	const token = randomUUID();
	event.cookies.set(name, token, {
		path: `/vote/${publicToken}`,
		httpOnly: true,
		secure: process.env.NODE_ENV !== "development",
		sameSite: "lax",
		maxAge: VOTER_COOKIE_MAX_AGE
	});

	return token;
}

export const load: PageServerLoad = (event) => {
	const award = getPublicAward(event.params.publicToken);
	if (!award)
		error(404, "No se encontró este award publicado.");

	const canonicalPath = `/vote/${event.params.publicToken}/${createAwardSlug(award.name)}`;
	if (event.url.pathname !== canonicalPath)
		redirect(308, canonicalPath);

	const voterToken = ensureVoterToken(event, event.params.publicToken);

	return {
		award,
		hasVoted: hasVoterSubmitted(event.params.publicToken, hashVoterToken(voterToken))
	};
};

export const actions: Actions = {
	vote: async (event) => {
		const { params, request } = event;
		const award = getPublicAward(params.publicToken);

		if (!award)
			error(404, "No se encontró este award publicado.");

		if (award.status !== "open")
			return fail(409, { message: "La votación está cerrada." });

		const voterToken = ensureVoterToken(event, params.publicToken);
		const formData = await request.formData();
		const votes: { categoryId: string; nomineeId: string }[] = [];

		for (const category of award.categories) {
			const nomineeIds = formData.getAll(`vote:${category.id}`);
			if (nomineeIds.length !== 1 || typeof nomineeIds[0] !== "string")
				return fail(400, { message: "Elige un nominado en cada categoría." });

			const nomineeId = nomineeIds[0];
			if (!category.nominees.some((nominee) => nominee.id === nomineeId))
				return fail(400, { message: "Una de las opciones elegidas no es válida." });

			votes.push({ categoryId: category.id, nomineeId });
		}

		const result = saveBallot(params.publicToken, hashVoterToken(voterToken), votes, Date.now());

		if (result === "saved")
			return { submitted: true };

		if (result === "already-voted")
			return fail(409, { message: "Ya registraste tus votos para este award." });

		if (result === "closed")
			return fail(409, { message: "La votación está cerrada." });

		return fail(400, { message: "No se pudo validar tus votaciones. Actualiza la página e inténtalo de nuevo." });
	}
};
