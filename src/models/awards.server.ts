import type { Award, AwardManagement, Category, Nominee, PublicAward, Video } from "./award";
import { VIDEO_UPLOAD_TTL } from "./uploads.server.ts";
import database from "#/db/database.server.ts";

function hasCategoryWithFewerThanTwoNominees(awardId: string): boolean {
	const category = database.prepare(`
		SELECT categories.id
		FROM categories
		LEFT JOIN nominees ON nominees.category_id = categories.id
		WHERE categories.award_id = ?
		GROUP BY categories.id
		HAVING COUNT(nominees.id) < 2
		LIMIT 1
	`).get(awardId);

	return Boolean(category);
}

function hasNomineeWithoutMedia(awardId: string): boolean {
	const nominee = database.prepare(`
		SELECT nominees.id
		FROM nominees
		JOIN categories ON categories.id = nominees.category_id
		WHERE categories.award_id = ?
		AND NOT EXISTS (SELECT 1 FROM nominee_media WHERE nominee_media.nominee_id = nominees.id)
	LIMIT 1
	`).get(awardId);

	return Boolean(nominee);
}

export function listAwards(userId: number): Award[] {
	return database.prepare(`
		SELECT id, name, created_at, status, public_token
		FROM awards
		WHERE owner_user_id = ?
		ORDER BY created_at DESC
	`).all(userId) as Award[];
}

export function insertAward(id: string, userId: number, name: string, createdAt: number): void {
	database.prepare(`
		INSERT INTO awards (id, owner_user_id, name, created_at)
		VALUES (?, ?, ?, ?)
	`).run(id, userId, name, createdAt);
}

export function updateAward(userId: number, awardId: string, name: string): boolean {
	const result = database.prepare(`
		UPDATE awards
		SET name = ?
		WHERE id = ? AND owner_user_id = ?
	`).run(name, awardId, userId);
	return result.changes === 1;
}

export function deleteAwardVideoUploads(userId: number, awardId: string): string[] {
	const remove = database.transaction(() => {
		const uploads = database.prepare(`
			SELECT video_uploads.id
			FROM video_uploads
			JOIN nominees ON nominees.id = video_uploads.nominee_id
			JOIN categories ON categories.id = nominees.category_id
			JOIN awards ON awards.id = categories.award_id
			WHERE awards.id = ? AND awards.owner_user_id = ?
		`).all(awardId, userId) as { id: string }[];
		const emptyNominees = database.prepare(`
			SELECT DISTINCT nominees.id
			FROM nominees
			JOIN categories ON categories.id = nominees.category_id
			JOIN awards ON awards.id = categories.award_id
			JOIN video_uploads ON video_uploads.nominee_id = nominees.id
			WHERE awards.id = ? AND awards.owner_user_id = ?
			AND NOT EXISTS (SELECT 1 FROM nominee_media WHERE nominee_media.nominee_id = nominees.id)
		`).all(awardId, userId) as { id: string }[];

		database.prepare(`
			DELETE FROM video_uploads
			WHERE id IN (
				SELECT video_uploads.id
				FROM video_uploads
				JOIN nominees ON nominees.id = video_uploads.nominee_id
				JOIN categories ON categories.id = nominees.category_id
				JOIN awards ON awards.id = categories.award_id
				WHERE awards.id = ? AND awards.owner_user_id = ?
			)
		`).run(awardId, userId);
		for (const nominee of emptyNominees)
			database.prepare("DELETE FROM nominees WHERE id = ?").run(nominee.id);

		return uploads.map((upload) => upload.id);
	});

	return remove.immediate();
}

