// SEM-REDE-001: um registo novo nunca se perde nem se repete. Servidor simulado, dados fictícios.
const {test,expect}=require('@playwright/test');
const {Servidor,preparar,abrirApp}=require('./servidor-simulado');
test.use({channel:process.env.PMP_PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':undefined),trace:'off',serviceWorkers:'block',viewport:{width:390,height:844},timezoneId:'Europe/Lisbon',locale:'pt-PT'});
test.describe.configure({mode:'parallel'});

const foto=n=>'data:image/png;base64,'+Buffer.from('imagem de teste '+n).toString('base64');
const estado=page=>page.locator('#syncText');
const cartoes=page=>page.locator('#outboxList .outbox-item');
const guardados=page=>page.evaluate(async()=>{const l=await useLocalDb(['outbox'],'readonly',s=>s.getAll());return l.map(({id,uid,state,kind})=>({id,uid,state,kind}));});
async function escrever(page,texto,{ficha='',tipo='',data=''}={}){
  if(!await page.locator('#diaryView').isVisible())await page.locator('#tabDiary').click();
  await page.locator('#diaryText').fill(texto);
  if(ficha)await page.locator('#diaryFicha').selectOption(ficha);
  if(tipo)await page.locator(`.sev-btn[data-level="${tipo}"]`).click();
  if(data)await page.locator('#diaryDate').fill(data);
}
const guardar=page=>page.locator('#diarySave').click();
async function novo(context,dados){const servidor=new Servidor(dados);await preparar(context,servidor);return servidor;}
async function pronta(page){await expect(estado(page)).toHaveText('Sincronizado');return page;}
async function semRede(context,servidor){await servidor.cortar();await context.setOffline(true);}
async function comRede(context,servidor){await context.setOffline(false);await servidor.repor();}
// Um registo no servidor, criado uma só vez, e nada por enviar no telemóvel.
async function umSo(page,servidor,texto){
  await expect.poll(()=>servidor.diario.map(r=>r.text)).toEqual([texto]);
  await expect(estado(page)).toHaveText('Sincronizado');
  expect(servidor.criacoes.filter(c=>c.path.startsWith('registos_diarios/'))).toHaveLength(1);
  await expect(cartoes(page)).toHaveCount(0);await expect.poll(()=>guardados(page)).toEqual([]);
  expect(await page.evaluate(()=>__sdk.foraDeRede)).toEqual([]);
}

test('sem rede: fica no telemóvel como «Por enviar» e segue sozinho, uma vez, com a data e a hora em que foi escrito',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  // Regista tudo o que a barra foi dizendo: «Sincronizado» nunca pode aparecer com algo por enviar.
  await page.evaluate(()=>{window.historia=[];new MutationObserver(()=>historia.push([$('syncText').textContent,outboxItems.length+serverWrites])).observe($('syncText'),{childList:true});});
  await semRede(context,s);await expect(estado(page)).toHaveText('Sem rede');
  await escrever(page,'Lâmpada trocada na cave',{ficha:'28',tipo:'aviso',data:'2026-12-20'});
  const antes=Date.now();await guardar(page);const depois=Date.now();
  await expect(cartoes(page)).toHaveCount(1);await expect(cartoes(page).locator('.outbox-chip')).toHaveText('POR ENVIAR');
  await expect(cartoes(page)).toContainText('Lâmpada trocada na cave');await expect(cartoes(page)).toContainText('Ficha 28');
  await expect(page.locator('#toast')).toContainText('Sem rede: guardado no telemóvel');
  await expect(estado(page)).toHaveText('Sem rede · 1 por enviar');await expect(page.locator('#diaryText')).toHaveValue('');
  expect(s.diario).toEqual([]);
  const [{id}]=await guardados(page);
  await page.waitForTimeout(1500);await comRede(context,s);
  await umSo(page,s,'Lâmpada trocada na cave');
  const [registo]=s.diario;
  expect(registo).toMatchObject({id,date:'2026-12-20',severity:'aviso',fichaId:'28'});
  expect(Date.parse(registo.timestamp)).toBeGreaterThanOrEqual(antes-5);expect(Date.parse(registo.timestamp)).toBeLessThanOrEqual(depois+5);
  await expect.poll(()=>s.ficha('28').map(r=>r.id)).toEqual(['diary_'+id]);
  expect((await page.evaluate(()=>historia)).filter(([texto,falta])=>texto==='Sincronizado'&&falta)).toEqual([]);
  expect(page.erros).toEqual([]);
});

test('sem rede: registo numa ficha e «Corrigir» uma avaria também ficam por enviar, sem repetir a correção',async({context})=>{
  const s=await novo(context,{registos_fichas:{5:{av:{id:'av',date:'2026-12-01',week:49,status:'Anomalia',tech:'',note:'Fuga na caldeira',created:1}}}}),page=await pronta(await abrirApp(context,s));
  await semRede(context,s);await page.evaluate(()=>openModal(5));
  await page.locator('#fObs').fill('Pressão verificada');await page.locator('#fTecnico').fill('Técnico A');await page.locator('#logForm .savebtn').click();
  await expect(page.locator('#logList .outbox-item')).toHaveCount(1);await expect(page.locator('#logList .outbox-chip')).toHaveText('POR ENVIAR');
  await page.locator('.resolve-anomaly').click();await page.locator('#confirmOk').click();
  await expect(page.locator('#logList .outbox-item')).toHaveCount(2);
  await page.locator('.resolve-anomaly').click();await page.locator('#confirmOk').click({timeout:1000}).catch(()=>{});
  await expect(page.locator('#toast')).toContainText('já está por enviar');expect(await guardados(page)).toHaveLength(2);
  await comRede(context,s);await expect(estado(page)).toHaveText('Sincronizado');
  expect(s.ficha(5).map(r=>r.note).sort()).toEqual(['Anomalia marcada como corrigida: Fuga na caldeira','Fuga na caldeira','Pressão verificada']);
  expect(s.criacoes).toHaveLength(2);expect(s.ficha(5).every(r=>r.id&&s.dados.registos_fichas[5][r.id].id===r.id)).toBe(true);
  await expect(page.locator('#logList .outbox-item')).toHaveCount(0);
});

test('a rede cai a meio do envio, antes de o servidor gravar',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  s.proximo=['cai-antes'];await escrever(page,'Filtro limpo');await guardar(page);
  await expect(cartoes(page).locator('.outbox-chip')).toHaveText('POR ENVIAR');expect(s.diario).toEqual([]);
  await s.repor();await umSo(page,s,'Filtro limpo');
});

