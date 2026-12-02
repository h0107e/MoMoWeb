const IS_APPLE_TOUCH = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const stage = document.querySelector("#stage");
const app = document.querySelector("#app");
const scenes = [...document.querySelectorAll(".scene")];
function activateScene(name) {
  scenes.forEach(scene => {
    const active = scene.dataset.scene === name;
    scene.inert = !active;
    scene.classList.toggle("is-active", active);
  });
}
activateScene(document.querySelector(".scene.is-active")?.dataset.scene || "home");
const cursor = document.querySelector("#lanternCursor");
const light = document.querySelector("#lightSource");
const canvas = document.querySelector("#fxCanvas");
const ctx = canvas.getContext("2d");
const drawButton = document.querySelector("#drawButton");
const choiceButtons = [...document.querySelectorAll("#choiceGrid button")];
const prompt = document.querySelector("#drawPrompt");
const blindBoxStage = document.querySelector("#blindBoxStage");
const boxModel = document.querySelector("#boxModel");
const hubToast = document.querySelector("#hubToast");
const resultScene = document.querySelector(".scene-result");
const hubBoxViewer = document.querySelector("#hubBoxViewer");
const resultModelViewer = document.querySelector("#resultModelViewer");
const resultModelLoading = document.querySelector("#resultModelLoading");
const resultCollectCard = document.querySelector("#resultCollectCard");
const resultCollectCardImage = document.querySelector("#resultCollectCardImage");
const photoVideo = document.querySelector("#photoVideo");
const photoModelViewer = document.querySelector("#photoModelViewer");
const photoFrameOverlay = document.querySelector("#photoFrameOverlay");
const photoPreview = document.querySelector("#photoPreview");
const photoStatus = document.querySelector("#photoStatus");
const photoCameraEmpty = document.querySelector("#photoCameraEmpty");
const photoCountdown = document.querySelector("#photoCountdown");
const photoPaper = document.querySelector("#photoPaper");
const startPhotoCameraButton = document.querySelector("#startPhotoCamera");
const capturePhotoButton = document.querySelector("#capturePhoto");
const retakePhotoButton = document.querySelector("#retakePhoto");
let modelViewerLoader = null;
let photoStream = null;
let photoCameraRequest = 0;
let photoCameraStarting = false;
let photoCaptureRequest = 0;
let drawRequest = 0;
let drawTimer = null;
let drawUnlockTimer = null;
let photoFrameCanvas = null;
let photoFrontOrbit = "90deg 82deg 2.25m";
let photoPrepareRequest = 0;
let resultModelRequest = 0;
let resultRotationTimer = null;
let resultCardDockTimer = null;
let resultModelRevealTimer = null;
let resultCardDockListener = null;
let resultRevealRequest = 0;
let hubBoxOpenTimer = null;
let hubBoxOpening = false;
let hubBoxSwayFrame = null;
let hubBoxSwayTime = 0;
let hubBoxSwayLastTime = 0;
let hubBoxInteractionUntil = 0;
const hubBoxReducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const figures = [
  {
    name: "醒狮少年",
    story: "鼓点一响，百厄皆退。愿你心有热望，步步生风。",
    model: "./assets/XingShi.glb",
    modelAlt: "醒狮少年非遗玩偶三维模型",
    cameraOrbit: "90deg 82deg 2.25m",
    card: "./assets/Card-XingShi.webp",
    cardAlt: "MOMO 醒狮 SSR 非遗收藏卡"
  },
  {
    name: "京剧戏迷",
    story: "一腔一式，皆有乾坤。愿你从容登场，自成风骨。",
    model: "./assets/JingJu.glb",
    modelAlt: "京剧戏迷非遗玩偶三维模型",
    cameraOrbit: "90deg 82deg 2.25m",
    card: "./assets/Card-JingJu.webp",
    cardAlt: "MOMO 京剧 SSR 非遗收藏卡"
  },
  {
    name: "景德镇",
    story: "入窑一色，出窑万彩。愿你经受淬炼，终见澄澈。",
    model: "./assets/JingDeZhen.glb",
    modelAlt: "景德镇非遗玩偶三维模型",
    cameraOrbit: "90deg 82deg 2.25m",
    card: "./assets/Card-JingDeZhen.webp",
    cardAlt: "MOMO 景德镇 SSR 非遗收藏卡"
  },
  {
    name: "皮影戏",
    story: "一灯一幕，演尽古今。愿你身后有光，眼中有戏。",
    model: "./assets/PiYingXi.glb",
    modelAlt: "皮影戏非遗玩偶三维模型",
    cameraOrbit: "90deg 82deg 2.25m",
    card: "./assets/Card-PiYingXi.webp",
    cardAlt: "MOMO 皮影戏 SSR 非遗收藏卡"
  },
  {
    name: "布老虎",
    story: "虎头纳福，守护长安。愿你勇敢温柔，所行皆坦途。",
    model: "./assets/BuLaoHu.glb",
    modelAlt: "布老虎非遗玩偶三维模型",
    cameraOrbit: "90deg 82deg 2.25m",
    card: "./assets/Card-BuLaoHu.webp",
    cardAlt: "MOMO 布老虎 SSR 非遗收藏卡"
  },
  {
    name: "青花瓷",
    story: "青白相映，瓷韵天成。愿你心如澄瓷，温润坚定。",
    model: "./assets/QingHuaCi.glb",
    modelAlt: "青花瓷非遗玩偶三维模型",
    cameraOrbit: "90deg 82deg 2.25m",
    card: "./assets/Card-QingHuaCi-20261128.webp",
    cardAlt: "MOMO 青花瓷 SSR 非遗收藏卡"
  },
  {
    name: "泥塑",
    story: "泥土有形，匠心有温。愿你守住本真，塑成心中所愿。",
    model: "./assets/NiSu.glb?v=3",
    modelAlt: "泥塑非遗玩偶三维模型",
    cameraOrbit: "90deg 82deg 2.25m",
    card: "./assets/Card-NiSu-20261128.webp",
    cardAlt: "MOMO 泥塑 SSR 非遗收藏卡"
  },
  {
    name: "鱼灯",
    story: "鱼跃灯明，岁岁有余。愿你循光而游，好事将近。",
    model: "./assets/YUDengV2.glb",
    modelAlt: "鱼灯2.0非遗玩偶三维模型",
    cameraOrbit: "90deg 82deg 2.25m",
    card: "./assets/Card-YuDeng.webp",
    cardAlt: "MOMO 鱼灯 SSR 非遗收藏卡"
  },
  {
    name: "傩戏",
    story: "戴面起舞，逐疫纳福。愿你无惧前路，心怀正气与光明。",
    model: "./assets/NuoXi.glb?v=3",
    modelAlt: "傩戏非遗玩偶三维模型",
    cameraOrbit: "0deg 82deg 2.25m",
    card: "./assets/Card-NuoXi-20261128.webp",
    cardAlt: "MOMO 傩戏 SSR 非遗收藏卡"
  }
];

