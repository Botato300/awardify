import type { User } from "./user";
import type { NomineeMedia } from "./award";
import database from "#/db/database.server.ts";

export const MEDIA_UPLOAD_TTL = 10 * 60 * 1000;

export type MediaUpload = {
	id: string;
	user_id: number;
	nominee_id: string;
	expected_size: number;
	chunk_count: number;
	created_at: number;
	updated_at: number;
};

export type MediaUploadChunk = {
	chunk_index: number;
	size_bytes: number;
};

export function insertMediaUpload(
	id: string,
	userId: number,
	nomineeId: string,
	expectedSize: number,
	chunkCount: number,
	now: number
): boolean {
	const result = database.prepare(`
		INSERT INTO media_uploads (id, user_id, nominee_id, expected_size, chunk_count, created_at, updated_at)
		SELECT ?, ?, nominees.id, ?, ?, ?, ?
		FROM nominees
		JOIN categories ON categories.id = nominees.category_id
		JOIN awards ON awards.id = categories.award_id
		WHERE nominees.id = ? AND awards.owner_user_id = ? AND awards.status IN ('draft', 'closed')
	`).run(id, userId, expectedSize, chunkCount, now, now, nomineeId, userId);

	return result.changes === 1;
}

export function findMediaUpload(userId: number, uploadId: string): MediaUpload | undefined {
	return database.prepare(`
		SELECT id, user_id, nominee_id, expected_size, chunk_count, created_at, updated_at
		FROM media_uploads
		WHERE id = ? AND user_id = ?
	`).get(uploadId, userId) as MediaUpload | undefined;
}

export function reserveMediaUploadChunk(
	userId: number,
	uploadId: string,
	chunkIndex: number,
	updatedAt: number,
	expiresAfter: number
): boolean {
	const reserve = database.transaction(() => {
		const upload = database.prepare(`
			UPDATE media_uploads SET updated_at = ?
			WHERE id = ? AND user_id = ? AND updated_at > ?
		`).run(updatedAt, uploadId, userId, expiresAfter);

		if (upload.changes !== 1)
			return false;

		database.prepare(`
			INSERT INTO media_upload_chunks (upload_id, chunk_index, size_bytes) VALUES (?, ?, -1)
		`).run(uploadId, chunkIndex);

		return true;
	});

	try {
		return reserve.immediate();
	} catch (error) {
		if (error instanceof Error && error.message.includes("UNIQUE constraint failed: media_upload_chunks.upload_id"))
			return false;

		throw error;
	}
}

export function completeMediaUploadChunk(uploadId: string, chunkIndex: number, sizeBytes: number): boolean {
	const result = database.prepare(`
		UPDATE media_upload_chunks SET size_bytes = ?
		WHERE upload_id = ? AND chunk_index = ? AND size_bytes = -1
	`).run(sizeBytes, uploadId, chunkIndex);

	return result.changes === 1;
}

export function removeMediaUploadChunk(uploadId: string, chunkIndex: number): void {
	database.prepare(`
		DELETE FROM media_upload_chunks WHERE upload_id = ? AND chunk_index = ?
	`).run(uploadId, chunkIndex);
}

export function listMediaUploadChunks(uploadId: string): MediaUploadChunk[] {
	return database.prepare(`
		SELECT chunk_index, size_bytes
		FROM media_upload_chunks
		WHERE upload_id = ?
		ORDER BY chunk_index
	`).all(uploadId) as MediaUploadChunk[];
}

export function saveUploadedMedia(
	userId: number,
	uploadId: string,
	media: NomineeMedia & { nominee_id: string }
): Pick<NomineeMedia, "id" | "mime_type">[] {
	const save = database.transaction(() => {
		const upload = database.prepare(`
			SELECT media_uploads.id
			FROM media_uploads
			JOIN nominees ON nominees.id = media_uploads.nominee_id
			JOIN categories ON categories.id = nominees.category_id
			JOIN awards ON awards.id = categories.award_id
			WHERE media_uploads.id = ? AND media_uploads.user_id = ? AND awards.status IN ('draft', 'closed')
		`).get(uploadId, userId);
		if (!upload)
			throw new Error("Upload session no longer exists");

		const previousMedia = database.prepare(`
			SELECT id, mime_type
			FROM nominee_media
			WHERE nominee_id = ?
		`).all(media.nominee_id) as Pick<NomineeMedia, "id" | "mime_type">[];

		database.prepare("DELETE FROM nominee_media WHERE nominee_id = ?").run(media.nominee_id);
		database.prepare(`
			INSERT INTO nominee_media (id, nominee_id, mime_type, size_bytes, created_at)
			VALUES (?, ?, ?, ?, ?)
		`).run(media.id, media.nominee_id, media.mime_type, media.size_bytes, media.created_at);

		const result = database.prepare(`
			DELETE FROM media_uploads WHERE id = ? AND user_id = ?
		`).run(uploadId, userId);

		if (result.changes !== 1)
			throw new Error("Upload session no longer exists");

		return previousMedia;
	});

	return save.immediate();
}

export function deleteMediaUpload(userId: number, uploadId: string): boolean {
	const result = database.prepare(`
		DELETE FROM media_uploads WHERE id = ? AND user_id = ?
	`).run(uploadId, userId);

	return result.changes === 1;
}

export function findExpiredMediaUploads(expiresAfter: number): MediaUpload[] {
	return database.prepare(`
		SELECT id, user_id, nominee_id, expected_size, chunk_count, created_at, updated_at
		FROM media_uploads
		WHERE updated_at <= ?
	`).all(expiresAfter) as MediaUpload[];
}

export function deleteExpiredMediaUpload(uploadId: string, expiresAfter: number): boolean {
	const result = database.prepare(`
		DELETE FROM media_uploads WHERE id = ? AND updated_at <= ?
	`).run(uploadId, expiresAfter);

	return result.changes === 1;
}

export function findMediaForOwner(user: User, mediaId: string): (NomineeMedia & { nominee_id: string }) | undefined {
	return database.prepare(`
		SELECT nominee_media.id, nominee_media.nominee_id, nominee_media.mime_type, nominee_media.size_bytes, nominee_media.created_at
		FROM nominee_media
		JOIN nominees ON nominees.id = nominee_media.nominee_id
		JOIN categories ON categories.id = nominees.category_id
		JOIN awards ON awards.id = categories.award_id
		WHERE nominee_media.id = ? AND awards.owner_user_id = ?
	`).get(mediaId, user.id) as (NomineeMedia & { nominee_id: string }) | undefined;
}
