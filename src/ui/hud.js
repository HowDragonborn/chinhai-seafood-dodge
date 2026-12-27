import { PHASE_META, TOTAL_SURVIVAL_SEC } from '../game/chefAI.js';
import { TOTAL_AI_COUNT } from '../game/aiSeafood.js';

const PUBLIC_GAME_URL = 'https://howdragonborn.github.io/chinhai-seafood-dodge/';

function getShareUrl() {
  const host = window.location.hostname || '';
  if (host && host !== 'localhost' && host !== '127.0.0.1' && window.location.protocol.startsWith('http')) {
    return `${window.location.origin}${window.location.pathname}`;
  }
  return PUBLIC_GAME_URL;
}

function shareToThreads(shareText, btn) {
  const intentUrl = `https://www.threads.net/intent/post?text=${encodeURIComponent(shareText)}`;
  window.open(intentUrl, '_blank', 'noopener,noreferrer');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(shareText).catch(() => {});
  }
  if (btn) {
    const prev = btn.textContent;
    btn.textContent = '✅ 已開啟 Threads / 已複製戰績！';
    btn.disabled = true;
    window.setTimeout(() => {
      btn.textContent = prev;
      btn.disabled = false;
    }, 2400);
  }
}

export const DISH_INFO = [
  {
    name: '白灼爆膏大頭蝦',
    comment: '「火候啱啱好！蘸埋辣椒豉油，蝦膏甘香到連殼都想吮埋！」',
    tag: '料理結局 ① / 3',
  },
  {
    name: '千海麻辣鴛鴦打邊爐',
    comment: '「滾到紅彤彤！麻辣紅油加甜粟米奶湯，即撈即煮冇得輸！」',
    tag: '料理結局 ② / 3',
  },
  {
    name: '蒜蓉開邊蒸大頭蝦',
    comment: '「金黃炸蒜蓉配吸飽蝦汁嘅粉絲底，食客爭住夾走！」',
    tag: '料理結局 ③ / 3',
  },
];

export class GameHUD {
  constructor(root, handlers = {}) {
    this.root = root;
    this.h = handlers; // { onStart, onRestart, onToggleMute, onSwitchDish, onMobileDash }
    this._mount();
  }

