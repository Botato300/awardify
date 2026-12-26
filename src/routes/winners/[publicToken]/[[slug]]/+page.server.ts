import { error, redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { getPublicWinners } from "#/models/awards.server.ts";
import { createAwardSlug } from "#/utils/award-url.ts";

export const load: PageServerLoad = ({ params, url }) => {
	const award = getPublicWinners(params.publicToken);
	if (!award)
		error(404, "No se encontró este award publicado.");

	const canonicalPath = `/winners/${params.publicToken}/${createAwardSlug(award.name)}`;
	if (url.pathname !== canonicalPath)
		redirect(308, canonicalPath);

	return { award };
};
