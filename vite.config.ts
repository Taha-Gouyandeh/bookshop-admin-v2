import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { parseEnv } from './src/shared/config/env.ts'

export default defineConfig(({ mode }) => {
  parseEnv(loadEnv(mode, process.cwd()))
  return {
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [{ name: 'react-dom', test: /node_modules\/react-dom\// }],
          },
        },
      },
    },
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
  }
})
