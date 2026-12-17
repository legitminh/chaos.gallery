import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// BASE_PATH serves the app from a subfolder, e.g. /chaos.gallery on GitHub Pages (legitminh.com/chaos.gallery).
const configuredBase = (process.env.BASE_PATH ?? '').replace(/^\/+|\/+$/g, '');
const base: '' | `/${string}` = configuredBase ? `/${configuredBase}` : '';

export default defineConfig({
  plugins: [sveltekit({ adapter: adapter(), paths: { base, relative: true } })],
  // visual.editor ships TypeScript sources; let Vite compile them like app code.
  optimizeDeps: { exclude: ['visual.editor'] }
});
