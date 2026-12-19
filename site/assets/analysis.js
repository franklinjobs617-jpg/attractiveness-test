import { photoChecks } from "./photo-checks.js";
import {
  PhotoIssue,
  checkFaceCount,
  pointGeometry,
  inspectPixels,
  inspectQuality,
  measureFace,
  makeScorecard,
} from "./scoring.js";

export const LIMIT = 10 * 1024 * 1024;
const MODEL_PATH = "/vendor/models";
const heicBrands = new Set(["heic", "heix", "heim", "heis", "hevc", "hevx", "hevm", "hevs"]);
let runtimePromise, enginePromise, attempts=0;
function runtime() {
  if (!runtimePromise)
    runtimePromise = (async () => {
      const url = "/vendor/vision.js";
      // Browsers can memoize a failed module fetch. Give a transient error
      // one fresh URL, without reloading the page or losing the selection.
      const api = await import(url).catch(() => import(url + (url.includes("?") ? "&" : "?") + "retry=" + (++attempts)));
      let accelerated = false;
      if (typeof WebAssembly !== "undefined") {
        try {
          api.tf.setWasmPaths("/vendor/wasm/");
          api.tf.setThreadsCount(1);
          accelerated = await api.tf.setBackend("wasm");
        } catch {
          /* Use the same model on the CPU when WASM is unavailable. */
        }
      }
      if (!accelerated) await api.tf.setBackend("cpu");
      await api.tf.ready();
      return api;
    })().catch((error) => {
      runtimePromise = undefined;
      throw error;
    });
  return runtimePromise;
}
// Start only after a scoring action. The bundled manifests describe the
// exact bytes in the original .bin files, including all quantization scales.
const networks = [
  ["tinyFaceDetector", "tiny_face_detector_model"],
  ["faceLandmark68Net", "face_landmark_68_model"],
];

async function compressedWeights(name) {
  if (typeof DecompressionStream === "undefined" || !globalThis.crypto?.subtle) return null;
  try {
    const reply = await fetch(MODEL_PATH + "/" + name + ".bin.gz", { priority: "low", signal: globalThis.AbortSignal?.timeout?.(12000) });
    if (!reply.ok) return null;
    const stream = reply.body.pipeThrough(new DecompressionStream("gzip"));
    const bytes = await new Response(stream).arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
    return { bytes, sha256 };
  } catch {
    // Unsupported streams, corrupt or missing compressed assets use the
    // original Face API loader with the original weights.
    return null;
  }
}

let ready = false;
export const analysisReady = () => ready;

export function prepareAnalysis() {
  if (!enginePromise) {
    enginePromise = (async () => {
      const [api, weights] = await Promise.all([
        runtime(),
        Promise.all(networks.map(([, name]) => compressedWeights(name))),
      ]);
      await Promise.all(networks.map(async ([key, name], i) => {
        const net = api.nets[key];
        if (net.isLoaded) return;
        const spec = api.weightSpecs[name], data = weights[i];
        if (!data || data.bytes.byteLength !== spec.byteLength || data.sha256 !== spec.sha256)
          return net.loadFromUri(MODEL_PATH);
        const tensors = api.tf.io.decodeWeights(data.bytes, spec.weights);
        net.loadFromWeightMap(tensors);
      }));
      ready = true;
      return api;
    })().catch((error) => {
      enginePromise = undefined;
      throw error;
    });
  }
  return enginePromise;
}

// Bound the common compressed formats before the browser allocates a full bitmap.
export function imageSize(bytes) {
  if (bytes.length < 24) return;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  if (bytes[0] === 137) return [view.getUint32(16), view.getUint32(20)];
  if (bytes[0] === 82 && bytes.length >= 30) {
    if (bytes[15] === 88) return [24,27].map(i=>1+view.getUint16(i,true)+bytes[i+2]*65536);
    if (bytes[15] === 76) {
      const bits = view.getUint32(21,true);
      return [1+(bits&16383),1+((bits>>>14)&16383)];
    }
    if (bytes[15] === 32) return [26,28].map(i=>view.getUint16(i,true)&16383);
  }
  if (bytes[0] !== 255) return;
  for (let i=2; i+8<bytes.length && bytes[i]===255;) {
    const marker = bytes[i+1];
    if (marker===255) { i++; continue; }
    if (marker===218 || marker===217) break;
    if (marker>=192 && marker<=207 && ![196,200,204].includes(marker))
      return [view.getUint16(i+7),view.getUint16(i+5)];
    const length = view.getUint16(i+2);
    if (length<2) break;
    i+=length+2;
  }
}

