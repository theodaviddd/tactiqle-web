/** Fait tourner Maia hors du fil principal : environ 0,1 s par coup sur un seul cœur. */
import * as ort from 'onnxruntime-web/wasm'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import modelUrl from '@/assets/maia3.onnx?url'
import { encode, toPolicy } from '@/lib/maia'

ort.env.wasm.wasmPaths = { wasm: wasmUrl }
ort.env.wasm.numThreads = 1       // plusieurs fils demanderaient des en-têtes HTTP particuliers

const session = ort.InferenceSession.create(modelUrl, { graphOptimizationLevel: 'basic' })
session.catch(() => undefined)    // l'erreur est rendue à la première question

export type Question = { id: number; fen: string; level: number }
export type Reply = { id: number; policy?: Record<string, number>; error?: true }

self.onmessage = async ({ data: { id, fen, level } }: MessageEvent<Question>) => {
  const reply = (r: Reply) => self.postMessage(r)
  try {
    const elo = () => new ort.Tensor('float32', new Float32Array([level]), [1])
    const out = await (await session).run(
      { tokens: new ort.Tensor('float32', encode(fen), [1, 64, 12]), elo_self: elo(), elo_oppo: elo() }, ['logits_move'])
    reply({ id, policy: toPolicy(fen, out.logits_move.data as Float32Array) })
  } catch (e) {
    console.error(e)
    reply({ id, error: true })
  }
}
