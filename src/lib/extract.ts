import type { ExtractedDocument } from '../types';
import { extractWithLocalOcr, verifyOcrTexts } from './mlApi';
import { extractTextWithVisionApi } from './cloudflare';

const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPTED = ['pdf', 'docx', 'txt', 'png', 'jpg', 'jpeg', 'webp'];
const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp'];
const OCR_CONFIDENCE_THRESHOLD = 85;
const LOCAL_OCR_TIMEOUT_MS = 12000;

export class ExtractionError extends Error {}

function getExt(name: string): string {
  const m = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

export function validateFile(file: File): { ok: boolean; error?: string } {
  const ext = getExt(file.name);
  if (!ACCEPTED.includes(ext)) {
    return {
      ok: false,
      error: `Unsupported format ".${ext}". Supported: ${ACCEPTED.join(', ')}`,
    };
  }
  if (file.size > MAX_BYTES) {
    return {
      ok: false,
      error: `File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max 25 MB.`,
    };
  }
  if (file.size === 0) return { ok: false, error: 'File is empty.' };
  return { ok: true };
}

function canvasToCompressedBase64(
  canvas: HTMLCanvasElement,
  quality = 0.85,
): { base64: string; mimeType: string } {
  const mimeType = 'image/jpeg';
  const dataUrl = canvas.toDataURL(mimeType, quality);
  const base64 = dataUrl.split(',')[1] || '';
  if (!base64) throw new Error('Failed to encode image.');
  return { base64, mimeType };
}

async function imageToCompressedBase64(
  file: File,
  maxDimension = 1500,
  quality = 0.82,
): Promise<{ base64: string; mimeType: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image file.'));
      el.src = url;
    });

    let { width, height } = img;
    if (width > maxDimension || height > maxDimension) {
      const ratio = Math.min(maxDimension / width, maxDimension / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable.');

    ctx.drawImage(img, 0, 0, width, height);
    return canvasToCompressedBase64(canvas, quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function renderPdfPageToBase64(
  doc: any,
  pageNumber = 1,
  maxDimension = 1500,
): Promise<{ base64: string; mimeType: string }> {
  const page = await doc.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1.5 });
  const scale =
    Math.max(baseViewport.width, baseViewport.height) > maxDimension
      ? (1.5 * maxDimension) / Math.max(baseViewport.width, baseViewport.height)
      : 1.5;

  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable.');

  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvasToCompressedBase64(canvas, 0.82);
}

/** خط الدفاع الأخير: OCR داخل المتصفح إذا توقف خادم بايثون و Vision API معاً */
async function fallbackBrowserTesseract(base64: string, mimeType: string): Promise<string> {
  try {
    const Tesseract = await import('tesseract.js');
    const dataUrl = `data:${mimeType};base64,${base64}`;
    const { data } = await Tesseract.recognize(dataUrl, 'ara+fra+eng');
    return (data.text || '').trim();
  } catch {
    return '';
  }
}

/**
 * بوابة الثقة 85% لتخفيف الضغط على الـ API وتسريع العملية:
 * 1) يستدعي Python OCR أولاً بمهلة قصيرة (12 ثانية).
 * 2) إذا كانت الثقة >= 85% والنص واضحاً (>= 40 حرفاً) -> يعتمد النتيجة فوراً دون استهلاك الـ API.
 * 3) إذا كانت الثقة < 85% أو توقف بايثون -> ينتقل إلى Vision API + التحقق المتبادل.
 */
async function extractImageHybrid(file: File): Promise<{
  text: string;
  imageBase64?: string;
  mimeType?: string;
}> {
  const localOcr = await extractWithLocalOcr(file, 'ara+fra+eng', LOCAL_OCR_TIMEOUT_MS).catch(
    () => null,
  );
  const ocrText = localOcr?.text?.trim() || '';
  const ocrConf = localOcr?.confidence ?? 0;

  // الاعتماد الفوري بدون لمس الـ API عند تحقيق ثقة >= 85%
  if (ocrText.length >= 40 && ocrConf >= OCR_CONFIDENCE_THRESHOLD && !localOcr?.needs_vision_verify) {
    console.info(`[Hybrid OCR] Accepted local OCR directly (${ocrConf}% confidence) — API saved.`);
    return { text: ocrText };
  }

  console.info(
    `[Hybrid OCR] Confidence ${ocrConf}% < ${OCR_CONFIDENCE_THRESHOLD}% — escalating to Vision API...`,
  );
  const { base64, mimeType } = await imageToCompressedBase64(file);

  const visionRes = await extractTextWithVisionApi({
    base64,
    mimeType,
    ocrDraftText: ocrText || undefined,
  }).catch(() => null);
  const visionText = visionRes?.text?.trim() || '';

  if (ocrText && visionText) {
    try {
      const verified = await verifyOcrTexts({
        ocr_text: ocrText,
        vision_text: visionText,
        ocr_confidence: ocrConf,
      });
      if (verified.verified_text.trim()) {
        return { text: verified.verified_text.trim(), imageBase64: base64, mimeType };
      }
    } catch {
      return { text: visionText, imageBase64: base64, mimeType };
    }
  }

  if (visionText) return { text: visionText, imageBase64: base64, mimeType };
  if (ocrText) return { text: ocrText, imageBase64: base64, mimeType };

  const browserText = await fallbackBrowserTesseract(base64, mimeType);
  return { text: browserText, imageBase64: base64, mimeType };
}

/**
 * استخراج PDF هجين ببوابة 85%:
 * - يقرأ Python PyMuPDF + OCR الصفحات بالتوازي.
 * - لا يستدعي Vision API إلا للصفحات التي تقل ثقتها عن 85%.
 * - يتحول تلقائياً إلى pdfjs-dist + Vision API عند توقف خادم بايثون.
 */
async function extractPdfHybrid(file: File): Promise<{
  text: string;
  pageCount: number;
  usedOcr: boolean;
  imageBase64?: string;
  mimeType?: string;
}> {
  const localOcr = await extractWithLocalOcr(file, 'ara+fra+eng', LOCAL_OCR_TIMEOUT_MS).catch(
    () => null,
  );

  if (localOcr && localOcr.text.trim().length >= 30) {
    let finalText = localOcr.text.trim();

    if (localOcr.low_confidence_pages?.length > 0 && localOcr.confidence < OCR_CONFIDENCE_THRESHOLD) {
      try {
        const pdfjs = await import('pdfjs-dist');
        const workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

        const buf = await file.arrayBuffer();
        const doc = await pdfjs.getDocument({ data: buf }).promise;
        try {
          const pagesToVerify = localOcr.low_confidence_pages.slice(0, 3);
          const verifiedParts: string[] = [];
          for (const pNum of pagesToVerify) {
            if (pNum < 1 || pNum > doc.numPages) continue;
            const rendered = await renderPdfPageToBase64(doc, pNum);
            const vRes = await extractTextWithVisionApi({
              base64: rendered.base64,
              mimeType: rendered.mimeType,
            }).catch(() => null);
            if (vRes?.text) verifiedParts.push(vRes.text);
          }

          if (verifiedParts.length > 0) {
            const verifyRes = await verifyOcrTexts({
              ocr_text: finalText,
              vision_text: verifiedParts.join('\n\n'),
              ocr_confidence: localOcr.confidence,
            }).catch(() => null);

            if (verifyRes && localOcr.page_count <= 3 && verifyRes.verified_text) {
              finalText = verifyRes.verified_text;
            } else {
              finalText = `${finalText}\n\n${verifiedParts.join('\n\n')}`;
            }
          }
        } finally {
          await doc.destroy();
        }
      } catch {
        /* يكمل بنص Python OCR دون تعطيل */
      }
    }

    return {
      text: finalText,
      pageCount: localOcr.page_count,
      usedOcr: localOcr.method !== 'pdf_native',
    };
  }

  // Failover عند توقف بايثون أو فشل القراءة المحلية
  const pdfjs = await import('pdfjs-dist');
  const workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const pageCount = doc.numPages;

  try {
    let text = '';
    for (let i = 1; i <= pageCount; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((it: any) => ('str' in it ? it.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      text += pageText + '\n\n';
    }

    const cleanedText = text.trim();
    if (cleanedText.length >= 30) {
      return { text: cleanedText, pageCount, usedOcr: false };
    }

    const maxPages = Math.min(pageCount, 5);
    const extractedPages: string[] = [];
    let firstImage: { base64: string; mimeType: string } | undefined;

    for (let i = 1; i <= maxPages; i++) {
      const rendered = await renderPdfPageToBase64(doc, i);
      if (i === 1) firstImage = rendered;

      const vRes = await extractTextWithVisionApi({
        base64: rendered.base64,
        mimeType: rendered.mimeType,
      }).catch(() => null);

      if (vRes?.text) {
        extractedPages.push(vRes.text);
      } else {
        const tess = await fallbackBrowserTesseract(rendered.base64, rendered.mimeType);
        if (tess) extractedPages.push(tess);
      }
    }

    return {
      text: extractedPages.join('\n\n').trim(),
      pageCount,
      usedOcr: true,
      ...(firstImage ? { imageBase64: firstImage.base64, mimeType: firstImage.mimeType } : {}),
    };
  } finally {
    await doc.destroy();
  }
}

async function extractDocx(file: File): Promise<string> {
  // @ts-ignore mammoth browser bundle has no type declarations
  const mammoth = (await import('mammoth/mammoth.browser')) as any;
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
}

async function extractTxt(file: File): Promise<string> {
  return await file.text();
}

export async function extractDocument(file: File): Promise<ExtractedDocument> {
  const v = validateFile(file);
  if (!v.ok) throw new ExtractionError(v.error!);
  const ext = getExt(file.name);

  if (IMAGE_EXTS.includes(ext)) {
    const r = await extractImageHybrid(file);
    return {
      name: file.name,
      type: ext,
      size: file.size,
      text: r.text,
      method: 'ocr',
      ...(r.imageBase64 ? { imageBase64: r.imageBase64, mimeType: r.mimeType } : {}),
    };
  }

  let text = '';
  let pageCount: number | undefined;
  let method: ExtractedDocument['method'] = 'text';
  let imageBase64: string | undefined;
  let mimeType: string | undefined;

  if (ext === 'pdf') {
    const r = await extractPdfHybrid(file);
    text = r.text;
    pageCount = r.pageCount;
    imageBase64 = r.imageBase64;
    mimeType = r.mimeType;
    method = r.usedOcr ? 'ocr' : 'pdf';
  } else if (ext === 'docx') {
    text = await extractDocx(file);
    method = 'docx';
  } else if (ext === 'txt') {
    text = await extractTxt(file);
  }

  if (!imageBase64 && (!text || text.trim().length < 15)) {
    throw new ExtractionError(
      'No readable text could be extracted from this file.',
    );
  }

  return {
    name: file.name,
    type: ext,
    size: file.size,
    text,
    pageCount,
    method,
    ...(imageBase64 ? { imageBase64, mimeType } : {}),
  };
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function detectLanguage(text: string): 'en' | 'fr' | 'ar' {
  const sample = text.slice(0, 2000);
  const arabic = (sample.match(/[\u0600-\u06FF]/g) || []).length;
  if (arabic > sample.length * 0.2) return 'ar';
  const french = (
    sample.match(
      /\b(le|la|les|des|une|un|et|de|que|qui|dans|pour|avec|sur|est|sont|ce|cette|nous|vous|il|elle)\b/gi,
    ) || []
  ).length;
  const english = (
    sample.match(
      /\b(the|and|is|are|of|to|in|for|with|on|that|this|we|you|he|she|it|was|were)\b/gi,
    ) || []
  ).length;
  return french > english ? 'fr' : 'en';
}