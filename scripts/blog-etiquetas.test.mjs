import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {loadPosts,postsIndex,blogFeature,postPage} from './blog.mjs';
import {blogPortal} from './blog-portal.mjs';
import {searchIndex} from './busca.mjs';
import {artigosApp,fragment} from './artigos-app.mjs';
import {categoryLabel,categoryKeys,matchesCategory} from '../assets/js/blog-categories.mjs';
import {createSearch} from '../assets/js/search.mjs';
const root=join(import.meta.dirname,'..'), posts=await loadPosts(root), church=JSON.parse(readFileSync(join(root,'dados/igreja.json')));
const post=posts.find(p=>p.slug==='o-que-quer-dizer-deus-me-atraiu');
const old=posts.find(p=>p.slug==='por-que-deus-permite-mal-no-mundo');
const attrs=(html,attr)=>[...html.matchAll(new RegExp(`<button[^>]*${attr}="([^"]+)"[^>]*>([\\s\\S]*?)<\\/button>`,'g'))].map(m=>[m[1],m[2].replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim()]);
test('etiquetas mantem categoria principal, indice separado e feed pronto para exibir',()=>{
  assert.equal(post.categoria,'Fé');assert.deepEqual(post.etiquetas,['Discipulado']);assert.ok(post.temas.includes('discipulado'));
  assert.equal(categoryLabel(post),'Fé · Discipulado');assert.deepEqual(categoryKeys(post),['fe','discipulado']);
  const index=JSON.parse(postsIndex(posts)).find(p=>p.slug===post.slug);assert.equal(index.categoria,'Fé');assert.deepEqual(index.etiquetas,['Discipulado']);
  const feed=JSON.parse(artigosApp(posts,church)).artigos.find(p=>p.slug===post.slug);assert.equal(feed.categoria,'Fé · Discipulado');assert.ok(!('etiquetas' in feed));
  assert.equal(categoryLabel(old),'Fé');assert.equal(matchesCategory(old,'discipulado'),false);
});
test('home e portal contam todos uma vez e incluem o artigo nos dois filtros',()=>{
  const home=blogFeature(posts), portal=blogPortal(posts,{texto:'Verso',referencia:'Livro',traducao:'ARC'},'assets/',church);
  assert.deepEqual(attrs(home,'data-blog-filter'),[['todos','Todos3'],['fe','Fé3'],['discipulado','Discipulado1'],['contos-cristaos','Contos cristãos1']]);
  const tabs=attrs(portal,'data-portal-category');assert.ok(tabs.some(([key,label])=>key==='todos' && label==='Todos 3'));assert.ok(tabs.some(([key,label])=>key==='fe'&&label==='Fé 3'));assert.ok(tabs.some(([key,label])=>key==='discipulado'&&label==='Discipulado 1'));
  assert.match(home,/data-blog-category="fe discipulado"/);assert.match(portal,/data-portal-category-keys="fe discipulado"/);
  assert.match(portal,/<div class="k-blog-tabs" role=/);
  for(const html of [home,portal,postPage(post,posts,church),postPage(old,posts,church)]) assert.ok(html.includes('Fé · Discipulado'));
  assert.equal((home.match(new RegExp(`href="${post.url}"`,'g'))||[]).length,1);
});
test('busca encontra ambas as etiquetas, combinadas com termo e sem duplicar resultados',()=>{
  const index=JSON.parse(searchIndex(posts)), engine=createSearch(index,{},[]);
  for(const category of ['todos','fe'])assert.equal(engine.search('',{category}).hits.length,3);
  assert.deepEqual(engine.search('',{category:'discipulado'}).hits.map(h=>h.post.slug),[post.slug]);
  assert.deepEqual(engine.search('discipulado',{category:'fe'}).hits.map(h=>h.post.slug),[post.slug]);
  assert.deepEqual(engine.search('pão',{category:'discipulado'}).hits.map(h=>h.post.slug),[post.slug]);
  const standalone=createSearch([{slug:'simples',categoria:'fe',temas:[],texto:'',titulo:'teste'}],{},[]);assert.equal(standalone.search('',{category:'fe'}).hits.length,1);
});
