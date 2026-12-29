import { randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open, readdir, rename, rm, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileTypeFromFile } from "file-type";
import type { NomineeMedia } from "#/models/award.ts";
import { MEDIA_UPLOAD_TTL } from "#/models/uploads.server.ts";
import { MAX_IMAGE_SIZE, MAX_VIDEO_SIZE } from "./upload-limits";
import {
	completeMediaUploadChunk,
	deleteExpiredMediaUpload,
	deleteMediaUpload,
	findExpiredMediaUploads,
	findMediaUpload,
	insertMediaUpload,
	listMediaUploadChunks,
	removeMediaUploadChunk,
	reserveMediaUploadChunk,
	saveUploadedMedia
} from "#/models/uploads.server.ts";

export const MEDIA_CHUNK_SIZE = 8 * 1024 * 1024;
const uploadsDirectory = resolve(process.cwd(), "data", "uploads");
const stagingDirectory = join(uploadsDirectory, ".staging");
const filesDirectory = join(uploadsDirectory, "files");
const allowedMimeTypes: NomineeMedia["mime_type"][] = ["video/mp4", "video/webm", "image/png", "image/jpeg", "image/webp", "image/avif"];

function isAllowedMimeType(mimeType: string): mimeType is NomineeMedia["mime_type"] {
	return allowedMimeTypes.includes(mimeType as NomineeMedia["mime_type"]);
}

export class UploadError extends Error {
	constructor(message: string, public status: number) {
		super(message);
	}
}

function stagingPath(uploadId: string): string {
	return join(stagingDirectory, uploadId);
}

function partialFilePath(uploadId: string): string {
	return join(stagingPath(uploadId), "media.partial");
}

function expectedChunkSize(uploadSize: number, chunkCount: number, chunkIndex: number): number {
	if (chunkIndex < chunkCount - 1)
		return MEDIA_CHUNK_SIZE;

	return uploadSize - MEDIA_CHUNK_SIZE * (chunkCount - 1);
}

export async function createMediaUpload(
	userId: number,
	nomineeId: string,
	fileSize: number
): Promise<{ id: string; chunkSize: number; chunkCount: number }> {
	if (!Number.isSafeInteger(fileSize) || fileSize < 1)
		throw new UploadError("El archivo está vacío o tiene un tamaño inválido.", 400);

	if (fileSize > MAX_VIDEO_SIZE)
		throw new UploadError("El tamaño máximo permitido por video es 300 MB.", 413);

	const id = randomUUID();
	const chunkCount = Math.ceil(fileSize / MEDIA_CHUNK_SIZE);
	const now = Date.now();
	const directory = stagingPath(id);
	await mkdir(directory, { recursive: true });

	try {
		const partialFile = await open(partialFilePath(id), "wx");
		await partialFile.close();

		const inserted = insertMediaUpload(id, userId, nomineeId, fileSize, chunkCount, now);
		if (!inserted)
			throw new UploadError("No se encontró el nominado o no tienes permiso para modificarlo.", 404);
	} catch (error) {
		await rm(directory, { recursive: true, force: true });
		throw error;
	}

	return { id, chunkSize: MEDIA_CHUNK_SIZE, chunkCount };
}

