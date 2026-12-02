const MEDIAPIPE_VERSION = "0.10.32";
const VISION_MODULE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/vision_bundle.mjs`;
const WASM_ROOT = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const IS_APPLE_TOUCH = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const DWELL_MS = 1200;
const CLICK_COOLDOWN_MS = 850;
const INDEX_TIP = 8;
const PALM_POINTS = [0, 5, 9, 13, 17];
const PROGRESS_LENGTH = 106.82;

const stage = document.querySelector("#stage");
const toggle = document.querySelector("#gestureToggle");
const toggleLabel = toggle.querySelector(".gesture-toggle-label");
const panel = document.querySelector("#gesturePanel");
const video = document.querySelector("#gestureVideo");
const statusText = document.querySelector("#gestureStatus");
const statusDot = document.querySelector("#gestureStatusDot");
const cursor = document.querySelector("#gestureCursor");
const progressCircle = document.querySelector("#gestureProgress");
const onboarding = document.querySelector("#gestureOnboarding");
const guideStart = document.querySelector("#gestureGuideStart");
const guideLater = document.querySelector("#gestureGuideLater");
const guideClose = document.querySelector("#gestureGuideClose");
const GUIDE_STORAGE_KEY = "momo-gesture-guide-seen-v1";

let handLandmarker = null;
let mediaStream = null;
let active = false;
let initializing = false;
let lastVideoTime = -1;
let lastInferenceAt = 0;
let lastHandAt = 0;
let trackedTarget = null;
let dwellStartedAt = 0;
let cooldownUntil = 0;
let smoothX = null;
let smoothY = null;
let animationFrame = 0;
let cardFistSince = null;
let cardPointerActive = false;
let gestureSession = 0;
let gestureStartRequest = 0;
let trackingScene = null;
let mapTrackingGapStartedAt = null;

function setStatus(message, mode = "") {
  const displayed = window.MomoI18n?.t(message) ?? message;
  if (statusText.textContent !== displayed) statusText.textContent = message;
  statusDot.classList.toggle("is-ready", mode === "ready");
  statusDot.classList.toggle("is-tracking", mode === "tracking");
}

function resetDwell() {
  trackedTarget?.classList.remove("gesture-hover");
  trackedTarget = null;
  dwellStartedAt = 0;
  progressCircle.style.strokeDashoffset = PROGRESS_LENGTH;
  cursor.classList.remove("is-targeting", "is-complete");
}

function hideGestureCursor() {
  cardPointerActive = false;
  cardFistSince = null;
  cursor.classList.remove("is-visible");
  resetDwell();
  window.dispatchEvent(new CustomEvent("momo-gesture-pointer", {
    detail: { active: false, clientX: 0, clientY: 0, now: performance.now() }
  }));
  window.dispatchEvent(new CustomEvent("momo-gesture-palm", {
    detail: { active: false, clientX: 0, clientY: 0, now: performance.now() }
  }));
}

function findInteractiveTarget(clientX, clientY) {
  let targetDocument = document;
  let element = document.elementFromPoint(clientX, clientY);
  if (element?.matches("iframe.map-frame")) {
    const frame = element;
    targetDocument = frame.contentDocument;
    if (!targetDocument) return null;
    const rect = frame.getBoundingClientRect();
    element = targetDocument.elementFromPoint(
      (clientX - rect.left) * frame.clientWidth / rect.width,
      (clientY - rect.top) * frame.clientHeight / rect.height
    );
  }
  const candidate = element?.closest("button:not([disabled]), a[href], [role='button']");
  if (!candidate || (targetDocument === document && !stage.contains(candidate))) return null;
  const style = targetDocument.defaultView.getComputedStyle(candidate);
  if (style.visibility === "hidden" || style.pointerEvents === "none" || Number(style.opacity) < .08) return null;
  return candidate;
}

function updateDwell(target, now) {
  if (now < cooldownUntil) {
    resetDwell();
    return;
  }

  if (target !== trackedTarget) {
    resetDwell();
    trackedTarget = target;
    dwellStartedAt = target ? now : 0;
    target?.classList.add("gesture-hover");
  }

  if (!target) return;

  cursor.classList.add("is-targeting");
  const progress = Math.min(1, (now - dwellStartedAt) / DWELL_MS);
  progressCircle.style.strokeDashoffset = PROGRESS_LENGTH * (1 - progress);

  if (progress >= 1) {
    cursor.classList.add("is-complete");
    target.classList.remove("gesture-hover");
    trackedTarget = null;
    dwellStartedAt = 0;
    cooldownUntil = now + CLICK_COOLDOWN_MS;
    progressCircle.style.strokeDashoffset = 0;
    setTimeout(() => cursor.classList.remove("is-complete"), 260);
    target.click();
  }
}

function findMapTargetWithTolerance(clientX, clientY) {
  const target = findInteractiveTarget(clientX, clientY);
  if (target || !trackedTarget?.matches(".map-point")) return target;
  const frame = document.querySelector(".map-frame");
  if (!frame || frame.contentDocument !== trackedTarget.ownerDocument || !trackedTarget.isConnected || trackedTarget.hidden) return null;
  const rect = trackedTarget.getBoundingClientRect();
  const frameRect = frame.getBoundingClientRect();
  const x = (clientX - frameRect.left) * frame.clientWidth / frameRect.width;
  const y = (clientY - frameRect.top) * frame.clientHeight / frameRect.height;
  const padding = 7;
  return x >= rect.left - padding && x <= rect.right + padding && y >= rect.top - padding && y <= rect.bottom + padding ? trackedTarget : null;
}

function mapIndexFinger(landmark, now) {
  const rect = stage.getBoundingClientRect();
  const rawX = rect.left + (1 - landmark.x) * rect.width;
  const rawY = rect.top + landmark.y * rect.height;

  const isMap = document.querySelector("#app")?.dataset.scene === "map";
  const smoothing = isMap ? .7 : .38;
  smoothX = smoothX == null ? rawX : smoothX + (rawX - smoothX) * smoothing;
  smoothY = smoothY == null ? rawY : smoothY + (rawY - smoothY) * smoothing;

  const localX = smoothX - rect.left;
  const localY = smoothY - rect.top;
  cursor.style.left = `${localX}px`;
  cursor.style.top = `${localY}px`;
  cursor.classList.add("is-visible");
  lastHandAt = now;

  window.dispatchEvent(new CustomEvent("momo-gesture-pointer", {
    detail: { active: true, clientX: smoothX, clientY: smoothY, localX, localY, now }
  }));
  updateDwell(isMap ? findMapTargetWithTolerance(smoothX, smoothY) : findInteractiveTarget(smoothX, smoothY), now);
}

function countExtendedFingers(hand) {
  const wrist = hand[0];
  const distanceFromWrist = index => Math.hypot(
    hand[index].x - wrist.x,
    hand[index].y - wrist.y
  );
  const extendedFingers = [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18]
  ].filter(([tip, joint]) => distanceFromWrist(tip) > distanceFromWrist(joint) * 1.16).length;
  return extendedFingers;
}

function isIndexPointing(hand, extendedFingers) {
  if (extendedFingers !== 1) return false;
  const wrist = hand[0];
  const distance = index => Math.hypot(hand[index].x - wrist.x, hand[index].y - wrist.y);
  return distance(8) > distance(6) * 1.16;
}

function mapPalm(hand, now) {
  const palm = PALM_POINTS.reduce((point, index) => ({
    x: point.x + hand[index].x / PALM_POINTS.length,
    y: point.y + hand[index].y / PALM_POINTS.length
  }), { x: 0, y: 0 });
  const rect = stage.getBoundingClientRect();
  const rawX = rect.left + (1 - palm.x) * rect.width;
  const rawY = rect.top + palm.y * rect.height;

  smoothX = smoothX == null ? rawX : smoothX + (rawX - smoothX) * .32;
  smoothY = smoothY == null ? rawY : smoothY + (rawY - smoothY) * .32;
  cursor.style.left = `${smoothX - rect.left}px`;
  cursor.style.top = `${smoothY - rect.top}px`;
  cursor.classList.add("is-visible");
  resetDwell();
  lastHandAt = now;

  window.dispatchEvent(new CustomEvent("momo-gesture-palm", {
    detail: { active: true, clientX: rawX, clientY: rawY, now }
  }));
}

async function processFrame(now) {
  if (!active) return;
  const session = gestureSession;
  const scene = document.querySelector("#app")?.dataset.scene;
  if (scene !== trackingScene) {
    trackingScene = scene;
    mapTrackingGapStartedAt = null;
    smoothX = null;
    smoothY = null;
    resetDwell();
  }
  const inferenceInterval = IS_APPLE_TOUCH ? (scene === "map" ? 100 : 66) : 34;
  try {
    if (
      handLandmarker &&
      video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      video.currentTime !== lastVideoTime &&
      now - lastInferenceAt >= inferenceInterval
    ) {
      lastVideoTime = video.currentTime;
      lastInferenceAt = now;
      const result = await handLandmarker.detectForVideo(video, now);
      if (!active || session !== gestureSession || scene !== document.querySelector("#app")?.dataset.scene) return;
      // Count dwell using the result arrival time, including worker latency.
      now = performance.now();
      const hand = result.landmarks?.[0];
      if (hand?.[INDEX_TIP]) {
        if (scene === "map" && mapTrackingGapStartedAt !== null) {
          // Keep partial progress across a brief miss, without counting that time.
          if (trackedTarget && now - mapTrackingGapStartedAt <= 500) dwellStartedAt += now - mapTrackingGapStartedAt;
          else resetDwell();
          mapTrackingGapStartedAt = null;
        }
        const isCardsScene = document.querySelector("#app")?.dataset.scene === "cards";
        if (isCardsScene) {
          lastHandAt = now;
          const extendedFingers = countExtendedFingers(hand);
          if (isIndexPointing(hand, extendedFingers)) {
            cardFistSince = null;
            if (!cardPointerActive) {
              smoothX = null;
              smoothY = null;
              resetDwell();
              // Lock the current card before moving the pointer to navigation.
              window.dispatchEvent(new CustomEvent("momo-gesture-palm", {
                detail: { active: false, pose: "point", clientX: 0, clientY: 0, now }
              }));
            }
            cardPointerActive = true;
            setStatus("食指移动光标 · 停留 1.2 秒确认", "tracking");
            mapIndexFinger(hand[INDEX_TIP], now);
          } else if (extendedFingers >= 3) {
            if (cardPointerActive) { smoothX = null; smoothY = null; }
            cardPointerActive = false;
            cardFistSince = null;
            setStatus("张掌向左拨转 · 握拳居中停止", "tracking");
            mapPalm(hand, now);
          } else if (extendedFingers <= 1) {
            cardPointerActive = false;
            resetDwell();
            cardFistSince ??= now;
            if (now - cardFistSince >= 65) {
              setStatus("已握拳 · 当前卡牌居中锁定", "ready");
              window.dispatchEvent(new CustomEvent("momo-gesture-palm", {
                detail: { active: false, pose: "fist", clientX: 0, clientY: 0, now }
              }));
              cursor.classList.remove("is-visible");
              smoothX = null;
              smoothY = null;
              resetDwell();
            }
          } else {
            cardPointerActive = false;
            cardFistSince = null;
            resetDwell();
          }
        } else {
          cardPointerActive = false;
          cardFistSince = null;
          setStatus("已识别食指 · 停留以确认", "tracking");
          mapIndexFinger(hand[INDEX_TIP], now);
        }
      } else if (scene === "map" && now - lastHandAt <= 500) {
        mapTrackingGapStartedAt ??= lastHandAt;
        setStatus("正在重新跟踪食指…", "ready");
      } else if (now - lastHandAt > (scene === "map" ? 500 : 220)) {
        cardFistSince = null;
        setStatus("请将一只手放入画面", "ready");
        smoothX = null;
        smoothY = null;
        hideGestureCursor();
      }
    }

  } catch (error) {
    console.error("Gesture inference failed:", error);
    if (session === gestureSession) {
      stopGestureControl();
      handLandmarker?.close?.();
      handLandmarker = null;
      setStatus("手势识别中断，请重新开启");
    }
  } finally {
    if (active && session === gestureSession) animationFrame = requestAnimationFrame(processFrame);
  }
}

async function createWorkerLandmarker() {
  const worker = new Worker(new URL("./gesture-worker.js?v=ipad-gpu-2", import.meta.url));
  let pending = null;
  let nextId = 0;
  const request = (message, transfer = []) => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => {
      pending = null;
      worker.terminate();
      reject(new Error("Gesture worker timed out"));
    }, 20000);
    pending = { id, resolve, reject, timer };
    try { worker.postMessage({ ...message, id }, transfer); }
    catch (error) { clearTimeout(timer); pending = null; reject(error); }
  });
  worker.onmessage = ({ data }) => {
    if (!pending || data.id !== pending.id) return;
    const task = pending;
    pending = null;
    clearTimeout(task.timer);
    if (data.error) task.reject(new Error(data.error));
    else task.resolve(data);
  };
  worker.onerror = event => {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.reject(new Error(event.message || "Gesture worker failed"));
    pending = null;
  };
  try {
    await request({ type: "init", moduleUrl: VISION_MODULE, wasmRoot: WASM_ROOT, modelUrl: MODEL_URL });
  } catch (error) { worker.terminate(); throw error; }
  return {
    background: true,
    async detectForVideo(source, timestamp) {
      const bitmap = await createImageBitmap(source);
      try { return await request({ type: "detect", bitmap, timestamp }, [bitmap]); }
      finally { bitmap.close(); }
    },
    close() {
      worker.terminate();
      if (pending) {
        clearTimeout(pending.timer);
        pending.reject(new Error("Gesture worker closed"));
        pending = null;
      }
    }
  };
}

async function createHandLandmarker() {
  if (handLandmarker) return handLandmarker;
  setStatus("正在加载手势模型…");
  if (IS_APPLE_TOUCH && typeof Worker !== "undefined" && typeof createImageBitmap === "function") {
    try {
      handLandmarker = await createWorkerLandmarker();
      return handLandmarker;
    } catch (error) { console.warn("Background gesture detection unavailable; using throttled GPU detection", error); }
  }
  const { FilesetResolver, HandLandmarker } = await import(VISION_MODULE);
  const vision = await FilesetResolver.forVisionTasks(WASM_ROOT);
  const options = {
    baseOptions: {
      modelAssetPath: MODEL_URL,
      delegate: "GPU"
    },
    runningMode: "VIDEO",
    numHands: 1,
    minHandDetectionConfidence: .55,
    minHandPresenceConfidence: .55,
    minTrackingConfidence: .55
  };
  try {
    handLandmarker = await HandLandmarker.createFromOptions(vision, options);
  } catch (error) {
    // Do not silently reintroduce expensive CPU inference on iPad.
    if (IS_APPLE_TOUCH) throw error;
    options.baseOptions.delegate = "CPU";
    handLandmarker = await HandLandmarker.createFromOptions(vision, options);
  }
  return handLandmarker;
}

async function startGestureControl() {
  if (initializing || active) return;
  initializing = true;
  const request = ++gestureStartRequest;
  panel.classList.add("is-visible");
  panel.setAttribute("aria-hidden", "false");
  toggleLabel.textContent = "加载手势";
  setStatus("正在准备摄像头…");

  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("当前浏览器不支持摄像头访问");
    }
    await createHandLandmarker();
    if (request !== gestureStartRequest) {
      handLandmarker?.close?.();
      handLandmarker = null;
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 24, max: 30 }
      }
    });
    if (request !== gestureStartRequest) { stream.getTracks().forEach(track => track.stop()); return; }
    mediaStream = stream;
    video.srcObject = stream;
    await video.play();
    if (request !== gestureStartRequest) return;
    active = true;
    gestureSession++;
    lastInferenceAt = 0;
    toggle.setAttribute("aria-pressed", "true");
    toggleLabel.textContent = "关闭手势";
    setStatus("请将一只手放入画面", "ready");
    lastVideoTime = -1;
    lastHandAt = performance.now();
    animationFrame = requestAnimationFrame(processFrame);
  } catch (error) {
    if (request !== gestureStartRequest) return;
    stopGestureControl();
    console.error("Gesture control failed:", error);
    setStatus(error?.name === "NotAllowedError" ? "未获得摄像头权限" : "手势功能加载失败");
    toggleLabel.textContent = "重新开启";
    toggle.setAttribute("aria-pressed", "false");
  } finally {
    initializing = false;
  }
}

function hasSeenGestureGuide() {
  try { return localStorage.getItem(GUIDE_STORAGE_KEY) === "1"; }
  catch { return false; }
}

function rememberGestureGuide() {
  try { localStorage.setItem(GUIDE_STORAGE_KEY, "1"); } catch {}
}

function openGestureGuide() {
  onboarding.hidden = false;
  onboarding.setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => guideStart.focus());
}

function closeGestureGuide({ remember = false } = {}) {
  if (remember) rememberGestureGuide();
  onboarding.hidden = true;
  onboarding.setAttribute("aria-hidden", "true");
  toggle.focus();
}

function stopGestureControl() {
  active = false;
  gestureStartRequest++;
  gestureSession++;
  mapTrackingGapStartedAt = null;
  trackingScene = null;
  if (handLandmarker?.background) { handLandmarker.close(); handLandmarker = null; }
  cancelAnimationFrame(animationFrame);
  mediaStream?.getTracks().forEach(track => track.stop());
  mediaStream = null;
  video.srcObject = null;
  smoothX = null;
  smoothY = null;
  hideGestureCursor();
  panel.classList.remove("is-visible");
  panel.setAttribute("aria-hidden", "true");
  toggle.setAttribute("aria-pressed", "false");
  toggleLabel.textContent = "开启手势";
  setStatus("等待开启");
}

toggle.addEventListener("click", () => {
  if (active) stopGestureControl();
  else if (!hasSeenGestureGuide()) openGestureGuide();
  else startGestureControl();
});

guideStart.addEventListener("click", () => {
  closeGestureGuide({ remember: true });
  startGestureControl();
});
guideLater.addEventListener("click", () => closeGestureGuide({ remember: true }));
guideClose.addEventListener("click", () => closeGestureGuide());
onboarding.querySelector("[data-gesture-dismiss]").addEventListener("click", () => closeGestureGuide());
window.addEventListener("keydown", event => {
  if (event.key === "Escape" && !onboarding.hidden) closeGestureGuide();
});

window.addEventListener("pagehide", stopGestureControl);
