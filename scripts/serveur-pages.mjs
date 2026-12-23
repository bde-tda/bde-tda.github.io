/* Sert dist/ comme GitHub Pages : redirection vers /dossier/, et 404.html avec un code 404. Pour tester avant de publier. */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const base = `/${(process.env.BASE_PATH ?? '').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/')
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml' }
const port = Number(process.env.PORT ?? 4173)

createServer(async (req, res) => {
  const chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const envoyer = async (fichier, code) => {
    res.writeHead(code, { 'content-type': types[extname(fichier)] ?? 'application/octet-stream' })
    res.end(await readFile(fichier))
  }
  if (!chemin.startsWith(base)) return envoyer('dist/404.html', 404)
  const fichier = join('dist', normalize(`/${chemin.slice(base.length)}`))
  const infos = await stat(fichier).catch(() => null)
  if (infos?.isFile()) return envoyer(fichier, 200)
  if (infos?.isDirectory() && (await stat(join(fichier, 'index.html')).catch(() => null))) {
    if (!chemin.endsWith('/')) {
      res.writeHead(301, { location: `${chemin}/` })
      return res.end()
    }
    return envoyer(join(fichier, 'index.html'), 200)
  }
  return envoyer('dist/404.html', 404)
}).listen(port, () => console.log(`http://localhost:${port}${base}`))
