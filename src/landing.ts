import { readFileSync } from 'node:fs'
import Mustache from 'mustache'
import { asRawView, type BuildResult } from './build.js'
import type { MarketEntry } from './types.js'

const CATEGORY_LABEL: Record<string, string> = {
  adapter: '适配器',
  service: '服务',
  platform: '逛平台',
  social: '聊天互动',
  prompt: '系统提示词',
  creative: '创作',
  desktop: '桌面',
  manage: '管理',
  tool: '工具',
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

const TIME_ZONE = 'Asia/Shanghai'

const PAGE_SIZE = 24

function clockParts(date: Date, timeZone?: string): Record<string, string> {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    ...(timeZone ? { timeZone } : {}),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'shortOffset',
  })
  const parts: Record<string, string> = {}
  for (const part of formatter.formatToParts(date)) parts[part.type] = part.value
  return parts
}

function formatTime(iso: string, timeZone: string = TIME_ZONE): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const p = clockParts(date, timeZone)
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second} (${p.timeZoneName ?? ''})`
}

const asset = (name: string) => readFileSync(new URL('./landing/' + name, import.meta.url), 'utf8')
const template = asset('index.html')
const style = asset('market.css') + '\n' + asset('personas.css')
const script = asset('market.js')

const CAPABILITY_LABEL: Record<string, string> = {
  network: '联网',
  filesystem: '读写本机文件',
  process: '启动其他程序',
  'dynamic-code': '动态执行代码',
  'plugin-config': '读写插件配置（含账号 Cookie）',
  'plugin-internals': '使用插件内部接口',
}

function publisher(item: { author?: string; owner?: string; source: string }) {
  const repo = /^https:\/\/(?:github\.com|raw\.githubusercontent\.com)\/([^/]+)\//i.exec(
    item.source,
  )
  for (const candidate of [item.author, item.owner, repo?.[1]]) {
    const login = candidate?.trim().replace(/^@/, '')
    if (login && /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(login)) {
      return { login, initial: login.charAt(0).toUpperCase() }
    }
  }
  return {}
}

function cardView(entry: MarketEntry) {
  const categories = new Set<string>()
  if (entry.kind === 'service' || entry.kind === 'adapter') categories.add(entry.kind)
  categories.add(entry.category)
  const categoryLabel = [...categories].map((key) => CATEGORY_LABEL[key] ?? key).join(' · ')
  const permissions = entry.capabilities.map((key) => CAPABILITY_LABEL[key] ?? key).join('、')
  const platforms = entry.platforms.map((name) => (name === '*' ? '全平台' : name))
  const search = [
    entry.displayName,
    entry.id,
    entry.name,
    entry.owner,
    entry.author,
    entry.description,
    categoryLabel,
    entry.category,
    entry.kind,
    entry.category === 'social' ? '社交' : '',
    permissions,
    ...entry.capabilities,
    ...entry.platforms,
    ...platforms,
    entry.verified ? '已审核 verified' : '',
  ].join(' ')
  return {
    ...entry,
    ...publisher(entry),
    platforms,
    search,
    categoryLabel,
    permissions,
    categoryKeys: [...categories],
    size: formatSize(entry.artifact.size),
  }
}

export function renderLanding({ index, failures, renamed }: BuildResult): string {
  const personas = (index.personas ?? []).map((card) => ({
    ...card,
    ...publisher(card),
    referenceImages: [...new Set(card.referenceImages?.map(asRawView))],
  }))
  const scripts = (index.scripts ?? []).map((item) => ({
    ...item,
    ...publisher(item),
    sizeLabel: formatSize(item.size),
  }))
  const cards = index.entries.map(cardView)
  return Mustache.render(
    template,
    {
      style,
      script,
      count: cards.length,
      personas,
      scripts,
      categories: [...new Set(cards.flatMap((card) => card.categoryKeys))].map((value) => ({
        value,
        label: CATEGORY_LABEL[value] ?? value,
      })),
      pageSize: PAGE_SIZE,
      generatedAt: index.generatedAt,
      localTime: formatTime(index.generatedAt),
      cards,
      failureCount: failures.length,
      failures: failures.map((row) => ({ ...row, id: row.id ?? '—' })),
      renameCount: renamed.length,
      renamed,
      clean: !failures.length && !renamed.length,
    },
    {
      publisher: `{{#login}}<button type="button" class="owner" data-owner="{{login}}"
      aria-label="筛选作者 {{login}}" title="查看 @{{login}} 的作品">
      <span aria-hidden="true">{{initial}}</span>
      <img src="https://avatars.githubusercontent.com/{{login}}?s=64" alt="" loading="lazy" referrerpolicy="no-referrer">
    </button>{{/login}}`,
    },
  )
}