export function deleteAward(
	userId: number,
	awardId: string
): { videos: Pick<Video, "id" | "mime_type">[]; uploadIds: string[] } | null {
	const remove = database.transaction(() => {
		const award = database.prepare(`
			SELECT id
			FROM awards
			WHERE id = ? AND owner_user_id = ?
		`).get(awardId, userId);

		if (!award)
			return null;

		const videos = database.prepare(`
			SELECT nominee_media.id, nominee_media.mime_type
			FROM nominee_media
			JOIN nominees ON nominees.id = nominee_media.nominee_id
			JOIN categories ON categories.id = nominees.category_id
			WHERE categories.award_id = ?
		`).all(awardId) as Pick<Video, "id" | "mime_type">[];

		const uploads = database.prepare(`
			SELECT video_uploads.id
			FROM video_uploads
			JOIN nominees ON nominees.id = video_uploads.nominee_id
			JOIN categories ON categories.id = nominees.category_id
			WHERE categories.award_id = ?
		`).all(awardId) as { id: string }[];

		const result = database.prepare(`
			DELETE FROM awards
			WHERE id = ? AND owner_user_id = ?
		`).run(awardId, userId);

		if (result.changes !== 1)
			return null;

		return { videos, uploadIds: uploads.map((upload) => upload.id) };
	});

	return remove.immediate();
}

export function findAward(userId: number, awardId: string): AwardManagement | null {
	const award = database.prepare(`
		SELECT id, name, created_at, status, public_token
		FROM awards
		WHERE id = ? AND owner_user_id = ?
	`).get(awardId, userId) as Award | undefined;

	if (!award)
		return null;

	const categories = database.prepare(`
		SELECT id, name, created_at
		FROM categories
		WHERE award_id = ?
		ORDER BY created_at DESC
	`).all(awardId) as Category[];

	return {
		...award,
		categories: categories.map((category) => {
			const nominees = database.prepare(`
				SELECT id, name, created_at
				FROM nominees
				WHERE category_id = ?
				ORDER BY created_at
			`).all(category.id) as Nominee[];

			return {
				...category,
				nominees: nominees.map((nominee) => {
					const videos = database.prepare(`
						SELECT id, mime_type, size_bytes, created_at
						FROM nominee_media
						WHERE nominee_id = ?
						ORDER BY created_at
					`).all(nominee.id) as Video[];

					return { ...nominee, videos };
				})
			};
		})
	};
}

export function insertCategory(id: string, userId: number, awardId: string, name: string, createdAt: number): boolean {
	const result = database.prepare(`
		INSERT INTO categories (id, award_id, name, created_at)
		SELECT ?, awards.id, ?, ?
		FROM awards
		WHERE awards.id = ? AND awards.owner_user_id = ? AND awards.status IN ('draft', 'closed')
	`).run(id, name, createdAt, awardId, userId);
	return result.changes === 1;
}

export function updateCategory(userId: number, awardId: string, categoryId: string, name: string): boolean {
	const result = database.prepare(`
		UPDATE categories
		SET name = ?
		WHERE id = ? AND award_id IN (
			SELECT awards.id
			FROM awards
			WHERE awards.id = ? AND awards.owner_user_id = ? AND awards.status IN ('draft', 'closed')
		)
	`).run(name, categoryId, awardId, userId);
	return result.changes === 1;
}

export function insertNominee(
	id: string,
	userId: number,
	categoryId: string,
	name: string,
	createdAt: number
): boolean {
	const result = database.prepare(`
		INSERT INTO nominees (id, category_id, name, created_at)
		SELECT ?, categories.id, ?, ?
		FROM categories
		JOIN awards ON awards.id = categories.award_id
		WHERE categories.id = ? AND awards.owner_user_id = ? AND awards.status IN ('draft', 'closed')
	`).run(id, name, createdAt, categoryId, userId);
	return result.changes === 1;
}

export function updateNominee(userId: number, awardId: string, nomineeId: string, name: string): boolean {
	const result = database.prepare(`
		UPDATE nominees
		SET name = ?
		WHERE id = ? AND category_id IN (
			SELECT categories.id
			FROM categories
			JOIN awards ON awards.id = categories.award_id
			WHERE awards.id = ? AND awards.owner_user_id = ? AND awards.status IN ('draft', 'closed')
		)
	`).run(name, nomineeId, awardId, userId);
	return result.changes === 1;
}

