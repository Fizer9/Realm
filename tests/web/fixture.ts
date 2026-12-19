import {test as base,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {resolve,sep,extname} from 'node:path'

export {expect}
// The packaged frontend can run entirely through the browser's request router
// on hosts where a local HTTP listener is unavailable.
export const test=base.extend<{packagedSite:void}>({
  packagedSite:[async({context},use)=>{
    if(process.env.REALM_TEST_DIST==='1'){
      const root=resolve('dist')
      const types:Record<string,string>={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'}
      await context.route('http://127.0.0.1:1420/**',async route=>{
        const name=new URL(route.request().url()).pathname
        const file=resolve(root,'.'+(name==='/'?'/index.html':name))
        if(!file.startsWith(root+sep))return route.abort()
        try{await route.fulfill({contentType:types[extname(file)]??'application/octet-stream',body:await readFile(file)})}catch{await route.fulfill({status:404})}
      })
    }
    await use()
  },{auto:true}]
})

