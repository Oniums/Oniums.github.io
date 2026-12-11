'use strict';

const get = id => document.getElementById(id);
const original = '/posts/matter-ble-connected-stale-discovery-pase-analysis/';
const sections = ['一、先分清：蓝牙连上了，究竟完成了什么？', '四、把成功与失败分开，才能看清时序', '五、记录可能残留在哪里？'];
// 先给出设备侧症状，再回到手机开始发现的时刻。
const frames = [
  {chapter:0, time:'T +2～4 s', ip:'等待查看', ble:'串口显示已连接', active:'ble', trace:'设备侧  /  BLE connected', heading:'蓝牙连上了，家庭 App 仍在转圈', detail:'设备串口只能看到自己的连接状态。手机接下来把配网请求发给了谁？打开手机日志，把时间拨回本轮发现开始的一刻。'},
  {chapter:1, time:'T +0 s', ip:'首发至旧地址', ble:'尚未就绪', active:'ip', trace:'手机侧  /  UDP → OLD_THREAD_IP', heading:'手机先向旧地址发起了 PASE', detail:'设备在约四秒前已经清除 Thread 配置并重启。手机此时仍从 DNS-SD 解析到旧地址，随即向它发送 PBKDFParamRequest。'},
  {chapter:1, time:'T +2～4 s', ip:'等待旧地址应答', ble:'GATT 发现完成', active:'ble', trace:'手机侧  /  MTU 247 · Matter 服务已发现', heading:'几秒后，蓝牙也准备好了', detail:'手机完成 BLE 建链、MTU 协商和服务发现。把时间继续往前推，看先前发出的 UDP 请求去了哪里。'},
  ...[5,26,64].map((seconds,index) => ({chapter:2, time:'T +'+seconds+' s', ip:'重传至旧地址', ble:'此前已完成发现', active:'ip', trace:'手机侧  /  同一 UDP PASE 交换 · 第 '+(index+1)+' 次重传', heading:'又一次请求，仍发往旧 Thread 地址', detail:'手机记录中的 Exchange ID 和 Message Counter 与首次发送一致。把重传时间和设备日志对齐，就能看到 BLE 就绪之后，控制器仍在重试原来的交换。'})),
  {chapter:2, time:'T +102 s', ip:'任务结束', ble:'此前已完成发现', active:'', trace:'家庭 App  /  无法添加配件', heading:'这次失败可以追到旧地址，缓存来源仍待确认', detail:'家庭 App 最终报告添加失败。两端日志能确认旧发现结果进入了这轮配网；要定位记录在哪一层滞留，还需要撤销和传播过程的证据。', section:2}
];
const chapters = Array.from(get('chapters').querySelectorAll('button'));
let index = 0;
let timer = null;

function render(restartMotion = true) {
  const frame = frames[index];
  for (const key of ['time','trace','heading','detail']) get(key).textContent = frame[key];
  get('sender').textContent = '手机';
  get('ip-kind').textContent = index === 0 ? '手机侧日志' : 'UDP / 旧地址';
  get('ble-kind').textContent = 'BLE / 配件';
  for (const key of ['ip','ble']) {
    const lane = get(key);
    get(key+'-state').textContent = frame[key];
    lane.classList.toggle('on',frame.active === key);
    // 连续多次发往同一目标时，每次重传都重新显示报文的移动。
    if (restartMotion && frame.active === key) {
      for (const animation of lane.getAnimations({subtree:true})) {
        animation.currentTime = 0;
        animation.play();
      }
    }
  }
  chapters.forEach((button,i) => {
    if (i === frame.chapter) button.setAttribute('aria-current','step');
    else button.removeAttribute('aria-current');
  });
  get('source').href = original+'#'+sections[frame.section ?? (index === 0 ? 0 : 1)];
  get('next').disabled = index === frames.length-1;
  get('next').textContent = ['看手机日志 →','看 BLE 建链 →','对照重传 →','下一次重传 →','下一次重传 →','看结果 →','回放结束'][index];
  get('back').disabled = index === 0;
  get('play').textContent = timer !== null ? '暂停' : (index === frames.length-1 ? '重新播放' : '连续播放');
}

function stop() {
  clearInterval(timer);
  timer = null;
}

function seek(position) {
  stop();
  index = position;
  render();
}
chapters.forEach((button,i) => {
  button.onclick = () => seek(frames.findIndex(frame => frame.chapter === i));
});
get('back').onclick = () => seek(index-1);
get('next').onclick = () => seek(index+1);
get('play').onclick = () => {
  if (timer !== null) {
    stop();
    for (const animation of get('circuit').getAnimations({subtree:true})) animation.pause();
  } else {
    if (index === frames.length-1) index = 0;
    for (const animation of get('circuit').getAnimations({subtree:true})) animation.play();
    timer = setInterval(() => {
      index++;
      if (index === frames.length-1) stop();
      render();
    }, 4200);
  }
  render(false);
};

const sequence = Array.from(get('sequence').children);
let phase = -1;
function showPhase(nextPhase, timedOut = false) {
  phase = nextPhase;
  sequence.forEach((step,i) => step.classList.toggle('active', i === phase));
  get('timeout').hidden = phase !== 1;
  get('simulate').textContent = ['发起撤销 →','收到完成应答 →','再演示一次'][phase];
  get('outcome').textContent = ['设计演示 · 重置状态已锁定。','设计演示 · 已发出请求，等待远端结果。',timedOut ? '超时分支 · 撤销未确认，继续清理并重启。' : '完成分支 · 已确认服务撤销，继续清理并重启。手机缓存仍有独立的生命周期。'][phase];
}
get('simulate').onclick = () => showPhase((phase+1) % sequence.length);
get('timeout').onclick = () => showPhase(2,true);
get('repair').addEventListener('toggle', () => {
  if (get('repair').open && timer !== null) { stop(); render(false); }
});
render();
get('replay').hidden = false;