const heritageDescriptions = [
  "锣鼓唤醒狮魂，以腾跃、采青与礼俗寄托驱邪纳福的愿望。",
  "一腔一式皆有程法，脸谱、唱腔与身段共同讲述东方舞台故事。",
  "泥与火在窑中相遇，千年制瓷技艺凝成温润清透的东方器物。",
  "一灯一幕，雕刻镂空的影偶在光中演绎民间故事与百态人生。",
  "以布为形、以纹纳福，憨拙虎形承载长辈对孩童平安成长的守护。",
  "青花料在素坯上勾勒纹样，经高温烧制凝成清雅含蓄的东方瓷韵。",
  "一抔泥土经捏塑、刻画与彩绘化作鲜活形象，承载民间生活与乡土记忆。",
  "鱼形灯彩循光游动，寄托年年有余、灯火相伴的生活愿景。",
  "面具、祭仪与舞步共同构成古老傩戏，以驱疫纳福寄托平安愿望。"
];
const heritageListButtons = [...document.querySelectorAll("#heritageList button")];
const heritageCardImage = document.querySelector("#heritageCardImage");
const heritageCardPlaceholder = document.querySelector("#heritageCardPlaceholder");
const heritageNumber = document.querySelector("#heritageNumber");
const heritageName = document.querySelector("#heritageName");
const heritageDescription = document.querySelector("#heritageDescription");
const heritageStatus = document.querySelector("#heritageStatus");
const heritageDrawButton = document.querySelector("#heritageDrawButton");
const cardGallery = document.querySelector("#cardGallery");
const orbitCards = [...document.querySelectorAll("#cardGallery .orbit-card")];
const cardOrbitName = document.querySelector("#cardOrbitName");
const cardOrbitShell = document.querySelector(".card-orbit-shell");
let heritageSelection = 0;
let cardOrbitIndex = 0;
let cardOrbitPosition = 0;
let orbitPointerId = null;
let orbitLastX = 0;
let suppressCardClickUntil = 0;
let orbitWheelLockedUntil = 0;
let gestureOrbitLastX = null;
let gestureOrbitAnchorAt = 0;
let gestureOrbitTarget = 0;
let gestureOrbitVelocity = 0;
let gestureOrbitCommand = 0;
let gestureOrbitClosing = false;
let orbitSpinFrame = 0;
let cardOrbitWidth = 0;
let cardOrbitHeight = 0;

let selected = null;
let currentScene = "home";
let drawing = false;
let transitioning = false;
let queuedDraw = false;
let pointer = { x: 800, y: 500 };
let targetPointer = { x: 800, y: 500 };
let resultFrontOrbit = "0deg 82deg 2.25m";

function releaseInactiveModels(nextScene) {
  if (!IS_APPLE_TOUCH) return;
  if (nextScene !== "result") { resultModelRequest++; resultModelViewer.removeAttribute("src"); resultModelViewer.classList.remove("loaded"); }
  if (nextScene !== "photo") { photoPrepareRequest++; photoModelViewer.removeAttribute("src"); }
  if (nextScene !== "hub") { hubBoxViewer.removeAttribute("src"); hubBoxViewer.classList.remove("loaded"); }
}
if (IS_APPLE_TOUCH) {
  hubBoxViewer.removeAttribute("src");
  customElements.whenDefined("model-viewer").then(() => { customElements.get("model-viewer").modelCacheSize = 0; });
}

function goTo(name, options = {}) {
  if ((name === currentScene && name !== "result") || transitioning) return;
  transitioning = true;
  let sceneChanged = false;

  const changeScene = () => {
    if (sceneChanged) return;
    sceneChanged = true;
    if (drawing && name !== "result") cancelPendingDraw();
    if (currentScene === "result" && name !== "result") clearResultRevealTimers();
    if (name === "draw" && currentScene === "result") resetDrawState();
    if (currentScene === "photo" && name !== "photo") stopPhotoCamera();
    if (currentScene === "map" && name !== "map") {
      document.querySelector(".map-frame")?.contentWindow?.postMessage({ type: "momo-map-deactivate" }, location.origin);
    }
    if (currentScene === "cards" && name !== "cards") {
      stopCardSpin();
      gestureOrbitLastX = null;
      snapCardOrbit();
    }
    app.dataset.scene = name;
    activateScene(name);
    currentScene = name;
    releaseInactiveModels(name);
    if (name === "map") requestAnimationFrame(() => {
      document.querySelector(".map-frame")?.contentWindow?.postMessage({ type: "momo-map-activate" }, location.origin);
    });
    if (name === "cards") {
      measureCardOrbit();
      layoutCardOrbit();
    }
    if (name !== "hub") stopHubBoxSway();
    if (name === "hub") {
      resetHubBoxLid();
      loadHubBoxModel().catch(console.error);
    }
    if (name === "photo") preparePhotoScene();
  };

  {
    changeScene();
    transitioning = false;
    if (name === "result") {
      requestAnimationFrame(startResultRevealSequence);
    }
    if (queuedDraw && currentScene === "draw") {
      queuedDraw = false;
      runDraw();
    }
    return;
  }

}

document.querySelector("#enterJourney").addEventListener("click", () => goTo("hub"));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => goTo(button.dataset.go)));
document.querySelectorAll("[data-hub-action='draw']").forEach(button => button.addEventListener("click", () => startDirectDraw()));
document.querySelectorAll(".member-lantern").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".member-lantern").forEach(member => {
    const active = member === button;
    member.classList.toggle("is-current", active);
    member.setAttribute("aria-pressed", String(active));
  });
}));
document.querySelectorAll("[data-hub-label]").forEach(button => button.addEventListener("click", () => {
  hubToast.textContent = `「${button.dataset.hubLabel}」内容正在筹备中`;
  hubToast.classList.add("is-visible");
  clearTimeout(hubToast.hideTimer);
  hubToast.hideTimer = setTimeout(() => hubToast.classList.remove("is-visible"), 1800);
}));

