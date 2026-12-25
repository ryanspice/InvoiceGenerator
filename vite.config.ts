import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	// Lets the editor read your details while it runs on your computer
	server: { fs: { allow: ['my-details.json'] } }
});