export function limitDimensions(size, preserve) {
  if (!size) return;
  const [w,h] = size;
  if (preserve && w*h>16_000_000)
    throw new PhotoIssue("image_dimensions", "This image is over 16 megapixels. Choose a smaller copy.");
  if (w*h>32_000_000 || Math.max(w,h)>16384)
    throw new PhotoIssue("image_dimensions","This image is too large to process safely. Export a smaller JPG and try again.");
}

export async function readPhoto(file, { preserveImage = false } = {}) {
  if (file.size > LIMIT)
    throw new PhotoIssue(
      "file_size",
      "This file is over 10 MB. Export a smaller copy and choose it again.",
    );
  const header = await file.slice(0, 128).arrayBuffer();
  const bytes = new Uint8Array(header);
  const matches = (at, label) =>
    [...label].every((char, i) => bytes[at + i] === char.charCodeAt(0));
  const heic = matches(4, "ftyp") && isHeic(header);
  if (
    !(
      (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ||
      (bytes[0] === 137 && matches(1, "PNG")) ||
      (matches(0, "RIFF") && matches(8, "WEBP")) ||
      heic
    )
  ) {
    throw new PhotoIssue(
      "file_type",
      "Choose a JPG, PNG or WebP image, or a HEIC photo in a compatible browser.",
    );
  }
  if (!heic) {
    const prefix = bytes[0] === 255 ? new Uint8Array(await file.slice(0,262144).arrayBuffer()) : bytes;
    limitDimensions(imageSize(prefix),preserveImage);
  }
  const image = heic && !/^image\/hei[cf]$/i.test(file.type)
    ? new Blob([file], { type: "image/heic" })
    : file;
  const url = URL.createObjectURL(image);
  const img = new Image();
  try {
    img.src = url;
    try {
      let timer;
      try {
        await Promise.race([img.decode(),new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(new PhotoIssue("decode_timeout","This image could not be opened. Export a fresh JPG or PNG and try again.")),15000);
        })]);
      } finally { clearTimeout(timer); }
    } catch (error) {
      if(error instanceof PhotoIssue)throw error;
      if (heic)
        throw new PhotoIssue(
          "heic_decode",
          "This browser couldn’t open the HEIC photo. Choose a JPEG copy or use the camera.",
        );
      throw new PhotoIssue(
        "decode",
        "This image could not be opened. Export a fresh JPG or PNG and try again.",
      );
    }
    if (!preserveImage && Math.min(img.naturalWidth, img.naturalHeight) < 160)
      throw new PhotoIssue(
        "small_image",
        "This image is too small. Choose an original photo at least 160 pixels on each side.",
      );
    limitDimensions([img.naturalWidth,img.naturalHeight],preserveImage);
    const ratio = preserveImage ? 1 : Math.min(
      1,
      960 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * ratio);
    canvas.height = Math.round(img.naturalHeight * ratio);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if(!ctx)throw new PhotoIssue("canvas_unavailable","This image could not be opened. Export a fresh JPG or PNG and try again.");
    if (!preserveImage) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    img.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}

function isHeic(header) {
  if (header.byteLength < 16) return false;
  const view = new DataView(header);
  const brand = (offset) =>
    String.fromCharCode(...new Uint8Array(header, offset, 4));
  if (heicBrands.has(brand(8))) return true;
  const end = Math.min(view.getUint32(0), header.byteLength);
  for (let offset = 16; offset + 4 <= end; offset += 4)
    if (heicBrands.has(brand(offset))) return true;
  return false;
}

