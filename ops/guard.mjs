import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {config} from './config.mjs'
const prod=config('production'),stage=config('staging')
assert.notEqual(prod.db,stage.db)
assert.notEqual(prod.edge,stage.edge)
const files=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean)
for(const path of files){
 assert(!/(^|\/)(\.env($|\.)|\.dev\.vars|\.wrangler\/|\.shuttle-data\/|admin-key|[^/]*\.(pem|key|sqlite3?|db))/.test(path),'Private path: '+path)
 if(!/\.(?:ts|mjs|ya?ml|toml|ps1|html|md|py|sql|json)$/.test(path)||!existsSync(path))continue
 assert(!/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:ghp_|github_pat_|cfut_|cfat_)[\w-]{24,}|(?:CLOUDFLARE_API_TOKEN|ADMIN)\s*[:=]\s*["']?[\w+/=-]{24,}/.test(readFileSync(path,'utf8')),'Possible credential in '+path)
}
const migrations=readdirSync('cloud/migrations').sort()
const db=new DatabaseSync(':memory:')
for(const file of migrations){
 assert.match(file,/^\d{4}_[a-z0-9_]+\.sql$/)
 const sql=readFileSync('cloud/migrations/'+file,'utf8')
 assert(!/\b(drop|delete|truncate|replace|rename|update|attach|detach|pragma|insert|vacuum|trigger)\b/i.test(sql),'Use backward-compatible migrations only')
 for(const part of sql.replace(/--[^\n]*/g,'').split(';').filter(s=>s.trim())){
  assert(/^\s*(create\s+(?:table|index)\s+|alter\s+table\s+\w+\s+add\s+(?:column\s+)?\w+)/i.test(part),'Unexpected migration command')
 }
 db.exec(sql)
}
const snapshot=new DatabaseSync(':memory:')
snapshot.exec(readFileSync('cloud/schema.sql','utf8'))
const schema=d=>d.prepare("SELECT name,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all().map(x=>x.sql.replace(/\s/g,'').toLowerCase())
assert.deepEqual(schema(db),schema(snapshot),'Update schema.sql to match migrations')
console.log('Checked tracked paths, credential patterns, isolated targets and additive migrations')
