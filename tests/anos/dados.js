// Registos inventados de 2023 a 2027 para os testes dos anos. Nenhum registo, nome ou empresa real.
const dia=(ano,mes,d)=>`${ano}-${String(mes).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
const diario=(date,text,extra={})=>({text,severity:'info',date,timestamp:date+'T10:00:00.000Z',...extra});
const ficha=(id,nome)=>({fichaId:String(id),fichaNome:nome});
const FRASE='Preenchimento assistido da Rotina Diária';
// Uma folha 44 com os contadores e as linhas do relatório. O cloro segue a regra da data, como nas folhas gravadas pela app.
const folha=(date,{agua,gas,luz,linhas=['']}={})=>({text:FRASE,severity:'info',date,timestamp:date+'T09:00:00.000Z',...ficha(44,'Rotina Diária'),structuredData:{templateId:'rotina-diaria-v1',source:'assisted_form',
  measurements:[['water',agua,'m3'],['gas',gas,'m3'],['electricity',luz,'kWh']].filter(([,value])=>value!==undefined).map(([item,value,unit])=>({section:'counters',item,type:'counter',value,unit})),checks:[],reportItems:linhas}});

/* Poucos registos, para ler ao pormenor. 2023 a 2025 não têm plano; 2026 e 2027 têm.
   Ficha 19 no plano de 2026: semanas 2, 7, 11… */
const pequenos={
  registos_diarios:{
    a23:diario('2023-05-10','Pintura do corredor do piso 2'),
    b23:diario('2023-09-04','Elevador 1 com revisão completa',ficha(19,'Elevadores')),
    a24:diario('2024-02-29','Elevador 2 com porta afinada',ficha(19,'Elevadores')),
    b24:folha('2024-07-15',{agua:1000,gas:500,luz:20000,linhas:['Presença da Fictinorte para a manutenção preventiva do elevador 1','Arrumação da oficina']}),
    c24:diario('2024-12-31','Troca de lâmpada no corredor do piso 1',ficha(28,'Iluminação')),
    a25:diario('2025-03-14','Fuga de água no lavatório do quarto 12',ficha(29,'Instalações Sanitárias')),
    b25:diario('2025-12-30','Elevador 1 lubrificado',ficha(19,'Elevadores')),
    a26:diario('2026-01-07','Elevador 2 com revisão mensal',ficha(19,'Elevadores')),
    b26:folha('2026-02-10',{agua:5000,gas:900,luz:60000,linhas:['Presença da Fictinorte para reparação do elevador 2']}),
    v25:diario('2025-06-20','Técnico da Fictinorte reparou o elevador 1',ficha(19,'Elevadores')),
    c26:diario('2026-04-20','Elevador 1 parado entre pisos, avaria na porta',{...ficha(19,'Elevadores'),severity:'urgente'}),
    d26:diario('2026-12-30','Elevador 1 verificado no fim do ano',ficha(19,'Elevadores')),
    e26:diario('2026-06-02','Presença da Fictinorte para a manutenção preventiva dos elevadores',ficha(19,'Elevadores'))
  },
  registos_fichas:{22:{ext:{date:'2025-06-10',week:24,status:'Concluído',tech:'Equipa A',note:'Extintores com vinheta nova',created:Date.parse('2025-06-10T10:00:00Z')}}},
  memoria_tecnica:{}
};

// 3000 registos em 5 anos: 600 por ano, com folhas 44, fichas escolhidas à mão, texto livre e visitas.
function muitos(total=3000,anos=[2023,2024,2025,2026,2027]){
  const registos={},porAno=total/anos.length,textos=[['Elevador 1 com revisão da porta',19,'Elevadores'],['Extintor do piso 2 verificado',22,'Extintores'],['Troca de lâmpada no corredor',0],['Autoclismo do quarto 8 reparado, boia trocada',29,'Instalações Sanitárias'],['Presença da Fictinorte para a manutenção preventiva dos elevadores',19,'Elevadores'],['Arrumação da oficina',0],['Gerador testado em carga',25,'Gerador']];
  anos.forEach((ano,a)=>{for(let i=0;i<porAno;i+=1){
    const d=new Date(Date.UTC(ano,0,1+Math.floor(i*364/porAno))).toISOString().slice(0,10),id=`r${ano}n${i}`;
    if(i%3===0&&!registos['f'+d])registos['f'+d]=folha(d,{agua:1000+a*9000+i*10,gas:500+a*4000+i*5,luz:20000+a*90000+i*100,linhas:i%9===0?['Técnico da Fictinorte reparou o elevador 2','Limpeza da caldeira']:['']});
    else{const [text,f,nome]=textos[i%textos.length];registos[id]=diario(d,`${text}, registo ${ano}-${i}`,{...(f?ficha(f,nome):{}),severity:i%50===0?'urgente':'info'});}
  }});
  return {registos_diarios:registos,registos_fichas:copias(registos),memoria_tecnica:{}};
}
// As cópias que a app já teria gravado no histórico de cada ficha.
function semana(date){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));return Math.min(52,Math.ceil(((d-Date.UTC(d.getUTCFullYear(),0,1))/864e5+1)/7));}
function copias(registos){
  const fichas={};
  Object.entries(registos).forEach(([id,r])=>{if(r.fichaId)(fichas[r.fichaId]||={})['diary_'+id]={diaryId:id,source:'diary',date:r.date,week:semana(r.date),status:r.severity==='urgente'?'Anomalia':'Concluído',tech:'Registo Diário',note:r.text,created:Date.parse(r.timestamp),...(r.structuredData?{structuredData:r.structuredData}:{})};});
  return fichas;
}
module.exports={pequenos,muitos,diario,ficha,folha,dia};
