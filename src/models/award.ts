export type Award = {
	id: string;
	name: string;
	created_at: number;
	status: "draft" | "open" | "closed";
	public_token: string | null;
};

export type Category = {
	id: string;
	name: string;
	created_at: number;
};

export type Nominee = {
	id: string;
	name: string;
	created_at: number;
};

export type NomineeMedia = {
	id: string;
	mime_type: "video/mp4" | "video/webm" | "image/png" | "image/jpeg" | "image/webp" | "image/avif";
	size_bytes: number;
	created_at: number;
};

export type AwardManagement = Award & {
	categories: (Category & {
		nominees: (Nominee & { media: NomineeMedia[] })[];
	})[];
};

export type PublicAward = Pick<Award, "name" | "status"> & {
	categories: (Category & {
		nominees: (Nominee & { media: NomineeMedia[] })[];
	})[];
};
