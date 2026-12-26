import ai21 from './assets/combine/ai21.svg'
import apodex from './assets/combine/apodex.svg'
import baidu from './assets/combine/baidu.svg'
import bytedance from './assets/combine/bytedance.svg'
import celestoai from './assets/combine/celestoai.svg'
import claude from './assets/combine/claude.svg'
import cohere from './assets/combine/cohere.svg'
import deepseek from './assets/combine/deepseek.svg'
import gemini from './assets/combine/gemini.svg'
import gemma from './assets/combine/gemma.svg'
import grok from './assets/combine/grok.svg'
import huawei from './assets/combine/huawei.svg'
import ibm from './assets/combine/ibm.svg'
import inception from './assets/combine/inception.svg'
import kimi from './assets/combine/kimi.svg'
import kimicode from './assets/combine/kimicode.svg'
import kwaikat from './assets/combine/kwaikat.svg'
import ling from './assets/combine/ling.svg'
import liquid from './assets/combine/liquid.svg'
import longcat from './assets/combine/longcat.svg'
import meta from './assets/combine/meta.svg'
import microsoft from './assets/combine/microsoft.svg'
import minimax from './assets/combine/minimax.svg'
import mistral from './assets/combine/mistral.svg'
import motif from './assets/combine/motif.svg'
import nanobanana from './assets/combine/nanobanana.svg'
import nova from './assets/combine/nova.svg'
import nvidia from './assets/combine/nvidia.svg'
import openai from './assets/combine/openai.svg'
import perplexity from './assets/combine/perplexity.svg'
import qwen from './assets/combine/qwen.svg'
import reflection from './assets/combine/reflection.svg'
import sakana from './assets/combine/sakana.svg'
import scnet from './assets/combine/scnet.svg'
import sensenova from './assets/combine/sensenova.svg'
import spark from './assets/combine/spark.svg'
import stepfun from './assets/combine/stepfun.svg'
import tencent from './assets/combine/tencent.svg'
import thinkingmachines from './assets/combine/thinkingmachines.svg'
import upstage from './assets/combine/upstage.svg'
import xiaomimimo from './assets/combine/xiaomimimo.svg'
import zai from './assets/combine/zai.svg'
import zcode from './assets/combine/zcode.svg'
import anonymous from './assets/anonymous.svg'

const SQUARE_MARK_VIEWBOX = '0 -0.225 1.45 1.45'

function stripBalancedGroup(svg: string, start: number): string {
  let depth = 0
  let cursor = start
  while (cursor < svg.length) {
    const nextOpen = svg.indexOf('<g', cursor)
    const nextClose = svg.indexOf('</g>', cursor)
    if (nextClose < 0) return svg
    if (nextOpen >= 0 && nextOpen < nextClose) {
      const charAfter = svg[nextOpen + 2]
      if (charAfter === ' ' || charAfter === '>') depth += 1
      cursor = nextOpen + 2
    } else {
      depth -= 1
      cursor = nextClose + 4
      if (depth === 0) return svg.slice(0, start) + svg.slice(cursor)
    }
  }
  return svg
}

function stripTextLayer(svg: string): string {
  let result = svg
  const clipMarker = '<g clip-path='
  while (true) {
    const textAt = result.indexOf('<g class="dsh-combine-text"')
    if (textAt < 0) break
    const precedingClip = result.lastIndexOf(clipMarker, textAt)
    const wrapperEnd = precedingClip >= 0 ? result.indexOf('>', precedingClip) : -1
    const removeFrom = precedingClip >= 0 && wrapperEnd + 1 === textAt ? precedingClip : textAt
    const next = stripBalancedGroup(result, removeFrom)
    if (next === result) break
    result = next
  }
  return result
    .replace(/<clipPath\b[^>]*>[\s\S]*?<\/clipPath>/g, '')
    .replace(/\s+data-combine-word="[^"]*"/g, '')
}

function extractMarkSvg(id: string, svg: string): string | null {
  if (id === 'meta') {
    return svg
      .replace(/<path\b[^>]*\bd="M38\.337[^"]*"[^>]*\/?>(?:<\/path>)?/g, '')
      .replace(/\s+data-combine-word="[^"]*"/g, '')
      .replace(/viewBox="[^"]+"/, 'viewBox="2 -2.69 30.02 30.02"')
      .trim()
  }
  if (!svg.includes('dsh-combine-mark-')) return null
  // Wordmark-only assets without a separate symbol mark fall back to the
  // anonymous mark so model names are always rendered in unified UI text.
  if (!svg.includes('dsh-combine-text')) return null
  return stripTextLayer(svg)
    .replace(/viewBox="[^"]+"/, `viewBox="${SQUARE_MARK_VIEWBOX}"`)
    .trim()
}

export const ANONYMOUS_MODEL_MARK = anonymous
  .trim()
  .replace(/viewBox="[^"]+"/, `viewBox="${SQUARE_MARK_VIEWBOX}"`)

const RAW = {
  ai21,
  apodex,
  baidu,
  bytedance,
  celestoai,
  claude,
  cohere,
  deepseek,
  gemini,
  gemma,
  grok,
  huawei,
  ibm,
  inception,
  kimi,
  kimicode,
  kwaikat,
  ling,
  liquid,
  longcat,
  meta,
  microsoft,
  minimax,
  mistral,
  motif,
  nanobanana,
  nova,
  nvidia,
  openai,
  perplexity,
  qwen,
  reflection,
  sakana,
  scnet,
  sensenova,
  spark,
  stepfun,
  tencent,
  thinkingmachines,
  upstage,
  xiaomimimo,
  zai,
  zcode,
} as const

const extracted: Record<string, string> = {}
for (const [id, svg] of Object.entries(RAW)) {
  const mark = extractMarkSvg(id, svg)
  if (mark !== null) extracted[id] = mark
}
if (extracted.kimi !== undefined) extracted.kimicode = extracted.kimi

export const BRAND_MARKS: Readonly<Record<string, string>> = Object.freeze(extracted)
