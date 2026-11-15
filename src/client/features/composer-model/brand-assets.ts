import baidu from './assets/combine/baidu.svg'
import bytedance from './assets/combine/bytedance.svg'
import celestoai from './assets/combine/celestoai.svg'
import claude from './assets/combine/claude.svg'
import cohere from './assets/combine/cohere.svg'
import deepseek from './assets/combine/deepseek.svg'
import gemini from './assets/combine/gemini.svg'
import gemma from './assets/combine/gemma.svg'
import grok from './assets/combine/grok.svg'
import inception from './assets/combine/inception.svg'
import kimi from './assets/combine/kimi.svg'
import kimicode from './assets/combine/kimicode.svg'
import longcat from './assets/combine/longcat.svg'
import meta from './assets/combine/meta.svg'
import microsoft from './assets/combine/microsoft.svg'
import minimax from './assets/combine/minimax.svg'
import mistral from './assets/combine/mistral.svg'
import nanobanana from './assets/combine/nanobanana.svg'
import nova from './assets/combine/nova.svg'
import openai from './assets/combine/openai.svg'
import perplexity from './assets/combine/perplexity.svg'
import qwen from './assets/combine/qwen.svg'
import reflection from './assets/combine/reflection.svg'
import scnet from './assets/combine/scnet.svg'
import sensenova from './assets/combine/sensenova.svg'
import stepfun from './assets/combine/stepfun.svg'
import tencent from './assets/combine/tencent.svg'
import xiaomimimo from './assets/combine/xiaomimimo.svg'
import zai from './assets/combine/zai.svg'
import zcode from './assets/combine/zcode.svg'

export interface BrandLockup {
  readonly svg: string
  readonly word: string
}

const RAW = {
  baidu,
  bytedance,
  celestoai,
  claude,
  cohere,
  deepseek,
  gemini,
  gemma,
  grok,
  inception,
  kimi,
  kimicode,
  longcat,
  meta,
  microsoft,
  minimax,
  mistral,
  nanobanana,
  nova,
  openai,
  perplexity,
  qwen,
  reflection,
  scnet,
  sensenova,
  stepfun,
  tencent,
  xiaomimimo,
  zai,
  zcode,
} as const

export const BRAND_LOCKUPS: Readonly<Record<string, BrandLockup>> = Object.freeze(
  Object.fromEntries(Object.entries(RAW).flatMap(([id, svg]) => {
    const word = /data-combine-word="([^"]+)"/.exec(svg)?.[1]
    return word === undefined ? [] : [[id, { svg, word }]]
  })),
)
