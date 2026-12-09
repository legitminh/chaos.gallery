import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [sveltekit({ adapter: adapter() })],
  // visual.editor ships TypeScript sources; let Vite compile them like app code.
  optimizeDeps: { exclude: ['visual.editor'] }
});
