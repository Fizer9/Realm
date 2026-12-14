// Run after npm run build. Uses a fresh test identifier, frontend and data profile.
import {spawn,spawnSync} from 'node:child_process'
import {cp,mkdir,readFile,readdir,writeFile,copyFile,mkdtemp} from 'node:fs/promises'
import {resolve,join,relative} from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'

const run=randomUUID()
const build=await mkdtemp(resolve('src-tauri/target/living-smoke-')),site=join(build,'site')
const root=join(build,'local.realm.archmage.storage-smoke',run,'realms-of-mastery-data')
await cp('dist',site,{recursive:true})
await copyFile('tests/native/living-smoke-client.js',join(site,'living-smoke-client.js'))
const index=join(site,'index.html')
await writeFile(index,(await readFile(index,'utf8')).replace('</body>','<script type="module" src="/living-smoke-client.js"></script></body>'))
const config=join(build,'smoke.json')
await writeFile(config,JSON.stringify({identifier:'local.realm.archmage.storage-smoke',build:{frontendDist:relative(resolve('src-tauri'),site).split('\\').join('/'),beforeBuildCommand:''}}))
const built=spawnSync(process.execPath,[resolve('node_modules/@tauri-apps/cli/tauri.js'),'build','--debug','--no-bundle','--config',config],{stdio:'inherit',windowsHide:true})
if(built.status!==0)throw Error('Сборка smoke завершилась ошибкой '+built.status)
const exe=join(build,'library-smoke.exe')
await copyFile('src-tauri/target/debug/realms-of-mastery.exe',exe)
const webview=join(build,'webview');await mkdir(webview)
async function phase(name){
  const child=spawn(exe,[],{stdio:'inherit',windowsHide:true,env:{...process.env,REALM_SMOKE_PROFILE:run,WEBVIEW2_USER_DATA_FOLDER:webview,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:name==='smoke-phase-two'?'--force-device-scale-factor=1.25':''}})
  try{
    const end=Date.now()+50000
    while(Date.now()<end){
      if(child.exitCode!==null)throw Error('WebView2 завершился с кодом '+child.exitCode)
      const dir=join(root,'knowledge','grimoires')
      const files=await readdir(dir).catch(()=>[])
      for(const file of files.filter(f=>f.endsWith('.json'))){
        const item=JSON.parse(await readFile(join(dir,file),'utf8'))
        if(item.title.startsWith('smoke-error'))throw Error(item.title)
        if(item.title===name)return
      }
      await delay(180)
    }
    throw Error('Не получен результат '+name+' в '+root)
  }finally{
    const ended=new Promise(r=>child.once('exit',r))
    if(child.exitCode===null&&child.kill())await ended
  }
}
await phase('smoke-phase-one')
const pages=join(root,'knowledge','pages')
const [file]=await readdir(pages)
assert.match(await readFile(join(pages,file),'utf8'),/\*\*Проверка созвездия\*\*/)
await phase('smoke-phase-two')
assert.match(await readFile(join(pages,file),'utf8'),/\.\.\/\.\.\/attachments\/[a-f0-9-]+\.png/)
console.log('PASS WebView2: создание, форматирование, диск, перезапуск, PNG, история, корзина и восстановление')

