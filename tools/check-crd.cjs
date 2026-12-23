#!/usr/bin/env node
'use strict'
const fs = require('node:fs')
const { language } = require('../public/src/language.js')

function check(file) {
  try {
    const source = fs.readFileSync(file === '-' ? 0 : file, 'utf8').replace(/^\uFEFF/, '')
    const { model, diagnostics } = language(source)
    for (const d of diagnostics) {
      console.error(`${file}:${d.line}:${d.column} ${d.severity} ${d.code} ${d.message}`)
    }
    if (diagnostics.some(d => d.severity === 'error')) return 1
    console.log(`${file}: ${model.nodes.length} nodes, ${model.edges.length} relationships`)
    return 0
  } catch (error) {
    console.error(`${file}: ${error.message}`)
    return 2
  }
}

const files = process.argv.slice(2)
if (!files.length || files.includes('--help')) {
  console.log('Usage: node tools/check-crd.cjs FILE...  (use - for stdin)')
  process.exitCode = files.length ? 0 : 2
} else {
  for (const file of files) process.exitCode = Math.max(process.exitCode || 0, check(file))
}
