import { defineConfig } from 'vite';

// relative paths: the app is opened from files bundled inside Android and iOS
export default defineConfig({ base: './', build: { target: 'es2022' } });
