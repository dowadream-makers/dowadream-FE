// 글자 읽기(tesseract.js) 파일을 우리 사이트(public/ocr)에서 내려주도록 복사한다.
// 외부 CDN(jsDelivr)을 거치지 않아 휴대폰 통신사·브라우저 차단에 영향받지 않게 함. npm run dev/build 전에 자동 실행.
import { copyFileSync, mkdirSync } from 'node:fs'

const out = 'public/ocr'
mkdirSync(out, { recursive: true })
const files = {
  'node_modules/tesseract.js/dist/worker.min.js': 'worker.min.js',
  'node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js': 'tesseract-core-lstm.wasm.js',
  'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js': 'tesseract-core-simd-lstm.wasm.js',
  'node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js': 'tesseract-core-relaxedsimd-lstm.wasm.js',
  'node_modules/@tesseract.js-data/kor/4.0.0_best_int/kor.traineddata.gz': 'kor.traineddata.gz',
}
for (const [from, to] of Object.entries(files)) copyFileSync(from, `${out}/${to}`)