function updateHeritageDetail(index) {
  const figure = figures[index];
  heritageSelection = index;
  heritageListButtons.forEach((button, buttonIndex) => button.classList.toggle("is-active", buttonIndex === index));
  heritageNumber.textContent = `HERITAGE · ${String(index + 1).padStart(2, "0")}`;
  heritageName.textContent = figure.name;
  heritageDescription.textContent = heritageDescriptions[index];
  if (figure.card) {
    heritageCardImage.src = figure.card;
    heritageCardImage.alt = figure.cardAlt || `${figure.name}非遗收藏卡`;
    heritageCardImage.hidden = false;
    heritageCardPlaceholder.hidden = true;
  } else {
    heritageCardImage.hidden = true;
    heritageCardPlaceholder.hidden = false;
  }
  heritageStatus.textContent = figure.model
    ? "卡牌与三维模型已收录"
    : figure.card
      ? "收藏卡已收录 · 三维模型待补充"
      : "卡牌与三维模型正在共创中";
}

heritageListButtons.forEach(button => {
  button.addEventListener("click", () => updateHeritageDetail(Number(button.dataset.index)));
});

heritageDrawButton.addEventListener("click", () => {
  startDirectDraw(heritageSelection);
});

function measureCardOrbit() {
  cardOrbitWidth = cardGallery.clientWidth;
  cardOrbitHeight = cardGallery.clientHeight;
}

function layoutCardOrbit() {
  const count = orbitCards.length;
  cardOrbitIndex = ((Math.round(cardOrbitPosition) % count) + count) % count;
  orbitCards.forEach((card, index) => {
    let relativeIndex = ((index - cardOrbitPosition) % count + count) % count;
    if (relativeIndex > count / 2) relativeIndex -= count;
    const angle = relativeIndex * Math.PI * 2 / count;
    const depth = (Math.cos(angle) + 1) / 2;
    const x = Math.sin(angle) * 32;
    const y = -(1 - depth) * 17;
    // Gentle emphasis at the front, rather than a dramatically enlarged card.
    const scale = .74 + depth * .24 + Math.pow(depth, 10) * .14;
    const rotateY = -Math.sin(angle) * 28;

    card.style.left = "50%";
    card.style.top = "55%";
    card.style.zIndex = `${10 + Math.round(depth * 90)}`;
    card.style.opacity = `${.28 + depth * .72}`;
    if (!orbitSpinFrame) card.style.filter = `brightness(${.62 + depth * .45}) blur(${(1 - depth) * .7}px)`;
    card.style.transform = `translate(-50%, -50%) translate3d(${x * cardOrbitWidth / 100}px, ${y * cardOrbitHeight / 100}px, 0) perspective(900px) rotateY(${rotateY}deg) scale(${scale})`;
    const isCenter = index === cardOrbitIndex;
    card.classList.toggle("is-center", isCenter);
    card.setAttribute("aria-selected", isCenter ? "true" : "false");
    card.tabIndex = isCenter ? 0 : -1;
  });
  const activeCard = orbitCards[cardOrbitIndex];
  const displayedName = window.MomoI18n?.t(activeCard.dataset.name) ?? activeCard.dataset.name;
  if (cardOrbitName.textContent !== displayedName) cardOrbitName.textContent = activeCard.dataset.name;
  cardOrbitShell.classList.toggle("is-future-center", !activeCard.dataset.card);
}

function rotateCardOrbit(step) {
  stopCardSpin();
  gestureOrbitLastX = null;
  cardOrbitPosition = Math.round(cardOrbitPosition) + step;
  layoutCardOrbit();
}

function stopCardSpin() {
  cancelAnimationFrame(orbitSpinFrame);
  orbitSpinFrame = 0;
  gestureOrbitVelocity = 0;
  gestureOrbitCommand = 0;
  cardOrbitShell.classList.remove("is-spinning");
}

function followCardOrbit() {
  if (orbitSpinFrame) return;
  let previousTime = performance.now();
  cardOrbitShell.classList.add("is-spinning");
  function animate(now) {
    const elapsed = Math.min(50, Math.max(0, now - previousTime));
    previousTime = now;
    if (gestureOrbitClosing) {
      cardOrbitPosition += (gestureOrbitTarget - cardOrbitPosition) * (1 - Math.exp(-elapsed / 35));
      if (Math.abs(gestureOrbitTarget - cardOrbitPosition) < .001) {
        cardOrbitPosition = gestureOrbitTarget;
        stopCardSpin();
        layoutCardOrbit();
        return;
      }
    } else {
      gestureOrbitVelocity += (gestureOrbitCommand - gestureOrbitVelocity) * (1 - Math.exp(-elapsed / 65));
      cardOrbitPosition += gestureOrbitVelocity * elapsed / 1000;
    }
    layoutCardOrbit();
    orbitSpinFrame = requestAnimationFrame(animate);
  }
  orbitSpinFrame = requestAnimationFrame(animate);
}

function brakeCardOrbit() {
  if (gestureOrbitLastX == null) return;
  gestureOrbitLastX = null;
  gestureOrbitCommand = 0;
  gestureOrbitVelocity = 0;
  gestureOrbitClosing = true;
  gestureOrbitTarget = Math.round(cardOrbitPosition);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    stopCardSpin();
    cardOrbitPosition = gestureOrbitTarget;
    layoutCardOrbit();
    return;
  }
  followCardOrbit();
}

function snapCardOrbit() {
  cardOrbitPosition = Math.round(cardOrbitPosition);
  layoutCardOrbit();
}

orbitCards.forEach((button, index) => {
  button.addEventListener("click", () => {
    if (performance.now() < suppressCardClickUntil) return;
    if (index !== cardOrbitIndex) {
      stopCardSpin();
      cardOrbitPosition = index;
      layoutCardOrbit();
      return;
    }
  });
});
document.querySelector("#cardOrbitPrev").addEventListener("click", () => rotateCardOrbit(-1));
document.querySelector("#cardOrbitNext").addEventListener("click", () => rotateCardOrbit(1));

