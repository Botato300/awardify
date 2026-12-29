import type { RequestHandler } from "./$types";
import { cancelMediaUpload, UploadError } from "#/services/media-uploads.server.ts";

export const DELETE: RequestHandler = async ({ locals, params }) => {
	const user = locals.user!;

	try {
		await cancelMediaUpload(user.id, params.uploadId);

		return new Response(null, { status: 204 });
	} catch (error) {
		if (error instanceof UploadError)
			return Response.json({ message: error.message }, { status: error.status });

		console.error("Media upload cleanup failed:", error);

		return Response.json({ message: "No se pudo limpiar la subida. Intenta de nuevo." }, { status: 500 });
	}
};