  _mount() {
    this.root.innerHTML = `
      <div id="flash-layer"></div>
      <div id="steam-layer"></div>
      <div id="drama-banner" class="hidden"></div>

      <div id="hud-layer" class="hidden">
        <div class="hud-top">
          <div class="hud-card">
            <div class="hud-remain-label">千海水產池 · 同伴剩餘</div>
            <div class="hud-remain-value"><span id="hud-remain">${TOTAL_AI_COUNT}</span> / ${TOTAL_AI_COUNT}</div>
            <div class="remain-bar-bg"><div id="remain-bar" class="remain-bar-fill"></div></div>
            <div id="phase-badge" class="phase-badge">階段一 · 熱身單網撈</div>
          </div>

          <div class="hud-right-group">
            <div class="hud-stats-row">
              <div class="stat-pill" id="hud-time-pill">⏱ 倒數 <span id="hud-time">${TOTAL_SURVIVAL_SEC.toFixed(1)}s</span></div>
              <div class="stat-pill">⚡ 擦網 <span id="hud-nearmiss">0</span></div>
              <button id="btn-mute-hud" class="btn-sound" type="button">🔊 緊張 BGM</button>
            </div>
            <div id="toast-feed"></div>
          </div>
        </div>

        <div class="hud-bottom">
          <div class="dash-wrap">
            <div class="dash-label">蝦尾彈跳 DASH</div>
            <div class="dash-bar-bg"><div id="dash-bar" class="dash-bar-fill"></div></div>
            <div class="dash-hint">WASD / 滑鼠游水 · Space 衝刺</div>
          </div>
        </div>
      </div>

      <button id="mobile-dash-btn" class="hidden" type="button">彈跳<br>DASH</button>
      <div id="joystick-base"><div id="joystick-knob"></div></div>

    <div id="title-screen">
        <div class="title-panel">
          <div class="title-kicker">香港千海水產 × 斬擊豆腐</div>
          <h1 class="title-main">千海大逃亡：撈擊水產</h1>
          <p class="title-sub">
            你轉生成為池入面最肥美嘅<strong>爆膏大頭蝦</strong>！<br>
            撐足 <strong>45 秒</strong>喺 <strong>4 位貪心放題食客</strong>手下逃生，等 ${TOTAL_AI_COUNT} 隻同伴被撈光就<strong>一挑四 KO 全場</strong>；中招即刻變料理！
          </p>
          <div class="title-actions">
            <button id="btn-start" class="btn-primary" type="button">🦐 落池逃亡！</button>
            <button id="btn-mute-title" class="btn-secondary" type="button">🔊 BGM：開</button>
          </div>
          <div class="title-controls">電腦：WASD／滑鼠游水 ＋ Space 彈跳衝刺（無敵幀）｜手機：左屏搖桿 ＋ 右下衝刺</div>
        </div>
      </div>

      <div id="result-overlay" class="hidden"></div>
    `;

    this.flashLayer = this.root.querySelector('#flash-layer');
    this.steamLayer = this.root.querySelector('#steam-layer');
    this.dramaBanner = this.root.querySelector('#drama-banner');
    this.hudLayer = this.root.querySelector('#hud-layer');
    this.remainEl = this.root.querySelector('#hud-remain');
    this.remainBar = this.root.querySelector('#remain-bar');
    this.phaseBadge = this.root.querySelector('#phase-badge');
    this.timePill = this.root.querySelector('#hud-time-pill');
    this.timeEl = this.root.querySelector('#hud-time');
    this.nearMissEl = this.root.querySelector('#hud-nearmiss');
    this.dashBar = this.root.querySelector('#dash-bar');
    this.toastFeed = this.root.querySelector('#toast-feed');
    this.titleScreen = this.root.querySelector('#title-screen');
    this.resultOverlay = this.root.querySelector('#result-overlay');
    this.muteHudBtn = this.root.querySelector('#btn-mute-hud');
    this.muteTitleBtn = this.root.querySelector('#btn-mute-title');
    this.mobileDashBtn = this.root.querySelector('#mobile-dash-btn');
    this.joystickBase = this.root.querySelector('#joystick-base');
    this.joystickKnob = this.root.querySelector('#joystick-knob');

    this.root.querySelector('#btn-start').addEventListener('click', () => {
      if (this.h.onStart) this.h.onStart();
    });
    this.muteHudBtn.addEventListener('click', () => {
      if (this.h.onToggleMute) this.h.onToggleMute();
    });
    this.muteTitleBtn.addEventListener('click', () => {
      if (this.h.onToggleMute) this.h.onToggleMute();
    });
    this.mobileDashBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.h.onMobileDash) this.h.onMobileDash();
    });
    this.mobileDashBtn.addEventListener('click', () => {
      if (this.h.onMobileDash) this.h.onMobileDash();
    });
  }

  setMuteUI(isMuted) {
    this.muteHudBtn.textContent = isMuted ? '🔇 BGM 關' : '🔊 緊張 BGM';
    this.muteTitleBtn.textContent = isMuted ? '🔇 BGM：關' : '🔊 BGM：開';
  }

  showTitle() {
    this.titleScreen.classList.remove('hidden');
    this.hudLayer.classList.add('hidden');
    this.resultOverlay.classList.add('hidden');
    this.mobileDashBtn.classList.add('hidden');
    this.dramaBanner.classList.add('hidden');
    this.toastFeed.innerHTML = '';
  }

  showPlaying() {
    this.titleScreen.classList.add('hidden');
    this.hudLayer.classList.remove('hidden');
    this.resultOverlay.classList.add('hidden');
    this.mobileDashBtn.classList.remove('hidden');
    this.dramaBanner.classList.add('hidden');
    this.toastFeed.innerHTML = '';
  }

  showCutsceneMode() {
    this.titleScreen.classList.add('hidden');
    this.hudLayer.classList.add('hidden');
    this.mobileDashBtn.classList.add('hidden');
  }

  updateStats(remaining, timeLeftSec, nearMisses, dashReadyRatio) {
    this.remainEl.textContent = String(remaining);
    const pct = Math.max(0, Math.min(100, (remaining / TOTAL_AI_COUNT) * 100));
    this.remainBar.style.width = `${pct}%`;
    this.timeEl.textContent = `${timeLeftSec.toFixed(1)}s`;
    if (this.timePill) {
      this.timePill.classList.toggle('warn-time', timeLeftSec < 15 && timeLeftSec >= 10);
      this.timePill.classList.toggle('urgent-time', timeLeftSec < 10);
    }
    this.nearMissEl.textContent = String(nearMisses);
    this.dashBar.style.width = `${Math.round(Math.max(0, Math.min(1, dashReadyRatio)) * 100)}%`;
  }

  setPhase(phase) {
    const meta = PHASE_META[phase] || PHASE_META[1];
    this.phaseBadge.textContent = meta.name;
    this.phaseBadge.style.borderColor = meta.color;
    this.phaseBadge.style.color = '#ffffff';
  }

  pushToast(text, kind = 'scoop') {
    const el = document.createElement('div');
    el.className = `toast ${kind === 'near' ? 'near' : ''}`;
    el.textContent = text;
    this.toastFeed.prepend(el);
    while (this.toastFeed.children.length > 4) {
      this.toastFeed.removeChild(this.toastFeed.lastChild);
    }
    window.setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2800);
  }

  setBanner(text) {
    if (!text) {
      this.dramaBanner.classList.add('hidden');
      return;
    }
    this.dramaBanner.textContent = text;
    this.dramaBanner.classList.remove('hidden');
  }

  setWhiteFlash(opacity) {
    this.flashLayer.style.opacity = String(Math.max(0, Math.min(1, opacity)));
  }

  setSteam(opacity) {
    this.steamLayer.style.opacity = String(Math.max(0, Math.min(1, opacity)));
  }

  setJoystick(visible, cx = 0, cy = 0, dx = 0, dy = 0) {
    this.joystickBase.style.display = visible ? 'block' : 'none';
    if (visible) {
      this.joystickBase.style.left = `${cx}px`;
      this.joystickBase.style.top = `${cy}px`;
      this.joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    }
  }

  showWinResult(stats) {
    this.resultOverlay.classList.remove('hidden');
    this.resultOverlay.innerHTML = `
      <div class="result-card win">
        <div class="result-tag">VICTORY · 一挑四橫掃全場</div>
        <div class="result-title">海鮮槽霸主 · 爆膏大頭蝦</div>
        <div class="result-comment">環保袋師奶、大金鏈阿叔、LIVE 港女同回本仔全部被你 KO 飛天！今日放題蝦界傳說！</div>
        <div class="result-metrics">
          <div class="metric-box">通關時間<strong>${stats.elapsed.toFixed(1)}s</strong></div>
          <div class="metric-box">極限擦網<strong>${stats.nearMisses} 次</strong></div>
          <div class="metric-box">存活率<strong>1 / 20 唯一生還</strong></div>
        </div>
        <div class="result-actions">
          <button id="btn-restart" class="btn-primary" type="button">🔁 再挑戰一局 (R)</button>
          <button id="btn-threads-share" class="btn-threads" type="button">🧵 分享戰績到 Threads</button>
        </div>
      </div>
    `;
    this.resultOverlay.querySelector('#btn-restart').addEventListener('click', () => {
      if (this.h.onRestart) this.h.onRestart();
    });
    const shareBtn = this.resultOverlay.querySelector('#btn-threads-share');
    shareBtn.addEventListener('click', () => {
      const shareUrl = getShareUrl();
      const text = `我喺《千海大逃亡》做爆膏大頭蝦撐足 ${Math.round(TOTAL_SURVIVAL_SEC)} 秒（極限擦網 ${stats.nearMisses} 次），捱到全池 19 隻同伴被撈光成功一挑四 KO 全場千海食客！🦐🥊🏆\n你撐唔撐到最後？即刻落池試玩👇\n${shareUrl}`;
      shareToThreads(text, shareBtn);
    });
  }

  showLoseResult(dishIdx, stats, diner = null) {
    const info = DISH_INFO[dishIdx] || DISH_INFO[0];
    const dinerName = diner?.name || '掃貨環保袋師奶';
    const dinerComment = diner?.catchLine || info.comment;
    this.resultOverlay.classList.remove('hidden');
    this.resultOverlay.innerHTML = `
      <div class="result-card lose">
        <div class="result-tag">被「${dinerName}」撈走 · ${info.tag}</div>
        <div class="result-title">變成「${info.name}」</div>
        <div class="result-comment">${dinerComment}</div>
        <div class="result-metrics">
          <div class="metric-box">撐住時間<strong>${stats.elapsed.toFixed(1)}s</strong></div>
          <div class="metric-box">同伴剩餘<strong>${stats.remaining} 隻</strong></div>
          <div class="metric-box">極限擦網<strong>${stats.nearMisses} 次</strong></div>
        </div>
        <div class="result-actions">
          <button id="btn-restart" class="btn-primary" type="button">🔁 唔服氣重來 (R)</button>
          <button id="btn-switch-dish" class="btn-secondary" type="button">🍲 睇其他料理結局</button>
          <button id="btn-threads-share" class="btn-threads" type="button">🧵 分享戰績到 Threads</button>
        </div>
      </div>
    `;
    this.resultOverlay.querySelector('#btn-restart').addEventListener('click', () => {
      if (this.h.onRestart) this.h.onRestart();
    });
    this.resultOverlay.querySelector('#btn-switch-dish').addEventListener('click', () => {
      if (this.h.onSwitchDish) this.h.onSwitchDish();
    });
    const shareBtn = this.resultOverlay.querySelector('#btn-threads-share');
    shareBtn.addEventListener('click', () => {
      const shareUrl = getShareUrl();
      const remainSec = Math.max(0, TOTAL_SURVIVAL_SEC - stats.elapsed).toFixed(1);
      const text = `我喺《千海大逃亡》撐咗 ${stats.elapsed.toFixed(1)} 秒，仲差 ${remainSec} 秒就反殺，結果被【${dinerName}】撈走變咗「${info.name}」😭🦐🍲\n你撐唔撐到一挑四打敗全場食客？即刻落池試玩👇\n${shareUrl}`;
      shareToThreads(text, shareBtn);
    });
  }
}