cardGallery.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;
  stopCardSpin();
  gestureOrbitLastX = null;
  orbitPointerId = event.pointerId;
  orbitLastX = event.clientX;
  cardOrbitShell.classList.add("is-dragging");
});
window.addEventListener("pointermove", event => {
  if (event.pointerId !== orbitPointerId) return;
  const delta = event.clientX - orbitLastX;
  orbitLastX = event.clientX;
  const dragPerCard = Math.max(190, cardOrbitShell.getBoundingClientRect().width * .14);
  cardOrbitPosition -= delta / dragPerCard;
  layoutCardOrbit();
  if (Math.abs(delta) > 1) suppressCardClickUntil = performance.now() + 260;
});
function finishOrbitDrag(event) {
  if (event.pointerId !== orbitPointerId) return;
  orbitPointerId = null;
  cardOrbitShell.classList.remove("is-dragging");
  snapCardOrbit();
}
window.addEventListener("pointerup", finishOrbitDrag);
window.addEventListener("pointercancel", finishOrbitDrag);
cardGallery.addEventListener("wheel", event => {
  event.preventDefault();
  const now = performance.now();
  if (now < orbitWheelLockedUntil) return;
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (Math.abs(delta) < 2) return;
  rotateCardOrbit(delta > 0 ? 1 : -1);
  orbitWheelLockedUntil = now + 220;
}, { passive: false });
cardGallery.addEventListener("keydown", event => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  rotateCardOrbit(event.key === "ArrowRight" ? 1 : -1);
  orbitCards[cardOrbitIndex].focus();
});

window.addEventListener("momo-gesture-palm", event => {
  const { active, clientX, now } = event.detail;
  if (!active || currentScene !== "cards") {
    brakeCardOrbit();
    return;
  }
  if (orbitPointerId !== null) return;
  if (gestureOrbitLastX == null) {
    // Finish locking the selected card before accepting another open palm.
    if (orbitSpinFrame && gestureOrbitClosing) return;
    gestureOrbitLastX = clientX;
    gestureOrbitAnchorAt = now;
    gestureOrbitClosing = false;
    gestureOrbitCommand = 0;
    return;
  }
  const movement = clientX - gestureOrbitLastX;
  if (movement > 0) {
    gestureOrbitLastX = clientX;
    gestureOrbitAnchorAt = now;
    return;
  }
  if (Math.abs(movement) < Math.max(18, cardOrbitWidth * .015)) return;
  if (Math.abs(movement) > cardOrbitWidth * .18) {
    gestureOrbitLastX = clientX;
    gestureOrbitAnchorAt = now;
    return;
  }
  const seconds = Math.max(.034, (now - gestureOrbitAnchorAt) / 1000);
  const travelPerCard = Math.max(160, cardOrbitWidth * .12);
  const speed = Math.min(2.5, Math.max(.8, Math.abs(movement) / travelPerCard / seconds));
  gestureOrbitCommand = speed;
  gestureOrbitLastX = clientX;
  gestureOrbitAnchorAt = now;
  followCardOrbit();
});

measureCardOrbit();
layoutCardOrbit();
window.addEventListener("resize", () => {
  measureCardOrbit();
  layoutCardOrbit();
}, { passive: true });

async function loadHubBoxModel() {
  if (!customElements.get("model-viewer")) {
    modelViewerLoader ??= import("./assets/model-viewer.min.js");
    await modelViewerLoader;
  }
  if (IS_APPLE_TOUCH && currentScene !== "hub") return;
  if (!hubBoxViewer.hasAttribute("src")) {
    hubBoxViewer.setAttribute("src", hubBoxViewer.dataset.src);
  }
}

function stopHubBoxSway() {
  cancelAnimationFrame(hubBoxSwayFrame);
  hubBoxSwayFrame = null;
  hubBoxSwayLastTime = 0;
}

function startHubBoxSway() {
  stopHubBoxSway();
  if (hubBoxReducedMotion.matches || currentScene !== "hub" || hubBoxOpening || !hubBoxViewer.classList.contains("loaded")) return;
  const sway = now => {
    if (currentScene !== "hub" || hubBoxOpening || hubBoxReducedMotion.matches) {
      stopHubBoxSway();
      return;
    }
    const elapsed = hubBoxSwayLastTime ? Math.min(now - hubBoxSwayLastTime, 50) : 0;
    hubBoxSwayLastTime = now;
    if (!document.hidden && now > hubBoxInteractionUntil) {
      hubBoxSwayTime += elapsed;
      const phase = hubBoxSwayTime / 14000 * Math.PI * 2;
      // Orbit the real 3D model without changing its framing or apparent scale.
      hubBoxViewer.cameraOrbit = `${-30 + 6 * Math.sin(phase)}deg 75deg 6m`;
    }
    hubBoxSwayFrame = requestAnimationFrame(sway);
  };
  hubBoxSwayFrame = requestAnimationFrame(sway);
}

hubBoxViewer.addEventListener("pointerdown", () => { hubBoxInteractionUntil = Infinity; });
function finishHubBoxInteraction() {
  if (hubBoxInteractionUntil === Infinity) hubBoxInteractionUntil = performance.now() + 2200;
}
window.addEventListener("pointerup", finishHubBoxInteraction);
window.addEventListener("pointercancel", finishHubBoxInteraction);
hubBoxReducedMotion.addEventListener("change", startHubBoxSway);

function resetHubBoxLid() {
  clearTimeout(hubBoxOpenTimer);
  hubBoxOpening = false;
  hubBoxViewer.pause?.();
  if (hubBoxViewer.classList.contains("loaded")) hubBoxViewer.currentTime = 0;
  hubBoxViewer.classList.remove("is-opening", "is-open");
  hubBoxSwayTime = 0;
  hubBoxInteractionUntil = 0;
  hubBoxViewer.cameraOrbit = "-30deg 75deg 6m";
  startHubBoxSway();
  document.querySelectorAll("[data-hub-action='draw']").forEach(button => {
    button.disabled = false;
    button.removeAttribute("aria-busy");
  });
}

hubBoxViewer.addEventListener("load", () => {
  hubBoxViewer.classList.add("loaded");
  resetHubBoxLid();
});

// Prepare the box on the landing page, before the visitor enters the journey.
if (!IS_APPLE_TOUCH) loadHubBoxModel().catch(console.error);

function playHubBoxOpening(onComplete) {
  if (hubBoxOpening) return;

  hubBoxOpening = true;
  stopHubBoxSway();
  document.querySelectorAll("[data-hub-action='draw']").forEach(button => {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
  });
  hubBoxViewer.classList.add("is-opening");
  hubBoxViewer.pause?.();
  hubBoxViewer.currentTime = 0;

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(hubBoxOpenTimer);
    hubBoxViewer.pause?.();
    hubBoxViewer.classList.remove("is-opening");
    hubBoxViewer.classList.add("is-open");
    hubBoxOpenTimer = setTimeout(onComplete, 220);
  };

  hubBoxViewer.play?.({ repetitions: 1 });
  hubBoxOpenTimer = setTimeout(finish, 1420);
}

