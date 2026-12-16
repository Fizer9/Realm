import {fromBase64,toBase64,type Bytes} from './wire'

function sha(value:unknown):string {
  if(typeof value!=='string'||!/^[0-9a-f]{40}$/.test(value)) throw Error('Неверный SHA GitHub')
  return value
}

export async function github(repository:string,token:string) {
  const repo=repository.trim()
  if(!/^[\w-]+\/[\w.-]+$/.test(repo)||['.','..'].includes(repo.split('/')[1]))throw Error('Укажите владельца и репозиторий')
  if(!token.trim())throw Error('Введите токен GitHub')
  const base='/repos/'+repo

  async function request(path:string,method='GET',data?:unknown) {
    const response=await fetch('https://api.github.com'+path,{
      method,cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
      headers:{Authorization:'Bearer '+token.trim(),Accept:'application/vnd.github+json',
        ...(data?{'Content-Type':'application/json'}:{})},
      body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(30000),
    })
    if(!response.ok) {
      const messages:Record<number,string>={
        401:'Токен GitHub недействителен или истёк',
        403:'Проверьте права токена и лимит запросов GitHub',
        404:'Проверьте имя репозитория, доступ токена и наличие начального коммита',
        409:'Проверьте начальный коммит и повторите синхронизацию',
        422:'Ветка изменилась или GitHub отклонил запись. Повторите синхронизацию.',
      }
      throw Error(messages[response.status]??'Ошибка GitHub '+response.status)
    }
    return response.json()
  }

  const user=await request('/user')
  async function verify(expected?:string) {
    const meta=await request(base)
    if(meta.private!==true || !Number.isSafeInteger(meta.id) ||
      !Number.isSafeInteger(user.id) || meta.owner?.id!==user.id ||
      meta.full_name?.toLowerCase()!==repo.toLowerCase() || (expected && expected!==String(meta.id)))
      throw Error('Выберите собственный приватный репозиторий GitHub')
    return meta
  }
  const meta=await verify()
  const identity=String(meta.id)
  const branch=meta.default_branch.split('/').map(encodeURIComponent).join('/')
  const ref=async()=>sha((await request(base+'/git/ref/heads/'+branch)).object.sha)
  async function snapshot(head:string) {
    const root=sha((await request(base+'/git/commits/'+sha(head))).tree.sha)
    const tree=await request(base+'/git/trees/'+root+'?recursive=1')
    if(tree.truncated!==false || !Array.isArray(tree.tree))throw Error('GitHub вернул неполное дерево файлов')
    const files=new Map<string,string>()
    for(const row of tree.tree) {
      if(!row.path.startsWith('realms-v1/')||row.type==='tree')continue
      if(row.mode!=='100644'||row.type!=='blob'||row.size>4*1024*1024+256)throw Error('Неверный файл в репозитории')
      files.set(row.path,sha(row.sha))
    }
    return {head,root,files}
  }
  async function blob(id:string) {
    const data=await request(base+'/git/blobs/'+sha(id))
    if(data.encoding!=='base64'||data.sha!==id||typeof data.content!=='string')throw Error('Неизвестный формат данных GitHub')
    return fromBase64(data.content)
  }
  async function write(path:string,data:unknown) {
    await verify(identity)
    return sha((await request(base+'/git/'+path,'POST',data)).sha)
  }
  async function publish(tree:Awaited<ReturnType<typeof snapshot>>,changes:Map<string,Bytes|null>) {
    if(await ref()!==tree.head)throw Error('Ветка изменилась. Повторите синхронизацию.')
    const entries=[]
    for(const [path,bytes] of changes) {
      const oid=bytes?await write('blobs',{content:toBase64(bytes),encoding:'base64'}):null
      entries.push({path,mode:'100644',type:'blob',sha:oid})
      if(oid)tree.files.set(path,oid)
      else tree.files.delete(path)
    }
    const root=await write('trees',{base_tree:tree.root,tree:entries})
    const head=await write('commits',{message:'Realms: update personal library',tree:root,parents:[tree.head]})
    await verify(identity)
    await request(base+'/git/refs/heads/'+branch,'PATCH',{sha:head,force:false})
  }
  async function history(path:string) {
    const list=await request(base+'/commits?per_page=20&path='+encodeURIComponent(path))
    return list.map((item:{sha:string;commit:{committer:{date:string}}})=>({id:sha(item.sha),date:item.commit.committer.date}))
  }
  return {identity,repo:meta.full_name as string,ref,snapshot,blob,publish,history}
}
