// FOTO-FOLHA-001 — fotografias anexadas aos registos: a folha 44 entra só com a tabela. Folha inventada e procura verdadeira.
const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const {Servidor,preparar,abrirApp,root}=require('../sem-rede/servidor-simulado');
const {folhaInventada,VALORES_INVENTADOS,fotografia}=require('./leitor-simulado');
test.use({channel:process.env.PMP_PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':undefined),trace:'off',serviceWorkers:'block',viewport:{width:390,height:844}});
test.setTimeout(60000);
const OUTRA={...fotografia(640,480),name:'outra.png',mimeType:'image/png'};
let servidor,page,falha;
test.beforeEach(async({context})=>{
  servidor=new Servidor();falha=false;await preparar(context,servidor);
  await context.route(/pmp\.test\/(leitor-folha44\/|folha44-tabela)/,rota=>{const nome=new URL(rota.request().url()).pathname.slice(1);return falha?rota.abort():rota.fulfill({contentType:nome.endsWith('.mjs')?'text/javascript':'application/octet-stream',body:fs.readFileSync(path.join(root,nome))});});
  page=await abrirApp(context,servidor);await expect(page.locator('#syncText')).toHaveText('Sincronizado');await page.locator('#tabDiary').click();await page.locator('#diaryText').fill('Com fotografia');
});
const anexar=f=>page.locator('#photoInput').setInputFiles(f),miniaturas=()=>page.locator('#photoThumbs .photo-thumb');
const folha=async()=>({name:'folha.jpg',mimeType:'image/jpeg',buffer:Buffer.from(await page.evaluate(folhaInventada,{referencia:fs.readFileSync(path.join(root,'leitor-folha44/referencia.bin')).toString('base64'),valores:VALORES_INVENTADOS,comTopo:true}),'base64')});
// O cabeçalho da folha inventada é uma faixa verde: conta os pontos verdes que sobraram.
const medir=src=>page.evaluate(async s=>{const i=new Image();i.src=s;await i.decode();const c=new OffscreenCanvas(i.width,i.height),x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,i.width,i.height).data;let verdes=0;for(let k=0;k<d.length;k+=4)if(d[k+1]>d[k]+50)verdes++;return {largura:i.width,altura:i.height,verdes};},src);

test('folha 44 anexada: só fica a tabela, no ecrã, no rascunho e no registo',async()=>{
  const f=await folha();expect((await medir('data:image/jpeg;base64,'+f.buffer.toString('base64'))).verdes).toBeGreaterThan(50000);
  await anexar(f);await expect(miniaturas()).toHaveCount(1,{timeout:30000});await expect(page.locator('#toast')).toContainText('guardei só a tabela');
  const src=await miniaturas().locator('img').getAttribute('src');expect(await medir(src)).toEqual({largura:1280,altura:926,verdes:0});
  await page.locator('#diarySave').click();await expect.poll(()=>servidor.diario.length).toBe(1);expect(servidor.diario[0].photos).toEqual([src]);
});
test('outra fotografia fica como está; guardar espera pela verificação',async()=>{
  await anexar(OUTRA);await page.locator('#diarySave').click();
  if(!servidor.diario.length){await expect(miniaturas()).toHaveCount(1,{timeout:30000});await page.locator('#diarySave').click();}
  await expect.poll(()=>servidor.diario.length).toBe(1);expect(servidor.diario[0].photos).toHaveLength(1);expect(await medir(servidor.diario[0].photos[0])).toMatchObject({largura:640,altura:480});
});
test('se não der para verificar, a fotografia não é junta e o texto fica',async()=>{
  falha=true;await anexar(OUTRA);await expect(page.locator('#toast')).toContainText('Não consegui verificar');await expect(miniaturas()).toHaveCount(0);await expect(page.locator('#diaryText')).toHaveValue('Com fotografia');
});
