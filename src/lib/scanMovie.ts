import type { Source } from "./remix";
export async function scanMovie(
  url: string,
  signal: AbortSignal,
): Promise<Source> {
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  if (!url.startsWith("blob:")) v.crossOrigin = "anonymous";
  function wait(event: string, action: () => void) {
    return new Promise<void>((ok, fail) => {
      const timer = setTimeout(bad, 18000);
      function clear() {
        clearTimeout(timer);
        v.removeEventListener(event, ready);
        v.removeEventListener("error", bad);
        signal.removeEventListener("abort", bad);
      }
      function bad() {
        clear();
        fail(
          Error(
            "This video could not be read. Choose an MP4 or WebM file from your device.",
          ),
        );
      }
      function ready() {
        clear();
        ok();
      }
      if (signal.aborted) return bad();
      signal.addEventListener("abort", bad);
      v.addEventListener(event, ready);
      v.addEventListener("error", bad);
      action();
    });
  }
  try {
    await wait("loadedmetadata", () => {
      v.src = url;
      v.load();
    });
    const duration = v.duration;
    if (!Number.isFinite(duration) || duration <= 0 || !v.videoWidth)
      throw Error("Select a recorded video.");
    const ratio = v.videoWidth / v.videoHeight;
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const scale = 320 / Math.max(v.videoWidth, v.videoHeight);
    canvas.width = Math.max(1, Math.round(scale * v.videoWidth));
    canvas.height = Math.max(1, Math.round(scale * v.videoHeight));
    const count = Math.max(12, Math.min(48, Math.ceil(duration * 2)));
    const samples: {
      at: number;
      look: string;
      change: number;
      image: string;
    }[] = [];
    let prev: number[] = [];
    for (let i = 0; i < count; i++) {
      const at = (duration * (i + 0.5)) / count;
      await wait("seeked", () => {
        v.currentTime = at;
      });
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let change = 0,
        total = 0,
        warmth = 0;
      const pixels = [];
      for (let j = 0; j < data.length; j += 124) {
        const gray = (data[j] + 2 * data[j + 1] + data[j + 2]) / 4;
        change += Math.abs(gray - (prev[pixels.length] ?? gray));
        total += gray;
        warmth += data[j] - data[j + 2];
        pixels.push(gray);
      }
      prev = pixels;
      const light = total / pixels.length,
        temperature = warmth / pixels.length;
      const look =
        (light < 74 ? "Low-key" : light > 160 ? "Bright" : "Soft") +
        " light · " +
        (temperature > 18 ? "warm" : temperature < -12 ? "cool" : "neutral") +
        " tones";
      samples.push({
        at,
        look,
        change: change / pixels.length,
        image: canvas.toDataURL("image/jpeg", 0.78),
      });
    }
    // Pick strong visual changes, then fill long uninterrupted spans with evenly spaced beats.
    const points = [0];
    for (const i of samples
      .map((_, i) => i)
      .sort((a, b) => samples[b].change - samples[a].change)) {
      if (points.length >= 8 || samples[i].change < 28) break;
      if (
        i < count - 1 &&
        points.every((j) => Math.abs(j - i) >= Math.max(2, count / 11))
      )
        points.push(i);
    }
    while (points.length < Math.min(8, Math.max(3, Math.ceil(duration / 6)))) {
      points.sort((a, b) => a - b);
      const widest = points.reduce(
        (best, n, i) => Math.max(best, (points[i + 1] ?? count) - n),
        0,
      );
      const start = points.find(
        (n, i) => (points[i + 1] ?? count) - n === widest,
      )!;
      points.push(start + Math.floor(widest / 2));
    }
    points.sort((a, b) => a - b);
    const beats = points.map((start, i) => {
      const mid =
        samples[Math.floor((start + (points[i + 1] ?? count) - 1) / 2)];
      return {
        image: mid.image,
        look: mid.look,
        at: (start / count) * duration,
        direction: "",
      };
    });
    await wait("seeked", () => {
      v.currentTime = Math.max(0, duration - 0.04);
    });
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const ending = canvas.toDataURL("image/jpeg", 0.75);
    const k = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight));
    canvas.width = Math.round(v.videoWidth * k);
    canvas.height = Math.round(v.videoHeight * k);
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    return {
      beats,
      duration,
      ending,
      last: canvas.toDataURL("image/jpeg", 0.84),
      ratio:
        ratio < 0.85
          ? "9:16"
          : ratio > 1.5
            ? "16:9"
            : ratio > 1.15
              ? "4:3"
              : "1:1",
    };
  } finally {
    v.removeAttribute("src");
    v.load();
  }
}
