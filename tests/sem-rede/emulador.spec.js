// Corre só através de tests/sem-rede/emulador.js. SDK verdadeiro + regras verdadeiras + emuladores locais.
const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const root=path.resolve(__dirname,'..','..'),sdk=path.join(root,'node_modules','firebase');
const versao=require(path.join(sdk,'package.json')).version,cdn=`https://www.gstatic.com/firebasejs/${versao}/`;
const BASE='http://127.0.0.1:9000',NS='demo-pmp-default-rtdb',AUTH='http://127.0.0.1:9099';
test.skip(!process.env.PMP_EMULADOR,'Precisa dos emuladores: node tests/sem-rede/emulador.js');
test.use({channel:process.env.PMP_PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':undefined),trace:'off',serviceWorkers:'allow',viewport:{width:390,height:844}});
test.setTimeout(60000);

const pontes={
  'firebase-app.js':`export * from "${cdn}firebase-app.js";import {initializeApp as i} from "${cdn}firebase-app.js";export const initializeApp=c=>i({...c,projectId:'demo-pmp',databaseURL:'${BASE}?ns=${NS}'});`,
  'firebase-database.js':`export * from "${cdn}firebase-database.js";import {getDatabase as g,connectDatabaseEmulator as c} from "${cdn}firebase-database.js";export const getDatabase=a=>{const d=g(a);c(d,'127.0.0.1',9000);return d;};`,
  'firebase-auth.js':`export * from "${cdn}firebase-auth.js";import {getAuth as g,connectAuthEmulator as c} from "${cdn}firebase-auth.js";export const getAuth=a=>{const d=g(a);c(d,'${AUTH}',{disableWarnings:true});return d;};`
};
// A app é servida por um servidor local verdadeiro, para o sw.js guardar a página e a app poder abrir sem rede.
const tipos={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png'};
const publicos=new Set(['index.html','sw.js','manifest.webmanifest','icon-192.png','icon-512.png','photo-ai-contract.js','photo-ai-config.js','photo-ai-assisted-core.mjs','photo-ai-assisted-form.mjs','diary-classification.mjs']);
let app,APP,ligada=true,versaoSw='';
test.beforeAll(async()=>{
  app=http.createServer((pedido,resposta)=>{
    const nome=pedido.url==='/'?'index.html':pedido.url.slice(1).split('?')[0];
    if(!ligada){pedido.socket.destroy();return;}
    if(!publicos.has(nome)){resposta.writeHead(404).end();return;}
    resposta.writeHead(200,{'Content-Type':tipos[path.extname(nome)],'Cache-Control':'no-cache'}).end(Buffer.concat([fs.readFileSync(path.join(root,nome)),Buffer.from(nome==='sw.js'?versaoSw:'')]));
  });
  await new Promise(f=>app.listen(0,'127.0.0.1',f));APP=`http://127.0.0.1:${app.address().port}`;
});
test.afterAll(()=>new Promise(f=>{app.closeAllConnections();app.close(f);}));
const dono={Authorization:'Bearer owner','Content-Type':'application/json'};
const ler=async p=>(await fetch(`${BASE}/${p}.json?ns=${NS}`,{headers:dono})).json();
const gravar=(p,valor)=>fetch(`${BASE}/${p}.json?ns=${NS}`,{method:'PUT',headers:dono,body:JSON.stringify(valor)});
const diario=async()=>Object.entries(await ler('registos_diarios')||{}).map(([id,v])=>({id,...v}));
// Palavra-passe só do emulador, inventada a cada corrida.
const senha='t-'+Math.random().toString(36).slice(2);
const conta=async(nome,uid)=>{const r=await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-pmp/accounts`,{method:'POST',headers:dono,body:JSON.stringify({localId:uid,email:`${nome}@exemplo.invalid`,password:senha})});if(!r.ok)throw Error(await r.text());};
const apagarContas=()=>fetch(`${AUTH}/emulator/v1/projects/demo-pmp/accounts`,{method:'DELETE',headers:dono});

// A rede entre a app e o servidor: pode estar desligada, cortar a meio de um envio ou perder a resposta.
class Rede{
  constructor(context){this.context=context;this.ligada=ligada=true;versaoSw='';this.corte='';this.semSdk=false;this.ligacoes=new Set();this.envios=0;this.escritas=0;}
  async preparar(){
    await this.context.routeWebSocket(/127\.0\.0\.1:9000/,ws=>{
      if(!this.ligada){ws.close();return;}
      const servidor=ws.connectToServer(),ligacao={ws,servidor,mudo:false,novo:false,tramas:0};this.ligacoes.add(ligacao);
      ws.onMessage(m=>{
        const texto=String(m);if(/"a":"p"/.test(texto))this.escritas++;
        if(/"a":"p","b":\{"p":"\/registos_diarios\//.test(texto)){ligacao.novo=true;this.envios++;}
        // Um registo com fotografias segue em muitos bocados: corta ao quarto.
        if(ligacao.novo&&this.corte==='antes'&&++ligacao.tramas>3){this.corte='';this.fechar(ligacao);return;}
        if(ligacao.novo&&this.corte==='resposta')ligacao.mudo=true;
        if(this.ligacoes.has(ligacao))servidor.send(m);
      });
      servidor.onMessage(m=>{if(!ligacao.mudo&&this.ligacoes.has(ligacao))ws.send(m);});
      const fim=()=>this.ligacoes.delete(ligacao);ws.onClose(()=>{fim();servidor.close();});servidor.onClose(()=>{fim();ws.close();});
    });
    await this.context.route('**/*',async route=>{
      const url=new URL(route.request().url()),nome=url.pathname.split('/').pop();
      if(url.hostname==='www.gstatic.com'){
        if(!this.ligada&&this.semSdk)return route.abort('internetdisconnected');
        if(url.href.startsWith(cdn))return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(sdk,nome),'utf8')});
        return pontes[nome]?route.fulfill({contentType:'text/javascript',body:pontes[nome]}):route.abort();
      }
      // BASE por http: depois de uma falha, o SDK volta a ligar-se primeiro por pedidos simples.
      if([APP,AUTH,BASE].includes(url.origin))return this.ligada?route.continue():route.abort('internetdisconnected');
      return route.abort();
    });
  }
  fechar(ligacao){this.ligacoes.delete(ligacao);ligacao.ws.close();ligacao.servidor.close();}
  async desligar(){this.ligada=ligada=false;await this.context.setOffline(true);[...this.ligacoes].forEach(l=>this.fechar(l));}
  async ligar(){this.ligada=ligada=true;await this.context.setOffline(false);}
}
let rede;
test.beforeEach(async({context})=>{
  await gravar('',null);await apagarContas();await conta('ana','uid-ana');await conta('rui','uid-rui');
  rede=new Rede(context);await rede.preparar();
});
async function abrirApp(context){const page=await context.newPage();page.on('dialog',d=>d.accept().catch(()=>{}));await page.goto(APP);
  // Na primeira visita, a app recarrega uma vez quando o sw.js fica ativo.
  if(!context.instalada){context.instalada=true;await page.evaluate(()=>{window.antiga=true;});await page.waitForFunction(()=>!window.antiga&&navigator.serviceWorker.controller&&typeof authAnswered!=='undefined',null,{timeout:20000});}
  return page;
}
async function entrar(page,nome='ana'){
  await expect.poll(()=>page.evaluate(()=>authAnswered)).toBe(true);
  await page.locator('#loginEmail').fill(nome+'@exemplo.invalid');await page.locator('#loginPass').fill(senha);await page.locator('#loginBtn').click();
  await expect(page.locator('#loginScreen')).toBeHidden();await sincronizado(page);
}
const sincronizado=page=>expect(page.locator('#syncText')).toHaveText('Sincronizado');
const cartoes=page=>page.locator('#outboxList .outbox-item');
async function guardar(page,texto,{ficha='',fotos=[]}={}){
  if(!await page.locator('#diaryView').isVisible())await page.locator('#tabDiary').click();
  await page.locator('#diaryText').fill(texto);if(ficha)await page.locator('#diaryFicha').selectOption(ficha);
  if(fotos.length)await page.evaluate(f=>{pendingPhotos=f;renderPhotoThumbs();},fotos);
  await page.locator('#diarySave').click();
}
const foto=n=>'data:image/jpeg;base64,'+Buffer.alloc(300*1024,n).toString('base64');

test('sem rede, com fotografias: fechar, reabrir sem rede, reabrir com rede → um registo, igual ao escrito',async({context})=>{
  const page=await abrirApp(context);await entrar(page);await rede.desligar();
  await expect(page.locator('#syncText')).toHaveText('Sem rede');
  const fotos=[foto(1),foto(2)];await guardar(page,'Bomba trocada',{ficha:'1',fotos});await expect(cartoes(page)).toHaveCount(1);
  await page.evaluate(()=>openModal(5));await page.locator('#fObs').fill('Purga feita');await page.locator('#logForm .savebtn').click();await expect(page.locator('#syncText')).toHaveText('Sem rede · 2 por enviar');
  const guardado=await page.evaluate(()=>outboxItems.map(i=>({id:i.id,quando:i.entry.timestamp||i.entry.created})));
  await page.close();let outra=await abrirApp(context);
  // A sessão guardada pelo Firebase continua válida sem rede: a app abre e mostra o que falta enviar.
  await expect(outra.locator('#syncText')).toHaveText('Sem rede · 2 por enviar');expect(await ler('registos_diarios')).toBeNull();await outra.close();
  await rede.ligar();outra=await abrirApp(context);await sincronizado(outra);
  const [registo,...resto]=await diario();expect(resto).toEqual([]);
  expect(registo).toMatchObject({id:guardado[0].id,text:'Bomba trocada',timestamp:guardado[0].quando,fichaId:'1',photos:fotos});
  await expect.poll(async()=>Object.keys(await ler('registos_fichas/1')||{})).toEqual(['diary_'+registo.id]);
  expect(await ler('registos_fichas/5')).toMatchObject({[guardado[1].id]:{id:guardado[1].id,note:'Purga feita',created:guardado[1].quando}});
  expect(Object.keys(await ler('registos_fichas/5'))).toHaveLength(1);
});

test('a rede cai a meio do envio das fotografias: volta a enviar e fica um só',async({context})=>{
  const page=await abrirApp(context);await entrar(page);rede.corte='antes';
  await guardar(page,'Envio interrompido',{fotos:[foto(3),foto(4)]});
  await expect.poll(()=>rede.corte).toBe('');await expect.poll(async()=>(await diario()).length).toBe(1);await sincronizado(page);
  expect(rede.envios).toBeGreaterThan(1);expect((await diario())[0].photos).toHaveLength(2);await expect(cartoes(page)).toHaveCount(0);
});

for(const fechar of [false,true])test(`o servidor grava mas a resposta perde-se${fechar?' e a app fecha':''}: fica um só, com a correção de outro aparelho`,async({context})=>{
  let page=await abrirApp(context);await entrar(page);rede.corte='resposta';await guardar(page,'Resposta perdida');
  await expect.poll(async()=>(await diario()).length).toBe(1);const [{id}]=await diario();
  await expect(page.locator('#syncText')).toHaveText('A enviar 1 registo…');
  await rede.desligar();await expect(page.locator('#syncText')).toHaveText('Sem rede · 1 por enviar');
  await gravar(`registos_diarios/${id}/text`,'Corrigido noutro aparelho');rede.corte='';
  if(fechar)await page.close();await rede.ligar();if(fechar)page=await abrirApp(context);
  await sincronizado(page);expect((await diario()).map(r=>[r.id,r.text])).toEqual([[id,'Corrigido noutro aparelho']]);
  await page.locator('#tabDiary').click();await expect(cartoes(page)).toHaveCount(0);
});

test('duas janelas abertas quando a rede volta: um só registo',async({context})=>{
  const a=await abrirApp(context);await entrar(a);const b=await abrirApp(context);await sincronizado(b);
  await rede.desligar();await guardar(a,'Duas janelas');await expect(a.locator('#syncText')).toHaveText('Sem rede · 1 por enviar');await expect(b.locator('#syncText')).toHaveText('Sem rede · 1 por enviar');
  await rede.ligar();await sincronizado(a);await sincronizado(b);expect(await diario()).toHaveLength(1);
});

test('troca de conta na mesma página: nada da primeira sai com a segunda',async({context})=>{
  const page=await abrirApp(context);await entrar(page);await rede.desligar();await guardar(page,'Da Ana');await expect(cartoes(page)).toHaveCount(1);
  await page.locator('#logoutBtn').click();await page.locator('#confirmOk').click();await expect(page.locator('#loginNotice')).toContainText('1 registo por enviar');
  await rede.ligar();await entrar(page,'rui');await page.waitForTimeout(1500);expect(await diario()).toEqual([]);
  await guardar(page,'Do Rui');await expect.poll(async()=>(await diario()).map(r=>r.text)).toEqual(['Do Rui']);await sincronizado(page);
  await page.locator('#logoutBtn').click();await page.locator('#confirmOk').click();await expect(page.locator('#loginScreen')).toBeVisible();
  await entrar(page,'ana');await expect.poll(async()=>(await diario()).map(r=>r.text).sort()).toEqual(['Da Ana','Do Rui']);
});

test('conta que deixou de ser válida: a app pede para entrar e o registo espera; depois segue uma vez',async({context})=>{
  const page=await abrirApp(context);await entrar(page);await rede.desligar();await guardar(page,'À espera da conta');await expect(cartoes(page)).toHaveCount(1);await page.close();
  await apagarContas();await rede.ligar();const outra=await abrirApp(context);
  await expect(outra.locator('#loginNotice')).toContainText('1 registo por enviar');expect(await diario()).toEqual([]);
  await conta('ana','uid-ana');await entrar(outra);expect((await diario()).map(r=>r.text)).toEqual(['À espera da conta']);
});

test('recusado pelas regras: fica no telemóvel com o motivo e não chega ao servidor',async({context})=>{
  const page=await abrirApp(context);await entrar(page);
  expect(await page.evaluate(()=>addLog(5,{date:'2026-12-24',week:52,status:'Inválido',tech:'',note:'Estado que as regras não aceitam',created:1}))).toBe('refused');
  await expect(page.locator('#syncText')).toHaveText('1 registo recusado');expect(await ler('registos_fichas/5')).toBeNull();
  await page.reload();await expect(page.locator('#syncText')).toHaveText('1 registo recusado');await page.locator('#outboxGoBtn').click();await expect(cartoes(page)).toContainText('O servidor não aceitou este registo');
});

test('abrir sem rede e sem o Firebase guardado: a página abre, explica e diz quantos registos faltam enviar',async({context})=>{
  const page=await abrirApp(context);await entrar(page);await rede.desligar();await guardar(page,'Escrito sem rede');await expect(cartoes(page)).toHaveCount(1);await page.close();
  rede.semSdk=true;const outra=await abrirApp(context);
  await expect(outra.locator('#loginNotice')).toContainText('Sem rede: não é possível entrar agora.');await expect(outra.locator('#loginNotice')).toContainText('1 registo por enviar');await expect(outra.locator('#loginBtn')).toBeDisabled();
  await rede.ligar();await sincronizado(outra);expect((await diario()).map(r=>r.text)).toEqual(['Escrito sem rede']);
});

test('atualização da app a meio: espera pela edição, guarda o rascunho, recarrega e não duplica nada',async({context})=>{
  await gravar('registos_diarios/r1',{text:'Original',severity:'info',date:new Date().toISOString().slice(0,10),timestamp:new Date().toISOString()});
  const page=await abrirApp(context);await entrar(page);await guardar(page,'Enviado antes da atualização');await expect.poll(async()=>(await diario()).length).toBe(2);
  await page.locator('#diaryText').fill('Rascunho durante a atualização');
  await page.locator('#diaryHistoryToggle').click();await page.locator('.diary-entry[data-id="r1"]').getByRole('button',{name:'Editar'}).click();await page.locator('.de-editbox textarea').fill('Edição a meio');
  await page.evaluate(()=>{window.antiga=true;});versaoSw='\n// versão nova';
  await page.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
  await expect(page.locator('#updateBar')).toContainText('atualiza sozinha quando acabares');await page.waitForTimeout(3500);
  expect(await page.evaluate(()=>window.antiga)).toBe(true);await expect(page.locator('.de-editbox textarea')).toHaveValue('Edição a meio');
  await page.locator('.de-editbox .de-save').click();await expect.poll(()=>page.evaluate(()=>window.antiga).catch(()=>true),{timeout:12000}).toBeUndefined();
  await sincronizado(page);await page.locator('#tabDiary').click();await expect(page.locator('#diaryText')).toHaveValue('Rascunho durante a atualização');
  expect((await diario()).map(r=>r.text).sort()).toEqual(['Edição a meio','Enviado antes da atualização']);
});

test('abrir a app com tudo em dia não escreve nada no servidor',async({context})=>{
  const quando=new Date().toISOString();for(let i=0;i<5;i++)await gravar('registos_diarios/r'+i,{text:'Registo '+i,severity:'info',date:quando.slice(0,10),timestamp:quando,fichaId:'5',fichaNome:'Caldeiras'});
  let page=await abrirApp(context);await entrar(page);await expect.poll(async()=>Object.keys(await ler('registos_fichas/5')||{}).length).toBe(5);await sincronizado(page);await page.close();
  rede.escritas=0;page=await abrirApp(context);await sincronizado(page);await page.waitForTimeout(1500);expect(rede.escritas).toBe(0);
});
