import { defineConfig, loadEnv } from "vite";
import adapter from "@sveltejs/adapter-node";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), "");

	const PORT = Number.parseInt(env.PORT, 10) || 8578;
	const HOST = env.HOST || env.IP || "localhost";

	return {
		plugins: [
			tailwindcss(),
			sveltekit({
				compilerOptions: {

					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes("node_modules") ? undefined : true
				},
				adapter: adapter({ out: "build" })
			})
		],
		server: {
			host: HOST,
			port: PORT
		},
		preview: {
			host: HOST,
			port: PORT
		}
	};
});
