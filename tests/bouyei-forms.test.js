import { expect, test } from 'bun:test'
import { bouyeiTables } from '../scripts/sources/extended.mjs'
import { binaryParts } from '../src/role-source.js'
import { parseRccExport } from '../app/lib/rcc-data.js'
import { indexReadings } from '../app/lib/series.js'
import { compareForms, filterForms, formFilters, formQuery, isBouyeiFormsQuery } from '../app/lib/bouyei-forms.js'

// 字統網, G布依 (2026-12-17), https://zi.tools/api/ma/ma/bouyei.json
const {entries,formReadings} = bouyeiTables([
  ['heems.0','⿰大声'],['heems.0','⿰大声'],
  ['dengh.1','⿺色𠁡'],['dengx.0','𠁡'],['dengx.1','⿺色𠁡'],
  ['iel.0','𦬎'],['iel.1','⿰手𦬎'],['yeal.0','𦬎'],['yeal.1','⿰手𦬎'],
  ['xiangs.0','⿰月丈'],['xiangs.2','丈'],
])
const readings = indexReadings(entries.map(([code,char]) => ({code,chars:[char]})))
const forms = compareForms([...formReadings].map(([form,codes]) => [form,...codes]),readings)

test('source descriptions stay out of the encoded table and retain distinct readings', () => {
  expect(entries).toEqual([['dengx','𠁡'],['iel','𦬎'],['yeal','𦬎'],['xiangs','丈']])
  expect(forms).toHaveLength(4)
  expect(forms.at(-1)).toEqual({form:'⿰大声',shared:false,matches:[{code:'heems',parts:[]}]})
  expect(forms[1].matches).toEqual([{code:'iel',parts:['𦬎']},{code:'yeal',parts:['𦬎']}])
})

test('the component match is specific to each reading, including its tone letters', () => {
  expect(forms[0].matches).toEqual([{code:'dengh',parts:[]},{code:'dengx',parts:['𠁡']}])
  for (const ids of ['⿰月月','⿰手⿰月丈','⿻月丈','㇉','⿰月','⿲月手丈','⿰月?']) expect(binaryParts(ids)).toEqual([])
})

test('shared readings and exact catalogue descriptions are independent filters', () => {
  const catalogue = parseRccExport([{id:1,ids:'⿰月丈'},{id:2,ids:'⿰大声'}])
  const run = (q, source = catalogue) => filterForms(forms,formFilters('bouyei forms '+q),source).results.map(row => row.form)
  expect(run('same catalogue')).toEqual(['⿰月丈'])
  expect(run('catalogue')).toEqual(['⿰月丈','⿰大声'])
  expect(run('same',null)).toEqual(['⿺色𠁡','⿰手𦬎','⿰月丈'])
  expect(run('catalogue',null)).toEqual([])
  expect(filterForms(forms,formFilters('bouyei forms same q:heems'),catalogue))
    .toEqual({total:1,shared:0,linked:1,results:[]})
  expect(run('q:HEEMS',null)).toEqual(['⿰大声'])
  expect(run('q:𦬎')).toEqual(['⿰手𦬎'])
  expect(run('q:⿰手𦬎')).toEqual(['⿰手𦬎'])
})

test('search text cannot turn on filters when a link is reopened', () => {
  const filters = {same:false,catalogue:true,text:'𦬎 same q:iel'}
  expect(isBouyeiFormsQuery(formQuery(filters))).toBe(true)
  expect(isBouyeiFormsQuery('bouyei formsx')).toBe(false)
  expect(isBouyeiFormsQuery('bouyei  forms\tsame')).toBe(true)
  expect(formFilters('bouyei  forms\tcatalogue\tq:𦬎 same q:iel')).toEqual(filters)
  expect(formFilters(formQuery(filters))).toEqual(filters)
})