test('o servidor gravou mas a resposta perdeu-se: não duplica nem apaga o que outro aparelho corrigiu entretanto',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  s.proximo=['cai-depois'];await escrever(page,'Bomba verificada');await guardar(page);
  await expect(cartoes(page).locator('.outbox-chip')).toHaveText('POR ENVIAR');expect(s.diario).toHaveLength(1);
  const {id,...original}=s.diario[0];s.escrever('registos_diarios/'+id,{...original,text:'Bomba verificada e corrigida'});
  await page.close();await s.repor();
  const outra=await abrirApp(context,s);await umSo(outra,s,'Bomba verificada e corrigida');expect(s.pedidos.length).toBeGreaterThan(0);
});

for(const comRedeAoAbrir of [true,false])test(`fechar e abrir a app ${comRedeAoAbrir?'já com rede':'ainda sem rede'}`,async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  await semRede(context,s);await escrever(page,'Válvula substituída');await guardar(page);await expect(cartoes(page)).toHaveCount(1);
  const antes=await guardados(page);await page.close();
  if(comRedeAoAbrir)await comRede(context,s);
  const outra=await abrirApp(context,s);
  if(!comRedeAoAbrir){
    await expect(estado(outra)).toHaveText('Sem rede · 1 por enviar');expect(await guardados(outra)).toEqual(antes);
    await outra.locator('#outboxGoBtn').click();await expect(cartoes(outra)).toContainText('Válvula substituída');
    await outra.locator('#diaryHistoryToggle').click();await expect(outra.locator('#diaryList')).toContainText('Sem rede: os registos já enviados só aparecem quando houver ligação');
    await comRede(context,s);
  }
  await umSo(outra,s,'Válvula substituída');expect(s.diario[0].id).toBe(antes[0].id);
});

test('tocar várias vezes em «Guardar», com e sem rede, cria um só registo',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  await escrever(page,'Porta afinada');await page.evaluate(()=>{for(let i=0;i<4;i++)$('diarySave').click();});
  await umSo(page,s,'Porta afinada');
  await semRede(context,s);await page.evaluate(()=>openModal(5));await page.locator('#fObs').fill('Purga feita');
  await page.evaluate(()=>{for(let i=0;i<4;i++)document.querySelector('#logForm .savebtn').click();});
  await expect(page.locator('#logList .outbox-item')).toHaveCount(1);await comRede(context,s);
  await expect(estado(page)).toHaveText('Sincronizado');expect(s.ficha(5).map(r=>r.note)).toEqual(['Purga feita']);
});

