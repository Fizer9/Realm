// Build a packaged app with a test-only client. The test uses no network listener.
import {spawnSync} from 'node:child_process'
import {copyFile,cp,mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {resolve,join,relative} from 'node:path'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=await mkdtemp(resolve('src-tauri/target/experience-')),site=join(dir,'site')
await cp('dist',site,{recursive:true})
await copyFile('tests/native/experience-client.js',join(site,'experience.js'))
const html=join(site,'index.html')
await writeFile(html,(await readFile(html,'utf8')).replace('</body>','<script type="module" src="/experience.js"></script></body>'))
const config=join(dir,'smoke.json')
await writeFile(config,JSON.stringify({identifier:'local.realm.archmage.storage-smoke',build:{frontendDist:relative(resolve('src-tauri'),site).split('\\').join('/'),beforeBuildCommand:''}}))
const run=(cmd,args)=>assert.equal(spawnSync(cmd,args,{stdio:'inherit',windowsHide:true}).status,0)
run(process.execPath,['node_modules/@tauri-apps/cli/tauri.js','build','--debug','--no-bundle','--config',config])
await copyFile('src-tauri/target/debug/realms-of-mastery.exe',join(dir,'experience.exe'))
await mkdir('docs/living-library-143',{recursive:true})
const profile=randomUUID()
for(const phase of [1,2])run('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File','tests/native/capture-experience.ps1',dir,profile,String(phase)])
console.log('PASS Windows: grouped drag, cabinet settings, volume reader and restart')
