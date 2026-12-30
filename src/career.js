'use strict';
const Career=(()=>{
 const names=['焰心','青藤','星雾','脉冲','逐风'];
 const titles=['熔岩领主','林海行者','迷雾旅人','极限领航员','追风少年'];
 const colors=['#ff9044','#aeef6b','#dfc5ff','#ff99ef','#66aaff'];
 const actions=['烈焰挥拳','展翼','摘星','交叉护臂','乘风摆臂'];
 let selected=4;
 function data(){return scores.career??={xp:[0,0,0,0,0],medals:[0,0,0],owned:{},worn:{}}}
 const id=p=>p.portrait===1?(p.runner??p.cast??4):-1;
 const level=i=>1+Math.floor(data().xp[i]/500);
 function progress(dt){
  if(g.online||g.drill)return;
  const i=id(g);
  if(i<0)return;
  const book=data();book.xp[i]+=Math.max(0,g.speed)*dt;
  g.saveIn=(g.saveIn??6)-dt;
  if(g.saveIn<=0){g.saveIn=6;save()}
 }
 function lap(){
  if(g.online||g.drill)return;
  const book=data();book.medals[g.track]=(book.medals[g.track]||0)+1;
  if(g.practice){scores.gold+=12;balance()}
  save()
 }
 function equipped(p,item){return !!data().worn[id(p)+'-'+item]}
 function rope(p){return Season.data().on3?'#ffbc52':equipped(p,'rope')?colors[id(p)]:'#8cffff'}
 function pose(p,side,el,hand){
  if(!p.signature||p.wall||p.hook||p.bump||p.transfer||!equipped(p,'move'))return;
  const k=Math.sin(Math.PI*p.signature/.45);
  const [x,y]=[[51,-62],[-55,-52],[14,-99],[23,-66],[54,-40]][id(p)];
  const a=side<0?-x:x,b=side<0?-85-y:y;
  el[0]+=(a*.54-el[0])*k;el[1]+=((b-46)*.5+10-el[1])*k;
  hand[0]+=(a-hand[0])*k;hand[1]+=(b-hand[1])*k
 }
 function label(p){
  const i=id(p);return i<0?'':(Season.data().on5?'星河 · ':'')+(equipped(p,'title')?titles[i]+' · ':'')+'Lv.'+level(i)
 }
 function store(){
  const book=data(),wrap=document.createElement('div');wrap.className='career';
  $('body').append(wrap);
  function show(){
   wrap.replaceChildren();
   const select=document.createElement('select');select.setAttribute('aria-label','查看角色');
   squad.forEach((n,i)=>select.add(new Option(n,i,false,i===selected)));
   select.onchange=()=>{selected=Number(select.value);show()};wrap.append(select);
   const i=selected,m=document.createElement('strong');
   m.textContent='Lv.'+level(i)+' · '+Math.floor(book.xp[i]%500)+' / 500 米';wrap.append(m);
   const meter=document.createElement('progress');meter.max=500;meter.value=book.xp[i]%500;wrap.append(meter);
   const badges=document.createElement('small');
   badges.textContent='完圈奖章  '+courses.map((c,j)=>c.slice(0,2)+' × '+(book.medals[j]||0)).join('　');wrap.append(badges);
   for(const [type,name,price] of [['rope',names[i]+'钩索',60],['move',actions[i]+' · 松钩动作',90],['title',titles[i]+' · 称号',120]]){
    const key=i+'-'+type,owned=book.owned[key],on=book.worn[key];
    const row=document.createElement('div'),button=document.createElement('button');
    row.textContent=name;button.textContent=owned?(on?'卸下':'装备'):price+' 金币';
    button.disabled=!owned&&scores.gold<price;
    button.onclick=()=>{
     if(!book.owned[key]){
      if(scores.gold<price)return;
      scores.gold-=price;book.owned[key]=true
     }
     book.worn[key]=!book.worn[key];save();balance();$('eyebrow').textContent='持有 '+scores.gold+' 金币';show()
    };
    row.append(button);wrap.append(row)
   }
   const hint=document.createElement('small');hint.textContent='每跑 500 米升一级 · 单圈完赛奖励 12 金币';wrap.append(hint)
  }
  show()
 }
 return {progress,lap,rope,pose,label,store}
})();
