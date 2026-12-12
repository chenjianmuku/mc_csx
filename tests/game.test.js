'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {CoinGame,circleRect} = require('../src/game');
const ctx = new Proxy({createLinearGradient:()=>({addColorStop(){}})}, {get:(obj,key)=>key in obj?obj[key]:()=>{}});
function make(options={}) { return new CoinGame({getContext:()=>ctx},{width:390,height:760,random:()=>.5,...options}); }
let count=0;
function test(name,fn){fn();count++;console.log('PASS '+name);}
function tick(g,seconds){for(let i=0;i<Math.round(seconds*120);i++)g.update(1/120);}
test('点击上升，停止点击受重力下落',()=>{const g=make();g.start();g.flap();const y=g.player.y;g.update(1/120);assert(g.player.y<y);tick(g,.8);assert(g.player.vy>0);});
test('按钮触控坐标适配高像素密度和缩放',()=>{const g=make({width:320,height:640,pixelRatio:3});g.start();g.draw();const b=g.buttons.find(b=>b.radius);g.pointer(b.x*g.scale,b.y*g.scale);assert.equal(g.player.vy,-230);});
test('金币只计分一次',()=>{const g=make();g.start();g.spawnIn=100;g.pipes=[{x:g.player.x-17,w:34,center:g.player.y,gap:140,coin:true,passed:false}];tick(g,.04);assert.equal(g.score,10);assert.equal(g.coins,1);});
test('棍子碰撞扣血，保护时间内不重复扣血',()=>{const g=make();g.start();g.spawnIn=100;g.pipes=[{x:g.player.x-17,w:34,center:g.player.y+120,gap:140,coin:true,passed:false}];g.update(1/120);assert.equal(g.life,2);g.damage();assert.equal(g.life,2);g.invincible=0;g.damage();assert.equal(g.life,1);});
test('圆形碰撞检测区分通道与棍子',()=>{assert(circleRect(12,12,5,{x:10,y:10,w:20,h:20}));assert(!circleRect(40,40,5,{x:10,y:10,w:20,h:20}));});
test('生命耗尽立即结算且停止计分',()=>{const g=make();g.start();g.life=1;g.damage();assert.equal(g.state,'over');const t=g.elapsed;tick(g,1);assert.equal(g.elapsed,t);assert.equal(g.life,0);});
test('落到底部扣血复位，顶部不扣血',()=>{const g=make();g.start();g.player.y=g.bottom+20;g.update(1/120);assert.equal(g.life,2);assert.equal(g.player.y,(g.top+g.bottom)/2);g.invincible=0;g.player.y=g.top-20;g.player.vy=-100;g.update(1/120);assert.equal(g.life,2);assert.equal(g.player.y,g.top+g.player.r);});
test('暂停和恢复倒计时冻结物理与计时',()=>{const g=make();g.start();g.pause();const y=g.player.y;tick(g,1);assert.equal(g.elapsed,0);assert.equal(g.player.y,y);g.resume();tick(g,2.5);assert.equal(g.state,'countdown');assert.equal(g.elapsed,0);tick(g,.6);assert.equal(g.state,'playing');});
test('挑战到60秒结算，保存最高分',()=>{let saved;const g=make({saveBest:v=>saved=v});g.start();g.elapsed=59.999;g.score=70;g.update(1/120);assert.equal(g.state,'over');assert.equal(g.best,70);assert.equal(saved,70);});
test('练习不受60秒限制、不覆盖最高分',()=>{let saved=false;const g=make({readBest:()=>30,saveBest:()=>saved=true});g.start(true);g.elapsed=61;g.update(1/120);assert.equal(g.state,'playing');g.score=100;g.finish('结束');assert.equal(g.best,30);assert.equal(saved,false);});
test('生成棍子通道可达，金币在空隙内',()=>{const g=make({random:()=>1});g.start();let previous=g.lastGap;for(let i=0;i<100;i++){g.spawn();const p=g.pipes.at(-1);assert(Math.abs(p.center-previous)<=60.001);assert(p.center-p.gap/2>g.top);assert(p.center+p.gap/2<g.bottom);assert(p.gap>2*g.player.r+22);previous=p.center;}});
test('结算重玩重置所有局内状态',()=>{const g=make();g.start();g.score=50;g.damage();g.finish('结束');g.start();assert.equal(g.life,3);assert.equal(g.score,0);assert.equal(g.elapsed,0);assert.equal(g.invincible,0);assert.equal(g.pipes.length,0);});
test('所有界面在不同屏幕尺寸上执行绘制',()=>{for(const size of [[320,568],[390,844],[430,932]]){const g=make({width:size[0],height:size[1],safeTop:44,safeBottom:34});g.draw();g.state='help';g.draw();g.start();g.spawn();g.draw();g.pause();g.draw();g.resume();g.draw();g.finish('结束');g.draw();}});
test('浏览器入口能加载相同游戏模块',()=>{const sandbox={};vm.runInNewContext(fs.readFileSync(require.resolve('../src/game'),'utf8'),sandbox);assert.equal(typeof sandbox.CoinGame,'function');});
test('微信入口注册触摸、前后台和尺寸事件并绘制',()=>{
 const hooks={},canvas={getContext:()=>ctx};let frame;
 const wx={createCanvas:()=>canvas,getWindowInfo:()=>({windowWidth:390,windowHeight:844,pixelRatio:3,safeArea:{top:44,bottom:810}}),getStorageSync:()=>0,setStorageSync(){},onTouchStart:fn=>hooks.touch=fn,onHide:fn=>hooks.hide=fn,onShow:fn=>hooks.show=fn,onWindowResize:fn=>hooks.resize=fn};
 vm.runInNewContext(fs.readFileSync(require.resolve('../game'),'utf8'),{wx,require:()=>({CoinGame}),requestAnimationFrame:fn=>frame=fn});
 frame(0);frame(16);hooks.touch({changedTouches:[{clientX:195,clientY:355}]});hooks.hide();hooks.show();hooks.resize({windowWidth:320,windowHeight:568});frame(32);assert.equal(canvas.width,960);
});
console.log(`全部 ${count} 项检查通过`);
