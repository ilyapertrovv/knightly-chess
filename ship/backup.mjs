import {DatabaseSync} from 'node:sqlite'
import {join} from 'node:path'
import {snapshot} from './operations.mjs'
process.umask(0o077)
const dir=process.env.DATA_DIR
const db=new DatabaseSync(join(dir,'knightly.sqlite'),{readOnly:true})
try{await snapshot(db,dir)}finally{db.close()}
