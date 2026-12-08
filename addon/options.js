const $=id=>document.getElementById(id);let s,folders=[["auto","Ordner wie Kategorie"],["none","Nicht verschieben"]];
const NUM=["minConf","maxOut","maxDay","maxChars","maxMails","temp","junk"],TXT=["lang","extra","sysSort","sysSum","sysReply","skip"],BOX=["tag","move","auto","unread"];
const el=(tag,props)=>Object.assign(document.createElement(tag),props);
function remover(d){d.append(el("button",{textContent:"Entfernen",onclick:()=>d.remove()}));}
function row(c={}){
  const d=el("div",{className:"cat"});
  const f=el("select",{});f.append(...folders.map(([v,n])=>new Option(n,v)));f.value=c.folder||"auto";
  d.append(el("input",{value:c.name||"",placeholder:"Name"}),el("input",{value:c.desc||"",placeholder:"Was gehört hinein?"}),el("input",{type:"color",value:(c.color||"#2438c8").toLowerCase()}),f);
  remover(d);$("cats").append(d);
}
function prompt_(p={}){
  const d=el("div",{});d.append(el("input",{value:p.name||"",placeholder:"Name"}),el("textarea",{value:p.text||"",rows:3}));
  remover(d);$("prompts").append(d);
}
function models(list){
  $("model").replaceChildren(...list.map(m=>new Option(m,m)));$("model").disabled=!list.length;
  if(list.includes(s.model[s.provider]))$("model").value=s.model[s.provider];
}
function read(){
  s.key[s.provider]=$("key").value.trim();
  for(const k of ["ollama","openai"])s[k]=$(k).value.trim().replace(/\/$/,"");
}
async function check(){
  read();models([]);$("state").textContent="Prüfe …";
  try{const l=(await P[s.provider].list(s,s.key[s.provider])).sort();models(l);$("state").textContent=`Verbunden. ${l.length} Modelle verfügbar.`;s.verified[s.provider]=true;}
  catch(e){s.verified[s.provider]=false;$("state").textContent="Keine Verbindung. "+e.message;}
}
function show(){$("key").value=s.key[s.provider]||"";models([]);$("state").textContent="";if(s.verified[s.provider])check();}
async function init(){
  s=await settings();
  const walk=(list,pre)=>list.forEach(f=>{folders.push([f.id,pre+f.name]);walk(f.subFolders||[],pre+f.name+"/");});
  for(const a of await messenger.accounts.list())walk(await messenger.folders.getSubFolders(a.rootFolder.id,true),a.name+": ");
  for(const k of ["provider","ollama","openai",...NUM,...TXT])$(k).value=s[k];
  for(const k of BOX)$(k).checked=s[k];
  s.cats.forEach(row);s.prompts.forEach(prompt_);show();
}
init();
$("provider").onchange=()=>{s.provider=$("provider").value;show();};
$("key").oninput=()=>{s.verified[s.provider]=false;models([]);};
$("load").onclick=async()=>{
  read();
  const url=s.provider=="ollama"?s.ollama:s.provider=="openai"?s.openai:null;
  if(url){const u=new URL(url);if(!await messenger.permissions.request({origins:[`${u.protocol}//${u.hostname}/*`]}))return;}
  check();
};
$("add").onclick=()=>row();$("addp").onclick=()=>prompt_();
$("import").onclick=async()=>{
  const have=[...document.querySelectorAll(".cat input:first-child")].map(i=>i.value.toLowerCase());
  for(const t of await messenger.messages.tags.list())if(!have.includes(t.tag.toLowerCase()))row({name:t.tag,color:t.color});
};
$("save").onclick=async()=>{
  read();if($("model").value)s.model[s.provider]=$("model").value;
  for(const k of NUM)s[k]=+$(k).value;
  for(const k of TXT)s[k]=$(k).value;
  for(const k of BOX)s[k]=$(k).checked;
  s.cats=[...$("cats").children].map(d=>{const [n,t,c,f]=d.children;return {name:n.value.trim(),desc:t.value,color:c.value,folder:f.value}}).filter(c=>c.name);
  s.prompts=[...$("prompts").children].map(d=>({name:d.children[0].value.trim(),text:d.children[1].value})).filter(p=>p.name);
  delete s.used;
  await messenger.storage.local.set(s);$("out").textContent="Gespeichert";
};
$("export").onclick=async()=>{
  const {key,used,verified,...data}=await settings();
  el("a",{href:URL.createObjectURL(new Blob([JSON.stringify(data,null,1)])),download:"postwerk-einstellungen.json"}).click();
};
$("file").onchange=async()=>{
  try{
    const {key,used,verified,ollama,openai,...data}=JSON.parse(await $("file").files[0].text());
    await messenger.storage.local.set(data);location.reload();
  }catch(e){$("out").textContent="Datei konnte nicht gelesen werden.";}
};
