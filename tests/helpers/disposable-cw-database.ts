import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,readdirSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createClient} from '@libsql/client';
import {Client} from 'pg';
import {createConnection} from 'mariadb';
import {mysqlConnection,postgresConnection} from '../../src/server/connection';

// Only a newly named database/schema on a loopback test server may receive writes.
export function disposableCwDatabase(){
  const pg=process.env.TEST_POSTGRES_URL,mysql=process.env.TEST_MYSQL_URL;
  if(pg&&mysql)throw Error('Choose one disposable connector per run.');
  const name=`passira_test_${randomUUID().replaceAll('-','')}`;
  const base=pg||mysql;
  if(base&&!['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname))throw Error('CW tests require a loopback disposable database server.');
  let url:string;
  if(base){const parsed=new URL(base);if(pg)parsed.searchParams.set('schema',name);else parsed.pathname=`/${name}`;url=parsed.toString();}
  else url=`file:${path.join(mkdtempSync(path.join(tmpdir(),'passira-cw-test-')),'isolated.db').replaceAll('\\','/')}`;
  let created=false;
  const scripts=()=>readdirSync(pg?'prisma/migrations':mysql?'prisma/mysql/migrations':'prisma/sqlite/migrations').filter(n=>/^\d/.test(n)).sort().map(n=>readFileSync(`${pg?'prisma/migrations':mysql?'prisma/mysql/migrations':'prisma/sqlite/migrations'}/${n}/migration.sql`,'utf8'));
  return {url,async setup(){
    assert.match(name,/^passira_test_[a-f0-9]{32}$/);
    if(pg){const c=new Client({connectionString:postgresConnection(pg)});await c.connect();try{await c.query(`CREATE SCHEMA "${name}"`);created=true;await c.query(`SET search_path TO "${name}"`);for(const sql of scripts())await c.query(sql);}finally{await c.end();}}
    else if(mysql){const c=await createConnection({...mysqlConnection(mysql),multipleStatements:true});try{await c.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);created=true;await c.query(`USE \`${name}\``);for(const sql of scripts())await c.query(sql);}finally{await c.end();}}
    else{const c=createClient({url});try{for(const sql of scripts())await c.executeMultiple(sql);}finally{c.close();}}
  },async cleanup(){
    assert.match(name,/^passira_test_[a-f0-9]{32}$/);
    if(created&&pg){const c=new Client({connectionString:postgresConnection(pg)});await c.connect();try{await c.query(`DROP SCHEMA "${name}" CASCADE`);}finally{await c.end();}}
    if(created&&mysql){const c=await createConnection(mysqlConnection(mysql));try{await c.query(`DROP DATABASE \`${name}\``);}finally{await c.end();}}
  }};
}