export async function saveMediaUploadChunk(
	userId: number,
	uploadId: string,
	chunkIndex: number,
	body: ReadableStream<Uint8Array> | null,
	contentLength: string | null
): Promise<void> {
	const upload = findMediaUpload(userId, uploadId);
	if (!upload)
		throw new UploadError("No se encontró la carga.", 404);

	const now = Date.now();
	if (upload.updated_at <= now - MEDIA_UPLOAD_TTL)
		throw new UploadError("La carga venció. Inicia una nueva.", 410);

	if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex >= upload.chunk_count)
		throw new UploadError("El número de fragmento no es válido.", 400);

	const expectedSize = expectedChunkSize(upload.expected_size, upload.chunk_count, chunkIndex);
	if (contentLength !== null && Number(contentLength) !== expectedSize)
		throw new UploadError("El tamaño del fragmento no coincide con lo esperado.", 400);

	const reserved = reserveMediaUploadChunk(userId, uploadId, chunkIndex, now, now - MEDIA_UPLOAD_TTL);
	if (!reserved)
		throw new UploadError("Este fragmento ya se está cargando o ya fue recibido.", 409);

	if (!body) {
		removeMediaUploadChunk(uploadId, chunkIndex);
		throw new UploadError("El fragmento no contiene datos.", 400);
	}

	const directory = stagingPath(uploadId);
	const temporaryPath = join(directory, `${chunkIndex}.${randomUUID()}.part`);
	let receivedBytes = 0;

	const sizeLimit = new Transform({
		transform(chunk: Buffer, _encoding, callback) {
			receivedBytes += chunk.length;
			if (receivedBytes > expectedSize) {
				callback(new UploadError("El fragmento supera el tamaño esperado.", 413));
				return;
			}

			callback(null, chunk);
		}
	});

	try {
		await pipeline(Readable.from(body as AsyncIterable<Uint8Array>), sizeLimit, createWriteStream(temporaryPath, { flags: "wx" }));
		if (receivedBytes !== expectedSize)
			throw new UploadError("El fragmento llegó incompleto.", 400);

		const partialFile = await open(partialFilePath(uploadId), "r+");
		try {
			let position = chunkIndex * MEDIA_CHUNK_SIZE;
			for await (const chunk of createReadStream(temporaryPath)) {
				let chunkOffset = 0;
				while (chunkOffset < chunk.length) {
					const result = await partialFile.write(chunk, chunkOffset, chunk.length - chunkOffset, position);
					if (result.bytesWritten === 0)
						throw new Error("Could not write the uploaded chunk");

					chunkOffset += result.bytesWritten;
					position += result.bytesWritten;
				}
			}
		} finally {
			await partialFile.close();
		}

		if (!completeMediaUploadChunk(uploadId, chunkIndex, receivedBytes))
			throw new UploadError("La sesión de carga dejó de estar disponible.", 410);
	} catch (error) {
		await rm(temporaryPath, { force: true });
		removeMediaUploadChunk(uploadId, chunkIndex);
		throw error;
	}
}

export async function finishMediaUpload(userId: number, uploadId: string): Promise<NomineeMedia> {
	const upload = findMediaUpload(userId, uploadId);
	if (!upload)
		throw new UploadError("No se encontró la carga.", 404);

	if (upload.updated_at <= Date.now() - MEDIA_UPLOAD_TTL)
		throw new UploadError("La carga venció. Inicia una nueva.", 410);

	const chunks = listMediaUploadChunks(uploadId);
	if (chunks.length !== upload.chunk_count || chunks.some((chunk, index) =>
		chunk.chunk_index !== index || chunk.size_bytes !== expectedChunkSize(upload.expected_size, upload.chunk_count, index)
	))
		throw new UploadError("Faltan fragmentos o alguno está incompleto.", 400);

	const staging = stagingPath(uploadId);
	let finalPath: string | undefined;
	let saved = false;

	try {
		const partialFile = partialFilePath(uploadId);
		const fileInfo = await stat(partialFile);
		if (fileInfo.size !== upload.expected_size)
			throw new UploadError("El tamaño final no coincide con el archivo original.", 400);

		const fileType = await fileTypeFromFile(partialFile);
		if (!fileType || !isAllowedMimeType(fileType.mime))
			throw new UploadError("Formato no admitido. Usa MP4, WebM, PNG, JPG, WebP o AVIF.", 415);
		if (fileType.mime.startsWith("image/") && fileInfo.size > MAX_IMAGE_SIZE)
			throw new UploadError("El tamaño máximo permitido por imagen es 5 MB.", 413);

		const media: NomineeMedia & { nominee_id: string } = {
			id: randomUUID(),
			nominee_id: upload.nominee_id,
			mime_type: fileType.mime,
			size_bytes: fileInfo.size,
			created_at: Date.now()
		};
		const extension = `.${fileType.ext}`;

		await mkdir(filesDirectory, { recursive: true });
		finalPath = join(filesDirectory, `${media.id}${extension}`);
		await rename(partialFile, finalPath);
		const previousMedia = saveUploadedMedia(userId, uploadId, media);
		saved = true;
		await removeMediaFiles(previousMedia, []);
		await rm(staging, { recursive: true, force: true }).catch((error) => {
			console.error("Could not remove completed upload chunks:", error);
		});

		return media;
	} catch (error) {
		if (finalPath && !saved) {
			await rename(finalPath, partialFilePath(uploadId)).catch((restoreError) => {
				console.error("Could not restore uploaded media after a failed save:", restoreError);
			});
		}

		if (error instanceof UploadError && (error.status === 415 || error.status === 413)) {
			deleteMediaUpload(userId, uploadId);
			await rm(staging, { recursive: true, force: true });
		}

		throw error;
	}
}