function holdResultModelFront() {
  clearTimeout(resultRotationTimer);
  resultModelViewer.removeAttribute("auto-rotate");
  // Auto-rotation turns the model independently of camera-orbit. Reset both
  // so repeated draws of the same loaded model always start from its front.
  resultModelViewer.resetTurntableRotation?.(0);
  resultModelViewer.setAttribute("camera-orbit", resultFrontOrbit);
  resultModelViewer.jumpCameraToGoal?.();
}

resultModelViewer.addEventListener("load", () => {
  resultModelViewer.classList.add("loaded");
  resultModelLoading.classList.add("is-hidden");
  holdResultModelFront();
});
resultModelViewer.addEventListener("error", () => {
  resultModelLoading.textContent = "灵影暂未显现";
});

async function presentResultModel(figure) {
  const request = ++resultModelRequest;
  clearTimeout(resultRotationTimer);
  resultModelViewer.removeAttribute("auto-rotate");
  resultModelViewer.classList.remove("loaded");
  resultModelLoading.classList.remove("is-hidden");

  if (!figure.model) {
    resultModelViewer.removeAttribute("src");
    resultModelViewer.setAttribute("aria-hidden", "true");
    resultModelLoading.classList.add("is-hidden");
    resultScene.classList.remove("has-result-model");
    return;
  }

  resultScene.classList.add("has-result-model");
  resultModelViewer.removeAttribute("aria-hidden");
  resultModelViewer.setAttribute("alt", figure.modelAlt || `${figure.name}三维模型`);
  resultModelLoading.textContent = `${figure.name}灵影呈现中`;
  resultFrontOrbit = figure.cameraOrbit || "90deg 82deg 2.25m";
  holdResultModelFront();

  if (!customElements.get("model-viewer")) {
    modelViewerLoader ??= import("./assets/model-viewer.min.js");
    await modelViewerLoader;
  }
  if (request !== resultModelRequest) return;
  if (resultModelViewer.getAttribute("src") !== figure.model) {
    resultModelViewer.setAttribute("src", figure.model);
  } else if (resultModelViewer.loaded) {
    resultModelViewer.classList.add("loaded");
    resultModelLoading.classList.add("is-hidden");
    holdResultModelFront();
  }
}

function clearResultRevealTimers() {
  resultRevealRequest++;
  clearTimeout(resultCardDockTimer);
  clearTimeout(resultModelRevealTimer);
  if (resultCardDockListener) {
    resultCollectCard.removeEventListener("transitionend", resultCardDockListener);
    resultCardDockListener = null;
  }
}

function prepareResultReveal(figure) {
  clearResultRevealTimers();
  resultScene.classList.remove("has-result-card", "is-card-intro", "is-card-docked", "is-model-concealed", "is-model-revealed");

  if (!figure.card) {
    resultCollectCard.hidden = true;
    resultCollectCardImage.removeAttribute("src");
    resultCollectCardImage.alt = "";
    resultScene.classList.add("is-model-revealed");
    return;
  }

  resultCollectCard.hidden = false;
  resultCollectCardImage.src = figure.card;
  resultCollectCardImage.alt = figure.cardAlt || `${figure.name}非遗收藏卡`;
  resultScene.classList.add("has-result-card", "is-model-concealed");
}

function revealResultModel() {
  resultScene.classList.remove("is-model-concealed");
  resultScene.classList.add("is-model-revealed");
  if (resultModelViewer.loaded) holdResultModelFront();
}

async function startResultRevealSequence() {
  clearResultRevealTimers();
  const request = resultRevealRequest;

  if (!resultScene.classList.contains("has-result-card")) {
    revealResultModel();
    return;
  }

  // Start the sequence only once the card image can actually be displayed.
  try { await resultCollectCardImage.decode(); } catch (_) {}
  if (request !== resultRevealRequest || currentScene !== "result") return;
  resultScene.classList.add("is-card-intro");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    resultScene.classList.add("is-card-docked");
    revealResultModel();
    return;
  }

  resultCardDockTimer = setTimeout(() => {
    const finishDocking = () => {
      if (request !== resultRevealRequest || currentScene !== "result") return;
      clearTimeout(resultModelRevealTimer);
      resultCollectCard.removeEventListener("transitionend", resultCardDockListener);
      resultCardDockListener = null;
      revealResultModel();
    };
    resultCardDockListener = event => {
      if (event.target === resultCollectCard && event.propertyName === "left") finishDocking();
    };
    resultCollectCard.addEventListener("transitionend", resultCardDockListener);
    resultScene.classList.add("is-card-docked");
    // Retain a fallback when the browser does not deliver transitionend.
    const style = getComputedStyle(resultCollectCard);
    const toMs = value => parseFloat(value) * (value.trim().endsWith("ms") ? 1 : 1000);
    const durations = style.transitionDuration.split(",").map(toMs);
    const delays = style.transitionDelay.split(",").map(toMs);
    const dockMs = Math.max(0, ...durations.map((duration, i) => duration + delays[i % delays.length]));
    resultModelRevealTimer = setTimeout(finishDocking, dockMs + 80);
  }, 650);
}

blindBoxStage.addEventListener("pointermove", event => {
  const rect = blindBoxStage.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - .5;
  const y = (event.clientY - rect.top) / rect.height - .5;
  boxModel.style.setProperty("--tilt-x", `${-8 - y * 22}deg`);
  boxModel.style.setProperty("--tilt-y", `${x * 34}deg`);
});
blindBoxStage.addEventListener("pointerleave", () => {
  boxModel.style.setProperty("--tilt-x", "-8deg");
  boxModel.style.setProperty("--tilt-y", "-18deg");
});

choiceButtons.forEach((button, index) => {
  button.addEventListener("click", () => {
    selected = index;
    choiceButtons.forEach((item, i) => item.classList.toggle("is-selected", i === index));
    prompt.textContent = `已与「${figures[index].name}」的灵灯相应`;
  });
});

document.querySelector("#quickDraw").addEventListener("click", () => {
  selected = Math.floor(Math.random() * figures.length);
  choiceButtons[selected].click();
  runDraw();
});

function presentResult(result) {
  selected = result;
  prepareResultReveal(figures[result]);
  resultScene.classList.add("is-showcase");
  document.querySelector("#resultName").textContent = figures[result].name;
  document.querySelector("#resultStory").textContent = figures[result].story;
  presentResultModel(figures[result]).catch(error => {
    console.error(error);
    resultModelLoading.textContent = "灵影暂未显现";
  });
}