export function deleteCategory(
	userId: number,
	awardId: string,
	categoryId: string
): { videos: Pick<Video, "id" | "mime_type">[]; uploadIds: string[] } | null {
	const remove = database.transaction(() => {
		const category = database.prepare(`
			SELECT categories.id
			FROM categories
			JOIN awards ON awards.id = categories.award_id
			WHERE categories.id = ? AND awards.id = ? AND awards.owner_user_id = ? AND awards.status IN ('draft', 'closed')
		`).get(categoryId, awardId, userId);

		if (!category)
			return null;

		const videos = database.prepare(`
			SELECT nominee_media.id, nominee_media.mime_type
			FROM nominee_media
			JOIN nominees ON nominees.id = nominee_media.nominee_id
			WHERE nominees.category_id = ?
		`).all(categoryId) as Pick<Video, "id" | "mime_type">[];

		const uploads = database.prepare(`
			SELECT video_uploads.id
			FROM video_uploads
			JOIN nominees ON nominees.id = video_uploads.nominee_id
			WHERE nominees.category_id = ?
		`).all(categoryId) as { id: string }[];

		const result = database.prepare(`
			DELETE FROM categories
			WHERE id = ? AND award_id = ?
		`).run(categoryId, awardId);

		if (result.changes !== 1)
			return null;

		return { videos, uploadIds: uploads.map((upload) => upload.id) };
	});

	return remove.immediate();
}

export function deleteNominee(
	userId: number,
	awardId: string,
	nomineeId: string
): { videos: Pick<Video, "id" | "mime_type">[]; uploadIds: string[] } | null {
	const remove = database.transaction(() => {
		const nominee = database.prepare(`
			SELECT nominees.id
			FROM nominees
			JOIN categories ON categories.id = nominees.category_id
			JOIN awards ON awards.id = categories.award_id
			WHERE nominees.id = ? AND awards.id = ? AND awards.owner_user_id = ? AND awards.status IN ('draft', 'closed')
		`).get(nomineeId, awardId, userId);

		if (!nominee)
			return null;

		const videos = database.prepare(`
			SELECT id, mime_type
			FROM nominee_media
			WHERE nominee_id = ?
		`).all(nomineeId) as Pick<Video, "id" | "mime_type">[];

		const uploads = database.prepare(`
			SELECT id
			FROM video_uploads
			WHERE nominee_id = ?
		`).all(nomineeId) as { id: string }[];

		database.prepare("DELETE FROM nominees WHERE id = ?").run(nomineeId);
		return { videos, uploadIds: uploads.map((upload) => upload.id) };
	});

	return remove.immediate();
}

export function publishAward(userId: number, awardId: string, publicToken: string, now: number): "not-found" | "incomplete" | "missing-video" | "pending-upload" | "published" {
	const publish = database.transaction(() => {
		const award = database.prepare(`
			SELECT id, status FROM awards WHERE id = ? AND owner_user_id = ?
		`).get(awardId, userId) as { id: string; status: Award["status"] } | undefined;
		if (!award || award.status !== "draft")
			return "not-found" as const;

		const categoryCount = database.prepare(`
			SELECT COUNT(*) AS count FROM categories WHERE award_id = ?
		`).get(awardId) as { count: number };
		if (categoryCount.count === 0 || hasCategoryWithFewerThanTwoNominees(awardId))
			return "incomplete" as const;
		if (hasNomineeWithoutMedia(awardId))
			return "missing-video" as const;

		const pendingUpload = database.prepare(`
			SELECT video_uploads.id
			FROM video_uploads
			JOIN nominees ON nominees.id = video_uploads.nominee_id
			JOIN categories ON categories.id = nominees.category_id
			WHERE categories.award_id = ? AND video_uploads.updated_at > ?
			LIMIT 1
		`).get(awardId, now - VIDEO_UPLOAD_TTL);
		if (pendingUpload)
			return "pending-upload" as const;

		database.prepare(`
			UPDATE awards SET status = 'open', public_token = ?
			WHERE id = ? AND owner_user_id = ? AND status = 'draft'
		`).run(publicToken, awardId, userId);
		return "published" as const;
	});

	return publish.immediate();
}

