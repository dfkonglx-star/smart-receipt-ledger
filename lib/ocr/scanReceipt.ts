// run tesseract in browser so receipt photo stays local
import { prepCanvas } from "@/lib/ocr/cleanPhoto";
import { buildResult, scoreResult } from "@/lib/ocr/findReceiptDetails";

export async function readReceiptPhoto(file: Blob, onProgress: (progress: number) => void) {
  const { createWorker, PSM } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (m) => {
      if (m.status === "recognizing text") onProgress(m.progress);
    },
  });

  // try each way until items add up to the total, else keep the best one
  const passes = [
    { useBw: false, layout: PSM.SINGLE_COLUMN }, // gray keeps bold text like TOTAL
    { useBw: true, layout: PSM.SINGLE_COLUMN }, // black and white helps with shadows
    { useBw: false, layout: PSM.SPARSE_TEXT }, // finds big lone numbers on phone screens
  ];

  try {
    let best = null;
    let bestScore = -1;
    for (const pass of passes) {
      await worker.setParameters({ tessedit_pageseg_mode: pass.layout, preserve_interword_spaces: "1" });
      const { data } = await worker.recognize(await prepCanvas(file, pass.useBw));
      const result = buildResult(data.text);
      const score = scoreResult(result);
      if (score > bestScore) {
        best = result;
        bestScore = score;
      }
      if (score >= 6) break; // items add up and total found
    }
    return best!;
  } finally {
    await worker.terminate();
  }
}