function cancelPendingDraw() {
  drawRequest++;
  clearTimeout(drawTimer);
  clearTimeout(drawUnlockTimer);
  clearTimeout(hubBoxOpenTimer);
  hubBoxOpening = false;
  hubBoxViewer.pause?.();
  drawing = false;
  queuedDraw = false;
  drawButton.classList.remove("is-drawing");
  drawButton.querySelector("span").textContent = "抽取盲盒";
  document.querySelectorAll("[data-hub-action='draw']").forEach(button => {
    button.disabled = false;
    button.removeAttribute("aria-busy");
  });
}

function resetDrawState() {
  cancelPendingDraw();
  clearTimeout(resultRotationTimer);
  clearResultRevealTimers();
  resultModelViewer.removeAttribute("auto-rotate");
  resultScene.classList.remove("is-showcase", "has-result-card", "is-card-intro", "is-card-docked", "is-model-concealed", "is-model-revealed");
  resultCollectCard.hidden = true;
  selected = null;
  drawing = false;
  queuedDraw = false;
  choiceButtons.forEach(item => item.classList.remove("is-selected"));
  prompt.textContent = "九盏灵灯，藏着九段非遗故事";
  drawButton.classList.remove("is-drawing");
  drawButton.querySelector("span").textContent = "抽取盲盒";
}

function runDraw() {
  if (drawing) return;
  if (transitioning) {
    queuedDraw = true;
    return;
  }
  drawing = true;
  drawButton.classList.add("is-drawing");
  drawButton.querySelector("span").textContent = "灵灯寻缘中";
  const result = selected ?? Math.floor(Math.random() * figures.length);
  const request = ++drawRequest;
  const origin = currentScene;
  drawTimer = setTimeout(() => {
    if (request !== drawRequest || currentScene !== origin) return;
    presentResult(result);
    goTo("result");
    drawButton.classList.remove("is-drawing");
    drawButton.querySelector("span").textContent = "抽取盲盒";
    drawing = false;
  }, 820);
}
drawButton.addEventListener("click", runDraw);

function startDirectDraw(forcedIndex = null) {
  if (drawing || transitioning) return;
  if (currentScene === "result") resetDrawState();
  drawing = true;
  selected = Number.isInteger(forcedIndex) ? forcedIndex : Math.floor(Math.random() * figures.length);
  const result = selected;
  const request = ++drawRequest;
  const origin = currentScene;
  const showResult = () => {
    if (request !== drawRequest || currentScene !== origin) return;
    presentResult(result);
    goTo("result", { skipTransition: true });
    drawUnlockTimer = window.setTimeout(() => { if (request === drawRequest) drawing = false; }, 900);
  };
  if (currentScene === "hub") {
    playHubBoxOpening(showResult);
  } else {
    showResult();
  }
}

document.querySelector("#redrawDirect").addEventListener("click", () => startDirectDraw());

const directResult = new URLSearchParams(window.location.search).get("result");
const directResultIndex = { lion: 0, opera: 1, porcelain: 2, shadow: 3, qinghua: 5, nisu: 6, fish: 7, tiger: 4, nuoxi: 8 }[directResult];
if (Number.isInteger(directResultIndex)) {
  presentResult(directResultIndex);
  app.dataset.scene = "result";
  activateScene("result");
  currentScene = "result";
  requestAnimationFrame(startResultRevealSequence);
} else {
  const directScene = new URLSearchParams(window.location.search).get("scene");
  if (["home", "hub", "story", "about", "map", "heritage", "cards", "photo"].includes(directScene)) {
    app.dataset.scene = directScene;
    activateScene(directScene);
    currentScene = directScene;
    if (directScene === "hub") loadHubBoxModel().catch(console.error);
    if (directScene === "photo") preparePhotoScene();
  }
}

async function buildTransparentPhotoFrame() {
  if (photoFrameCanvas) return photoFrameCanvas;
  await photoFrameOverlay.decode();
  const canvas = document.createElement("canvas");
  // Match the preview crop: remove only the PNG's transparent outer margin.
  const crop = { x:43, y:52, width:1582, height:849 };
  canvas.width = crop.width;
  canvas.height = crop.height;
  const context = canvas.getContext("2d");
  context.drawImage(photoFrameOverlay, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
  photoFrameCanvas = canvas;
  return canvas;
}

function holdPhotoModelFront() {
  photoModelViewer.removeAttribute("auto-rotate");
  photoModelViewer.pause?.();
  photoModelViewer.resetTurntableRotation?.(0);
  photoModelViewer.setAttribute("camera-orbit", photoFrontOrbit);
  photoModelViewer.jumpCameraToGoal?.();
}
photoModelViewer.addEventListener("load", holdPhotoModelFront);

async function preparePhotoScene() {
  const request = ++photoPrepareRequest;
  photoPaper.closest(".scene-photo").classList.remove("is-photo-display");
  photoPreview.hidden = true;
  retakePhotoButton.hidden = true;
  capturePhotoButton.hidden = false;
  capturePhotoButton.disabled = !photoStream;
  if (new URLSearchParams(location.search).get("figure") === "tiger") selected = 4;
  const figure = figures[selected ?? 0];
  document.querySelector("#photoFigureName").textContent = figure.name;
  if (!customElements.get("model-viewer")) { modelViewerLoader ??= import("./assets/model-viewer.min.js"); await modelViewerLoader; }
  if (request !== photoPrepareRequest || currentScene !== "photo") return;
  photoFrontOrbit = figure.cameraOrbit || "90deg 82deg 2.25m";
  photoModelViewer.hidden = false;
  holdPhotoModelFront();
  photoModelViewer.setAttribute("src", figure.model);
  if (photoModelViewer.loaded) holdPhotoModelFront();
  buildTransparentPhotoFrame().catch(console.error);
}

async function startPhotoCamera() {
  if (photoCameraStarting || currentScene !== "photo") return;
  stopPhotoCamera();
  const request = photoCameraRequest;
  photoCameraStarting = true;
  startPhotoCameraButton.disabled = true;
  try {
    photoStatus.textContent = "正在请求摄像头权限…";
    const stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:"user", width:{ideal:1280}, height:{ideal:720} }, audio:false });
    if (request !== photoCameraRequest || currentScene !== "photo") {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    photoStream = stream;
    photoVideo.srcObject = stream;
    await photoVideo.play();
    if (request !== photoCameraRequest || currentScene !== "photo") return;
    photoCameraEmpty.hidden = true;
    capturePhotoButton.disabled = false;
    photoStatus.textContent = "相机已开启，请站到画面中间";
  } catch (error) {
    if (request !== photoCameraRequest) return;
    stopPhotoCamera();
    photoStatus.textContent = "未能开启相机，请允许浏览器使用摄像头后重试";
    console.error(error);
  } finally {
    if (request === photoCameraRequest) {
      photoCameraStarting = false;
      startPhotoCameraButton.disabled = false;
    }
  }
}

