import{weapons}from"./weapons.js";
const{Engine,Runner,Bodies,Body,Composite,Constraint,Events,Mouse,MouseConstraint,Query,Vector}=Matter;
const canvas=document.querySelector("#game"),ctx=canvas.getContext("2d");
const engine=Engine.create({enableSleeping:true}),world=engine.world,runner=Runner.create();
engine.gravity.y=1.0;

const CAT_WALL=1,CAT_BOSS=2,CAT_WEAPON=4;
let width=innerWidth,height=innerHeight,dpr=1,walls=[],play={left:342,right:0,top:84,bottom:0};
let boss=null,weapon=null,selected=weapons[0],images={},particles=[],shake=0;
let costume=localStorage.wacCostumeV6||"sh",map=localStorage.wacMap||"office";
let coins=Number(localStorage.wacCoins||0),combo=1,lastHit=0,comboEnd=0;

const partNames=["body","head","leftArm","rightArm","leftLeg","rightLeg"];
const costumes=["hoodie","sh"];
const paths=[
 ...costumes.flatMap(c=>partNames.map(n=>`assets/victims/${c}/${n}.png`)),
 ...weapons.filter(w=>w.image).map(w=>w.image),
 ...["office","stink","bedroom"].map(n=>`assets/maps/${n}.png`)
];
await Promise.all(paths.map(src=>new Promise(resolve=>{
 const img=new Image();img.onload=()=>{images[src]=img;resolve()};img.onerror=resolve;img.src=src;
})));

function resize(){
 width=innerWidth;height=innerHeight;dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
 canvas.style.width=width+"px";canvas.style.height=height+"px";
 ctx.setTransform(dpr,0,0,dpr,0,0);
 const mobile=width<=720;
 play={left:mobile?18:342,right:width-18,top:84,bottom:mobile?Math.max(270,height*.42):height-105};
 Composite.remove(world,walls);
 walls=[
  Bodies.rectangle((play.left+play.right)/2,play.bottom+50,play.right-play.left+180,100,{isStatic:true,friction:.96,restitution:.03,collisionFilter:{category:CAT_WALL,mask:CAT_BOSS|CAT_WEAPON}}),
  Bodies.rectangle(play.left-30,(play.top+play.bottom)/2,60,play.bottom-play.top+220,{isStatic:true,friction:.92,restitution:.03,collisionFilter:{category:CAT_WALL,mask:CAT_BOSS|CAT_WEAPON}}),
  Bodies.rectangle(play.right+30,(play.top+play.bottom)/2,60,play.bottom-play.top+220,{isStatic:true,friction:.92,restitution:.03,collisionFilter:{category:CAT_WALL,mask:CAT_BOSS|CAT_WEAPON}}),
  Bodies.rectangle((play.left+play.right)/2,play.top-40,play.right-play.left+180,80,{isStatic:true,friction:.92,restitution:.03,collisionFilter:{category:CAT_WALL,mask:CAT_BOSS|CAT_WEAPON}})
 ];
 Composite.add(world,walls);
}

async function makeBoss(){
 if(boss)Composite.remove(world,[...Object.values(boss.parts),...Object.values(boss.joints)]);
 const rig=await fetch(`assets/victims/${costume}/rig.json`).then(r=>r.json());
 const areaH=play.bottom-play.top;
 const s=Math.min(rig.scale,areaH/690);
 const cx=play.left+(play.right-play.left)*.58;
 const cy=play.top+areaH*.48;
 const parts={},joints={},detached=new Set();
 const hp={head:160,body:350,leftArm:130,rightArm:130,leftLeg:165,rightLeg:165};

 for(const name of partNames){
  const p=rig.parts[name];
  const b=Bodies.rectangle(cx+p.x*s,cy+p.y*s,p.w*s*.78,p.h*s*.80,{
   angle:p.angle,friction:.82,frictionAir:.026,restitution:.07,
   chamfer:{radius:Math.min(p.w,p.h)*s*.16},
   collisionFilter:{category:CAT_BOSS,mask:CAT_WALL|CAT_WEAPON},
   label:`boss:${name}`
  });
  b.partName=name;b.sprite=images[`assets/victims/${costume}/${name}.png`];
  b.drawW=p.w*s;b.drawH=p.h*s;b.breakDamage=0;
  Body.setMass(b,{body:10,head:4,leftArm:3,rightArm:3,leftLeg:4,rightLeg:4}[name]);
  parts[name]=b;
 }

 for(const [name,j] of Object.entries(rig.joints)){
  const c=Constraint.create({
   bodyA:parts[j.a],bodyB:parts[j.b],
   pointA:{x:j.aPoint.x*s,y:j.aPoint.y*s},
   pointB:{x:j.bPoint.x*s,y:j.bPoint.y*s},
   length:1,stiffness:.88,damping:.18,label:`joint:${name}`
  });
  c.meta={...j,name,broken:false};
  joints[name]=c;
 }
 Composite.add(world,[...Object.values(parts),...Object.values(joints)]);
 boss={parts,joints,rig,detached,hp,health:500,max:500,scale:s};
 hud();
}

