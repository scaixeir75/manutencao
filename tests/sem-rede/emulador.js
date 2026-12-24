// SEM-REDE-001 com o SDK verdadeiro do Firebase, as regras do projeto e os emuladores locais de sessão e base de dados.
// Uso: node tests/sem-rede/emulador.js        (nunca contacta produção: o SDK vem de node_modules e o projeto é «demo-pmp»)
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..','..'),pasta=fs.mkdtempSync(path.join(os.tmpdir(),'pmp-emulador-'));
fs.copyFileSync(path.join(root,'database.rules.json'),path.join(pasta,'database.rules.json'));
fs.writeFileSync(path.join(pasta,'firebase.json'),JSON.stringify({database:{rules:'database.rules.json'},emulators:{auth:{host:'127.0.0.1',port:9099},database:{host:'127.0.0.1',port:9000},ui:{enabled:false},singleProjectMode:true}}));
const env={...process.env,PMP_EMULADOR:'1'};
// O Java falha quando a pasta temporária tem acentos: usa uma pasta sem acentos só para este comando.
if(process.platform==='win32'&&!env.JAVA_TOOL_OPTIONS)env.JAVA_TOOL_OPTIONS='-Djdk.net.unixdomain.tmpdir=C:/Users/Public';
const extra=process.argv.slice(2).map(arg=>`"${arg}"`).join(' ');
const comando=`node "${path.join(root,'node_modules/@playwright/test/cli.js')}" test tests/sem-rede/emulador.spec.js -c "${path.join(root,'playwright.config.js')}" --workers=1 --reporter=list ${extra}`;
const filho=spawn(process.execPath,[path.join(root,'node_modules/firebase-tools/lib/bin/firebase.js'),'emulators:exec','--only','auth,database','--project','demo-pmp','--config',path.join(pasta,'firebase.json'),comando],{cwd:root,env,stdio:'inherit'});
filho.on('exit',codigo=>{fs.rmSync(pasta,{recursive:true,force:true});process.exit(codigo??1);});
