const AWARD_SLUG_MAX_LENGTH = 60;

export function createAwardSlug(name: string): string {
	const slug = name
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, AWARD_SLUG_MAX_LENGTH)
		.replace(/-+$/g, "");

	return slug || "award";
}
