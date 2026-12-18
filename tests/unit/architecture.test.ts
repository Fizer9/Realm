import {readFileSync, readdirSync} from 'node:fs'
import {dirname, relative, resolve, sep} from 'node:path'
import {parseSync} from 'vite'
import {expect, test} from 'vitest'

const root = resolve('src')
const allowed:Record<string,string[]> = {
  domain:['domain'],
  application:['domain','application'],
  storage:['domain','application','storage','formats'],
  system:['system'],
  formats:['formats'],
}

test('library dependencies point inward, including type imports and re-exports', () => {
  const violations:string[] = []
  for (const file of readdirSync(root,{recursive:true,encoding:'utf8'})) {
    if (!/\.tsx?$/.test(file)) continue
    const layer = file.split(sep)[0]
    const path = resolve(root,file)
    const source = readFileSync(path,'utf8')
    const {module} = parseSync(file, source)
    const imports = [
      ...module.staticImports.map(i => i.moduleRequest.value),
      ...module.staticExports.flatMap(e => e.entries.flatMap(i => i.moduleRequest?.value ?? [])),
      ...module.dynamicImports.map(({moduleRequest:r}) => source.slice(r.start+1,r.end-1)),
    ]
    for (const name of imports) {
      const target = name.startsWith('.') ? relative(root,resolve(dirname(path),name)).split(sep)[0] : 'external'
      const core = layer === 'application' || layer === 'domain'
      if (allowed[layer] && (core || target !== 'external') && !allowed[layer].includes(target)) {
        violations.push(file+' imports '+name)
      }
      if (target === 'storage' && layer !== 'storage' && layer !== 'composition') violations.push(file+' bypasses the repository via '+name)
      if (target === 'composition' && layer !== 'main.tsx' && layer !== 'composition') violations.push(file+' imports the composition root')
      if (name.startsWith('@tauri-apps/') && !['system','storage'].includes(layer)) violations.push(file+' directly imports '+name)
    }
  }
  expect(violations).toEqual([])
})
