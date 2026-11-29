// Classic worker: MediaPipe's WASM loader uses importScripts internally.
let detector = null;
self.onmessage = async ({ data }) => {
  const { id, type } = data;
  try {
    if (type === "init") {
      const { FilesetResolver, HandLandmarker } = await import(data.moduleUrl);
      const vision = await FilesetResolver.forVisionTasks(data.wasmRoot);
      detector = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: data.modelUrl, delegate: "GPU" },
        runningMode: "VIDEO", numHands: 1,
        minHandDetectionConfidence: .55, minHandPresenceConfidence: .55,
        minTrackingConfidence: .55
      });
      self.postMessage({ id, ready: true });
    } else if (type === "detect") {
      try {
        const result = detector.detectForVideo(data.bitmap, data.timestamp);
        self.postMessage({ id, landmarks: result.landmarks });
      } finally { data.bitmap.close(); }
    }
  } catch (error) { self.postMessage({ id, error: error?.message || String(error) }); }
};