export async function inspectPhoto(canvas) {
  const api = await prepareAnalysis();
  const options = new api.TinyFaceDetectorOptions({
    inputSize: 512,
    scoreThreshold: 0.36,
  });
  const faces = await api.detectAllFaces(canvas, options);
  checkFaceCount(faces.length);
  const { box } = faces[0];
  if (box.width < 72 || box.height < 72)
    throw new PhotoIssue(
      "small_face",
      "Your face occupies too little of the photo. Crop closer and leave your whole face visible.",
    );
  const clipped = box.clipAtImageBorders(canvas.width, canvas.height);
  const [face] = await api.extractFaces(canvas, [faces[0]]);
  const net = api.nets.faceLandmark68Net;
  const first = (await net.detectLandmarks(face)).positions;
  const initial = pointGeometry(first);
  if (initial.imbalance > 0.68 || initial.tilt > 34)
    throw new PhotoIssue(
      "pose",
      "Face the camera straight on. Keep both eyes visible and hold the phone upright.",
    );

  const radians = Math.atan2(
    initial.rightEye.y - initial.leftEye.y,
    initial.rightEye.x - initial.leftEye.x,
  );
  function normalizedCrop(scale, offset) {
    const frame = document.createElement("canvas");
    frame.width = 192;
    frame.height = 192;
    const ctx = frame.getContext("2d");
    ctx.fillStyle = "#888";
    ctx.fillRect(0, 0, frame.width, frame.height);
    const factor = (192 / Math.max(face.width, face.height)) * scale;
    ctx.translate(96 + offset, 96);
    ctx.rotate(-radians);
    ctx.scale(factor, factor);
    ctx.translate(-face.width / 2, -face.height / 2);
    const inverse = ctx.getTransform().inverse();
    ctx.drawImage(canvas, -clipped.x, -clipped.y);
    return { frame, inverse };
  }
  const crops = [normalizedCrop(1, 0), normalizedCrop(0.9, 3)];
  const reads = [];
  for (const { frame, inverse } of crops) {
    const points = (await net.detectLandmarks(frame)).positions.map((p) =>
      inverse.transformPoint(p),
    );
    reads.push(points);
  }
  const geometry = pointGeometry(reads[0]);
  const patch = document.createElement("canvas");
  patch.width = 176;
  patch.height = Math.max(1, Math.round((face.height * 176) / face.width));
  const ctx = patch.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(face, 0, 0, patch.width, patch.height);
  const scalePoint = (p) => ({
    x: (p.x * patch.width) / face.width,
    y: (p.y * patch.height) / face.height,
  });
  const pixels = inspectPixels(
    ctx.getImageData(0, 0, patch.width, patch.height).data,
    patch.width,
    patch.height,
    {
      leftEye: scalePoint(geometry.leftEye),
      rightEye: scalePoint(geometry.rightEye),
      nose: scalePoint(geometry.nose),
      distance: (geometry.distance * patch.width) / face.width,
    },
  );
  const measures = reads.map(measureFace);
  const agreement = measures.every((pass) =>
    pass.every((m) => Number.isFinite(m.value + m.score)),
  );
  if (!agreement)
    throw new PhotoIssue(
      "unclear_features",
      "We couldn’t measure the eyes, lips and chin consistently. Try a clearer, straight-on portrait.",
    );
  const signals = {
    ...pixels,
    tilt: initial.tilt,
    turn: geometry.imbalance,
  };
  const quality = inspectQuality(measures, signals);
  const toPhotoPoint = (point) => ({
    x: (point.x + clipped.x) / canvas.width,
    y: (point.y + clipped.y) / canvas.height,
  });
  return {
    quality,
    score() {
      const result = makeScorecard(measures, signals, quality);
      for (const item of result.metrics)
        item.lines = item.lines.map((line) => line.map(toPhotoPoint));
      const landmarks = reads[0].map(toPhotoPoint);
      return {
        ...result,
        checks: photoChecks(signals, landmarks),
        landmarks,
        alternateLandmarks: reads[1].map(toPhotoPoint),
      };
    },
  };
}

export async function analyze(canvas) {
  return (await inspectPhoto(canvas)).score();
}
