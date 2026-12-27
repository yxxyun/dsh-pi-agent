window.__ModuleLoader__.load({
  id: 'dsh-pi-agent',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useMemo, useRef, useState } = React

    const MESSAGES = {
      zh: {
        title: 'Pi 管理',
        subtitle: '管理 Pi 的模型、Provider 凭据、扩展包、技能、设置与 MCP 配置',
        refresh: '刷新',
        loading: '正在读取 Pi 配置…',
        connecting: '正在连接 Pi 管理服务…',
        connectFailed: 'Pi 管理服务未就绪：请确认 dsh-pi-agent 插件已重载。',
        loadFailed: '读取 Pi 配置失败',
        busy: '正在执行操作…',
        tabOverview: '概览',
        tabModels: '模型',
        tabPackages: '扩展与包',
        tabResources: '资源',
        tabSettings: '设置',
        tabMcp: 'MCP',
        version: 'Pi 版本',
        agentDir: 'Agent 目录',
        settingsPath: '设置文件',
        overlayEnabled: '插件 config.settings 覆盖了：{keys}（仅对 Pi 子进程生效）',
        overlayOff: '无插件 settings 覆盖',
        overlayLabel: '插件 settings 覆盖',
        defaultModel: '默认模型',
        notSet: '未设置（Pi 自动选择）',
        thinkingLevel: '思考级别',
        thinkingDefault: '跟随 Pi 默认',
        availableModels: '当前加载模型',
        totalModelCount: '模型总数',
        providersConfigured: 'Provider（已就绪/总数）',
        packagesCount: '已配置包',
        extensionsCount: '扩展',
        skillsCount: '技能',
        promptsCount: '提示词',
        themesCount: '主题',
        mcpServers: 'MCP 服务器（用户/项目）',
        warnings: '警告',
        noWarnings: '没有警告',
        gotoModels: '管理模型与凭据',
        gotoPackages: '管理扩展与包',
        gotoResources: '查看资源',
        providersTitle: 'Provider 与 API Key',
        providersHint: '显示所有已知 Provider 的认证状态；密钥只写入 auth.json，不会在界面回显。',
        searchProviders: '搜索 Provider',
        onlyConfigured: '仅显示已就绪',
        configured: '已就绪',
        unconfigured: '未配置',
        custom: '自定义',
        models: '模型',
        setKey: '设置 API Key',
        cancel: '取消',
        save: '保存',
        removeKey: '移除凭据',
        apiKeyPlaceholder: '粘贴 API Key（不会回显）',
        keyHint: '支持单字段 API Key 登录的 Provider；OAuth 或多字段登录请在终端运行 pi auth login <provider>。',
        confirmRemoveKey: '确认移除 {provider} 在 auth.json 中的凭据？',
        defaultTitle: '默认模型',
        defaultHint: '写入 Pi settings.json 的 defaultProvider / defaultModel / defaultThinkingLevel；新 Pi 会话生效。',
        selectProvider: '选择 Provider',
        selectModel: '选择模型',
        saveDefault: '保存默认模型',
        modelsListTitle: '模型列表',
        modelSearch: '搜索模型或 Provider',
        allProviders: '全部 Provider',
        includeAll: '包含所有 Provider 的模型（较慢）',
        provider: 'Provider',
        model: '模型',
        context: '上下文',
        output: '最大输出',
        reasoning: '推理',
        vision: '图片',
        status: '状态',
        actions: '操作',
        available: '可用',
        unavailable: '未配置',
        setAsDefault: '设为默认',
        noModels: '没有匹配的模型',
        showingLimit: '仅显示前 {count} 条，请用筛选缩小范围。',
        customModelsTitle: '自定义模型配置（models.json）',
        customModelsHint: '高级编辑器。密钥和请求头的值以 *** 显示；保存时原样保留 *** 对应的已有值，新增或改写请填实际值。',
        reload: '重新载入',
        saveModels: '保存 models.json',
        packagesTitle: '已配置的 Pi 包',
        packagesHint: '包可以提供扩展、技能、提示词或主题；修改后在新 Pi 会话或重载 Pi 时加载。',
        installTitle: '安装 Pi 包',
        sourcePlaceholder: 'npm:@scope/pkg 或 git:github.com/user/repo 或本地路径',
        projectScope: '安装到当前项目（.pi/settings.json）',
        install: '安装',
        updateAll: '全部更新',
        update: '更新',
        remove: '移除',
        confirmRemovePackage: '确认移除包 {source}？',
        noPackages: '没有配置的 Pi 包',
        scopeUser: '用户',
        scopeProject: '项目',
        filtered: '有过滤',
        installedAt: '安装路径',
        resourcesTitle: '扩展、技能、提示词与主题',
        resourcesHint: '来自当前 Pi agent 目录与已安装包。启用/停用单个资源请使用 pi config。',
        kindAll: '全部',
        kindExtensions: '扩展',
        kindSkills: '技能',
        kindPrompts: '提示词',
        kindThemes: '主题',
        searchResources: '搜索资源',
        source: '来源',
        enabled: '已启用',
        disabled: '已停用',
        view: '查看',
        noResources: '没有匹配的资源',
        close: '关闭',
        truncated: '（内容已截断）',
        settingsTitle: 'Pi 设置（settings.json）',
        settingsHint: '常用项写入用户级 settings.json；新 Pi 会话或重载 Pi 后生效。',
        enabledModelsLabel: '启用模型 patterns（逗号分隔，留空表示全部）',
        defaultToolsLabel: '默认工具（逗号分隔，支持 +name / -name，留空表示 Pi 默认）',
        steeringModeLabel: 'Steering 模式',
        followUpModeLabel: 'Follow-up 模式',
        compactionLabel: '自动压缩上下文',
        retryLabel: '自动重试',
        hideThinkingLabel: '隐藏思考块',
        themeLabel: '主题',
        shellPathLabel: 'Shell 路径',
        projectTrustLabel: '默认项目信任',
        cacheWarmingLabel: '缓存预热',
        saveSettings: '保存常用设置',
        advancedTitle: '高级：直接编辑 settings.json',
        advancedHint: '整文件替换；保存前会保留 settings.json.bak。',
        saveRawSettings: '保存 settings.json',
        oneAtATime: 'one-at-a-time',
        allMode: 'all',
        trustAsk: 'ask',
        trustAlways: 'always',
        trustNever: 'never',
        mcpTitle: 'MCP 服务器',
        mcpHint: 'Pi 从用户 mcp.json 与项目 .pi/mcp.json 读取 MCP 服务器；密钥字段以 *** 显示并在保存时保留。',
        mcpUser: '用户级 mcp.json',
        mcpProject: '项目级 .pi/mcp.json',
        mcpCheck: '检查连接（pi mcp list）',
        mcpResult: '检查结果',
        noOutput: '（无输出）',
        mcpSecretsNote: '*** 表示保持原值；新增字段请填实际值。项目配置仅在信任项目后加载。',
        actionFailed: '操作失败',
        actionOk: '操作完成',
        confirm: '确认',
      },
      en: {
        title: 'Pi management',
        subtitle: 'Manage Pi models, provider credentials, packages, skills, settings and MCP',
        refresh: 'Refresh',
        loading: 'Reading Pi configuration…',
        connecting: 'Connecting to Pi management service…',
        connectFailed: 'Pi management service is not ready. Confirm dsh-pi-agent is reloaded.',
        loadFailed: 'Failed to read Pi configuration',
        busy: 'Working…',
        tabOverview: 'Overview',
        tabModels: 'Models',
        tabPackages: 'Packages',
        tabResources: 'Resources',
        tabSettings: 'Settings',
        tabMcp: 'MCP',
        version: 'Pi version',
        agentDir: 'Agent directory',
        settingsPath: 'Settings file',
        overlayEnabled: 'Plugin config.settings overrides: {keys} (managed Pi children only)',
        overlayOff: 'No plugin settings overrides',
        overlayLabel: 'Plugin settings overrides',
        defaultModel: 'Default model',
        notSet: 'Not set (Pi auto-selects)',
        thinkingLevel: 'Thinking level',
        thinkingDefault: 'Pi default',
        availableModels: 'Loaded models',
        totalModelCount: 'Total models',
        providersConfigured: 'Providers (ready / total)',
        packagesCount: 'Configured packages',
        extensionsCount: 'Extensions',
        skillsCount: 'Skills',
        promptsCount: 'Prompt templates',
        themesCount: 'Themes',
        mcpServers: 'MCP servers (user / project)',
        warnings: 'Warnings',
        noWarnings: 'No warnings',
        gotoModels: 'Manage models and credentials',
        gotoPackages: 'Manage packages',
        gotoResources: 'View resources',
        providersTitle: 'Providers and API keys',
        providersHint: 'All known providers and their auth status. Keys are written to auth.json and never echoed here.',
        searchProviders: 'Search providers',
        onlyConfigured: 'Only ready providers',
        configured: 'Ready',
        unconfigured: 'Not configured',
        custom: 'Custom',
        models: 'models',
        setKey: 'Set API key',
        cancel: 'Cancel',
        save: 'Save',
        removeKey: 'Remove credential',
        apiKeyPlaceholder: 'Paste API key (never echoed)',
        keyHint: 'Works for single-field API-key providers. For OAuth or multi-field login run pi auth login <provider> in a terminal.',
        confirmRemoveKey: 'Remove the stored credential for {provider} from auth.json?',
        defaultTitle: 'Default model',
        defaultHint: 'Writes defaultProvider / defaultModel / defaultThinkingLevel to Pi settings.json; applies to new Pi sessions.',
        selectProvider: 'Select provider',
        selectModel: 'Select model',
        saveDefault: 'Save default model',
        modelsListTitle: 'Models',
        modelSearch: 'Search model or provider',
        allProviders: 'All providers',
        includeAll: 'Include models from all providers (slower)',
        provider: 'Provider',
        model: 'Model',
        context: 'Context',
        output: 'Max output',
        reasoning: 'Reasoning',
        vision: 'Images',
        status: 'Status',
        actions: 'Actions',
        available: 'Available',
        unavailable: 'Not configured',
        setAsDefault: 'Set default',
        noModels: 'No matching models',
        showingLimit: 'Showing the first {count}; narrow the filter to see more.',
        customModelsTitle: 'Custom models (models.json)',
        customModelsHint: 'Advanced editor. Secret values are shown as ***; saving preserves existing secrets behind ***. Enter real values for new or changed secrets.',
        reload: 'Reload',
        saveModels: 'Save models.json',
        packagesTitle: 'Configured Pi packages',
        packagesHint: 'Packages provide extensions, skills, prompts or themes; reload Pi or open a new Pi session after changes.',
        installTitle: 'Install a Pi package',
        sourcePlaceholder: 'npm:@scope/pkg, git:github.com/user/repo, or a local path',
        projectScope: 'Install into the current project (.pi/settings.json)',
        install: 'Install',
        updateAll: 'Update all',
        update: 'Update',
        remove: 'Remove',
        confirmRemovePackage: 'Remove package {source}?',
        noPackages: 'No Pi packages configured',
        scopeUser: 'User',
        scopeProject: 'Project',
        filtered: 'Filtered',
        installedAt: 'Installed path',
        resourcesTitle: 'Extensions, skills, prompts and themes',
        resourcesHint: 'From the Pi agent directory and installed packages. Use pi config to enable or disable individual resources.',
        kindAll: 'All',
        kindExtensions: 'Extensions',
        kindSkills: 'Skills',
        kindPrompts: 'Prompts',
        kindThemes: 'Themes',
        searchResources: 'Search resources',
        source: 'Source',
        enabled: 'Enabled',
        disabled: 'Disabled',
        view: 'View',
        noResources: 'No matching resources',
        close: 'Close',
        truncated: '(content truncated)',
        settingsTitle: 'Pi settings (settings.json)',
        settingsHint: 'Common keys are written to the user settings.json; applies to new Pi sessions or after reloading Pi.',
        enabledModelsLabel: 'Enabled model patterns (comma separated; empty means all)',
        defaultToolsLabel: 'Default tools (comma separated; +name / -name allowed; empty uses Pi defaults)',
        steeringModeLabel: 'Steering mode',
        followUpModeLabel: 'Follow-up mode',
        compactionLabel: 'Auto-compaction',
        retryLabel: 'Auto-retry',
        hideThinkingLabel: 'Hide thinking blocks',
        themeLabel: 'Theme',
        shellPathLabel: 'Shell path',
        projectTrustLabel: 'Default project trust',
        cacheWarmingLabel: 'Prompt cache warming',
        saveSettings: 'Save common settings',
        advancedTitle: 'Advanced: edit settings.json directly',
        advancedHint: 'Whole-file replacement; settings.json.bak is kept before saving.',
        saveRawSettings: 'Save settings.json',
        oneAtATime: 'one-at-a-time',
        allMode: 'all',
        trustAsk: 'ask',
        trustAlways: 'always',
        trustNever: 'never',
        mcpTitle: 'MCP servers',
        mcpHint: 'Pi reads MCP servers from the user mcp.json and project .pi/mcp.json. Secret fields are shown as *** and preserved on save.',
        mcpUser: 'User mcp.json',
        mcpProject: 'Project .pi/mcp.json',
        mcpCheck: 'Check connections (pi mcp list)',
        mcpResult: 'Check result',
        noOutput: '(no output)',
        mcpSecretsNote: '*** keeps the previous value; enter real values for new fields. Project configuration loads only after the project is trusted.',
        actionFailed: 'Action failed',
        actionOk: 'Done',
        confirm: 'Confirm',
      },
    }

    function interpolate(text, params) {
      if (!params) return text
      return String(text).replace(/\{(\w+)\}/g, (_, key) => (key in params ? String(params[key]) : `{${key}}`))
    }

    const jsonParse = value => value
    const jsonCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-pi-agent#Json',
      schema: { parse: jsonParse },
      create: () => ({ parse: jsonParse }),
    }
    const PI_PACKAGE = 'dsh-pi-agent'
    const PI_NAMESPACE = 'piManager'
    const PI_CONTRIBUTION = {
      package: PI_PACKAGE,
      descriptors: [
        {
          id: `${PI_PACKAGE}#${PI_NAMESPACE}/read`,
          service: PI_NAMESPACE,
          namespace: PI_NAMESPACE,
          method: 'read',
          invocation: { kind: 'direct' },
          parameters: [],
          result: jsonCodec,
        },
        {
          id: `${PI_PACKAGE}#${PI_NAMESPACE}/readAll`,
          service: PI_NAMESPACE,
          namespace: PI_NAMESPACE,
          method: 'readAll',
          invocation: { kind: 'direct' },
          parameters: [],
          result: jsonCodec,
        },
        {
          id: `${PI_PACKAGE}#${PI_NAMESPACE}/execute`,
          service: PI_NAMESPACE,
          namespace: PI_NAMESPACE,
          method: 'execute',
          invocation: { kind: 'direct' },
          parameters: [{ name: 'input', wire: 'input', source: 'json', codec: jsonCodec }],
          result: jsonCodec,
        },
      ],
    }

    let remoteApi = null
    let mountError = ''
    const readyListeners = new Set()
    function notifyReady() {
      for (const listener of Array.from(readyListeners)) listener()
    }

    let translate = null
    function tr(key, params) {
      let text = key
      if (translate) {
        try {
          const translated = translate(key, params)
          if (translated && translated !== key) text = translated
          else if (translated === key) {
            const fallback = MESSAGES.zh[key] || key
            text = interpolate(fallback, params)
          } else {
            text = translated
          }
          return text
        } catch { /* fall through to the Chinese dictionary */ }
      }
      return interpolate(MESSAGES.zh[key] || key, params)
    }

    const CSS = `
.pi-mgr { height: 100%; overflow: auto; box-sizing: border-box; padding: 24px 24px 64px; color: var(--dsw-alias-label-primary); background: transparent; font-size: 13px; line-height: 1.55; }
.pi-mgr-inner { width: 100%; max-width: 1040px; margin: 0 auto; }
.pi-mgr-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
.pi-mgr-title { margin: 0; font-size: 22px; font-weight: 600; letter-spacing: -0.01em; }
.pi-mgr-sub { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; }
.pi-tabs { display: flex; gap: 4px; flex-wrap: wrap; border-bottom: 1px solid var(--dsw-alias-border-l1); margin: 12px 0 16px; }
.pi-tab { appearance: none; background: transparent; border: 0; border-bottom: 2px solid transparent; color: var(--dsw-alias-label-secondary); padding: 8px 12px; cursor: pointer; font: inherit; border-radius: 6px 6px 0 0; }
.pi-tab:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); }
.pi-tab[aria-selected="true"] { color: var(--dsw-alias-label-primary); border-bottom-color: var(--dsw-alias-brand-primary); font-weight: 600; }
.pi-tab:focus-visible, .pi-btn:focus-visible, .pi-input:focus-visible, .pi-select:focus-visible, .pi-link:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.pi-card { border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); padding: 14px 16px; margin-bottom: 14px; min-width: 0; }
.pi-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
.pi-card-title { margin: 0; font-size: 14px; font-weight: 600; }
.pi-hint { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; }
.pi-card-actions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
.pi-btn { appearance: none; border: 1px solid var(--dsw-alias-border-l2); border-radius: 7px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); padding: 5px 11px; font: inherit; font-size: 12px; cursor: pointer; white-space: nowrap; }
.pi-btn:hover:not(:disabled) { border-color: var(--dsw-alias-brand-primary); }
.pi-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.pi-btn-primary { background: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); }
.pi-btn-danger { color: var(--dsw-alias-state-error-primary); }
.pi-btn-sm { padding: 3px 8px; font-size: 11.5px; }
.pi-input, .pi-select, .pi-textarea { box-sizing: border-box; width: 100%; min-width: 0; border: 1px solid var(--dsw-alias-border-l2); border-radius: 7px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); padding: 6px 8px; font: inherit; font-size: 12.5px; }
.pi-textarea { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; line-height: 1.5; resize: vertical; }
.pi-input:focus, .pi-select:focus, .pi-textarea:focus { border-color: var(--dsw-alias-brand-primary); outline: none; }
.pi-badge { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; padding: 1px 7px; font-size: 11px; color: var(--dsw-alias-label-secondary); white-space: nowrap; background: var(--dsw-alias-bg-layer-2); }
.pi-badge-ok { color: var(--dsw-alias-state-success-primary); border-color: var(--dsw-alias-state-success-primary); }
.pi-badge-warn { color: var(--dsw-alias-state-warn-primary); border-color: var(--dsw-alias-state-warn-primary); }
.pi-badge-err { color: var(--dsw-alias-state-error-primary); border-color: var(--dsw-alias-state-error-primary); }
.pi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; }
.pi-stat { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 10px 12px; background: var(--dsw-alias-bg-layer-2); min-width: 0; }
.pi-stat-label { color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.pi-stat-value { font-size: 18px; font-weight: 600; margin-top: 2px; }
.pi-dl { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 6px 12px; margin: 0; }
.pi-dl dt { color: var(--dsw-alias-label-secondary); font-size: 12px; }
.pi-dl dd { margin: 0; min-width: 0; overflow-wrap: anywhere; font-size: 12.5px; }
.pi-row { border-top: 1px solid var(--dsw-alias-border-l1); padding: 9px 0; }
.pi-row:first-child { border-top: 0; }
.pi-row-main { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.pi-row-title { font-weight: 600; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.pi-row-sub { color: var(--dsw-alias-label-secondary); font-size: 12px; margin-top: 2px; overflow-wrap: anywhere; }
.pi-row-actions { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
.pi-key-form { display: flex; gap: 8px; align-items: center; margin-top: 8px; flex-wrap: wrap; }
.pi-key-form .pi-input { flex: 1 1 260px; }
.pi-toolbar { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 10px; }
.pi-toolbar .pi-input { flex: 1 1 180px; width: auto; }
.pi-toolbar .pi-select { flex: 0 1 220px; width: auto; }
.pi-check { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.pi-check input { accent-color: var(--dsw-alias-brand-primary); }
.pi-table-wrap { overflow-x: auto; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; }
.pi-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.pi-table th { text-align: left; font-weight: 500; color: var(--dsw-alias-label-secondary); padding: 7px 8px; border-bottom: 1px solid var(--dsw-alias-border-l1); white-space: nowrap; background: var(--dsw-alias-bg-layer-2); }
.pi-table td { padding: 7px 8px; border-bottom: 1px solid var(--dsw-alias-border-l1); vertical-align: middle; }
.pi-table tr:last-child td { border-bottom: 0; }
.pi-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; overflow-wrap: anywhere; }
.pi-muted { color: var(--dsw-alias-label-secondary); }
.pi-strong { font-weight: 600; }
.pi-code { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; white-space: pre-wrap; word-break: break-word; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 10px 12px; max-height: 360px; overflow: auto; }
.pi-banner { border-radius: 8px; padding: 9px 12px; margin-bottom: 10px; font-size: 12.5px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); overflow-wrap: anywhere; }
.pi-banner-err { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.pi-banner-ok { border-color: var(--dsw-alias-state-success-primary); color: var(--dsw-alias-state-success-primary); }
.pi-progress { margin-bottom: 10px; }
.pi-progress-label { font-size: 12px; color: var(--dsw-alias-label-secondary); margin-bottom: 4px; }
.pi-progress-track { height: 3px; border-radius: 3px; overflow: hidden; background: var(--dsw-alias-border-l1); }
.pi-progress-bar { height: 100%; width: 35%; background: var(--dsw-alias-brand-primary); border-radius: 3px; animation: pi-mgr-slide 1.1s ease-in-out infinite; }
@keyframes pi-mgr-slide { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }
.pi-form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px 16px; }
.pi-field { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.pi-field > label { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.pi-field-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.pi-divider { border: 0; border-top: 1px solid var(--dsw-alias-border-l1); margin: 14px 0; }
.pi-warn-list { margin: 0; padding-left: 18px; color: var(--dsw-alias-state-warn-primary); font-size: 12.5px; }
.pi-warn-list li { margin: 2px 0; overflow-wrap: anywhere; }
.pi-resource { border-top: 1px solid var(--dsw-alias-border-l1); padding: 10px 0; }
.pi-resource:first-child { border-top: 0; }
.pi-resource-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.pi-resource-title { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-weight: 600; }
.pi-resource-desc { margin: 3px 0; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.pi-modal-backdrop { position: fixed; inset: 0; z-index: 1000; background: rgba(0, 0, 0, 0.45); display: flex; align-items: center; justify-content: center; padding: 24px; box-sizing: border-box; }
.pi-modal { width: min(900px, 100%); max-height: min(80vh, 760px); display: flex; flex-direction: column; background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px; padding: 14px 16px; box-shadow: 0 12px 40px rgba(0, 0, 0, 0.35); }
.pi-modal-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
.pi-modal-body { overflow: auto; min-height: 0; flex: 1; }
.pi-connecting { padding: 40px 0; text-align: center; color: var(--dsw-alias-label-secondary); }
.pi-empty { padding: 10px 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; }
.pi-nowrap { white-space: nowrap; }
@media (max-width: 640px) { .pi-mgr { padding: 16px 12px 48px; } .pi-dl { grid-template-columns: 1fr; gap: 2px; } .pi-dl dd { margin-bottom: 8px; } .pi-row-main { flex-direction: column; } .pi-row-actions { justify-content: flex-start; } }
`

    function Button(props) {
      const className = 'pi-btn' + (props.variant ? ` pi-btn-${props.variant}` : '') + (props.small ? ' pi-btn-sm' : '')
      return h('button', {
        type: 'button',
        className,
        disabled: props.disabled === true,
        title: props.title,
        onClick: props.onClick,
      }, props.children)
    }

    function Badge(props) {
      return h('span', { className: 'pi-badge' + (props.tone ? ` pi-badge-${props.tone}` : '') }, props.children)
    }

    function Card(props) {
      return h('section', { className: 'pi-card' },
        (props.title || props.actions) ? h('div', { className: 'pi-card-head' },
          h('div', null,
            props.title ? h('h3', { className: 'pi-card-title' }, props.title) : null,
            props.hint ? h('p', { className: 'pi-hint' }, props.hint) : null,
          ),
          props.actions ? h('div', { className: 'pi-card-actions' }, props.actions) : null,
        ) : null,
        props.children,
      )
    }

    function fmtTokens(value) {
      if (typeof value !== 'number') return '—'
      if (value >= 1000000) {
        const m = value / 1000000
        return `${Number.isInteger(m) ? m : m.toFixed(1)}M`
      }
      if (value >= 1000) {
        const k = value / 1000
        return `${Number.isInteger(k) ? k : k.toFixed(1)}K`
      }
      return String(value)
    }

    function countMcpServers(text) {
      try {
        const parsed = JSON.parse(text || '{}')
        const servers = parsed && parsed.mcpServers
        return servers && typeof servers === 'object' ? Object.keys(servers).length : 0
      } catch { return 0 }
    }

    function kindLabel(kind) {
      if (kind === 'extensions') return tr('kindExtensions')
      if (kind === 'skills') return tr('kindSkills')
      if (kind === 'prompts') return tr('kindPrompts')
      return tr('kindThemes')
    }

    function OverviewTab(props) {
      const snap = props.snap
      const configuredProviders = snap.providers.filter(p => p.configured).length
      const counts = {
        extensions: snap.resources.filter(r => r.kind === 'extensions').length,
        skills: snap.resources.filter(r => r.kind === 'skills').length,
        prompts: snap.resources.filter(r => r.kind === 'prompts').length,
        themes: snap.resources.filter(r => r.kind === 'themes').length,
      }
      const mcpCount = `${countMcpServers(snap.mcp.user.text)} / ${countMcpServers(snap.mcp.project.text)}`
      const defaultModel = snap.preferences.defaultProvider && snap.preferences.defaultModel
        ? `${snap.preferences.defaultProvider} / ${snap.preferences.defaultModel}`
        : tr('notSet')
      return h('div', null,
        h(Card, { title: tr('defaultModel') },
          h('dl', { className: 'pi-dl' },
            h('dt', null, tr('defaultModel')),
            h('dd', null, h('span', { className: 'pi-strong' }, defaultModel)),
            h('dt', null, tr('thinkingLevel')),
            h('dd', null, snap.preferences.defaultThinkingLevel || tr('thinkingDefault')),
            h('dt', null, 'Pi'),
            h('dd', null, `v${snap.version}`),
            h('dt', null, tr('agentDir')),
            h('dd', null, h('code', { className: 'pi-mono' }, snap.agentDir)),
            h('dt', null, tr('settingsPath')),
            h('dd', null, h('code', { className: 'pi-mono' }, snap.settingsPath)),
            h('dt', null, tr('overlayLabel')),
            h('dd', null, snap.overlay.enabled
              ? tr('overlayEnabled', { keys: snap.overlay.overriddenKeys.join(', ') })
              : tr('overlayOff')),
          ),
          h('div', { className: 'pi-toolbar', style: { marginTop: 12, marginBottom: 0 } },
            Button({ children: tr('gotoModels'), onClick: () => props.setTab('models') }),
            Button({ children: tr('gotoPackages'), onClick: () => props.setTab('packages') }),
            Button({ children: tr('gotoResources'), onClick: () => props.setTab('resources') }),
          ),
        ),
        h(Card, { title: tr('tabOverview') },
          h('div', { className: 'pi-grid' },
            h('div', { className: 'pi-stat' }, h('div', { className: 'pi-stat-label' }, tr('providersConfigured')), h('div', { className: 'pi-stat-value' }, `${configuredProviders} / ${snap.providers.length}`)),
            h('div', { className: 'pi-stat' }, h('div', { className: 'pi-stat-label' }, tr('availableModels')), h('div', { className: 'pi-stat-value' }, snap.models.length)),
            h('div', { className: 'pi-stat' }, h('div', { className: 'pi-stat-label' }, tr('totalModelCount')), h('div', { className: 'pi-stat-value' }, snap.totalModelCount)),
            h('div', { className: 'pi-stat' }, h('div', { className: 'pi-stat-label' }, tr('packagesCount')), h('div', { className: 'pi-stat-value' }, snap.packages.length)),
            h('div', { className: 'pi-stat' }, h('div', { className: 'pi-stat-label' }, tr('extensionsCount')), h('div', { className: 'pi-stat-value' }, counts.extensions)),
            h('div', { className: 'pi-stat' }, h('div', { className: 'pi-stat-label' }, tr('skillsCount')), h('div', { className: 'pi-stat-value' }, counts.skills)),
            h('div', { className: 'pi-stat' }, h('div', { className: 'pi-stat-label' }, tr('promptsCount')), h('div', { className: 'pi-stat-value' }, counts.prompts)),
            h('div', { className: 'pi-stat' }, h('div', { className: 'pi-stat-label' }, tr('themesCount')), h('div', { className: 'pi-stat-value' }, counts.themes)),
            h('div', { className: 'pi-stat' }, h('div', { className: 'pi-stat-label' }, tr('mcpServers')), h('div', { className: 'pi-stat-value' }, mcpCount)),
          ),
        ),
        h(Card, { title: tr('warnings') },
          snap.warnings.length === 0
            ? h('div', { className: 'pi-empty' }, tr('noWarnings'))
            : h('ul', { className: 'pi-warn-list' }, snap.warnings.map((warning, index) => h('li', { key: index }, warning))),
        ),
      )
    }

    function ModelsTab(props) {
      const { snap, busy, run, tr, includeAll, setIncludeAll } = props
      const [filter, setFilter] = useState('')
      const [onlyConfigured, setOnlyConfigured] = useState(false)
      const [keyProvider, setKeyProvider] = useState('')
      const [keyValue, setKeyValue] = useState('')
      const [defaultProvider, setDefaultProvider] = useState(snap.preferences.defaultProvider || '')
      const [defaultModel, setDefaultModel] = useState(snap.preferences.defaultModel || '')
      const [thinking, setThinking] = useState(snap.preferences.defaultThinkingLevel || '')
      const [modelQuery, setModelQuery] = useState('')
      const [modelProviderFilter, setModelProviderFilter] = useState('all')
      const [customText, setCustomText] = useState(snap.modelsJson.text)

      useEffect(() => {
        setDefaultProvider(snap.preferences.defaultProvider || '')
        setDefaultModel(snap.preferences.defaultModel || '')
        setThinking(snap.preferences.defaultThinkingLevel || '')
      }, [snap.preferences.defaultProvider, snap.preferences.defaultModel, snap.preferences.defaultThinkingLevel])
      useEffect(() => { setCustomText(snap.modelsJson.text) }, [snap.modelsJson.text])

      const modelProviderIds = useMemo(() => {
        const ids = []
        const seen = new Set()
        for (const model of snap.models) {
          if (!seen.has(model.provider)) { seen.add(model.provider); ids.push(model.provider) }
        }
        return ids.sort()
      }, [snap.models])

      const providerChoices = useMemo(() => {
        const ids = new Set(modelProviderIds)
        if (defaultProvider) ids.add(defaultProvider)
        return Array.from(ids).sort()
      }, [modelProviderIds, defaultProvider])

      const defaultOptions = useMemo(() => {
        const own = snap.models.filter(model => model.provider === defaultProvider)
        return own.length > 0 ? own : snap.models.filter(model => model.available)
      }, [snap.models, defaultProvider])

      const providerRows = useMemo(() => {
        const q = filter.trim().toLowerCase()
        return [...snap.providers]
          .filter(p => !onlyConfigured || p.configured)
          .filter(p => q === '' || `${p.id} ${p.name}`.toLowerCase().includes(q))
          .sort((a, b) => Number(b.configured) - Number(a.configured) || a.id.localeCompare(b.id))
      }, [snap.providers, filter, onlyConfigured])

      const filteredModels = useMemo(() => {
        const q = modelQuery.trim().toLowerCase()
        return snap.models.filter(model => {
          if (modelProviderFilter !== 'all' && model.provider !== modelProviderFilter) return false
          if (q === '') return true
          return `${model.provider} ${model.id} ${model.name}`.toLowerCase().includes(q)
        })
      }, [snap.models, modelQuery, modelProviderFilter])
      const visibleModels = filteredModels.slice(0, 300)

      async function saveDefault() {
        if (!defaultProvider || !defaultModel) return
        const command = { action: 'setDefaultModel', provider: defaultProvider, modelId: defaultModel }
        if (thinking) command.thinkingLevel = thinking
        await run(command)
      }

      async function saveKey(providerId) {
        if (!keyValue.trim()) return
        const result = await run({ action: 'setApiKey', provider: providerId, apiKey: keyValue.trim() })
        if (result && result.ok) { setKeyValue(''); setKeyProvider('') }
      }

      return h('div', null,
        h(Card, { title: tr('defaultTitle'), hint: tr('defaultHint') },
          h('div', { className: 'pi-form-grid' },
            h('div', { className: 'pi-field' },
              h('label', null, tr('provider')),
              h('select', {
                className: 'pi-select', value: defaultProvider, disabled: busy === 'setDefaultModel',
                onChange: event => { setDefaultProvider(event.target.value); setDefaultModel('') },
              },
                h('option', { value: '' }, tr('selectProvider')),
                providerChoices.map(id => h('option', { key: id, value: id }, id)),
              ),
            ),
            h('div', { className: 'pi-field' },
              h('label', null, tr('model')),
              h('select', {
                className: 'pi-select', value: defaultModel, disabled: !defaultProvider || busy === 'setDefaultModel',
                onChange: event => setDefaultModel(event.target.value),
              },
                h('option', { value: '' }, tr('selectModel')),
                defaultOptions.map(model => h('option', { key: `${model.provider}::${model.id}`, value: model.id }, `${model.name === model.id ? model.id : `${model.name} (${model.id})`}`)),
              ),
            ),
            h('div', { className: 'pi-field' },
              h('label', null, tr('thinkingLevel')),
              h('select', {
                className: 'pi-select', value: thinking, disabled: busy === 'setDefaultModel',
                onChange: event => setThinking(event.target.value),
              },
                h('option', { value: '' }, tr('thinkingDefault')),
                ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'].map(level => h('option', { key: level, value: level }, level)),
              ),
            ),
          ),
          h('div', { className: 'pi-toolbar', style: { marginTop: 12, marginBottom: 0 } },
            Button({ variant: 'primary', disabled: busy === 'setDefaultModel' || !defaultProvider || !defaultModel, onClick: saveDefault, children: tr('saveDefault') }),
          ),
        ),
        h(Card, { title: tr('providersTitle'), hint: tr('providersHint') },
          h('div', { className: 'pi-toolbar' },
            h('input', { className: 'pi-input', type: 'search', placeholder: tr('searchProviders'), value: filter, onChange: event => setFilter(event.target.value) }),
            h('label', { className: 'pi-check' },
              h('input', { type: 'checkbox', checked: onlyConfigured, onChange: event => setOnlyConfigured(event.target.checked) }),
              tr('onlyConfigured'),
            ),
          ),
          h('p', { className: 'pi-hint', style: { marginBottom: 8 } }, tr('keyHint')),
          providerRows.length === 0 ? h('div', { className: 'pi-empty' }, tr('noModels')) : null,
          providerRows.map(provider => h('div', { key: provider.id, className: 'pi-row' },
            h('div', { className: 'pi-row-main' },
              h('div', { style: { minWidth: 0 } },
                h('div', { className: 'pi-row-title' },
                  provider.name,
                  Badge({ tone: provider.configured ? 'ok' : undefined, children: provider.configured ? tr('configured') : tr('unconfigured') }),
                  provider.custom ? Badge({ tone: 'warn', children: tr('custom') }) : null,
                ),
                h('div', { className: 'pi-row-sub' }, h('code', { className: 'pi-mono' }, provider.id), ' · ', provider.modelCount, ' ', tr('models')),
              ),
              h('div', { className: 'pi-row-actions' },
                provider.configured ? Button({
                  small: true,
                  variant: 'danger',
                  disabled: busy === 'removeApiKey',
                  onClick: () => {
                    if (globalThis.confirm(tr('confirmRemoveKey', { provider: provider.id }))) void run({ action: 'removeApiKey', provider: provider.id })
                  },
                  children: tr('removeKey'),
                }) : null,
                Button({
                  small: true,
                  disabled: busy === 'setApiKey',
                  onClick: () => { setKeyProvider(keyProvider === provider.id ? '' : provider.id); setKeyValue('') },
                  children: tr('setKey'),
                }),
              ),
            ),
            keyProvider === provider.id ? h('div', { className: 'pi-key-form' },
              h('input', {
                className: 'pi-input', type: 'password', autoComplete: 'off', placeholder: tr('apiKeyPlaceholder'),
                value: keyValue, onChange: event => setKeyValue(event.target.value),
              }),
              Button({ variant: 'primary', small: true, disabled: busy === 'setApiKey' || !keyValue.trim(), onClick: () => void saveKey(provider.id), children: tr('save') }),
              Button({ small: true, onClick: () => { setKeyProvider(''); setKeyValue('') }, children: tr('cancel') }),
            ) : null,
          )),
        ),
        h(Card, {
          title: tr('modelsListTitle'),
          actions: Button({
            small: true, disabled: busy !== '',
            onClick: () => setIncludeAll(!includeAll),
            children: `${includeAll ? '−' : '+'} ${tr('includeAll')}`,
          }),
        },
          h('div', { className: 'pi-toolbar' },
            h('input', { className: 'pi-input', type: 'search', placeholder: tr('modelSearch'), value: modelQuery, onChange: event => setModelQuery(event.target.value) }),
            h('select', { className: 'pi-select', value: modelProviderFilter, onChange: event => setModelProviderFilter(event.target.value) },
              h('option', { value: 'all' }, tr('allProviders')),
              modelProviderIds.map(id => h('option', { key: id, value: id }, id)),
            ),
          ),
          filteredModels.length > 300 ? h('p', { className: 'pi-hint', style: { marginBottom: 6 } }, tr('showingLimit', { count: 300 })) : null,
          filteredModels.length === 0 ? h('div', { className: 'pi-empty' }, tr('noModels')) : h('div', { className: 'pi-table-wrap' },
            h('table', { className: 'pi-table' },
              h('thead', null, h('tr', null,
                h('th', null, tr('provider')),
                h('th', null, tr('model')),
                h('th', null, tr('context')),
                h('th', null, tr('output')),
                h('th', null, tr('reasoning')),
                h('th', null, tr('vision')),
                h('th', null, tr('status')),
                h('th', null, tr('actions')),
              )),
              h('tbody', null, visibleModels.map(model => h('tr', { key: `${model.provider}::${model.id}` },
                h('td', { className: 'pi-mono' }, model.provider),
                h('td', null,
                  h('div', { className: 'pi-strong' }, model.name),
                  model.name !== model.id ? h('div', { className: 'pi-mono pi-muted' }, model.id) : null,
                ),
                h('td', { className: 'pi-nowrap' }, fmtTokens(model.contextWindow)),
                h('td', { className: 'pi-nowrap' }, fmtTokens(model.maxTokens)),
                h('td', null, model.reasoning ? '✓' : '—'),
                h('td', null, model.input.includes('image') ? '✓' : '—'),
                h('td', null,
                  model.available ? Badge({ tone: 'ok', children: tr('available') }) : Badge({ children: tr('unavailable') }),
                  model.custom ? ' ' : null,
                  model.custom ? Badge({ tone: 'warn', children: tr('custom') }) : null,
                ),
                h('td', null,
                  Button({
                    small: true, disabled: busy === 'setDefaultModel',
                    onClick: () => void run({ action: 'setDefaultModel', provider: model.provider, modelId: model.id }),
                    children: tr('setAsDefault'),
                  }),
                ),
              ))),
            ),
          ),
        ),
        h(Card, {
          title: tr('customModelsTitle'),
          hint: tr('customModelsHint'),
          actions: h(React.Fragment, null,
            Button({ small: true, onClick: () => setCustomText(snap.modelsJson.text), children: tr('reload') }),
            Button({ small: true, variant: 'primary', disabled: busy === 'saveModelsJson', onClick: () => void run({ action: 'saveModelsJson', text: customText }), children: tr('saveModels') }),
          ),
        },
          h('p', { className: 'pi-hint', style: { marginBottom: 6 } }, h('code', { className: 'pi-mono' }, snap.modelsJson.path)),
          h('textarea', { className: 'pi-textarea', rows: 16, spellCheck: false, value: customText, onChange: event => setCustomText(event.target.value) }),
        ),
      )
    }

    function PackagesTab(props) {
      const { snap, busy, run, tr } = props
      const [source, setSource] = useState('')
      const [local, setLocal] = useState(false)

      async function install() {
        const trimmed = source.trim()
        if (!trimmed) return
        const result = await run({ action: 'installPackage', source: trimmed, local })
        if (result && result.ok) setSource('')
      }

      return h('div', null,
        h(Card, { title: tr('installTitle'), hint: tr('packagesHint') },
          h('div', { className: 'pi-toolbar', style: { marginBottom: 8 } },
            h('input', { className: 'pi-input', type: 'text', placeholder: tr('sourcePlaceholder'), value: source, onChange: event => setSource(event.target.value), spellCheck: false }),
            Button({ variant: 'primary', disabled: busy === 'installPackage' || !source.trim(), onClick: () => void install(), children: tr('install') }),
          ),
          h('label', { className: 'pi-check' },
            h('input', { type: 'checkbox', checked: local, onChange: event => setLocal(event.target.checked) }),
            tr('projectScope'),
          ),
        ),
        h(Card, {
          title: tr('packagesTitle'),
          hint: tr('packagesHint'),
          actions: Button({ small: true, disabled: busy === 'updatePackages', onClick: () => void run({ action: 'updatePackages' }), children: tr('updateAll') }),
        },
          snap.packages.length === 0 ? h('div', { className: 'pi-empty' }, tr('noPackages')) : snap.packages.map(pkg => h('div', { key: `${pkg.scope}:${pkg.source}`, className: 'pi-row' },
            h('div', { className: 'pi-row-main' },
              h('div', { style: { minWidth: 0 } },
                h('div', { className: 'pi-row-title' },
                  h('span', { className: 'pi-mono' }, pkg.source),
                  Badge({ children: pkg.scope === 'project' ? tr('scopeProject') : tr('scopeUser') }),
                  pkg.filtered ? Badge({ tone: 'warn', children: tr('filtered') }) : null,
                ),
                h('div', { className: 'pi-row-sub' }, tr('installedAt'), ': ', h('code', { className: 'pi-mono' }, pkg.installedPath || '—')),
              ),
              h('div', { className: 'pi-row-actions' },
                Button({ small: true, disabled: busy === 'updatePackages', onClick: () => void run({ action: 'updatePackages', source: pkg.source }), children: tr('update') }),
                Button({
                  small: true, variant: 'danger', disabled: busy === 'removePackage',
                  onClick: () => {
                    if (globalThis.confirm(tr('confirmRemovePackage', { source: pkg.source }))) {
                      void run({ action: 'removePackage', source: pkg.source, local: pkg.scope === 'project' })
                    }
                  },
                  children: tr('remove'),
                }),
              ),
            ),
          )),
        ),
      )
    }

    function ResourcesTab(props) {
      const { snap, api, tr } = props
      const [kind, setKind] = useState('all')
      const [query, setQuery] = useState('')
      const [viewer, setViewer] = useState(null)

      useEffect(() => {
        if (!viewer) return undefined
        const onKey = event => { if (event.key === 'Escape') setViewer(null) }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [viewer])

      const filtered = useMemo(() => {
        const q = query.trim().toLowerCase()
        return snap.resources.filter(item => {
          if (kind !== 'all' && item.kind !== kind) return false
          if (q === '') return true
          return `${item.name} ${item.path} ${item.description} ${item.source}`.toLowerCase().includes(q)
        })
      }, [snap.resources, kind, query])

      async function openResource(item) {
        setViewer({ title: `${kindLabel(item.kind)} · ${item.name}`, loading: true, text: '', error: '', truncated: false })
        try {
          const result = await api.execute({ action: 'readText', path: item.path })
          if (!result || result.ok !== true) throw (result && result.error) || new Error('RPC failed')
          const value = result.value || {}
          if (value.ok !== true) throw new Error(value.error || tr('actionFailed'))
          setViewer({ title: `${kindLabel(item.kind)} · ${item.name}`, loading: false, text: value.text || '', error: '', truncated: value.truncated === true })
        } catch (error) {
          setViewer({ title: `${kindLabel(item.kind)} · ${item.name}`, loading: false, text: '', error: error instanceof Error ? error.message : String(error), truncated: false })
        }
      }

      const kindChoices = [['all', tr('kindAll')], ['extensions', tr('kindExtensions')], ['skills', tr('kindSkills')], ['prompts', tr('kindPrompts')], ['themes', tr('kindThemes')]]

      return h('div', null,
        h(Card, { title: tr('resourcesTitle'), hint: tr('resourcesHint') },
          h('div', { className: 'pi-toolbar' },
            h('input', { className: 'pi-input', type: 'search', placeholder: tr('searchResources'), value: query, onChange: event => setQuery(event.target.value) }),
            h('select', { className: 'pi-select', value: kind, onChange: event => setKind(event.target.value) },
              kindChoices.map(item => h('option', { key: item[0], value: item[0] }, item[1])),
            ),
          ),
          filtered.length === 0 ? h('div', { className: 'pi-empty' }, tr('noResources')) : filtered.map(item => h('div', { key: `${item.kind}:${item.path}`, className: 'pi-resource' },
            h('div', { className: 'pi-resource-head' },
              h('div', { className: 'pi-resource-title' },
                item.name,
                Badge({ children: kindLabel(item.kind) }),
                Badge({ tone: item.enabled ? 'ok' : undefined, children: item.enabled ? tr('enabled') : tr('disabled') }),
                item.scope ? Badge({ children: item.scope }) : null,
                item.source && item.source !== 'auto' ? Badge({ tone: 'warn', children: item.source }) : null,
              ),
              Button({ small: true, onClick: () => void openResource(item), children: tr('view') }),
            ),
            item.description ? h('div', { className: 'pi-resource-desc' }, item.description.length > 240 ? `${item.description.slice(0, 240)}…` : item.description) : null,
            h('div', { className: 'pi-mono pi-muted' }, item.path),
          )),
        ),
        viewer ? h('div', { className: 'pi-modal-backdrop', onClick: () => setViewer(null), role: 'presentation' },
          h('div', { className: 'pi-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': viewer.title, onClick: event => event.stopPropagation() },
            h('div', { className: 'pi-modal-head' },
              h('strong', null, viewer.title),
              Button({ small: true, onClick: () => setViewer(null), children: tr('close') }),
            ),
            h('div', { className: 'pi-modal-body' },
              viewer.loading ? h('div', { className: 'pi-empty' }, tr('loading')) : null,
              viewer.error ? h('div', { className: 'pi-banner pi-banner-err' }, viewer.error) : null,
              !viewer.loading && !viewer.error ? h('pre', { className: 'pi-code' }, viewer.text) : null,
              viewer.truncated && !viewer.loading ? h('p', { className: 'pi-hint' }, tr('truncated')) : null,
            ),
          )) : null,
      )
    }

    function preferencesToForm(preferences) {
      return {
        enabledModels: (preferences.enabledModels || []).join(', '),
        defaultTools: (preferences.defaultTools || []).join(', '),
        steeringMode: preferences.steeringMode || 'one-at-a-time',
        followUpMode: preferences.followUpMode || 'one-at-a-time',
        compactionEnabled: preferences.compactionEnabled !== false,
        retryEnabled: preferences.retryEnabled !== false,
        hideThinkingBlock: preferences.hideThinkingBlock === true,
        theme: preferences.theme || '',
        shellPath: preferences.shellPath || '',
        defaultProjectTrust: preferences.defaultProjectTrust || 'ask',
        cacheWarming: preferences.cacheWarming || 'idle',
      }
    }

    function SettingsTab(props) {
      const { snap, busy, run, tr } = props
      const [form, setForm] = useState(() => preferencesToForm(snap.preferences))
      const [raw, setRaw] = useState(snap.settingsJson.text)

      useEffect(() => { setForm(preferencesToForm(snap.preferences)) }, [snap.preferences])
      useEffect(() => { setRaw(snap.settingsJson.text) }, [snap.settingsJson.text])

      function setField(key, value) {
        setForm(prev => ({ ...prev, [key]: value }))
      }
      function splitList(text) {
        const items = text.split(',').map(item => item.trim()).filter(Boolean)
        return items.length > 0 ? items : null
      }
      async function saveSettings() {
        const patch = {
          enabledModels: splitList(form.enabledModels),
          defaultTools: splitList(form.defaultTools),
          steeringMode: form.steeringMode,
          followUpMode: form.followUpMode,
          compaction: { enabled: form.compactionEnabled },
          retry: { enabled: form.retryEnabled },
          hideThinkingBlock: form.hideThinkingBlock,
          theme: form.theme.trim() === '' ? null : form.theme.trim(),
          shellPath: form.shellPath.trim() === '' ? null : form.shellPath.trim(),
          defaultProjectTrust: form.defaultProjectTrust,
          cacheWarming: form.cacheWarming,
        }
        await run({ action: 'setSettings', patch })
      }

      return h('div', null,
        h(Card, { title: tr('settingsTitle'), hint: tr('settingsHint') },
          h('div', { className: 'pi-form-grid' },
            h('div', { className: 'pi-field' },
              h('label', null, tr('enabledModelsLabel')),
              h('input', { className: 'pi-input', type: 'text', value: form.enabledModels, onChange: event => setField('enabledModels', event.target.value), spellCheck: false }),
            ),
            h('div', { className: 'pi-field' },
              h('label', null, tr('defaultToolsLabel')),
              h('input', { className: 'pi-input', type: 'text', value: form.defaultTools, onChange: event => setField('defaultTools', event.target.value), spellCheck: false }),
            ),
            h('div', { className: 'pi-field' },
              h('label', null, tr('steeringModeLabel')),
              h('select', { className: 'pi-select', value: form.steeringMode, onChange: event => setField('steeringMode', event.target.value) },
                h('option', { value: 'one-at-a-time' }, tr('oneAtATime')),
                h('option', { value: 'all' }, tr('allMode')),
              ),
            ),
            h('div', { className: 'pi-field' },
              h('label', null, tr('followUpModeLabel')),
              h('select', { className: 'pi-select', value: form.followUpMode, onChange: event => setField('followUpMode', event.target.value) },
                h('option', { value: 'one-at-a-time' }, tr('oneAtATime')),
                h('option', { value: 'all' }, tr('allMode')),
              ),
            ),
            h('div', { className: 'pi-field' },
              h('label', null, tr('themeLabel')),
              h('input', { className: 'pi-input', type: 'text', value: form.theme, onChange: event => setField('theme', event.target.value), spellCheck: false }),
            ),
            h('div', { className: 'pi-field' },
              h('label', null, tr('shellPathLabel')),
              h('input', { className: 'pi-input', type: 'text', value: form.shellPath, onChange: event => setField('shellPath', event.target.value), spellCheck: false }),
            ),
            h('div', { className: 'pi-field' },
              h('label', null, tr('projectTrustLabel')),
              h('select', { className: 'pi-select', value: form.defaultProjectTrust, onChange: event => setField('defaultProjectTrust', event.target.value) },
                h('option', { value: 'ask' }, tr('trustAsk')),
                h('option', { value: 'always' }, tr('trustAlways')),
                h('option', { value: 'never' }, tr('trustNever')),
              ),
            ),
            h('div', { className: 'pi-field' },
              h('label', null, tr('cacheWarmingLabel')),
              h('select', { className: 'pi-select', value: form.cacheWarming, onChange: event => setField('cacheWarming', event.target.value) },
                h('option', { value: 'off' }, 'off'),
                h('option', { value: 'streaming' }, 'streaming'),
                h('option', { value: 'idle' }, 'idle'),
              ),
            ),
          ),
          h('div', { className: 'pi-toolbar', style: { marginTop: 12, marginBottom: 0, flexWrap: 'wrap' } },
            h('label', { className: 'pi-check' },
              h('input', { type: 'checkbox', checked: form.compactionEnabled, onChange: event => setField('compactionEnabled', event.target.checked) }),
              tr('compactionLabel'),
            ),
            h('label', { className: 'pi-check' },
              h('input', { type: 'checkbox', checked: form.retryEnabled, onChange: event => setField('retryEnabled', event.target.checked) }),
              tr('retryLabel'),
            ),
            h('label', { className: 'pi-check' },
              h('input', { type: 'checkbox', checked: form.hideThinkingBlock, onChange: event => setField('hideThinkingBlock', event.target.checked) }),
              tr('hideThinkingLabel'),
            ),
            Button({ variant: 'primary', disabled: busy === 'setSettings', onClick: () => void saveSettings(), children: tr('saveSettings') }),
          ),
        ),
        h(Card, {
          title: tr('advancedTitle'),
          hint: tr('advancedHint'),
          actions: h(React.Fragment, null,
            Button({ small: true, onClick: () => setRaw(snap.settingsJson.text), children: tr('reload') }),
            Button({ small: true, variant: 'primary', disabled: busy === 'saveSettings', onClick: () => void run({ action: 'saveSettings', text: raw }), children: tr('saveRawSettings') }),
          ),
        },
          h('p', { className: 'pi-hint', style: { marginBottom: 6 } }, h('code', { className: 'pi-mono' }, snap.settingsJson.path)),
          h('textarea', { className: 'pi-textarea', rows: 16, spellCheck: false, value: raw, onChange: event => setRaw(event.target.value) }),
        ),
      )
    }

    function McpTab(props) {
      const { snap, busy, run, tr, lastOutput } = props
      const [userText, setUserText] = useState(snap.mcp.user.text)
      const [projectText, setProjectText] = useState(snap.mcp.project.text)
      useEffect(() => { setUserText(snap.mcp.user.text) }, [snap.mcp.user.text])
      useEffect(() => { setProjectText(snap.mcp.project.text) }, [snap.mcp.project.text])

      function block(scope, label, file, text, setText, busyAction) {
        return h(Card, {
          title: label,
          actions: Button({
            small: true, variant: 'primary', disabled: busy === busyAction,
            onClick: () => void run({ action: 'saveMcp', scope, text }),
            children: tr('save'),
          }),
        },
          h('p', { className: 'pi-hint', style: { marginBottom: 6 } }, h('code', { className: 'pi-mono' }, file.path), file.exists ? '' : ' · (missing)'),
          h('textarea', { className: 'pi-textarea', rows: scope === 'user' ? 10 : 8, spellCheck: false, value: text, onChange: event => setText(event.target.value) }),
        )
      }

      return h('div', null,
        h(Card, { title: tr('mcpTitle'), hint: tr('mcpHint') },
          h('p', { className: 'pi-hint' }, tr('mcpSecretsNote')),
          h('div', { className: 'pi-toolbar', style: { marginTop: 10, marginBottom: 0 } },
            Button({ disabled: busy === 'mcpList', onClick: () => void run({ action: 'mcpList' }), children: tr('mcpCheck') }),
          ),
          lastOutput ? h('div', { style: { marginTop: 10 } },
            h('div', { className: 'pi-hint', style: { marginBottom: 4 } }, tr('mcpResult')),
            h('pre', { className: 'pi-code' }, lastOutput),
          ) : null,
        ),
        block('user', tr('mcpUser'), snap.mcp.user, userText, setUserText, 'saveMcp'),
        block('project', tr('mcpProject'), snap.mcp.project, projectText, setProjectText, 'saveMcp'),
      )
    }

    function PiManagerSection() {
      const [ready, setReady] = useState(remoteApi !== null)
      const [connectError, setConnectError] = useState(mountError)
      const [tab, setTab] = useState('overview')
      const [snap, setSnap] = useState(null)
      const [loading, setLoading] = useState(false)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [busy, setBusy] = useState('')
      const [includeAll, setIncludeAll] = useState(false)
      const [lastOutput, setLastOutput] = useState('')
      const loadSeq = useRef(0)

      useEffect(() => {
        if (remoteApi) { setReady(true); return undefined }
        const listener = () => { setReady(remoteApi !== null); setConnectError(mountError) }
        readyListeners.add(listener)
        return () => readyListeners.delete(listener)
      }, [])

      async function refresh(all) {
        if (!remoteApi) return
        if (!all && snap === null) setLoading(true)
        else if (all) setLoading(true)
        const seq = ++loadSeq.current
        try {
          const result = all ? await remoteApi.readAll() : await remoteApi.read()
          if (!result || result.ok !== true) throw (result && result.error) || new Error('RPC read failed')
          if (seq !== loadSeq.current) return
          setSnap(result.value)
          setError('')
        } catch (err) {
          if (seq !== loadSeq.current) return
          setError(err instanceof Error ? err.message : String(err))
        } finally {
          if (seq === loadSeq.current) setLoading(false)
        }
      }

      useEffect(() => {
        if (!ready) return
        void refresh(includeAll)
      }, [ready, includeAll])

      async function run(command) {
        if (!remoteApi) return { ok: false }
        setBusy(command.action)
        setError('')
        setNotice('')
        try {
          const result = await remoteApi.execute(command)
          if (!result || result.ok !== true) throw (result && result.error) || new Error('RPC execute failed')
          const value = result.value || {}
          if (value.output !== undefined) setLastOutput(JSON.stringify(value.output, null, 2))
          if (value.ok !== true) {
            setError(value.error || value.message || tr('actionFailed'))
            return value
          }
          setNotice(value.message || tr('actionOk'))
          await refresh(includeAll)
          return value
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
          return { ok: false }
        } finally {
          setBusy('')
        }
      }

      function header() {
        return h('div', { className: 'pi-mgr-head' },
          h('div', null,
            h('h2', { className: 'pi-mgr-title' }, tr('title')),
            h('p', { className: 'pi-mgr-sub' }, tr('subtitle')),
          ),
          Button({ onClick: () => void refresh(includeAll), disabled: loading || !ready, children: loading ? tr('loading') : tr('refresh') }),
        )
      }

      const tabs = [
        ['overview', tr('tabOverview')],
        ['models', tr('tabModels')],
        ['packages', tr('tabPackages')],
        ['resources', tr('tabResources')],
        ['settings', tr('tabSettings')],
        ['mcp', tr('tabMcp')],
      ]

      if (!ready) {
        return h('div', { className: 'pi-mgr' },
          h('style', null, CSS),
          h('div', { className: 'pi-mgr-inner' },
            header(),
            h('div', { className: 'pi-connecting', role: 'status' }, tr('connecting')),
            connectError
              ? h('div', { className: 'pi-banner pi-banner-err', role: 'alert' }, connectError)
              : h('p', { className: 'pi-hint', style: { textAlign: 'center' } }, tr('connectFailed')),
          ),
        )
      }

      return h('div', { className: 'pi-mgr' },
        h('style', null, CSS),
        h('div', { className: 'pi-mgr-inner' },
          header(),
          h('div', { className: 'pi-tabs', role: 'tablist' },
            tabs.map(item => h('button', {
              key: item[0],
              type: 'button',
              role: 'tab',
              className: 'pi-tab',
              'aria-selected': tab === item[0] ? 'true' : 'false',
              onClick: () => setTab(item[0]),
            }, item[1])),
          ),
          busy ? h('div', { className: 'pi-progress', role: 'status', 'aria-live': 'polite' },
            h('div', { className: 'pi-progress-label' }, `${tr('busy')} (${busy})`),
            h('div', { className: 'pi-progress-track' }, h('div', { className: 'pi-progress-bar' })),
          ) : null,
          error ? h('div', { className: 'pi-banner pi-banner-err', role: 'alert' }, `${tr('actionFailed')}: ${error}`) : null,
          notice ? h('div', { className: 'pi-banner pi-banner-ok', role: 'status' }, notice) : null,
          !snap && loading ? h('div', { className: 'pi-connecting', role: 'status' }, tr('loading')) : null,
          !snap && !loading && error ? h('div', { className: 'pi-banner pi-banner-err', role: 'alert' },
            `${tr('loadFailed')}: ${error} `,
            Button({ small: true, onClick: () => void refresh(includeAll), children: tr('refresh') }),
          ) : null,
          snap ? (
            tab === 'overview' ? h(OverviewTab, { snap, tr, setTab }) :
            tab === 'models' ? h(ModelsTab, { snap, busy, run, tr, includeAll, setIncludeAll }) :
            tab === 'packages' ? h(PackagesTab, { snap, busy, run, tr }) :
            tab === 'resources' ? h(ResourcesTab, { snap, api: remoteApi, tr }) :
            tab === 'settings' ? h(SettingsTab, { snap, busy, run, tr }) :
            h(McpTab, { snap, busy, run, tr, lastOutput })
          ) : null,
        ),
      )
    }

    return {
      inject: ['slots', 'remote'],
      apply(ctx) {
        try {
          if (ctx.locale && typeof ctx.locale.register === 'function') {
            ctx.effect(() => ctx.locale.register('pi-agent', { zh: MESSAGES.zh, en: MESSAGES.en }), 'pi-agent: locale')
            translate = ctx.locale.bind('pi-agent')
          }
        } catch { translate = null }

        const remote = (ctx.get && ctx.get('remote')) || ctx.remote
        const mounted = remote.$mount(PI_CONTRIBUTION)
        mounted.catch(error => {
          mountError = error instanceof Error ? error.message : String(error)
          notifyReady()
        })
        ctx.effect(async () => {
          const dispose = await mounted
          const found = (ctx.get && ctx.get('remote:piManager')) || (ctx.remote && ctx.remote.piManager) || null
          if (found) {
            remoteApi = found
            notifyReady()
          } else {
            // The namespace is the Cordis service `remote:piManager`, created
            // by the mount; wait for it instead of reading it too early.
            ctx.inject(['remote.piManager'], scope => {
              remoteApi = (scope.get && scope.get('remote:piManager')) || (scope.remote && scope.remote.piManager) || null
              notifyReady()
              scope.effect(() => () => { remoteApi = null; notifyReady() }, 'pi-agent: manager api release')
            })
          }
          return async () => {
            remoteApi = null
            notifyReady()
            await dispose()
          }
        }, 'pi-agent: manager remote')

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'pi-agent',
          order: 30,
          label: () => tr('title'),
        }, PiManagerSection))
      },
    }
  },
})
