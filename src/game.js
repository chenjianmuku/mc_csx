(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function circleRect(x,y,r,b){const dx=x-clamp(x,b.x,b.x+b.w),dy=y-clamp(y,b.y,b.y+b.h);return dx*dx+dy*dy<r*r;}
class CoinGame{
 constructor(canvas,options={}){
  this.canvas=canvas;this.ctx=canvas.getContext('2d');this.options=options;this.random=options.random||Math.random;
  this.state='home';this.best=0;this.buttons=[];this.particles=[];this.lastTime=null;this.accumulator=0;
  try{this.best=Math.max(0,Number(options.readBest&&options.readBest())||0);}catch(_){}
  this.resize(options.width||390,options.height||760,options.pixelRatio||1,options.safeTop||0,options.safeBottom||0);
 }
 resize(w,h,ratio=1,safeTop=0,safeBottom=0){
  this.width=w;this.height=h;this.scale=w/390;this.h=h/this.scale;
  this.top=Math.max(104,safeTop/this.scale+70);this.bottom=this.h-Math.max(135,safeBottom/this.scale+110);
  this.bottom=Math.max(this.top+160,this.bottom);const dpr=clamp(ratio||1,1,3);
  this.canvas.width=Math.round(w*dpr);this.canvas.height=Math.round(h*dpr);this.ctx.setTransform(dpr*this.scale,0,0,dpr*this.scale,0,0);
  this.buttons=[];if(this.player)this.player.y=clamp(this.player.y,this.top+14,this.bottom-14);
  this.pipes=[];this.spawnIn=1.6;this.lastGap=(this.top+this.bottom)/2;this.resetClock();
 }
 resetClock(){this.lastTime=null;this.accumulator=0;}
 start(practice=false){
  this.practice=practice;this.score=0;this.coins=0;this.passed=0;this.life=3;this.elapsed=0;this.invincible=0;this.flash=0;
  this.player={x:98,y:(this.top+this.bottom)/2,vy:0,r:14};this.pipes=[];this.particles=[];this.spawnIn=1.25;
  this.lastGap=this.player.y;this.state='playing';this.resetClock();
 }
 flap(){if(this.state==='playing'){this.player.vy=-230;this.emit(this.player.x-8,this.player.y+10,'#fff',4);}}
 pause(){if(this.state==='playing'||this.state==='countdown'){this.state='paused';this.resetClock();}}
 resume(){if(this.state==='paused'){this.state='countdown';this.countdown=3;this.resetClock();}}
 finish(reason){
  this.reason=reason;this.state='over';
  if(!this.practice&&this.score>this.best){this.best=this.score;try{if(this.options.saveBest)this.options.saveBest(this.best);}catch(_){}}
 }
 damage(){
  if(this.invincible>0||this.state!=='playing')return;
  this.life--;this.invincible=1;this.flash=.18;this.emit(this.player.x,this.player.y,'#ff7975',12);
  try{if(this.options.vibrate)this.options.vibrate();}catch(_){}
  if(this.life<=0)this.finish('生命耗尽');
 }
 spawn(){
  const area=this.bottom-this.top,gap=Math.min(this.practice?172:140,area*.62);
  const center=clamp(this.lastGap+(this.random()-.5)*120,this.top+gap/2+15,this.bottom-gap/2-15);
  this.lastGap=center;this.pipes.push({x:425,w:34,center,gap,coin:true,passed:false});
 }
 emit(x,y,color,count){for(let i=0;i<count;i++)this.particles.push({x,y,color,vx:(this.random()-.5)*140,vy:(this.random()-.5)*140,ttl:.5});}
 update(dt){
  if(this.state==='countdown'){this.countdown-=dt;if(this.countdown<=0)this.state='playing';return;}
  if(this.state!=='playing')return;
  this.elapsed+=dt;this.invincible=Math.max(0,this.invincible-dt);this.flash=Math.max(0,this.flash-dt);
  if(!this.practice&&this.elapsed>=60){this.finish('挑战完成');return;}
  const p=this.player;p.vy=Math.min(350,p.vy+650*dt);p.y+=p.vy*dt;
  if(p.y-p.r<this.top){p.y=this.top+p.r;p.vy=Math.max(0,p.vy);}
  if(p.y+p.r>this.bottom){this.damage();p.y=(this.top+this.bottom)/2;p.vy=-120;}
  if(this.state!=='playing')return;
  this.spawnIn-=dt;if(this.spawnIn<=0){this.spawn();this.spawnIn+=2.05;}
  const speed=this.practice?108:130;
  for(const pipe of this.pipes){
   pipe.x-=speed*dt;const up=pipe.center-pipe.gap/2,down=pipe.center+pipe.gap/2;
   if(circleRect(p.x,p.y,p.r,{x:pipe.x,y:this.top,w:pipe.w,h:up-this.top})||circleRect(p.x,p.y,p.r,{x:pipe.x,y:down,w:pipe.w,h:this.bottom-down}))this.damage();
   if(this.state!=='playing')break;
   const dx=p.x-pipe.x-pipe.w/2,dy=p.y-pipe.center;
   if(pipe.coin&&dx*dx+dy*dy<(p.r+11)*(p.r+11)){pipe.coin=false;this.score+=10;this.coins++;this.emit(pipe.x+pipe.w/2,pipe.center,'#ffd35b',12);}
   if(!pipe.passed&&pipe.x+pipe.w<p.x-p.r){pipe.passed=true;this.passed++;}
  }
  this.pipes=this.pipes.filter(p=>p.x>-60);
  for(const part of this.particles){part.x+=part.vx*dt;part.y+=part.vy*dt;part.ttl-=dt;}
  this.particles=this.particles.filter(p=>p.ttl>0);
 }
 frame(time){
  if(!Number.isFinite(time))time=Date.now();if(this.lastTime===null)this.lastTime=time;
  this.accumulator+=clamp((time-this.lastTime)/1000,0,.1);this.lastTime=time;
  while(this.accumulator>=1/120){this.update(1/120);this.accumulator-=1/120;}this.draw();
 }
 pointer(x,y){
  x/=this.scale;y/=this.scale;
  for(let i=this.buttons.length-1;i>=0;i--){const b=this.buttons[i];const hit=b.radius?(x-b.x)**2+(y-b.y)**2<=b.radius**2:x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h;if(hit){b.action();return;}}
 }
 round(x,y,w,h,r,fill){
  const c=this.ctx;r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();c.fillStyle=fill;c.fill();
 }
 text(value,x,y,size=16,color='#173c51',align='center',bold=false){const c=this.ctx;c.fillStyle=color;c.font=`${bold?'bold ':''}${size}px sans-serif`;c.textAlign=align;c.textBaseline='middle';c.fillText(String(value),x,y);}
 button(label,y,action,secondary=false){this.round(55,y,280,48,16,secondary?'#e9f2f5':'#167c91');this.text(label,195,y+24,17,secondary?'#245269':'#fff','center',true);this.buttons.push({x:55,y,w:280,h:48,action});}
 bird(x,y){
  const c=this.ctx;c.fillStyle='#228eac';c.beginPath();c.arc(x,y,14,0,Math.PI*2);c.fill();
  c.fillStyle='#74d8df';c.beginPath();c.ellipse(x-5,y+4,7,4,-.4,0,Math.PI*2);c.fill();
  c.fillStyle='#fff';c.beginPath();c.arc(x+5,y-4,5,0,Math.PI*2);c.fill();c.fillStyle='#173c51';c.beginPath();c.arc(x+7,y-4,2,0,Math.PI*2);c.fill();
  c.fillStyle='#ffc85b';c.beginPath();c.moveTo(x+12,y);c.lineTo(x+21,y+3);c.lineTo(x+12,y+6);c.fill();
 }
 coin(x,y){const c=this.ctx;c.fillStyle='#ffca45';c.beginPath();c.arc(x,y,11,0,Math.PI*2);c.fill();c.strokeStyle='#dc9318';c.lineWidth=2;c.beginPath();c.arc(x,y,7.5,0,Math.PI*2);c.stroke();this.text('G',x,y+.5,10,'#91610e','center',true);}
 draw(){
  const c=this.ctx;c.clearRect(0,0,390,this.h);this.buttons=[];
  const sky=c.createLinearGradient(0,0,0,this.h);sky.addColorStop(0,'#cdeef3');sky.addColorStop(1,'#f3faf6');c.fillStyle=sky;c.fillRect(0,0,390,this.h);
  c.fillStyle='#ffffff88';for(let i=0;i<5;i++){c.beginPath();c.ellipse(35+i*85,this.top+45+(i%2)*85,40,13,0,0,Math.PI*2);c.fill();}
  if(this.state==='home'||this.state==='help'){this.drawMenu();return;}
  for(const pipe of this.pipes){const up=pipe.center-pipe.gap/2,down=pipe.center+pipe.gap/2;this.round(pipe.x,this.top,pipe.w,up-this.top,4,'#36576a');this.round(pipe.x,down,pipe.w,this.bottom-down,4,'#36576a');this.round(pipe.x,up-12,pipe.w,12,3,'#4f8290');this.round(pipe.x,down,pipe.w,12,3,'#4f8290');if(pipe.coin)this.coin(pipe.x+pipe.w/2,pipe.center);}
  for(const part of this.particles){c.globalAlpha=Math.max(0,part.ttl/.5);c.fillStyle=part.color;c.beginPath();c.arc(part.x,part.y,3,0,Math.PI*2);c.fill();}c.globalAlpha=1;
  if(!this.invincible||Math.floor(this.invincible*12)%2===0)this.bird(this.player.x,this.player.y);
  c.fillStyle='#c4dce0';c.fillRect(0,this.bottom,390,3);
  this.round(18,this.top-61,354,48,16,'#ffffffdd');this.text(this.score,36,this.top-37,24,'#173c51','left',true);
  this.text(this.practice?'练习模式':`${Math.max(0,Math.ceil(60-this.elapsed))} 秒`,178,this.top-37,16);
  for(let i=0;i<3;i++)this.text(i<this.life?'♥':'♡',278+i*19,this.top-37,19,i<this.life?'#e66768':'#98adb6');
  this.round(17,this.top+8,54,34,10,'#ffffffbb');this.text('暂停',44,this.top+25,13);this.buttons.push({x:17,y:this.top+8,w:54,h:34,action:()=>this.pause()});
  const by=this.bottom+(this.h-this.bottom)/2-8;c.fillStyle='#167c91';c.beginPath();c.arc(195,by,32,0,Math.PI*2);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(195,by,8,0,Math.PI*2);c.fill();this.text('点一下向上 · 不点会下落',195,by+48,13,'#466979');this.buttons.push({x:195,y:by,radius:46,action:()=>this.flap()});
  if(this.elapsed<4&&this.state==='playing')this.text('点击底部圆点，穿过空隙吃金币',195,this.bottom-28,14);
  if(this.flash>0){c.fillStyle='#ff665526';c.fillRect(0,this.top,390,this.bottom-this.top);}
  if(this.state==='paused'||this.state==='countdown'||this.state==='over')this.drawOverlay();
 }
 drawMenu(){
  const y=Math.max(96,Math.min(this.h*.18,this.h-515));this.bird(185,y);this.coin(230,y-5);
  this.text('金币小冒险',195,y+56,32,'#173c51','center',true);this.text('上下棍子之间，藏着你的下一枚金币',195,y+96,15,'#466979');
  if(this.state==='help'){
   ['点击底部圆点，角色向上跳一下','不点击时，角色会自然下落','穿过上下棍子，吃金币得 10 分','碰到棍子减 1 血，保护 1 秒','落到底部减血，回到安全高度','顶部挡住角色，不扣血','3 点生命或 60 秒到达后结算','练习不限时，不计入最高分'].forEach((t,i)=>this.text(t,195,y+135+i*26,14));
   this.button('知道了',y+360,()=>{this.state='home'});return;
  }
  this.text(`挑战最高分  ${this.best}`,195,y+141,16);this.button('开始 60 秒挑战',y+180,()=>this.start(false));this.button('练习一下',y+242,()=>this.start(true),true);this.button('玩法说明',y+304,()=>{this.state='help'},true);
  this.text('单指点击 · 无需联网 · 随时暂停',195,y+390,13,'#466979');
 }
 drawOverlay(){
  const c=this.ctx;c.fillStyle='#102d4588';c.fillRect(0,0,390,this.h);this.buttons=[];
  const y=(this.h-330)/2;this.round(30,y,330,330,24,'#fff');
  if(this.state==='countdown'){this.text('准备继续',195,y+90,25,'#173c51','center',true);this.text(Math.ceil(this.countdown),195,y+174,64,'#167c91','center',true);this.text('点击圆点，让角色保持高度',195,y+267,14);return;}
  if(this.state==='paused'){this.text('已暂停',195,y+55,26,'#173c51','center',true);this.text('角色、障碍和时间都已暂停',195,y+98,14);this.button('继续游戏',y+140,()=>this.resume());this.button('返回首页',y+204,()=>{this.state='home'},true);return;}
  this.text(this.reason,195,y+44,25,'#173c51','center',true);this.text(`${this.score} 分`,195,y+99,40,'#167c91','center',true);this.text(`金币 ${this.coins} 枚 · 通过 ${this.passed} 组`,195,y+143,15);this.text(this.practice?'练习成绩不计入最高分':`挑战最高分 ${this.best}`,195,y+176,13,'#466979');this.button('再玩一次',y+203,()=>this.start(this.practice));this.button('返回首页',y+264,()=>{this.state='home'},true);
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={CoinGame,circleRect};else root.CoinGame=CoinGame;
})(typeof globalThis!=='undefined'?globalThis:this);