function angleDelta(a,b){
 let d=a-b;
 while(d>Math.PI)d-=Math.PI*2;
 while(d<-Math.PI)d+=Math.PI*2;
 return d;
}

function applyJointSprings(){
 if(!boss)return;
 for(const joint of Object.values(boss.joints)){
  if(joint.meta.broken)continue;
  const a=joint.bodyA,b=joint.bodyB,m=joint.meta;
  const relative=angleDelta(b.angle,a.angle);
  const excess=Math.abs(relative-m.rest)-m.limit;
  let torque=angleDelta(m.rest,relative)*m.spring;
  if(excess>0)torque*=3.8;
  Body.setAngularVelocity(a,a.angularVelocity-torque/a.mass);
  Body.setAngularVelocity(b,b.angularVelocity+torque/b.mass);
 }
}

function breakPart(name,velocity){
 const jointName={head:"neck",leftArm:"leftShoulder",rightArm:"rightShoulder",leftLeg:"leftHip",rightLeg:"rightHip"}[name];
 if(!jointName||boss.detached.has(name))return;
 const j=boss.joints[jointName];
 Composite.remove(world,j);j.meta.broken=true;boss.detached.add(name);
 const b=boss.parts[name];
 Body.setVelocity(b,{x:b.velocity.x+velocity.x*.35,y:b.velocity.y+velocity.y*.35});
 Body.setAngularVelocity(b,b.angularVelocity+(Math.random()-.5)*.28);
}

function spawnWeapon(){
 if(weapon)Composite.remove(world,weapon);
 const d=selected;
 weapon=Bodies.rectangle(play.left+(play.right-play.left)*.28,play.top+90,d.w,d.h,{
  restitution:d.restitution,friction:d.friction,frictionAir:.014,
  chamfer:{radius:Math.min(d.w,d.h)*.12},
  collisionFilter:{category:CAT_WEAPON,mask:CAT_WALL|CAT_BOSS}
 });
 Body.setMass(weapon,d.mass);weapon.data=d;weapon.lastImpact=0;weapon.lastMelee=0;
 Composite.add(world,weapon);
}

function damage(victim,w,speed,melee){
 const now=performance.now(),field=melee?"lastMelee":"lastImpact",cooldown=melee?1500:260;
 if(now-w[field]<cooldown)return;
 w[field]=now;
 const d=w.data,mult=Math.min(1.65,Math.max(.55,speed/14));
 const amount=(melee?d.melee:d.damage)*mult,name=victim.partName;
 boss.health=Math.max(0,boss.health-amount);boss.hp[name]=Math.max(0,boss.hp[name]-amount);
 victim.breakDamage+=d.breakPower*mult+amount*.13;
 const threshold=name.includes("Leg")?125:name==="head"?150:105;
 if(name!=="body"&&!boss.detached.has(name)&&(boss.hp[name]<=0||victim.breakDamage>=threshold)){
  breakPart(name,w.velocity);pop(victim.position.x,victim.position.y,`${name.toUpperCase()} POP!`);shake=22;
 }
 const force=.00055*d.mass;
 Body.applyForce(victim,w.position,{x:Math.max(-.013,Math.min(.013,w.velocity.x*force)),y:Math.max(-.013,Math.min(.013,w.velocity.y*force))});
 combo=now-lastHit<1300?Math.min(12,combo+1):1;lastHit=now;comboEnd=now+1500;
 const gain=Math.max(1,Math.round(amount*.65*combo));coins+=gain;localStorage.wacCoins=coins;
 for(let i=0;i<Math.min(24,5+amount/3);i++)particles.push({x:w.position.x,y:w.position.y,vx:(Math.random()-.5)*390,vy:-Math.random()*280,r:2+Math.random()*5,life:.65});
 pop(w.position.x,w.position.y,melee?`MELEE +${gain}`:`HIT +${gain}`);shake=Math.max(shake,Math.min(16,amount*.2));hud();
}

Events.on(engine,"collisionStart",e=>{
 for(const pair of e.pairs){
  const a=pair.bodyA,b=pair.bodyB,w=a.data?a:b.data?b:null,v=a.partName?a:b.partName?b:null;
  if(!w||!v)continue;
  const speed=Math.max(w.speed,Vector.magnitude(Vector.sub(w.velocity,v.velocity)));
  if(speed>4.3)damage(v,w,speed,false);
 }
});