function stopPhotoCamera() {
  photoCameraRequest++;
  photoCaptureRequest++;
  photoCameraStarting = false;
  photoStream?.getTracks().forEach(track => track.stop());
  photoStream = null;
  if (photoVideo) photoVideo.srcObject = null;
  photoCountdown.textContent = "";
  photoCameraEmpty.hidden = false;
  capturePhotoButton.disabled = true;
  startPhotoCameraButton.disabled = false;
  photoStatus.textContent = "等待开启摄像头";
}
window.addEventListener("pagehide", () => { stopPhotoCamera(); cancelPendingDraw(); });

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function drawPhotoLayer(context, source, box, fit = "contain", bottomAligned = false) {
  const width = source.videoWidth || source.naturalWidth || source.width;
  const height = source.videoHeight || source.naturalHeight || source.height;
  if (!width || !height) return;
  const scale = fit === "cover" ? Math.max(box.width/width,box.height/height) : Math.min(box.width/width,box.height/height);
  const drawnWidth = width*scale, drawnHeight = height*scale;
  const x = box.x+(box.width-drawnWidth)/2;
  const y = box.y+(bottomAligned ? box.height-drawnHeight : (box.height-drawnHeight)/2);
  context.drawImage(source,x,y,drawnWidth,drawnHeight);
}

function photoLayerBox(element, canvas) {
  const live = photoPaper.querySelector(".photo-live").getBoundingClientRect();
  const layer = element.getBoundingClientRect();
  return { x:(layer.left-live.left)/live.width*canvas.width, y:(layer.top-live.top)/live.height*canvas.height,
    width:layer.width/live.width*canvas.width, height:layer.height/live.height*canvas.height };
}

async function capturePhoto() {
  if (!photoStream || capturePhotoButton.disabled || currentScene !== "photo") return;
  if (!photoModelViewer.loaded || photoVideo.readyState < 2 || !photoVideo.videoWidth) {
    photoStatus.textContent = "画面正在准备，请稍候再拍摄";
    return;
  }
  const request = ++photoCaptureRequest;
  const stream = photoStream;
  const isCurrent = () => request === photoCaptureRequest && photoStream === stream && currentScene === "photo";
  capturePhotoButton.disabled = true;
  try {
    for (const count of [3,2,1]) {
      photoCountdown.textContent = count;
      await wait(650);
      if (!isCurrent()) return;
    }
    photoCountdown.textContent = "";
    photoPaper.classList.remove("is-flashing"); void photoPaper.offsetWidth; photoPaper.classList.add("is-flashing");
    const frame = await buildTransparentPhotoFrame();
    if (!isCurrent()) return;
    const canvas = document.createElement("canvas"); canvas.width = frame.width; canvas.height = frame.height;
    const context = canvas.getContext("2d");
    // Opaque backing prevents camera pixels leaking through the frame's transparent outer margin.
    context.fillStyle = "#0b0909";
    context.fillRect(0,0,canvas.width,canvas.height);
    context.save();
    // Match the preview aperture; the figure must not cover the caption or outer margin.
    context.beginPath();
    context.rect(canvas.width*.03,canvas.height*.12,canvas.width*.94,canvas.height*.74);
    context.clip();
    context.save();
    context.translate(canvas.width,0); context.scale(-1,1);
    drawPhotoLayer(context,photoVideo,{x:0,y:0,width:canvas.width,height:canvas.height},"cover");
    context.restore();
    {
        const box = photoLayerBox(photoModelViewer,canvas);
        holdPhotoModelFront();
        await photoModelViewer.updateComplete;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const blob = photoModelViewer.toBlob ? await photoModelViewer.toBlob({ idealAspect:false }) : null;
        if (!blob) throw new Error("模型快照暂不可用");
        if (blob) {
          const image = new Image(); image.src = URL.createObjectURL(blob);
          try { await image.decode(); drawPhotoLayer(context,image,box); }
          finally { URL.revokeObjectURL(image.src); }
        }
    }
    context.restore();
    context.drawImage(frame,0,0,canvas.width,canvas.height);
    if (!isCurrent()) return;
    photoPreview.src = canvas.toDataURL("image/png",1);
    photoPreview.hidden = false; retakePhotoButton.hidden = false;
    photoPaper.closest(".scene-photo").classList.add("is-photo-display");
    capturePhotoButton.hidden = true; photoStatus.textContent = "合影已生成";
  } catch (error) {
    if (isCurrent()) {
      photoStatus.textContent = "拍摄未完成，请稍候重试";
      console.error("Photo capture failed:", error);
    }
  } finally {
    if (isCurrent()) {
      photoCountdown.textContent = "";
      capturePhotoButton.disabled = false;
    }
  }
}

document.querySelector("#collectButton").addEventListener("click", () => goTo("photo"));
document.querySelector("#photoBack").addEventListener("click", () => goTo("hub", { skipTransition: true }));
startPhotoCameraButton.addEventListener("click", startPhotoCamera);
capturePhotoButton.addEventListener("click", capturePhoto);
retakePhotoButton.addEventListener("click", () => { photoPaper.closest(".scene-photo").classList.remove("is-photo-display"); photoPreview.hidden=true; retakePhotoButton.hidden=true; capturePhotoButton.hidden=false; capturePhotoButton.disabled=!photoStream; photoStatus.textContent="已准备好，可以重新拍摄"; });

function updateStagePointer(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  targetPointer.x = ((clientX - rect.left) / rect.width) * 1600;
  targetPointer.y = ((clientY - rect.top) / rect.height) * 1000;
  const xPercent = (targetPointer.x / 1600) * 100;
  const yPercent = (targetPointer.y / 1000) * 100;
  const scene = document.querySelector(".scene.is-active");
  scene?.style.setProperty("--light-x", `${xPercent}%`);
  scene?.style.setProperty("--light-y", `${yPercent}%`);
}

