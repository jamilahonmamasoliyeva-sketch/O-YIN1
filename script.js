(() => {
"use strict";
const $=id=>document.getElementById(id);
const screens=["menu","game","result"];
const showScreen=id=>screens.forEach(s=>$(s).classList.toggle("hidden",s!==id));
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
let coins=read("mashinaCoins",0), best=read("mashinaBest",0), scores=read("mashinaScores",[]);
let owned=read("mashinaCars",["Tiko"]), selected=read("mashinaSelected","Tiko");
const cars=[{name:"Tiko",price:0,color:"#e7edf2"},{name:"Nexia",price:300,color:"#b7c7d6"},{name:"Cobalt",price:650,color:"#2b91d0"},{name:"Gentra",price:1000,color:"#242b34"},{name:"Damas",price:450,color:"#f4f5ed"}];
let running=false,paused=false,raf=0,last=0,elapsed=0,distance=0,runCoins=0,fuel=100,speed=1,playerLane=0,objects=[],spawn=0,toastTimer=0,nitroUntil=0,recordShown=false;
const canvas=$("road"),ctx=canvas.getContext("2d");
function persist(){save("mashinaCoins",coins);save("mashinaBest",best);save("mashinaScores",scores);save("mashinaCars",owned);save("mashinaSelected",selected);updateTop()}
function updateTop(){$("coins").textContent=coins;$("best").textContent=best}
function topList(){let list=[...scores].sort((a,b)=>b.distance-a.distance).slice(0,5);$("previewList").innerHTML=list.length?list.map((x,i)=>`<div class="leader-row"><span>${i+1}. ${escapeHTML(x.name)}</span><b>${x.distance} m</b></div>`).join(""):'<div class="leader-row"><span>Hozircha natija yo‘q</span><b>—</b></div>'}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function openModal(id){$(id).classList.remove("hidden")}
function closeModals(){$$(" .modal")}
function $$(sel){return [...document.querySelectorAll(sel)]}
function renderLeaders(){const list=[...scores].sort((a,b)=>b.distance-a.distance);$("leaderList").innerHTML=list.length?list.map((x,i)=>`<div class="leader-row"><span>${i+1}. ${escapeHTML(x.name)}</span><b>${x.distance} m</b></div>`).join(""):'<p class="muted">Hali natijalar yo‘q.</p>'}
function renderGarage(){$("garageList").innerHTML=cars.map(c=>`<div class="garage-item"><div><b>${c.name}</b><div class="muted">${c.price===0?"Bepul":c.price+" tanga"}</div></div><button data-car="${c.name}">${owned.includes(c.name)?(selected===c.name?"Tanlangan":"Tanlash"):"Sotib olish"}</button></div>`).join("");$("garageList").querySelectorAll("button").forEach(b=>b.onclick=()=>{const c=cars.find(x=>x.name===b.dataset.car);if(owned.includes(c.name)){selected=c.name}else if(coins>=c.price){coins-=c.price;owned.push(c.name);selected=c.name}else{flash("Tanga yetarli emas!");return}persist();renderGarage()})}
function flash(msg){$("toast").textContent=msg;toastTimer=1.6}
function resize(){const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.floor(r.width*dpr));canvas.height=Math.max(1,Math.floor(r.height*dpr));ctx.setTransform(dpr,0,0,dpr,0,0)}
window.addEventListener("resize",resize);
function start(){cancelAnimationFrame(raf);showScreen("game");resize();running=true;paused=false;elapsed=0;distance=0;runCoins=0;fuel=100;speed=1;playerLane=0;objects=[];spawn=0;last=performance.now();recordShown=false;$("pauseBtn").textContent="Ⅱ";$("runCoins").textContent="0";$("distance").textContent="0";$("toast").textContent="";raf=requestAnimationFrame(loop)}
function laneX(lane,w){return w/2+lane*w*.22}
function drawCar(x,y,w,h,color,player=false){ctx.save();ctx.translate(x,y);ctx.fillStyle="#0008";ctx.beginPath();ctx.ellipse(0,h*.42,w*.58,h*.18,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=color;roundRect(-w*.42,-h*.5,w*.84,h,Math.min(12,w*.18));ctx.fill();ctx.fillStyle="#132b40";roundRect(-w*.31,-h*.34,w*.62,h*.28,7);ctx.fillStyle="#9fc9e4";ctx.fillRect(-w*.28,-h*.31,w*.56,h*.05);ctx.fillStyle="#f5f6f7";ctx.fillRect(-w*.34,h*.25,w*.15,h*.08);ctx.fillRect(w*.19,h*.25,w*.15,h*.08);ctx.fillStyle="#14191f";ctx.fillRect(-w*.48,-h*.3,w*.09,h*.23);ctx.fillRect(w*.39,-h*.3,w*.09,h*.23);ctx.fillStyle=player?"#ffdf72":"#ff6565";ctx.fillRect(-w*.32,h*.39,w*.17,h*.05);ctx.fillRect(w*.15,h*.39,w*.17,h*.05);if(player){ctx.fillStyle="#fff";ctx.font=`bold ${Math.max(8,w*.16)}px sans-serif`;ctx.textAlign="center";ctx.fillText("UZ",0,h*.17)}ctx.restore()}
function roundRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function drawRoad(dt){const w=canvas.clientWidth,h=canvas.clientHeight;ctx.clearRect(0,0,w,h);let horizon=h*.18;let sky=ctx.createLinearGradient(0,0,0,horizon);sky.addColorStop(0,"#64b5dc");sky.addColorStop(1,"#d7e8dc");ctx.fillStyle=sky;ctx.fillRect(0,0,w,horizon);
ctx.fillStyle="#567b67";for(let i=0;i<14;i++){let x=i*w/13;ctx.fillRect(x,horizon*.35,Math.max(8,w*.015),horizon*.65);ctx.beginPath();ctx.arc(x,horizon*.35,Math.max(13,w*.025),0,7);ctx.fill()}
ctx.fillStyle="#354553";ctx.beginPath();ctx.moveTo(w*.22,horizon);ctx.lineTo(w*.78,horizon);ctx.lineTo(w*1.12,h);ctx.lineTo(-w*.12,h);ctx.fill();
ctx.fillStyle="#596a76";ctx.beginPath();ctx.moveTo(w*.24,horizon);ctx.lineTo(w*.76,horizon);ctx.lineTo(w*1.06,h);ctx.lineTo(-w*.06,h);ctx.fill();
ctx.strokeStyle="#e9e5d3";ctx.lineWidth=3;for(let side of [-1,1]){ctx.beginPath();ctx.moveTo(w/2+side*w*.28,horizon);ctx.lineTo(w/2+side*w*.62,h);ctx.stroke()}
let shift=(elapsed*speed*180)%70;ctx.strokeStyle="#f8f2d7";ctx.lineWidth=4;for(let lane of [-1,0,1]){for(let y=-70+shift;y<h;y+=70){let p=(y-horizon)/(h-horizon);let x=w/2+lane*w*.22*(.25+p*.75);let len=10+p*23;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+len);ctx.stroke()}}
objects.forEach(o=>{let p=(o.y-horizon)/(h-horizon),x=laneX(o.lane,w),cw=22+p*23,ch=42+p*38;if(o.type==="coin"){ctx.fillStyle="#ffca28";ctx.beginPath();ctx.arc(x,o.y,7+p*7,0,7);ctx.fill();ctx.strokeStyle="#fff0a0";ctx.lineWidth=2;ctx.stroke();ctx.fillStyle="#8c5700";ctx.font="bold 12px sans-serif";ctx.textAlign="center";ctx.fillText("$",x,o.y+4)}else if(o.type==="fuel"){ctx.fillStyle="#39d7ff";roundRect(x-9,o.y-13,18,26,4);ctx.fill();ctx.fillStyle="#fff";ctx.fillRect(x-3,o.y-18,6,6)}else drawCar(x,o.y,cw,ch,o.color)}
);
let px=laneX(playerLane,w);let car=cars.find(c=>c.name===selected)||cars[0];drawCar(px,h*.82,Math.min(64,w*.12),Math.min(104,h*.24),car.color,true)}
function addObject(){let r=Math.random(),lane=Math.floor(Math.random()*3)-1;if(r<.66)objects.push({type:"traffic",lane,y:canvas.clientHeight*.2,color:["#e5eaf0","#d94d43","#232b35","#3289b9"][Math.floor(Math.random()*4)]});else if(r<.94)objects.push({type:"coin",lane,y:canvas.clientHeight*.2});else objects.push({type:"fuel",lane,y:canvas.clientHeight*.2})}
function loop(now){if(!running)return;let dt=Math.min((now-last)/1000,.05);last=now;if(!paused){elapsed+=dt;speed=1+Math.floor(distance/100)*.11;let boost=now<nitroUntil?1.7:1;distance+=dt*(18+speed*8)*boost;fuel=Math.max(0,fuel-dt*(.9+speed*.08));spawn-=dt;if(spawn<=0){addObject();spawn=Math.max(.28,1.15-speed*.055)}
let h=canvas.clientHeight;objects.forEach(o=>o.y+=dt*(210+speed*45)*(now<nitroUntil?1.3:1));let playerY=h*.82;objects=objects.filter(o=>{if(Math.abs(o.y-playerY)<32&&o.lane===playerLane){if(o.type==="coin"){runCoins+=1;$("runCoins").textContent=runCoins;return false}if(o.type==="fuel"){fuel=Math.min(100,fuel+28);flash("+28% GAS");return false}endGame("To‘siqqa urildingiz!");return false}return o.y<h+40});
if(distance>best&&!recordShown){recordShown=true;flash("🏆 REKORD QO‘YILDI!");}
if(fuel<=0){endGame("Gas tugadi!")}
$("distance").textContent=Math.floor(distance);$("fuelText").textContent=Math.ceil(fuel)+"%";$("fuelBar").style.width=fuel+"%";$("fuelBar").style.background=fuel<25?"#ff5353":"linear-gradient(90deg,#4de17b,#b9f75a)";
if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$("toast").textContent=""}}
drawRoad(dt);raf=requestAnimationFrame(loop)}
function endGame(reason){if(!running)return;running=false;cancelAnimationFrame(raf);let d=Math.floor(distance),earned=runCoins;coins+=earned;if(d>best){best=d;recordShown=true;$("resultTitle").textContent="🏆 REKORD QO‘YILDI!";}else $("resultTitle").textContent=reason;let playerName=read("mashinaPlayer","O‘yinchi");scores.push({name:playerName,distance:d});scores.sort((a,b)=>b.distance-a.distance);scores=scores.slice(0,10);persist();topList();$("finalDistance").textContent=d+" m";$("finalCoins").textContent=earned;$("finalFuel").textContent=Math.ceil(fuel)+"%";showScreen("result")}
function move(dir){if(running&&!paused)playerLane=Math.max(-1,Math.min(1,playerLane+dir))}
function setPause(){if(!running)return;paused=!paused;$("pauseBtn").textContent=paused?"▶":"Ⅱ";if(!paused)last=performance.now()}
$("startBtn").onclick=start;$("againBtn").onclick=start;$("homeBtn").onclick=()=>{running=false;cancelAnimationFrame(raf);showScreen("menu");topList()};
$("leaderBtn").onclick=()=>{renderLeaders();openModal("leaderModal")};$("garageBtn").onclick=()=>{renderGarage();openModal("garageModal")};$("helpBtn").onclick=()=>openModal("helpModal");
$$("[data-close]").forEach(b=>b.onclick=()=>$(b.dataset.close).classList.add("hidden"));$$(".modal").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)m.classList.add("hidden")}));
$("pauseBtn").onclick=setPause;$("leftBtn").onpointerdown=()=>move(-1);$("rightBtn").onpointerdown=()=>move(1);$("nitroBtn").onpointerdown=()=>{if(running&&!paused&&fuel>8){fuel-=8;nitroUntil=performance.now()+1800;flash("⚡ NITRO!")}};
$("clearScores").onclick=()=>{scores=[];save("mashinaScores",scores);renderLeaders();topList()};
window.addEventListener("keydown",e=>{if(["ArrowLeft","a","A"].includes(e.key)){move(-1);e.preventDefault()}if(["ArrowRight","d","D"].includes(e.key)){move(1);e.preventDefault()}if(e.code==="Space"){nitroUntil=performance.now()+1800;e.preventDefault()}if(e.key==="Escape")setPause()});
updateTop();topList();
})();