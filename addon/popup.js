const out=document.getElementById("out");let timer;
const poll=()=>{timer=setInterval(async()=>{const s=await messenger.runtime.sendMessage({cmd:"status"});out.textContent=s.text;if(!s.busy)clearInterval(timer)},700)};
document.querySelectorAll("[data-c]").forEach(b=>b.onclick=async()=>{
  clearInterval(timer);out.textContent="Arbeite …";
  const r=await messenger.runtime.sendMessage({cmd:b.dataset.c});out.textContent=r.text;
  if(r.text=="Gestartet")poll();
});
messenger.storage.local.get("prompts").then(({prompts=[{name:"Übersetzen"},{name:"Fehler korrigieren"}]})=>prompts.forEach((p,i)=>{
  const b=document.createElement("button");b.className="wide";b.textContent=p.name;
  b.onclick=async()=>{out.textContent="Arbeite …";out.textContent=(await messenger.runtime.sendMessage({cmd:"own",i})).text};
  document.getElementById("own").append(b);}));
document.getElementById("opt").onclick=()=>messenger.runtime.openOptionsPage();
