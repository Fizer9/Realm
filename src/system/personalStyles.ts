const key='realm.bookStyles'
export const deviceStyleStore={
  read:()=>localStorage.getItem(key),
  write:(data:string)=>localStorage.setItem(key,data)
}
