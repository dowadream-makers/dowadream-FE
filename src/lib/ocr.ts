// 사진·PDF에서 글자 읽기. 휴대폰(브라우저) 안에서만 처리하고 파일을 서버로 보내지 않는다.
// 글자 인식 프로그램(tesseract.js)과 한국어 글자 자료(약 1.6MB)는 우리 사이트의 /ocr에서 처음 한 번 받아 브라우저에 저장된다.
// (/ocr 파일은 scripts/copy-ocr.mjs가 빌드 전에 node_modules에서 복사. 외부 CDN을 쓰지 않음)

export type ReadResult = { text: string; confidence: number }
export type Progress = (message: string, ratio?: number) => void

const MAX_SIDE = 2000 // 너무 큰 사진은 줄여야 빠르고 메모리가 모자라지 않음
const MAX_PDF_PAGES = 3

/** 사진을 그림으로 풀기. 브라우저가 사진의 회전 정보(EXIF)를 반영함 */
async function decode(file: Blob): Promise<{ img: CanvasImageSource; width: number; height: number; done: () => void }> {
  try {
    const bmp = await createImageBitmap(file)
    return { img: bmp, width: bmp.width, height: bmp.height, done: () => bmp.close() }
  } catch {
    // 아이폰 사파리 등에서 createImageBitmap이 못 여는 사진은 <img>로 엶
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.src = url
    await img.decode()
    return { img, width: img.naturalWidth, height: img.naturalHeight, done: () => URL.revokeObjectURL(url) }
  }
}

async function toCanvas(file: Blob, maxSide = MAX_SIDE): Promise<HTMLCanvasElement> {
  const { img, width, height, done } = await decode(file)
  const scale = Math.min(1, maxSide / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  done()
  return canvas
}

async function ocr(images: HTMLCanvasElement[], onProgress: Progress): Promise<ReadResult> {
  onProgress('글자 읽는 도구를 준비하고 있어요', 0)
  const { createWorker } = await import('tesseract.js')
  let page = 0
  const worker = await createWorker('kor', 1, {
    workerPath: '/ocr/worker.min.js',
    workerBlobURL: false,
    corePath: '/ocr',
    langPath: '/ocr',
    logger: (m) => {
      if (m.status === 'recognizing text') {
        const ratio = (page + m.progress) / images.length
        onProgress('글자를 읽고 있어요', ratio)
      }
    },
  })
  // 띄어쓰기를 살려 읽기 (시험 사진에서 오류율 6.3% → 4.8%)
  await worker.setParameters({ preserve_interword_spaces: '1' })
  try {
    const texts: string[] = []
    let conf = 0
    for (; page < images.length; page++) {
      const { data } = await worker.recognize(images[page])
      texts.push(data.text)
      conf += data.confidence
    }
    return { text: tidy(texts.join('\n\n')), confidence: conf / images.length }
  } finally {
    await worker.terminate()
  }
}

/** 글자 인식이 남기는 찌꺼기 정리 (뜻이 있는 글자는 건드리지 않음) */
export function tidy(text: string): string {
  const cleaned = text
    .split('\n')
    .map((line) =>
      line
        .replace(/[|¦]/g, ' ')
        .replace(/[ \t]+/g, ' ')
        // 줄 앞 글머리표(■ ● ▶ 등)를 잘못 읽은 기호·낱자: "= 반드시", "@ 코를", "ㅣ ; 축을" → 지움
        .replace(/^\s*(?:(?:[^\p{L}\p{N}\s("'“‘[]+|[ㄱ-ㅎㅏ-ㅣ]|[A-Za-z])(?=\s|[가-힣\d])\s*)+/u, '')
        // 글머리표를 조사로 잘못 읽은 것: 줄 맨 앞 "를 반드시" (조사로 시작하는 문장은 없음)
        .replace(/^(?:를|을|는|은|의)\s+(?=[가-힣])/, '')
        // 낱말 사이에 홀로 떨어진 자음·모음 (문서에 쓰일 일이 없음)
        .replace(/(^|\s)[ㄱ-ㅎㅏ-ㅣ](?=\s|$)/g, '$1')
        // 글자 사이를 띄운 제목 "소 화 기 질 환 :" → "소화기질환 :" (한 글자씩 3개 이상, 뒤에 ':'가 올 때만)
        .replace(/(?<![가-힣])[가-힣](?: [가-힣](?![가-힣])){2,}(?=\s*[:：])/g, (m) => m.replace(/ /g, ''))
        .trim(),
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return joinWrapped(cleaned)
}

/** 줄 끝까지 꽉 찬 줄 뒤에 빈 줄이 끼어 문장이 끊긴 것("찬음\n\n식, 매운음식")을 다시 붙임 */
function joinWrapped(text: string): string {
  const lines = text.split('\n')
  const full = Math.max(...lines.map((l) => l.length)) * 0.75
  const out: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const prev = out[out.length - 1]
    if (lines[i] === '' && prev && prev.length >= full && /[가-힣,]$/.test(prev) && /^[가-힣]/.test(lines[i + 1] ?? '')) continue
    out.push(lines[i])
  }
  return out.join('\n')
}

async function readPdf(file: File, onProgress: Progress): Promise<ReadResult> {
  onProgress('PDF를 열고 있어요')
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  const pages = Math.min(doc.numPages, MAX_PDF_PAGES)
  // 글자가 들어 있는 PDF는 바로 꺼내고, 스캔한 PDF(그림)는 그림으로 그려서 읽음
  const texts: string[] = []
  for (let i = 1; i <= pages; i++) {
    const content = await (await doc.getPage(i)).getTextContent()
    let line = ''
    for (const item of content.items) {
      if (!('str' in item)) continue
      line += item.str
      if (item.hasEOL) line += '\n'
    }
    texts.push(line)
  }
  const text = tidy(texts.join('\n\n'))
  if (text.replace(/\s/g, '').length > 20) return { text, confidence: 100 }

  const canvases: HTMLCanvasElement[] = []
  for (let i = 1; i <= pages; i++) {
    const page = await doc.getPage(i)
    const base = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: Math.min(3, MAX_SIDE / Math.max(base.width, base.height)) })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvas, viewport }).promise
    canvases.push(canvas)
  }
  return ocr(canvases, onProgress)
}

export async function readDocument(file: File, onProgress: Progress): Promise<ReadResult> {
  if (isPdf(file)) return readPdf(file, onProgress)
  onProgress('사진을 준비하고 있어요')
  return ocr([await toCanvas(file)], onProgress)
}

/** AI가 사진을 직접 읽도록 보낼 JPEG(base64). 긴 변 1,600px로 줄여 보통 0.3~0.8MB */
export async function toJpegBase64(file: File): Promise<string> {
  const canvas = await toCanvas(file, 1600)
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('사진을 줄이지 못했어요'))), 'image/jpeg', 0.85),
  )
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

export function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
}
