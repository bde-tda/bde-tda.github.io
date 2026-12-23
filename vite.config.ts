import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Sur GitHub Pages, BASE_PATH vient du workflow. Ailleurs, le site est à la racine.
const base = `/${(process.env.BASE_PATH ?? '').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/')

/** Colle les guillemets à leur mot : « Badges » ne se coupe jamais en fin de ligne. */
const guillemets: Plugin = {
  name: 'guillemets',
  enforce: 'pre',
  transform: (code, id) => (/\/(src|tests)\/.*\.tsx?$/.test(id) ? { code: code.replaceAll('« ', '«\u00a0').replaceAll(' »', '\u00a0»'), map: null } : null),
}

export default defineConfig({
  base,
  plugins: [guillemets, react()],
  build: { target: ['es2022', 'safari16.4'] },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
})