test('duas janelas abertas: enviam as duas ao mesmo tempo e fica um só registo',async({context})=>{
  const s=await novo(context),a=await pronta(await abrirApp(context,s)),b=await pronta(await abrirApp(context,s));
  await semRede(context,s);await escrever(a,'Sensor testado');await guardar(a);
  await expect(cartoes(a)).toHaveCount(1);await b.locator('#tabDiary').click();await expect(cartoes(b)).toHaveCount(1);
  // Prende os dois primeiros pedidos até ambas as janelas terem enviado.
  let soltar;const espera=new Promise(f=>{soltar=f;});s.proximo=[{espera},{espera}];
  await comRede(context,s);await expect.poll(()=>s.pedidos.length).toBe(2);soltar();
  await umSo(a,s,'Sensor testado');await umSo(b,s,'Sensor testado');
});

test('duas janelas abertas partilham o rascunho; guardar numa limpa a outra',async({context})=>{
  const s=await novo(context),a=await pronta(await abrirApp(context,s)),b=await pronta(await abrirApp(context,s));
  await escrever(a,'Texto escrito na primeira janela');await b.locator('#tabDiary').click();
  await expect(b.locator('#diaryText')).toHaveValue('Texto escrito na primeira janela');
  await guardar(a);await expect(b.locator('#diaryText')).toHaveValue('');await umSo(b,s,'Texto escrito na primeira janela');
});

test('troca de conta: a outra não vê nem envia; ao voltar a primeira, segue uma vez',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  await semRede(context,s);await escrever(page,'Segredo da Ana');await guardar(page);await expect(cartoes(page)).toHaveCount(1);
  await page.locator('#diaryText').fill('Rascunho da Ana');await page.evaluate(()=>flushDrafts());
  await page.locator('#logoutBtn').click();await expect(page.locator('#confirmMsg')).toContainText('1 registo por enviar e 1 rascunho por guardar');
  await page.locator('#confirmCancel').click();await expect(page.locator('#loginScreen')).toBeHidden();
  await page.locator('#logoutBtn').click();await page.locator('#confirmOk').click();
  await expect(page.locator('#loginScreen')).toBeVisible();await expect(page.locator('#loginNotice')).toContainText('1 registo por enviar está guardado neste telemóvel');
  // Nada legível: nem no texto, nem nos campos, nem nas imagens.
  const visivel=()=>page.evaluate(()=>document.body.textContent+[...document.querySelectorAll('input,textarea')].map(e=>e.value).join(' '));
  expect(await visivel()).not.toMatch(/Segredo da Ana|Rascunho da Ana/);
  await comRede(context,s);
  const entrar=async nome=>{await page.locator('#loginEmail').fill(nome+'@exemplo.invalid');await page.locator('#loginPass').fill('x');await page.locator('#loginBtn').click();await expect(page.locator('#loginScreen')).toBeHidden();await expect(estado(page)).toHaveText('Sincronizado');};
  await entrar('rui');await page.locator('#tabDiary').click();await page.waitForTimeout(500);
  expect(await visivel()).not.toMatch(/Segredo da Ana|Rascunho da Ana/);await expect(cartoes(page)).toHaveCount(0);expect(s.diario).toEqual([]);
  await page.locator('#logoutBtn').click();await page.locator('#confirmOk').click();await expect(page.locator('#loginScreen')).toBeVisible();
  await entrar('ana');await umSo(page,s,'Segredo da Ana');expect(s.criacoes[0].uid).toBe('ana');
  await page.locator('#tabDiary').click();await expect(page.locator('#diaryText')).toHaveValue('Rascunho da Ana');
});

test('terminar sessão e apagar: pede confirmação e não deixa nada no telemóvel',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  await semRede(context,s);await escrever(page,'Para apagar');await guardar(page);await expect(cartoes(page)).toHaveCount(1);
  await page.locator('#logoutBtn').click();await page.locator('#confirmExtra').click();await expect(page.locator('#confirmMsg')).toContainText('Não dá para recuperar');
  await page.locator('#confirmCancel').click();expect(await guardados(page)).toHaveLength(1);await expect(page.locator('#loginScreen')).toBeHidden();
  await page.locator('#logoutBtn').click();await page.locator('#confirmExtra').click();await page.locator('#confirmOk').click();
  await expect(page.locator('#loginScreen')).toBeVisible();await expect.poll(()=>guardados(page)).toEqual([]);
});

