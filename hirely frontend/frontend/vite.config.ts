import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      {
        name: 'copy-static-site-files',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) return;

          const staticFiles = ['styles.css', 'main.js', 'intro.css', 'intro.js', 'matrix.js', 'agent.html'];
          for (const file of staticFiles) {
            const src = path.resolve(__dirname, file);
            if (fs.existsSync(src)) {
              fs.copyFileSync(src, path.resolve(distDir, file));
            }
          }

          for (const dir of ['assets', 'fonts']) {
            const srcDir = path.resolve(__dirname, dir);
            if (fs.existsSync(srcDir)) {
              fs.cpSync(srcDir, path.resolve(distDir, dir), {
                recursive: true,
                force: true,
              });
            }
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          agent: path.resolve(__dirname, 'agent.html'),
        },
      },
    },
    server: {
      port: 5173,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    envDir: '.',
  };
});
