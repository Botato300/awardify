import { randomBytes, createHash } from "node:crypto";
import database from "../src/db/database.server.ts";

class InvitationInputError extends Error { }

const INVITATION_LIFETIME_DAYS = 3;

try {
	const baseUrl = process.env.APP_URL;

	if (!baseUrl)
		throw new InvitationInputError("Indica la URL pública con APP_URL en .env");

	let url: URL;
	try {
		url = new URL(baseUrl);
	} catch {
		throw new InvitationInputError("La URL pública no es válida.");
	}

	const token = randomBytes(32).toString("base64url");
	const tokenHash = createHash("sha256").update(token).digest("hex");
	const createdAt = Date.now();
	const expiresAt = createdAt + INVITATION_LIFETIME_DAYS * 24 * 60 * 60 * 1000;

	database.prepare(`
		INSERT INTO invitations (token_hash, expires_at, created_at) VALUES (?, ?, ?)
	`).run(tokenHash, expiresAt, createdAt);

	url.pathname = `${url.pathname.replace(/\/$/, "")}/register/${token}`;
	url.search = "";
	url.hash = "";
	console.log(`Invitación válida hasta ${new Date(expiresAt).toISOString()}:\n${url.toString()}`);
} catch (error) {
	console.error(error instanceof InvitationInputError ? error.message : "No se pudo crear la invitación.");
	process.exitCode = 1;
}
