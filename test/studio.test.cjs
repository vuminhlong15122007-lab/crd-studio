const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { language } = require('../public/src/language.js')
const source = fs.readFileSync(path.join(__dirname, '../docs/family.crd'), 'utf8')

test('preserve Vietnamese labels and both parents on Windows line endings', () => {
  const { model, diagnostics } = language(source.replace(/\r?\n/g, '\r\n'))
  assert.deepEqual(diagnostics.filter(d => d.severity === 'error'), [])
  assert.equal(model.nodes.find(n => n.id === 'C').name, 'Lâm Phong')
  const child = model.edges.find(e => e.kind === 'biological')
  assert.deepEqual(child.from, ['A','B'])
  assert.deepEqual(child.to, ['C'])
})

test('only parent links count toward three-generation paths', () => {
  assert.deepEqual(CRD.generationPaths(language(source).model), [])
  const { model } = language(source.replace('friend C D', 'biological C -> D'))
  const paths = CRD.generationPaths(model).map(p => [p.from,p.via,p.to].join('')).sort()
  assert.deepEqual(paths, ['ACD','BCD'])
})

for (const [label, before, after] of [
  ['duplicate ID', 'character E', 'character A'],
  ['unknown endpoint', 'friend C D', 'friend C Q']
]) {
  test(label + ' reports the offending line', () => {
    const line = source.split(before)[0].split('\n').length
    const result = language(source.replace(before, after))
    assert.ok(result.diagnostics.some(d => d.severity === 'error' && d.code === 'E02' && d.line === line))
  })
}

const cli = (args, input = '') => spawnSync(process.execPath,
  [path.join(__dirname, '../tools/check-crd.cjs'), ...args], { input, encoding: 'utf8' })

test('CLI accepts UTF-8 with BOM on stdin', () => {
  const result = cli(['-'], '\uFEFF' + source)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /5 nodes, 4 relationships/)
})

test('CLI continues after an invalid diagram and preserves failure status', () => {
  const result = cli(['-', path.join(__dirname,'../docs/family.crd')], source.replace('friend C D','friend C Q'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /-:\d+:\d+ error E02/)
  assert.match(result.stdout, /family.crd: 5 nodes/)
})

test('CLI distinguishes unreadable files from syntax errors', () => {
  assert.equal(cli([path.join(__dirname, 'missing.crd')]).status, 2)
})
