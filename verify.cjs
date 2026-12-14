const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm')
const root=path.join(__dirname,'public')
const read=f=>fs.readFileSync(path.join(root,f),'utf8')
const index=read('index.html')
for(const [,name] of index.matchAll(/(?:src|href)="([^"]+)"/g))assert.ok(read(name).length,name)
for(const file of fs.readdirSync(root,{recursive:true})){
 const name=file.replaceAll('\\','/')
 if(fs.statSync(path.join(root,file)).isDirectory())continue
 assert.match(name,/^(?:index\.html|studio\.(?:webmanifest|svg)|(?:styles|explore|studio-ui|cloud|forms|workbench|projects|card-ui)\.css|(?:examples|sw)\.js|src\/[a-z-]+\.js|samples\/[\w-]+\.txt)$/)
 if(name.endsWith('.js'))new vm.Script(read(name),{filename:name})
}
require('./public/examples.js')
require('./public/src/language.js')
for(const [key,content] of Object.entries(CRD.examples)){
 const source=content??read(CRD.sampleFiles[key])
 const errors=CRD.language(source).diagnostics.filter(d=>d.severity==='error')
 assert.equal(errors.length,0,key)
}
console.log('Static assets and',Object.keys(CRD.examples).length,'samples verified')
