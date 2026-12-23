import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Sur GitHub Pages, BASE_PATH vient du workflow. Ailleurs, le site est à la racine.
const base = `/${(process.env.BASE_PATH ?? '').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/')

export default defineConfig({
  base,
  plugins: [react()],
  build: { target: ['es2022', 'safari16.4'] },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
})