export function closeAward(userId: number, awardId: string): boolean {
	const result = database.prepare(`
		UPDATE awards SET status = 'closed'
		WHERE id = ? AND owner_user_id = ? AND status = 'open'
	`).run(awardId, userId);
	return result.changes === 1;
}

export function reopenAward(userId: number, awardId: string, now: number): boolean | "incomplete" | "missing-video" | "pending-upload" {
	const reopen = database.transaction(() => {
		const award = database.prepare(`
			SELECT id FROM awards
			WHERE id = ? AND owner_user_id = ? AND status = 'closed'
		`).get(awardId, userId) as { id: string } | undefined;

		if (!award)
			return false;

		const categoryCount = database.prepare(`
			SELECT COUNT(*) AS count FROM categories WHERE award_id = ?
		`).get(award.id) as { count: number };

		if (categoryCount.count === 0 || hasCategoryWithFewerThanTwoNominees(award.id))
			return "incomplete" as const;
		if (hasNomineeWithoutMedia(award.id))
			return "missing-video" as const;

		const pendingUpload = database.prepare(`
			SELECT video_uploads.id
			FROM video_uploads
			JOIN nominees ON nominees.id = video_uploads.nominee_id
			JOIN categories ON categories.id = nominees.category_id
			WHERE categories.award_id = ? AND video_uploads.updated_at > ?
			LIMIT 1
		`).get(award.id, now - VIDEO_UPLOAD_TTL);
		if (pendingUpload)
			return "pending-upload" as const;

		database.prepare("DELETE FROM votes WHERE award_id = ?").run(award.id);
		const result = database.prepare(`
			UPDATE awards SET status = 'open'
			WHERE id = ? AND owner_user_id = ? AND status = 'closed'
		`).run(award.id, userId);
		if (result.changes !== 1)
			throw new Error("Award changed while reopening voting");

		return true;
	});

	return reopen.immediate();
}

export function getPublicAward(publicToken: string): PublicAward | null {
	const award = database.prepare(`
		SELECT name, status FROM awards
		WHERE public_token = ? AND status IN ('open', 'closed')
	`).get(publicToken) as Pick<PublicAward, "name" | "status"> | undefined;
	if (!award)
		return null;

	const categories = database.prepare(`
		SELECT id, name, created_at FROM categories
		WHERE award_id = (SELECT id FROM awards WHERE public_token = ?)
		ORDER BY created_at
	`).all(publicToken) as Category[];

	return {
		...award,
		categories: categories.map((category) => ({
			...category,
			nominees: (database.prepare(`
				SELECT id, name, created_at FROM nominees
				WHERE category_id = ? ORDER BY created_at
			`).all(category.id) as Nominee[]).map((nominee) => ({
				...nominee,
				videos: database.prepare(`
					SELECT id, mime_type, size_bytes, created_at FROM nominee_media
					WHERE nominee_id = ? ORDER BY created_at
				`).all(nominee.id) as Video[]
			}))
		}))
	};
}

