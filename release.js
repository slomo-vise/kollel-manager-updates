// node release.js "What changed" : makes the files the Update button fetches.
const fs=require('fs'),{sha}=require('./src/update');const code=fs.readFileSync('dist/app.cjs'),version=+/var VERSION = (\d+);/.exec(code)[1];
if(!process.argv[2])throw new Error('Say what changed.');fs.mkdirSync('release',{recursive:true});fs.writeFileSync(`release/kollel-${version}.cjs`,code);
fs.writeFileSync('release/latest.json',JSON.stringify({version,file:`kollel-${version}.cjs`,sha256:sha(code),base:5,notes:process.argv[2]},null,1)+'\n');console.log('version',version);
