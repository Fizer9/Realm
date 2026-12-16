import { createHash } from 'node:crypto'
import { copyFile, readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { build } from 'vite'

const output = 'dist-pages'
await build({
  mode: 'pages',
  base: '/Realm/',
  publicDir: 'web/public',
  build: { outDir: output },
  plugins: [{
    name: 'realm-install',
    transformIndexHtml() {
      return [
        { tag: 'link', attrs: { rel: 'icon', href: './icon.svg' } },
        { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' } },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './icon.png' } },
      ]
    },
  }],
})

await copyFile('src-tauri/icons/icon.png', output + '/icon.png')
const worker = await readFile('web/service-worker.js', 'utf8')
const files = await readdir(output, { recursive: true, withFileTypes: true })
const assets = files.filter(file => file.isFile())
  .map(file => relative(output, join(file.parentPath, file.name)).replaceAll('\\', '/'))
  .sort()
const hash = createHash('sha256').update(worker)
for (const asset of assets) {
  hash.update(asset).update(await readFile(join(output, asset)))
}
const version = hash.digest('hex').slice(0, 16)
const index = join(output, 'index.html')
const html = await readFile(index, 'utf8')
await writeFile(index, html.replace('</head>', `  <meta name="realm-version" content="${version}">\n  </head>`))
const urls = assets.map(asset => './' + asset)
await writeFile(output + '/sw.js',
  `const version = '${version}'\nconst assets = ${JSON.stringify(urls)}\n${worker}`)