test('sessão expirada: renova-se sozinha; se foi mesmo revogada, o registo espera pela mesma conta',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  s.renovar.add('ana');await escrever(page,'Com sessão renovada');await guardar(page);await umSo(page,s,'Com sessão renovada');
  s.revogadas.add('ana');await escrever(page,'Com sessão revogada');await guardar(page);
  await expect(page.locator('#loginScreen')).toBeVisible();await expect(page.locator('#loginNotice')).toContainText('1 registo por enviar');
  expect(s.diario).toHaveLength(1);expect(await guardados(page)).toHaveLength(1);
  s.revogadas.clear();await page.locator('#loginEmail').fill('ana@exemplo.invalid');await page.locator('#loginPass').fill('x');await page.locator('#loginBtn').click();
  await expect(estado(page)).toHaveText('Sincronizado');expect(s.diario.map(r=>r.text).sort()).toEqual(['Com sessão renovada','Com sessão revogada']);
  await expect.poll(()=>guardados(page)).toEqual([]);
});

test('registo recusado: continua no telemóvel com o motivo, e dá para tentar, copiar ou eliminar',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  await context.grantPermissions(['clipboard-read','clipboard-write']).catch(()=>{});
  await page.evaluate(()=>{window.copiado='';writeTextToClipboard=async t=>{copiado=t;};});
  s.proximo=['recusa','recusa'];await escrever(page,'Registo recusado');await guardar(page);
  await expect(cartoes(page).locator('.outbox-chip')).toHaveText('RECUSADO');await expect(cartoes(page)).toContainText('O servidor não aceitou este registo');
  await expect(estado(page)).toHaveText('1 registo recusado');
  // Não insiste sozinho nem desaparece ao reabrir.
  await page.reload();await expect(estado(page)).toHaveText('1 registo recusado');await page.locator('#tabDiary').click();expect(s.diario).toEqual([]);
  await page.evaluate(()=>{window.copiado='';writeTextToClipboard=async t=>{copiado=t;};});
  await cartoes(page).getByRole('button',{name:'Copiar texto'}).click();expect(await page.evaluate(()=>copiado)).toBe('Registo recusado');
  s.proximo=['recusa','recusa'];await cartoes(page).getByRole('button',{name:'Tentar outra vez'}).click();await expect(page.locator('#toast')).toContainText('recusou');await expect(cartoes(page)).toHaveCount(1);
  await cartoes(page).getByRole('button',{name:'Tentar outra vez'}).click();await umSo(page,s,'Registo recusado');
  s.proximo=['recusa','recusa'];await escrever(page,'Outro recusado');await guardar(page);await cartoes(page).getByRole('button',{name:'Eliminar'}).click();
  await page.locator('#confirmCancel').click();await expect(cartoes(page)).toHaveCount(1);
  await cartoes(page).getByRole('button',{name:'Eliminar'}).click();await page.locator('#confirmOk').click();await expect(cartoes(page)).toHaveCount(0);
  await umSo(page,s,'Registo recusado');
});

test('registo com fotografias: chegam iguais depois de fechar e abrir',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s)),fotos=[foto(1),foto(2)];
  await semRede(context,s);await escrever(page,'Quadro elétrico');await page.evaluate(f=>{pendingPhotos=f;renderPhotoThumbs();},fotos);await guardar(page);
  await expect(cartoes(page).locator('img')).toHaveCount(2);await page.close();await comRede(context,s);
  const outra=await abrirApp(context,s);await umSo(outra,s,'Quadro elétrico');expect(s.diario[0].photos).toEqual(fotos);
});

