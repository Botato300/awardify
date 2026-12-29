import type { RequestHandler } from "./$types";
import { finishMediaUpload, UploadError } from "#/services/media-uploads.server.ts";

export const POST: RequestHandler = async ({ locals, params }) => {
	const user = locals.user!;

	try {
		const video = await finishMediaUpload(user.id, params.uploadId);
		return Response.json({ id: video.id }, { status: 201 });
	} catch (error) {
		if (error instanceof UploadError)
			return Response.json({ message: error.message }, { status: error.status });

		console.error("Media processing failed:", error);
		return Response.json({ message: "No se pudo procesar el archivo. Intenta de nuevo." }, { status: 500 });
	}
};
