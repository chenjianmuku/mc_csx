const { CoinGame } = require('./src/game');
const canvas = wx.createCanvas();
function windowInfo() { return wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync(); }
const info = windowInfo();
const game = new CoinGame(canvas, {
  width: info.windowWidth, height: info.windowHeight, pixelRatio: info.pixelRatio,
  safeTop: info.safeArea ? info.safeArea.top : 0,
  safeBottom: info.safeArea ? Math.max(0, info.windowHeight - info.safeArea.bottom) : 0,
  readBest: () => wx.getStorageSync('coin-adventure-best') || 0,
  saveBest: value => wx.setStorageSync('coin-adventure-best', value),
  vibrate: () => { if (wx.vibrateShort) wx.vibrateShort({ type: 'light' }); }
});
wx.onTouchStart(event => { const t = event.changedTouches[0]; if (t) game.pointer(t.clientX, t.clientY); });
wx.onHide(() => game.pause());
wx.onShow(() => game.resetClock());
if (wx.onWindowResize) wx.onWindowResize(event => {
  game.pause(); const info = windowInfo();
  game.resize(event.windowWidth || info.windowWidth, event.windowHeight || info.windowHeight, info.pixelRatio, info.safeArea ? info.safeArea.top : 0, info.safeArea ? Math.max(0, info.windowHeight-info.safeArea.bottom) : 0);
});
function frame(time) { game.frame(time); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
