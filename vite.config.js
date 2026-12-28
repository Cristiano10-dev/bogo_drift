import { defineConfig } from 'vite';
// cssMinify: el minificador funde font-stretch en porcentaje dentro de `font` y la regla queda inválida
export default defineConfig({ base: './', build: { target: 'es2023', chunkSizeWarningLimit: 900, assetsInlineLimit: 0, cssMinify: false } });