stage.addEventListener("pointermove", event => updateStagePointer(event.clientX, event.clientY));
const mapFrame = document.querySelector(".map-frame");
function connectMapPointer() {
  const mapDocument = mapFrame.contentDocument;
  if (!mapDocument) return;
  mapDocument.addEventListener("pointermove", event => {
    const rect = mapFrame.getBoundingClientRect();
    updateStagePointer(
      rect.left + event.clientX * rect.width / mapFrame.clientWidth,
      rect.top + event.clientY * rect.height / mapFrame.clientHeight
    );
  }, { passive: true });
}
mapFrame.addEventListener("load", connectMapPointer);
if (mapFrame.contentDocument?.readyState === "complete") connectMapPointer();

const particles = Array.from({ length: 72 }, () => ({
  x: Math.random() * 1600,
  y: Math.random() * 1000,
  r: Math.random() * 1.6 + .35,
  vy: Math.random() * .23 + .08,
  vx: (Math.random() - .5) * .12,
  a: Math.random() * .65 + .18,
  phase: Math.random() * Math.PI * 2
}));

const petals = Array.from({ length: 24 }, (_, index) => ({
  x: Math.random() * 1600,
  y: Math.random() * 1080 - 80,
  size: Math.random() * 7 + 5,
  depth: Math.random() * .72 + .28,
  vx: (Math.random() - .5) * .22,
  vy: Math.random() * .42 + .22,
  angle: Math.random() * Math.PI * 2,
  spin: (Math.random() - .5) * .009,
  phase: Math.random() * Math.PI * 2,
  sway: Math.random() * 1.25 + .45,
  tint: index % 3
}));

function drawWater(time) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(640, 720);
  ctx.lineTo(960, 720);
  ctx.lineTo(1420, 1000);
  ctx.lineTo(180, 1000);
  ctx.closePath();
  ctx.clip();
  ctx.globalCompositeOperation = "lighter";

  for (let row = 0; row < 18; row += 1) {
    const y = 748 + row * 14.5;
    const depth = row / 17;
    const halfWidth = 105 + depth * 535;
    const wave = Math.sin(time * .00115 + row * .67);
    const center = 800 + wave * (5 + depth * 13);
    const alpha = .055 + depth * .085;
    const lineWidth = .75 + depth * 1.55;
    const segments = 6 + Math.floor(depth * 7);

    for (let segment = 0; segment < segments; segment += 1) {
      const progress = (segment + .18) / segments;
      const startX = center - halfWidth + progress * halfWidth * 2;
      const length = (22 + depth * 58) * (.72 + .28 * Math.sin(segment * 2.1 + time * .001));
      const wobble = Math.sin(time * .0017 + row * .8 + segment) * (1.2 + depth * 2.8);
      ctx.beginPath();
      ctx.strokeStyle = `rgba(255, 210, 125, ${alpha})`;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = "round";
      ctx.moveTo(startX, y + wobble);
      ctx.bezierCurveTo(
        startX + length * .3, y - 2.4 - wobble,
        startX + length * .72, y + 2.2 + wobble,
        startX + length, y - wobble * .35
      );
      ctx.stroke();
    }
  }
  ctx.restore();
}

function paintPetal(petal, time) {
  const sway = Math.sin(time * .0011 * petal.sway + petal.phase);
  petal.y += petal.vy * (.65 + petal.depth);
  petal.x += petal.vx + sway * .18;
  petal.angle += petal.spin;

  if (petal.y > 1040 || petal.x < -50 || petal.x > 1650) {
    petal.x = Math.random() * 1600;
    petal.y = -30 - Math.random() * 160;
  }

  const palette = [
    ["rgba(255,176,145,.68)", "rgba(224,86,76,.2)"],
    ["rgba(255,211,168,.66)", "rgba(240,133,91,.2)"],
    ["rgba(246,148,142,.58)", "rgba(193,62,69,.18)"]
  ][petal.tint];
  const size = petal.size * (.7 + petal.depth * .6);

  ctx.save();
  ctx.translate(petal.x, petal.y);
  ctx.rotate(petal.angle + sway * .38);
  ctx.scale(1, .72 + Math.abs(sway) * .32);
  const gradient = ctx.createLinearGradient(-size, -size, size, size);
  gradient.addColorStop(0, palette[0]);
  gradient.addColorStop(1, palette[1]);
  ctx.fillStyle = gradient;
  ctx.shadowColor = "rgba(255,157,102,.28)";
  ctx.shadowBlur = 5 * petal.depth;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * .92, -size * .45, size * .82, size * .45, 0, size);
  ctx.bezierCurveTo(-size * .7, size * .38, -size * .88, -size * .4, 0, -size);
  ctx.fill();
  ctx.restore();
}

let lastFxScene = null;
let lastFxTime = 0;
function drawFx(time) {
  if (IS_APPLE_TOUCH && time - lastFxTime < 32) { requestAnimationFrame(drawFx); return; }
  lastFxTime = time;
  if (currentScene === "home" || lastFxScene === "home") ctx.clearRect(0, 0, 1600, 1000);
  lastFxScene = currentScene;
  if (pointer.x !== targetPointer.x || pointer.y !== targetPointer.y) {
    pointer.x = Math.abs(targetPointer.x - pointer.x) < .1 ? targetPointer.x : pointer.x + (targetPointer.x - pointer.x) * .16;
    pointer.y = Math.abs(targetPointer.y - pointer.y) < .1 ? targetPointer.y : pointer.y + (targetPointer.y - pointer.y) * .16;
    cursor.style.left = `${(pointer.x / 1600) * 100}%`;
    cursor.style.top = `${(pointer.y / 1000) * 100}%`;
    light.style.left = `${(pointer.x / 1600) * 100}%`;
    light.style.top = `${(pointer.y / 1000) * 100}%`;
  }

  if (currentScene === "home") {
    drawWater(time);
    petals.forEach(petal => paintPetal(petal, time));
    particles.forEach(p => {
      p.y -= p.vy;
      p.x += p.vx + Math.sin(time * .0004 + p.phase) * .09;
      if (p.y < -8) { p.y = 1008; p.x = Math.random() * 1600; }
      const twinkle = p.a * (.62 + Math.sin(time * .002 + p.phase) * .38);
      ctx.beginPath();
      ctx.fillStyle = `rgba(255, 202, 112, ${Math.max(.05, twinkle)})`;
      ctx.shadowColor = "#ffbd5f";
      ctx.shadowBlur = 6;
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.shadowBlur = 0;
  requestAnimationFrame(drawFx);
}
requestAnimationFrame(drawFx);

window.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    if (currentScene === "result") goTo("hub");
    else if (currentScene === "draw") goTo("hub");
    else if (currentScene === "hub") goTo("home");
  }
  if (event.key === "Enter" && currentScene === "home") goTo("hub");
});