const mouse=Mouse.create(canvas),mc=MouseConstraint.create(engine,{mouse,constraint:{stiffness:.16,damping:.15,render:{visible:false}}});
Composite.add(world,mc);
Events.on(mc,"mousemove",()=>{
 if(mc.body!==weapon||weapon.speed<3)return;
 const hits=Query.point(Object.values(boss.parts),weapon.position);
 if(hits.length)damage(hits[0],weapon,weapon.speed,true);
});

function contain(body,pad=8){
 if(!body)return;
 const hw=(body.bounds.max.x-body.bounds.min.x)/2,hh=(body.bounds.max.y-body.bounds.min.y)/2;
 let x=body.position.x,y=body.position.y,changed=false;
 const minX=play.left+hw+pad,maxX=play.right-hw-pad,minY=play.top+hh+pad,maxY=play.bottom-hh-pad;
 if(x<minX){x=minX;changed=true}if(x>maxX){x=maxX;changed=true}if(y<minY){y=minY;changed=true}if(y>maxY){y=maxY;changed=true}
 if(changed){Body.setPosition(body,{x,y});Body.setVelocity(body,{x:-body.velocity.x*.15,y:-body.velocity.y*.15});Body.setAngularVelocity(body,body.angularVelocity*.25)}
}

Events.on(engine,"beforeUpdate",()=>{
 applyJointSprings();
 if(boss)Object.values(boss.parts).forEach(b=>contain(b,8));
 contain(weapon,6);
});

function drawBody(b){
 ctx.save();ctx.translate(b.position.x,b.position.y);ctx.rotate(b.angle);
 if(b.sprite)ctx.drawImage(b.sprite,-b.drawW/2,-b.drawH/2,b.drawW,b.drawH);
 else if(b.data?.image){const img=images[b.data.image];if(img)ctx.drawImage(img,-b.data.w/2,-b.data.h/2,b.data.w,b.data.h)}
 else if(b.data){ctx.font=`${Math.min(b.data.w,b.data.h)*.7}px serif`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(b.data.icon,0,0)}
 ctx.restore();
}

function render(now){
 const dt=Math.min(.033,(now-(render.last||now))/1000);render.last=now;
 ctx.save();
 if(shake){ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);shake*=.84;if(shake<.3)shake=0}
 const bg=images[`assets/maps/${map}.png`];
 if(bg){const s=Math.max(width/bg.width,height/bg.height),w=bg.width*s,h=bg.height*s;ctx.drawImage(bg,(width-w)/2,(height-h)/2,w,h)}
 if(boss)["leftLeg","rightLeg","body","leftArm","rightArm","head"].forEach(n=>drawBody(boss.parts[n]));
 if(weapon)drawBody(weapon);
 for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;p.vy+=620*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;ctx.globalAlpha=Math.max(0,p.life/.65);ctx.fillStyle="#b72727";ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill();if(p.life<=0)particles.splice(i,1)}
 ctx.globalAlpha=1;ctx.restore();
 if(comboEnd&&performance.now()>comboEnd){combo=1;document.querySelector("#combo").textContent="x1";comboEnd=0}
 requestAnimationFrame(render);
}
function pop(x,y,text){const el=document.createElement("div");el.className="pop";el.textContent=text;el.style.left=x+"px";el.style.top=y+"px";document.body.append(el);setTimeout(()=>el.remove(),800)}
function hud(){healthBar.style.width=boss.health/boss.max*100+"%";healthText.textContent=`${Math.ceil(boss.health)} / 500`;document.querySelector("#combo").textContent="x"+combo;document.querySelector("#coins").textContent=coins}

const grid=document.querySelector("#grid"),preview=document.querySelector("#preview");
weapons.forEach(w=>{const b=document.createElement("button");if(w.image){const i=document.createElement("img");i.src=w.image;b.append(i)}else b.textContent=w.icon;b.onclick=()=>{selected=w;weaponName.textContent=w.name;preview.src=w.image||"";preview.style.display=w.image?"block":"none";[...grid.children].forEach((x,i)=>x.classList.toggle("active",weapons[i]===w))};grid.append(b)});
spawn.onclick=spawnWeapon;resetWeapon.onclick=spawnWeapon;cleaner.onclick=async()=>{await makeBoss();spawnWeapon();particles=[];combo=1;hud()};
replace.onclick=()=>location.href="rig-editor.html";
document.querySelector("#costume").value=costume;
document.querySelector("#costume").onchange=async e=>{costume=e.target.value;localStorage.wacCostumeV6=costume;await makeBoss()};
document.querySelector("#map").value=map;document.querySelector("#map").onchange=e=>{map=e.target.value;localStorage.wacMap=map};
agree.onchange=()=>enter.disabled=!agree.checked;enter.onclick=()=>{disclaimer.style.display="none"};

resize();await makeBoss();grid.firstChild.click();spawnWeapon();hud();Runner.run(runner,engine);requestAnimationFrame(render);
