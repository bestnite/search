/**
 * The page is Chinese-only, so every user-facing string lives in this one table.
 * Dynamic labels use `t('key', ...args)`; maps such as `t('route.http')` or `t('tier')` are read by key.
 */
export const TEXT: Record<string, any> = {
  save: '保存', reload: '重新加载', dirty: '有未保存的更改', clean: '已保存',
  saved: '已保存并热重载', savedNoChange: '没有需要保存的更改', reloaded: '已从磁盘重新加载',
  loadError: '磁盘上的配置无法解析，页面暂时显示默认值；保存后即覆盖。',
  sectionFailed: '这个分区无法显示，其它分区不受影响。',
  sessionExpired: '会话已过期，请用 --print-url 重新打开链接。',
  themeLight: '切换到浅色主题', themeDark: '切换到深色主题',
  maxResults: '结果上限', concurrency: '并发', overallTimeout: '总超时 (ms)', backendTimeout: '超时 (ms)',
  language: '语言', region: '地区', recency: '时效', dedup: '去重', fusion: '融合',
  safeSearch: '安全搜索', includeDomains: '包含域名', excludeDomains: '排除域名',
  none: '不限制', any: '不限', day: '一天', week: '一周', month: '一月', year: '一年',
  url: '按 URL', urlTitle: '按 URL + 标题', rrf: 'RRF', ordered: '按顺序拼接',
  retry: '重试', cache: '缓存', breaker: '熔断', diagnostics: '诊断记录',
  browser: '共享浏览器', tools: '输出', compactDefault: '默认精简输出（只返回 URL / 标题 / 日期）',
  webSearchPlus: '启用 web_search_plus 兼容字段',
  enabled: '启用', defaultSearch: '并入默认搜索', defaultSearchHelp: '关闭后该后端仍可在 backends 中显式指定，但不会参与省略 backends 的默认搜索。', retryEnabled: '启用重试', statuses: '重试状态码', maxRetries: '最多重试次数',
  initialDelay: '初始延迟 (ms)', maxDelay: '最大延迟 (ms)', networkErrors: '网络错误也重试', timeouts: '超时也重试',
  cacheEnabled: '启用缓存', ttl: 'TTL (秒)', maxEntries: '条目上限',
  breakerEnabled: '启用熔断', threshold: '失败阈值', cooldown: '冷却 (ms)',
  diagEnabled: '记录诊断', diagEntries: '记录条数',
  browserEndpoint: '浏览器端点', statePath: '登录态文件', browserTimeout: '浏览器超时 (ms)', maxReads: '并发读取上限', maxPooledTabs: '保留搜索标签页数',
  browserToken: '浏览器令牌', browserTokenNote: '保护浏览器端点，不是站点账号凭证',
  backends: '后端', filter: '按名称或 id 过滤', onlyEnabled: '只看已启用',
  summary: (on: number, total: number, missing: number) => `已启用 ${on} / ${total}，缺凭证 ${missing}`,
  credential: '凭证', credentialSave: '保存凭证', credentialClear: '清除',
  credNone: '未配置', credFile: '已存于文件', credEnv: '由环境变量提供', credRequired: '无需凭证',
  credEnvWins: (ref: string) => `环境变量 ${ref} 优先，页面写入的值不会生效。`,
  credPlaceholder: '粘贴凭证值',
  test: '测试', testing: '测试中…', probe: '测试查询', result: '结果',
  browserTest: '浏览器连接测试', browserTestHelp: '测试当前填写的浏览器端点与已保存的令牌；不会打开页面，也不会读取登录态。',
  runBrowserTest: '测试浏览器连接', browserTestNeedsEndpoint: '请先填写浏览器端点。',
  browserTestResult: '测试结果', browserTestSuccess: '连接成功', browserTestFailed: '连接失败',
  browserCheck: {
    'browser.endpoint.missing': '没有配置浏览器端点。',
    'browser.endpoint.invalid': '端点不是有效的 WS(S) Playwright 地址。',
    'browser.timeout': '浏览器端点未在限定时间内响应。',
    'browser.protocolMismatch': '浏览器协议版本不匹配。',
    'browser.authRejected': '端点拒绝了已保存的令牌。',
    'browser.unreachable': '无法连接到浏览器端点。',
    'browser.connectFailed': '连接浏览器端点失败。',
    'browser.contextFailed': '已连接到浏览器，但无法创建浏览器上下文。',
    'browser.cancelled': '连接测试已取消。',
  },
  tier: { free: '免费', allowance: '赠送额度', paid: '付费', trial: '试用', account: '账号会话', 'self-hosted': '自建' },
  docs: '文档', pricing: '定价', expand: '展开', collapse: '收起',
  issues: '配置未通过校验', noChange: '—',
  foot: (host: string, port: string | number) => `监听 ${host}:${port} · 保存后正在运行的 MCP 进程会在约 150ms 内重读配置`,
  companionOn: '容器副本同步至',
  noAuth: '未鉴权',
  cleared: '凭证已清除', credSaved: '凭证已保存', missingCred: '缺凭证',
  credBrowserNote: '读取走共享浏览器：端点与令牌在「共享浏览器」一节填写。',
  credAnonymousNote: '当前模式不需要凭证；切换到 key / oauth / session 模式后这里会出现凭证输入框。',
  tabsLabel: '设置分区', tabBehavior: '行为', tabReliability: '可靠性', tabDiagnostics: '诊断',
  tabBackends: '搜索后端', tabBrowser: '浏览器', tabFetch: '页面抓取',
  helpBehavior: '这些值决定每次搜索的默认行为：返回多少、用什么语言和地区、结果怎么去重和融合。单个调用可以覆盖它们。',
  helpReliability: '超时、重试、缓存与熔断：一次搜索在失败或变慢时怎么处理。',
  helpDiagnostics: '记录每次调用的诊断信息，用来回答“为什么这次搜索变慢了”而不是“这次搜到了什么”。',
  helpBackends: '每个搜索服务端一张卡：启用、访问模式、端点、限流，以及它自己的凭证。',
  helpBrowser: '你自己托管的浏览器。小红书读取和页面抓取的浏览器路径都用它，令牌只保护这个端点。',
  helpFetch: '一次抓取按下面三条路径的顺序尝试，规则决定什么时候继续下一条；服务商与凭证沿用搜索侧的配置。',
  groupSearchDefaults: '检索默认值', groupQueryDefaults: '查询默认值', groupOutput: '输出',
  groupTimeout: '超时', groupRetry: '重试', groupCache: '缓存', groupBreaker: '熔断',
  groupRecord: '记录', groupConnection: '连接', groupSession: '会话', groupLimits: '并发',
  'route.http': 'HTTP 直取', 'route.browser': '浏览器', 'route.provider': '服务商',
  'routeHelp.http': '最快，但拿不到需要执行脚本才出现的页面',
  'routeHelp.browser': '真实浏览器渲染，慢一些，能看到脚本生成的内容',
  'routeHelp.provider': '交给搜索服务商抓取，按它的额度计费',
  'condition.status': '目标状态码', 'condition.api-status': '服务商接口状态码', 'condition.network': '网络错误',
  'condition.timeout': '超时', 'condition.error': '失败类型', 'condition.match': '内容匹配',
  'failure.network': '网络错误', 'failure.timeout': '超时', 'failure.http': 'HTTP 错误',
  'failure.provider': '服务商失败', 'failure.authentication': '凭证无效', 'failure.protocol': '协议错误',
  'failure.conversion': '转换失败', 'failure.unsupported-content': '无可用内容', 'failure.limit': '超出上限',
  webExtract: '允许使用 web_extract 工具', webExtractHelp: '关闭后该工具不会注册；抓取配置、凭证和本页仍然可用。',
  fetchReadyTitle: '抓取可用性', fetchReady: '保存的抓取链可以运行。', fetchReadyHelp: '只根据配置与已存凭证判断，不会发起请求。',
  problem: { fetchNoRoutes: '没有启用任何路由，所有页面抓取都会失败。', fetchDelegatedOff: '已启用浏览器或服务商路由，但没有打开委托抓取开关。', fetchBrowserNoEndpoint: '已启用浏览器路由，但没有设置共享浏览器端点。', fetchProviderMissing: '已启用服务商路由，但没有选择支持抓取的服务商。', fetchProviderMode: '{{provider}} 在 {{mode}} 模式下不支持抓取。', fetchProviderEndpoint: '{{provider}} 没有配置抓取端点。', fetchProviderCredential: '{{provider}} 的抓取模式需要已保存的凭证。' },
  routesTitle: '路由顺序', routesHelp: '每种路由各一条，按顺序串行执行；关闭的会跳过，命中回退规则时继续下一条。',
  route: { http: 'HTTP 直连', browser: '浏览器渲染', provider: '服务商' },
  routeHelp: { http: '直接请求，解码响应 HTML。', browser: '共享浏览器渲染后的 DOM。', provider: '单个服务商，原生 Markdown。' },
  moveUp: '上移', moveDown: '下移', timeout: '路由超时 (ms)',
  rulesTitle: '回退规则', rulesHelp: '规则间是「或」，同一规则内条件是「且」；字段缺失算不可用，不当作空字符串。',
  rulesCount: (count: number, max: number) => `${count} / ${max}`,
  addRule: '添加规则', addCondition: '添加条件', removeRule: '删除规则', removeCondition: '删除条件',
  addStatusPreset: '添加状态码预设', addChallengePreset: '添加验证页预设', restoreDefaultRules: '恢复默认规则',
  presetsHelp: '预设就是普通的可编辑规则；验证页预设只看标题与 HTML 标记的组合，不会仅凭“cloudflare”触发，也不会替你通过验证。',
  conditionType: '条件类型', conditionStatuses: '状态码，逗号分隔', conditionKinds: '错误类型', conditionField: '字段', conditionOperator: '运算符', conditionValue: '匹配值', conditionCase: '区分大小写',
  condition: { network: '网络错误', timeout: '路由超时', status: '目标状态码属于', 'api-status': '服务商 API 状态码属于', error: '运行错误属于', match: '内容匹配' },
  matchField: { title: '标题', html: 'HTML', text: '正文文本', markdown: 'Markdown' },
  matchOperator: { contains: '包含', equals: '等于', regex: '正则' },
  providerTitle: '抓取服务商', providerHelp: '选择服务商不会改变它是否参与搜索，也不会自行发起请求。', providerNone: '未选择',
  providerServes: (formats: string) => `可返回 ${formats}`, providerMarkdownOnly: '该服务商只返回 Markdown；请求 HTML 时会跳过并不发请求，由下一条启用的路由提供页面。',
  providerFields: '服务商不返回的字段（标题、目标状态码或 HTML）会让相关条件不可用，测试结果里会逐一列出。',
  fetchMode: '抓取接入模式', fetchEndpoint: '抓取端点', providerTimeout: '服务商调用超时 (ms)', providerCredentialRequired: '该模式需要凭证', providerCredentialOptional: '该模式不需要凭证',
  limitsTitle: '安全与上限',
  fetchOverallTimeout: '抓取总期限 (ms)', maxRedirects: '最大重定向次数', maxBodyBytes: '最大下载字节数', maxOutputChars: '输出最大字符数', maxRuleScanChars: '规则扫描字符数',
  allowPrivateNetworks: '允许私有网络目标', browserContext: '浏览器上下文', contextIsolated: '隔离', contextSession: '会话',
  challengeSolver: 'Cloudflare 挑战处理', solverAuto: '尝试一次', solverOff: '不尝试',
  settleMs: '等待稳定延迟 (ms)', selectorWait: '等待的选择器',
  fetchTest: '页面抓取测试', fetchTestHelp: '针对已保存配置的手动测试，会访问网络且服务商可能计费；不会自动执行。', runFetchTest: '执行抓取测试',
  fetchTestUrl: '页面 URL', fetchFormat: '输出格式',
  formatMarkdown: 'Markdown（阅读）', formatHtml: 'HTML（结构）', fetchTestResult: '测试结果', saveFirst: '请先保存再测试。',
  provCredOk: '已存储凭证', provCredMissing: '尚未存储凭证',
  failure: { network: '网络', timeout: '超时', http: 'HTTP', provider: '服务商', authentication: '认证', protocol: '协议', conversion: '转换', 'unsupported-content': '内容不支持', limit: '上限' },
  mode: '访问模式', endpoint: '端点', rateLimitPerMinute: '每分钟请求上限', dailyAttemptLimit: '每日尝试上限',
  noMatch: '没有匹配的后端', providerCurrent: '当前服务商', loading: '正在加载设置…', settingsTitle: '设置',
};

export type TextValue = string | ((...args: any[]) => string) | Record<string, any>;

export function t(key: string, ...args: any[]): any {
  let value: any = TEXT[key];
  if (value === undefined && key.includes('.')) {
    value = key.split('.').reduce((current: any, part) => (current === undefined || current === null ? undefined : current[part]), TEXT);
  }
  if (value === undefined) value = key;
  return typeof value === 'function' ? value(...args) : value;
}

/** Catalog metadata carries both languages; this page is Chinese, so it asks for that one. */
export function local(field: unknown): string {
  if (field && typeof field === 'object') {
    const record = field as { zh?: unknown; en?: unknown };
    return String(record.zh ?? record.en ?? '');
  }
  return String(field ?? '');
}

export function problemText(problem: { key: string; vars?: Record<string, unknown> }): string {
  const raw = t('problem')[problem.key] ?? problem.key;
  return String(raw).replace(/\{\{(\w+)\}\}/g, (_match: string, name: string) => String(problem.vars?.[name] ?? ''));
}
