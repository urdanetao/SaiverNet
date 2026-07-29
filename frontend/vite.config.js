import { defineConfig } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'

// https://vite.dev/config/
export default defineConfig({
    plugins: [
        react(),
        babel({ presets: [reactCompilerPreset()] })
    ],
    server: {
        proxy: {
            '/api.php': {
                target: 'http://localhost',
                changeOrigin: true,
                rewrite: () => '/smartsoft/saivernet/api.php',
            },
        },
    },
    base: './'
});