export async function cancelMediaUpload(userId: number, uploadId: string): Promise<void> {
	if (!deleteMediaUpload(userId, uploadId))
		throw new UploadError("No se encontró la carga.", 404);

	await rm(stagingPath(uploadId), { recursive: true, force: true });
}

export function getMediaFilePath(media: Pick<NomineeMedia, "id" | "mime_type">): string {
	const extensions: Record<NomineeMedia["mime_type"], string> = {
		"video/mp4": ".mp4", "video/webm": ".webm", "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "image/avif": ".avif"
	};
	const extension = extensions[media.mime_type];
	return join(filesDirectory, `${media.id}${extension}`);
}

export async function removeMediaFiles(
	media: Pick<NomineeMedia, "id" | "mime_type">[],
	uploadIds: string[]
): Promise<void> {
	const results = await Promise.allSettled([
		...media.map((file) => rm(getMediaFilePath(file), { force: true })),
		...uploadIds.map((uploadId) => rm(stagingPath(uploadId), { recursive: true, force: true }))
	]);

	for (const result of results) {
		if (result.status === "rejected")
			console.error("Could not remove media files:", result.reason);
	}
}

let cleanupInProgress = false;

export async function cleanupExpiredMediaUploads(): Promise<void> {
	if (cleanupInProgress)
		return;

	cleanupInProgress = true;
	try {
		const expiresAfter = Date.now() - MEDIA_UPLOAD_TTL;
		for (const upload of findExpiredMediaUploads(expiresAfter)) {
			if (deleteExpiredMediaUpload(upload.id, expiresAfter))
				await rm(stagingPath(upload.id), { recursive: true, force: true });
		}

		for (const entry of await readdir(stagingDirectory, { withFileTypes: true }).catch(() => [])) {
			if (!entry.isDirectory())
				continue;

			const directory = join(stagingDirectory, entry.name);
			const details = await stat(directory).catch(() => null);
			if (details && details.mtimeMs <= expiresAfter)
				await rm(directory, { recursive: true, force: true });
		}
	} finally {
		cleanupInProgress = false;
	}
}

type CleanupGlobal = typeof globalThis & {
	awardifyMediaUploadCleanup?: ReturnType<typeof setInterval>;
};

export function startMediaUploadCleanup(): void {
	const cleanupGlobal = globalThis as CleanupGlobal;
	if (cleanupGlobal.awardifyMediaUploadCleanup)
		return;

	void cleanupExpiredMediaUploads().catch((error) => console.error("Upload cleanup failed:", error));
	cleanupGlobal.awardifyMediaUploadCleanup = setInterval(() => {
		void cleanupExpiredMediaUploads().catch((error) => console.error("Upload cleanup failed:", error));
	}, 10 * 60 * 1000);
	cleanupGlobal.awardifyMediaUploadCleanup.unref();
}
