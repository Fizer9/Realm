import {expect,test} from 'vitest'
import {between,defaults,growth,ordered,width,type Item} from '../../src/domain/collection'
import {heights} from '../../src/ui/collectionLabels'

test('автоматический рост, пределы и независимые ручные размеры',()=>{
  expect(width(defaults,0)).toBe(growth.min)
  expect(width(defaults,500)).toBeGreaterThan(width(defaults,50))
  expect(width(defaults,500)).toBeLessThan(width(defaults,10000))
  expect(width(defaults,1e8)).toBe(growth.max)
  expect(width({...defaults,height:'tall'},500)).toBe(width(defaults,500))
  expect(heights.tall).toBeGreaterThan(heights.normal)
  expect(width({...defaults,thickness:'manual',manualWidth:31},1e8)).toBe(31)
})
test('детерминированный порядок сохраняется при вставках и перемещениях',()=>{
  let l='7',r='8'
  for(let i=0;i<100;i++){const middle=between('0123456789abcdef0123456789abcdef',l,r);expect(middle>l&&middle<r).toBe(true);if(i%2)l=middle;else r=middle}
  const left=between('0123456789abcdef0123456789abcdef','',l),right=between('0123456789abcdef0123456789abcdef',r,'')
  expect(left<l&&right>r).toBe(true)
  const items=[{id:'c',place:{parent:'other',order:'8'}},{id:'a',place:{parent:'shelf',order:right}},{id:'b',place:{parent:'shelf',order:left}}] as Item[]
  expect(ordered(items,'shelf').map(i=>i.id)).toEqual(['b','a'])
})