test('rascunho: texto, ficha, data, tipo e fotografias voltam depois de recarregar, fechar e atualizar',async({context})=>{
  const s=await novo(context);let page=await pronta(await abrirApp(context,s));
  await escrever(page,'Texto a meio',{ficha:'5',tipo:'urgente',data:'2026-12-18'});await page.evaluate(f=>{pendingPhotos=f;renderPhotoThumbs();},[foto(1)]);
  const conferir=async()=>{
    await page.locator('#tabDiary').click();await expect(page.locator('#diaryText')).toHaveValue('Texto a meio');
    await expect(page.locator('#diaryFicha')).toHaveValue('5');await expect(page.locator('#diaryDate')).toHaveValue('2026-12-18');
    await expect(page.locator('.sev-btn.active')).toHaveAttribute('data-level','urgente');await expect(page.locator('#photoThumbs img')).toHaveAttribute('src',foto(1));
    await expect(page.locator('#diaryDraftNote')).toContainText('Rascunho recuperado');expect(await page.locator('#diaryText').evaluate(e=>e.offsetHeight)).toBeGreaterThan(20);
  };
  await page.reload();await expect(page.locator('#toast')).toContainText('rascunho por guardar');await conferir();
  await page.close();page=await abrirApp(context,s);await conferir();
  // Mudar de separador já não repõe a data de hoje.
  await page.locator('#tabPlano').click();await page.locator('#confirmOk').click();await conferir();
  expect(await page.evaluate(()=>prepareAppReload())).toBe(true);await page.reload();await conferir();
  await guardar(page);await umSo(page,s,'Texto a meio');await page.reload();await page.locator('#tabDiary').click();await page.waitForTimeout(300);
  await expect(page.locator('#diaryText')).toHaveValue('');await expect(page.locator('#diaryDraftNote')).toBeHidden();
  expect(await page.evaluate(()=>useLocalDb(['drafts'],'readonly',d=>d.getAll()))).toEqual([]);
});

test('rascunho: a última letra escrita sobrevive a um recarregar imediato; na ficha também',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  await page.locator('#tabDiary').click();await page.locator('#diaryText').pressSequentially('Escrito à pressa');await page.reload();
  await page.locator('#tabDiary').click();await expect(page.locator('#diaryText')).toHaveValue('Escrito à pressa');
  await page.locator('#diaryDraftNote button').click();await page.locator('#confirmOk').click();await expect(page.locator('#diaryText')).toHaveValue('');
  await page.evaluate(()=>openModal(5));await page.locator('#fObs').fill('Leitura a meio');await page.locator('#fEstado').selectOption('Pendente');await page.reload();
  await pronta(page);await page.evaluate(()=>openModal(20));await page.waitForTimeout(200);await expect(page.locator('#fObs')).toHaveValue('');
  await page.evaluate(()=>{closeModal();openModal(5);});await expect(page.locator('#fObs')).toHaveValue('Leitura a meio');await expect(page.locator('#fEstado')).toHaveValue('Pendente');
  await page.locator('#logForm .savebtn').click();await expect.poll(()=>s.ficha(5).map(r=>r.note)).toEqual(['Leitura a meio']);
  await page.evaluate(()=>{closeModal();openModal(5);});await page.waitForTimeout(200);await expect(page.locator('#fObs')).toHaveValue('');
});

test('editar e eliminar sem rede: avisa e o texto não se perde, nem quando chega outro registo',async({context})=>{
  const agora=new Date().toISOString(),hoje=agora.slice(0,10);
  const s=await novo(context,{registos_diarios:{r1:{text:'Original',severity:'info',date:hoje,timestamp:agora}}}),page=await pronta(await abrirApp(context,s));
  await page.locator('#tabDiary').click();await page.locator('#diaryHistoryToggle').click();
  const cartao=page.locator('.diary-entry[data-id="r1"]');await cartao.getByRole('button',{name:'Editar'}).click();
  await semRede(context,s);await cartao.locator('textarea').fill('Texto corrigido');await cartao.getByRole('button',{name:'GUARDAR'}).click();
  expect(page.avisos.at(-1)).toContain('as alterações NÃO foram guardadas');await expect(cartao.locator('textarea')).toHaveValue('Texto corrigido');await expect(cartao.locator('.de-editnote')).toContainText('Sem rede');
  s.escrever('registos_diarios/r2',{text:'De outra pessoa',severity:'info',date:hoje,timestamp:agora});await comRede(context,s);
  await expect(page.locator('.diary-entry[data-id="r2"]')).toBeVisible();await expect(cartao.locator('textarea')).toHaveValue('Texto corrigido');await expect(cartao.locator('.de-text')).toBeHidden();
  await cartao.getByRole('button',{name:'GUARDAR'}).click();await expect(cartao.locator('.de-text')).toHaveText('Texto corrigido');expect(s.dados.registos_diarios.r1.text).toBe('Texto corrigido');
  await semRede(context,s);await cartao.getByRole('button',{name:'Eliminar'}).click();expect(page.avisos.at(-1)).toContain('só dá para eliminar quando houver ligação');
  await comRede(context,s);await page.waitForTimeout(300);expect(Object.keys(s.dados.registos_diarios).sort()).toEqual(['r1','r2']);
});