export function getPublicWinners(publicToken: string): (Pick<PublicAward, "name" | "status"> & {
	categories: (Category & { nominees: (Nominee & { votes: number; videos: Video[] })[] })[]
}) | null {
	const award = database.prepare(`
		SELECT id, name, status FROM awards
		WHERE public_token = ? AND status IN ('open', 'closed')
	`).get(publicToken) as (Pick<PublicAward, "name" | "status"> & { id: string }) | undefined;
	if (!award)
		return null;
	if (award.status === "open")
		return { name: award.name, status: award.status, categories: [] };

	const categories = database.prepare(`
		SELECT id, name, created_at FROM categories
		WHERE award_id = ? ORDER BY created_at
	`).all(award.id) as Category[];
	const nomineesForCategory = database.prepare(`
		SELECT nominees.id, nominees.name, nominees.created_at, COUNT(votes.nominee_id) AS votes
		FROM nominees
		LEFT JOIN votes ON votes.nominee_id = nominees.id AND votes.award_id = ?
		WHERE nominees.category_id = ?
		GROUP BY nominees.id
		ORDER BY nominees.created_at
	`);
	const videosForNominee = database.prepare(`
		SELECT id, mime_type, size_bytes, created_at FROM nominee_media
		WHERE nominee_id = ? ORDER BY created_at
	`);

	return {
		name: award.name,
		status: award.status,
		categories: categories.map((category) => ({
			...category,
			nominees: (nomineesForCategory.all(award.id, category.id) as (Nominee & { votes: number })[]).map((nominee) => ({
				...nominee,
				videos: videosForNominee.all(nominee.id) as Video[]
			}))
		}))
	};
}

export function hasVoterSubmitted(publicToken: string, voterTokenHash: string): boolean {
	const result = database.prepare(`
		SELECT 1 FROM votes
		JOIN awards ON awards.id = votes.award_id
		WHERE awards.public_token = ? AND votes.voter_token_hash = ?
		LIMIT 1
	`).get(publicToken, voterTokenHash);
	return Boolean(result);
}

export function saveBallot(
	publicToken: string,
	voterTokenHash: string,
	votes: { categoryId: string; nomineeId: string }[],
	createdAt: number
): "closed" | "invalid" | "already-voted" | "saved" {
	const save = database.transaction(() => {
		const award = database.prepare(`
			SELECT id FROM awards WHERE public_token = ? AND status = 'open'
		`).get(publicToken) as { id: string } | undefined;
		if (!award)
			return "closed" as const;

		const categories = database.prepare(`
			SELECT categories.id FROM categories WHERE categories.award_id = ?
		`).all(award.id) as { id: string }[];
		if (categories.length === 0 || votes.length !== categories.length || new Set(votes.map((vote) => vote.categoryId)).size !== categories.length)
			return "invalid" as const;

		const validVote = database.prepare(`
			SELECT nominees.id FROM nominees
			JOIN categories ON categories.id = nominees.category_id
			WHERE categories.id = ? AND categories.award_id = ? AND nominees.id = ?
		`);
		if (votes.some((vote) => !validVote.get(vote.categoryId, award.id, vote.nomineeId)))
			return "invalid" as const;

		const existingVote = database.prepare(`
			SELECT 1 FROM votes WHERE award_id = ? AND voter_token_hash = ? LIMIT 1
		`).get(award.id, voterTokenHash);
		if (existingVote)
			return "already-voted" as const;

		const insertVote = database.prepare(`
			INSERT INTO votes (award_id, category_id, nominee_id, voter_token_hash, created_at)
			VALUES (?, ?, ?, ?, ?)
		`);
		for (const vote of votes)
			insertVote.run(award.id, vote.categoryId, vote.nomineeId, voterTokenHash, createdAt);

		return "saved" as const;
	});

	return save.immediate();
}

export function findPublicVideo(videoId: string): (Video & { nominee_id: string }) | undefined {
	return database.prepare(`
		SELECT nominee_media.id, nominee_media.nominee_id, nominee_media.mime_type, nominee_media.size_bytes, nominee_media.created_at
		FROM nominee_media
		JOIN nominees ON nominees.id = nominee_media.nominee_id
		JOIN categories ON categories.id = nominees.category_id
		JOIN awards ON awards.id = categories.award_id
		WHERE nominee_media.id = ? AND awards.status IN ('open', 'closed')
	`).get(videoId) as (Video & { nominee_id: string }) | undefined;
}
