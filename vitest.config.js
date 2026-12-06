import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webappModules = path.resolve(__dirname, 'apps/playpal-webapp/node_modules');

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      react: path.join(webappModules, 'react'),
      'react-dom': path.join(webappModules, 'react-dom'),
      'react/jsx-runtime': path.join(webappModules, 'react/jsx-runtime'),
      'react/jsx-dev-runtime': path.join(webappModules, 'react/jsx-dev-runtime'),
      '@fortawesome/react-fontawesome': path.join(webappModules, '@fortawesome/react-fontawesome'),
      '@fortawesome/free-solid-svg-icons': path.join(webappModules, '@fortawesome/free-solid-svg-icons'),
      '@fortawesome/fontawesome-svg-core': path.join(webappModules, '@fortawesome/fontawesome-svg-core'),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.{js,jsx}'],
    reporters: ['default', 'json'],
    outputFile: './reports/vitest-report.json',
  },
});
