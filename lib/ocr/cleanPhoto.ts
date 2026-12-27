// clean up the receipt photo before ocr

const MAX_W = 2000;
const MIN_W = 1200;

// resize + grayscale + optional threshold for ocr
export async function prepCanvas(file: Blob, useBw: boolean) {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" }); // fix phone rotation
  let scale = 1;
  if (img.width > MAX_W) scale = MAX_W / img.width;
  if (img.width < MIN_W) scale = Math.min(2, MIN_W / img.width);

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);

  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.filter = "grayscale(1)";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  invertDarkBg(data.data);
  if (useBw) localThreshold(data);
  ctx.putImageData(data, 0, 0);
  return canvas;
}

function paintGray(pixels: Uint8ClampedArray, idx: number, v: number) {
  pixels[idx] = v;
  pixels[idx + 1] = v;
  pixels[idx + 2] = v;
}

// invert dark mode screens so text is dark on light bg
function invertDarkBg(pixels: Uint8ClampedArray) {
  let sum = 0;
  for (let i = 0; i < pixels.length; i += 4) sum += pixels[i];
  const avg = sum / (pixels.length / 4);
  if (avg >= 80) return;

  for (let i = 0; i < pixels.length; i += 4) paintGray(pixels, i, 255 - pixels[i]);
}

// local avg threshold so shadows dont turn into solid black
function localThreshold(imgData: ImageData) {
  const { width: w, height: h, data: pixels } = imgData;

  // integral image for fast box sum
  const integralImage = new Uint32Array((w + 1) * (h + 1));
  const pos = (x: number, y: number) => y * (w + 1) + x;

  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    for (let x = 0; x < w; x++) {
      rowSum += pixels[(y * w + x) * 4];
      integralImage[pos(x + 1, y + 1)] = integralImage[pos(x + 1, y)] + rowSum;
    }
  }

  const half = Math.max(8, Math.round(w / 32));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const top = Math.max(0, y - half);
      const bot = Math.min(h, y + half + 1);
      const left = Math.max(0, x - half);
      const right = Math.min(w, x + half + 1);

      const boxSum = integralImage[pos(right, bot)] - integralImage[pos(right, top)] - integralImage[pos(left, bot)] + integralImage[pos(left, top)];
      const localAvg = boxSum / ((right - left) * (bot - top));

      const idx = (y * w + x) * 4;
      paintGray(pixels, idx, pixels[idx] < localAvg * 0.85 ? 0 : 255);
    }
  }
}
