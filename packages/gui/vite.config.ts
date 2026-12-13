import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';
import { defineConfig } from 'vite';
import { resolve } from 'path';
import svgr from 'vite-plugin-svgr';

// https://vite.dev/config/
export default defineConfig({
    // 部署到子路径时（如 GitHub Pages 项目站点 /Astratch/）由 VITE_BASE_PATH 指定，本地默认为根路径
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [react(), babel({ presets: [reactCompilerPreset()] }), svgr()],
    root: 'src',
    publicDir: resolve(import.meta.dirname, 'public'),
    server: {
        port: 10324,
    },
    css: {
        modules: {
            scopeBehaviour: 'local',
            generateScopedName: '[folder]_[local]_[hash:base64:5]',
            localsConvention: 'camelCaseOnly',
        },
    },
    resolve: {
        alias: {
            '@as': resolve(import.meta.dirname, 'src/assets'),
        },
    },
});
