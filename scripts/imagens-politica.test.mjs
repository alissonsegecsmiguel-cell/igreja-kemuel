import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {budgetWebp,coverBudgetWarnings} from './imagens-politica.mjs';
test('WebP acima da meta para em q62, sem tentativa abaixo do piso',async()=>{
  const qualities=[];
  const {quality,data}=await budgetWebp(()=>({webp({quality}){qualities.push(quality);return {toBuffer:async()=>Buffer.alloc(210*1024)};}}),1600);
  assert.deepEqual(qualities,[72,70,68,66,64,62]);assert.equal(quality,62);assert.equal(data.length,210*1024);
  await assert.rejects(budgetWebp(()=>{},1600,60),/62/);
});
test('aviso das capas excedentes nao altera seus bytes',t=>{
  const dir=mkdtempSync(join(tmpdir(),'kemuel-capas-peso-')), files=['capa-1600.webp','capa-card-1400.webp'];
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  files.forEach(f=>writeFileSync(join(dir,f),Buffer.alloc(210*1024)));
  const before=files.map(f=>readFileSync(join(dir,f)));
  assert.equal(coverBudgetWarnings(dir).length,2);
  files.forEach((f,i)=>assert.ok(before[i].equals(readFileSync(join(dir,f)))));
});