test('a app espera por uma edição aberta antes de se atualizar',async({context})=>{
  const agora=new Date().toISOString();
  const s=await novo(context,{registos_diarios:{r1:{text:'Original',severity:'info',date:agora.slice(0,10),timestamp:agora}}}),page=await pronta(await abrirApp(context,s));
  await page.locator('#tabDiary').click();await page.locator('#diaryHistoryToggle').click();await page.getByRole('button',{name:'Editar'}).click();
  expect(await page.evaluate(()=>prepareAppReload())).toBe(false);await page.getByRole('button',{name:'Cancelar'}).first().click();expect(await page.evaluate(()=>prepareAppReload())).toBe(true);
});

test('abrir sem rede e sem Firebase: mensagem clara, número por enviar e «Entrar» desligado; recupera sozinha',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  await semRede(context,s);await escrever(page,'Escrito na cave');await guardar(page);await expect(cartoes(page)).toHaveCount(1);await page.close();
  s.sdkEmCache=false;const outra=await abrirApp(context,s);
  await expect(outra.locator('#loginNotice')).toContainText('Sem rede: não é possível entrar agora.');await expect(outra.locator('#loginNotice')).toContainText('1 registo por enviar está guardado');
  await expect(outra.locator('#loginNotice')).not.toContainText('Escrito na cave');await expect(outra.locator('#loginBtn')).toBeDisabled();await expect(outra.locator('#loginBtn')).toHaveText('Sem rede');await expect(outra.locator('#loginRetry')).toBeVisible();
  s.ligado=true;await context.setOffline(false);await expect(outra.locator('#loginScreen')).toBeHidden();await umSo(outra,s,'Escrito na cave');
});

test('sem espaço no telemóvel: sem rede não finge que guardou; com rede guarda no servidor',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  await page.evaluate(()=>{const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...a){if(window.cheio)throw new DOMException('cheio','QuotaExceededError');return put.apply(this,a);};window.cheio=true;});
  await semRede(context,s);await escrever(page,'Não cabe');await expect(page.locator('#diaryDraftNote')).toContainText('Sem espaço neste telemóvel');
  await guardar(page);await expect.poll(()=>page.avisos.at(-1)||'').toContain('O registo NÃO foi guardado');
  await expect(page.locator('#diaryText')).toHaveValue('Não cabe');await expect(cartoes(page)).toHaveCount(0);await expect(page.locator('#toast')).not.toContainText('guardado');
  await comRede(context,s);await expect(page.locator('#diaryText')).toHaveValue('Não cabe');
  // Mesmo sem espaço e com a resposta perdida, repetir não duplica.
  s.proximo=['cai-depois'];await guardar(page);await expect.poll(()=>page.avisos.length).toBe(2);await expect(page.locator('#diaryText')).toHaveValue('Não cabe');
  await s.repor();await guardar(page);await umSo(page,s,'Não cabe');await expect(page.locator('#diaryText')).toHaveValue('');
});

test('folha da Ficha 44 preenchida sem rede: fica por enviar e chega uma vez',async({context})=>{
  const s=await novo(context),page=await pronta(await abrirApp(context,s));
  await semRede(context,s);await page.evaluate(()=>openModal('44'));await page.locator('#photoAiOpenBtn').click();await page.locator('[data-assisted="aqs1"]').fill('55');
  await page.locator('[data-assisted-action="preview"]').click();await page.locator('[data-assisted-action="confirm"]').click();await page.locator('#confirmOk').click();
  await expect(page.locator('#assistedRoutineModal')).toHaveCount(0);await expect(page.locator('#toast')).toContainText('Sem rede: guardado no telemóvel');await expect(page.locator('#logList .outbox-item')).toHaveCount(1);
  await comRede(context,s);await umSo(page,s,'Preenchimento assistido da Rotina Diária');expect(s.diario[0].structuredData.measurements.find(m=>m.item==='01'&&m.type==='temperature').value).toBe(55);
});
