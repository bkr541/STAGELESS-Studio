#!/usr/bin/env node
/**
 * Writes the Page and States columns of Admin → Design → Icons: for every icon, the pages (and the Settings and Layout
 * Lab windows) whose code can show it, and how it looks in the other states of the controls that hold it (icon-states.mjs).
 * Run `npm run icons:usage` after moving, adding, removing or restyling icons.
 *
 * It follows references declaration by declaration (component, function, constant) from each page's root component, so
 * two components in one file are not mixed up. It reads the code only: it cannot tell whether a condition ever renders.
 * `--report` also prints where each icon was found and which icons were found nowhere.
 * `--why <icon id> <page or Shell>` prints the chain of components that puts an icon on a page, without writing the file.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { measureStates } from './icon-states.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = path.join(root, 'src')
const relative = file => path.relative(root, file).split(path.sep).join('/')
const OUTPUT = 'src/features/admin/design/iconUsage.generated.json'

const PAGES = ['React', 'Performance Manager', 'Scene Manager', 'Show Manager', 'Track Manager', 'Media Manager', 'Admin']
/**
 * What the sidebar itself draws. Listed by hand: following its buttons' references would also count every icon in the
 * popovers and drawers they open. Update it when a sidebar button is added, removed or redrawn.
 */
const LEFT_NAV = 'Left Navigation'
const LEFT_NAV_ICONS = [
  ...['navReact', 'navPerformance', 'navPerformanceActive', 'navPreset', 'navShow', 'navLyrics', 'navMedia', 'navAdmin'].map(kind => `navigation/${kind}`),
  ...['mobileApp', 'sliders', 'search', 'notificationBell', 'settings'].map(kind => `interface/${kind}`),
]

/**
 * The header bar: every icon the code puts in a header button, plus what the listed declarations draw (the readouts, and
 * the wrappers whose button the code scan cannot see).
 */
const HEADER = 'Header'
/** These use the header's button style but sit in a panel, not the header. */
const PANEL_HEADER_KEYS = new Set(['LibraryViewToggle', 'VisualPresetSearch', 'Cinema2TextLibraryPanel'])
/** Header buttons whose icon is looked up from data: Scene Manager's Create PixGrid Deck. */
const HEADER_BY_HAND = ['interface/pixGrid']
const HEADER_READOUTS = ['ReactHeaderStatusCluster', 'RenderReadoutIcon', 'QualityReadoutIcon', 'ReactPersistenceStatus', 'HealthStatusIcon', 'SYSTEM_ICON', 'ActivitySpinner', 'OutputHeaderTools', 'RecordDotIcon', 'LyricHeaderIcon']

/** Parts of a page rather than pages: followed like a page, without stopping the pages from reaching them too. */
const DRAWER = 'Notifications Drawer'
const PARTS = { [DRAWER]: ['src/components/vyzualz/shared/NotificationDrawer.tsx#NotificationDrawer'] }

/** Development-only buttons: src/dev is not scanned, so their places are listed by hand. */
const DEV_ICONS = { 'interface/reviewNotes': [LEFT_NAV, ...PAGES], 'interface/screenshot': [...PAGES] }

const LOCATIONS = [LEFT_NAV, HEADER, DRAWER, ...PAGES, 'Settings', 'Layout Lab', 'Sign In', 'Mobile App']

/** The components each location starts from, as `file#name`. */
const VIEW = 'src/components/vyzualz/VyzualzView.tsx'
const AUTH = 'src/components/auth/AuthPage.tsx'
const ROOTS = {
  React: ['src/components/vyzualz/react/ReactView.tsx#ReactView', 'src/components/vyzualz/react/ReactViewKeepAlive.tsx#ReactViewKeepAlive', 'src/features/lyrics/components/LyricRuntimePreviewIndicator.tsx#LyricRuntimePreviewIndicator'],
  'Performance Manager': ['src/components/vyzualz/performanceManager/PerformanceManagerView.tsx#PerformanceManagerView'],
  'Scene Manager': ['src/components/vyzualz/presetManager/PresetManagerView.tsx#PresetManagerView'],
  'Show Manager': ['src/components/vyzualz/showManager/ShowManagerView.tsx#ShowManagerView', 'src/features/lyrics/components/LyricRuntimePreviewIndicator.tsx#LyricRuntimePreviewIndicator'],
  'Track Manager': ['src/features/lyrics/LyricManagerView.tsx#LyricManagerView', 'src/features/lyrics/components/UnsavedLyricChangesDialog.tsx#UnsavedLyricChangesDialog'],
  'Media Manager': ['src/features/media/MediaManagerView.tsx#MediaManagerView', 'src/components/vyzualz/media/UnsavedMediaChangesDialog.tsx#UnsavedMediaChangesDialog', 'src/components/vyzualz/media/UnsavedModelChangesDialog.tsx#UnsavedModelChangesDialog'],
  Admin: ['src/features/admin/AdminView.tsx#AdminView'],
  Settings: ['src/components/vyzualz/settings/SettingsModal.tsx#SettingsModal'],
  'Layout Lab': ['src/components/vyzualz/react/LayoutLabModal.tsx#LayoutLabModal'],
  'Sign In': [`${AUTH}#AuthPage`, `${AUTH}#ResetPasswordCompletionScreen`, `${AUTH}#AccountDataLoadFailedScreen`],
  'Mobile App': ['src/components/vyzualz/mobile/MobileApp.tsx#MobileApp'],
}
/** Around every page: the frame, sidebar and header, and notices that can appear on any of them. */
const SHELL = [`${VIEW}#ManagedWorkspaceShell`, 'src/features/announcements/AnnouncementPopover.tsx#AnnouncementPopover', 'src/components/vyzualz/VyzualzErrorBoundary.tsx#VyzualzErrorBoundary', 'src/components/vyzualz/shared/WorkspaceLoader.tsx#WorkspaceLoader']

/** Not followed: tests, development tools, and the icon catalog itself (it draws every icon). */
const skipped = file => !file.startsWith(src + path.sep) || /\.(test|spec|d)\.tsx?$|\/__tests__\/|\/src\/(dev|test)\/|\/admin\/design\/(iconCatalog|exportIcons)\.tsx$/.test(file)

const { config } = ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile)
const parsed = ts.parseJsonConfigFileContent(config, ts.sys, root)
const program = ts.createProgram(parsed.fileNames, parsed.options)
const checker = program.getTypeChecker()
const files = program.getSourceFiles().filter(file => !skipped(file.fileName))

// ── Declarations ─────────────────────────────────────────────────────────────
const nodes = new Map() // ts.Node → { id, file, edges, text, icons }
const byName = new Map()
const moduleNode = new Map() // file → statements that run on import
function add(statement, file, name) {
  const info = { file: relative(file.fileName), name, edges: new Set(), strings: new Set(), icons: new Set(), hosts: new Map(), loose: new Map(), slots: [] }
  nodes.set(statement, info)
  if (name) byName.set(`${info.file}#${name}`, info)
  return info
}
for (const file of files) {
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement) || ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement) || ts.isExportDeclaration(statement)) continue
    if (ts.isVariableStatement(statement)) for (const declaration of statement.declarationList.declarations) add(declaration, file, declaration.name.getText(file))
    else if (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement) || ts.isEnumDeclaration(statement)) add(statement, file, statement.name?.text)
    else {
      const info = add(statement, file, undefined)
      moduleNode.set(file.fileName, [...(moduleNode.get(file.fileName) ?? []), info])
    }
  }
}
const owner = declaration => {
  for (let node = declaration; node && !ts.isSourceFile(node); node = node.parent) if (nodes.has(node)) return nodes.get(node)
  return undefined
}
const targets = symbol => {
  if (!symbol) return []
  if (symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol)
  return (symbol.declarations ?? []).map(owner).filter(Boolean)
}

// ── Icons named in each declaration ──────────────────────────────────────────
const appIconFile = program.getSourceFile(path.join(src, 'components/shared/icons/AppIcon.tsx'))
const kindType = appIconFile.statements.find(s => ts.isTypeAliasDeclaration(s) && s.name.text === 'AppIconKind')
const kinds = new Set(checker.getTypeFromTypeNode(kindType.type).types.map(type => type.value))
const NAV_KINDS = new Set(['navReact', 'navPerformance', 'navPreset', 'navShow', 'navLyrics', 'navMedia', 'navAdmin'])
const MEDIA_CODES = ['BGIM', 'BGVD', 'LOGO', 'ALPH', 'OVLY', 'CHAR', 'TXTR', 'LOOP', 'TRNS', 'REFR', 'MISC', 'SVG']
/** Components that are an icon, or that pick one of a family from data: showing them can show any of these. */
const COMPONENTS = {
  NotificationBellIcon: ['interface/notificationBell'], CartIcon: ['interface/cart'], RenderReadoutIcon: ['interface/render'], QualityReadoutIcon: ['interface/quality'], RecordDotIcon: ['interface/recordDot'],
  ToggleGlyph: ['control/toggle-on', 'control/toggle-off'],
  HealthStatusIcon: ['idle', 'ok', 'degraded', 'healing', 'failed'].map(state => `status/health-${state}`),
  MediaTypeIcon: MEDIA_CODES.map(code => `media-type/${code}`),
  SystemHealthIcon: ['interface/systemHealth'], TrackLoadingIcon: ['interface/trackLoading'],
}
/** Files that define the icons, whose own mentions of a name are not a use of it. */
const DEFINES = /shared\/icons\/(AppIcon\.tsx|mediaTypeGlyphs\.ts|lineGlyphs\.ts)$/

const literalTypes = type => (type?.isUnion() ? type.types : type ? [type] : []).filter(part => part.isStringLiteral()).map(part => part.value)
const compared = node => (ts.isBinaryExpression(node.parent) && /[=!]==?/.test(node.parent.operatorToken.getText())) || ts.isCaseClause(node.parent)

// ── The control each icon sits in (for its hover, active and disabled looks) ──
const attributeOf = (opening, name) => opening.attributes.properties.find(property => ts.isJsxAttribute(property) && property.name.getText() === name)
/** The fixed words of a className, and every quoted word in it (a variant such as `dv-icon-chip--danger` is often conditional). */
function classNames(attribute) {
  const fixed = [], quoted = []
  const visit = (node, conditional) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) (conditional ? quoted : fixed).push(...node.text.split(/\s+/))
    ts.forEachChild(node, child => visit(child, conditional || ts.isConditionalExpression(node) || ts.isBinaryExpression(node)))
  }
  if (attribute?.initializer) visit(attribute.initializer, false)
  const clean = list => list.filter(word => /^[a-zA-Z][\w-]*[a-zA-Z0-9]$/.test(word))
  return { fixed: clean(fixed), all: clean([...fixed, ...quoted]) }
}
function hostsOf(start) {
  let spin = false, fixed
  const through = [] // components between the icon and the top, which may be the ones that draw its button
  for (let node = start; node; node = node.parent) {
    const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node) ? node : undefined
    if (!opening) continue
    const tag = opening.tagName.getText()
    if (tag === 'AppIcon') {
      spin ||= classNames(attributeOf(opening, 'className')).all.includes('app-icon--spinning')
      const color = attributeOf(opening, 'color')?.initializer
      if (color && ts.isStringLiteral(color) && color.text !== 'currentColor') fixed = color.text
    }
    if (tag !== 'IconChipButton' && tag !== 'HeaderIconKey' && tag !== 'button') {
      if (/^[A-Z]/.test(tag) && tag !== 'AppIcon') through.push(...targets(checker.getSymbolAtLocation(opening.tagName)))
      continue
    }
    let header = tag === 'HeaderIconKey'
    for (let up = node.parent; up && !header; up = up.parent) if (ts.isJsxElement(up) && /^(HeaderControlGroup|ApplicationHeaderControls)$/.test(up.openingElement.tagName.getText())) header = true
    const names = classNames(attributeOf(opening, 'className'))
    const base = tag === 'IconChipButton' ? ['dv-icon-chip', 'dv-icon-chip--icon-only'] : tag === 'HeaderIconKey' ? ['vz-header-icon-key'] : []
    const variants = ['']
    if (tag === 'IconChipButton') {
      const tone = attributeOf(opening, 'tone')?.initializer
      if (tone?.getText().includes('primary')) variants.push('dv-icon-chip--primary')
      if (names.all.includes('dv-icon-chip--danger')) variants.push('dv-icon-chip--danger')
    }
    if (tag === 'HeaderIconKey' && attributeOf(opening, 'danger')) variants.push('vz-header-icon-key--danger')
    const own = names.fixed.filter(name => !/--(primary|danger)$/.test(name))
    return { spin, hosts: variants.map(variant => ({ type: tag === 'IconChipButton' ? 'chip' : header ? 'header' : 'button', header, classes: [...base, ...own, ...(variant ? [variant] : [])], variant: variant.split('--')[1] ?? '', fixed })) }
  }
  return { spin, hosts: [], through }
}
function addIcon(info, id, context) {
  info.icons.add(id)
  if (!context) return
  if (!context.hosts.length) {
    const loose = info.loose.get(id) ?? { through: new Set(), spin: false }
    loose.spin ||= context.spin
    for (const target of context.through ?? []) loose.through.add(target)
    info.loose.set(id, loose)
    return
  }
  const known = info.hosts.get(id) ?? { hosts: new Map(), spin: false }
  known.spin ||= context.spin
  for (const host of context.hosts) known.hosts.set(JSON.stringify(host), host)
  info.hosts.set(id, known)
}

// ── Components that choose their icon from their label ──────────────────────
// Their rule tables are not followed as references (every button would then count as showing every icon in the table);
// each use is put through the real rule with the label it passes.
async function rule(file, name) {
  const source = fs.readFileSync(path.join(src, file), 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText.replace(/^import .*$/gm, '')
  return (await import(`data:text/javascript,${encodeURIComponent(code)}`))[name]
}
const headerActions = new Function(`return ${/const HEADER_ACTIONS = (\{[\s\S]*?\n\}) as const/.exec(fs.readFileSync(path.join(src, 'components/vyzualz/layout/HeaderActionIcon.tsx'), 'utf8'))[1]}`)()
const LABELLED = {
  HeaderActionIcon: { pick: action => headerActions[action]?.kind, prop: 'action' },
  IconChipButton: { pick: await rule('components/vyzualz/react/controls/iconChipIcon.ts', 'iconChipIconKind'), prop: null },
  DualRailCollapsible: { pick: await rule('components/vyzualz/react/groupHeaderIcon.ts', 'groupHeaderIconKind'), prop: 'label', outermost: true },
}
const RULE_FILES = /controls\/iconChipIcon\.ts$|react\/groupHeaderIcon\.ts$|layout\/HeaderActionIcon\.tsx$/
const unreadLabels = []

/** Every text an expression can put on screen, as far as the code says; `null` when it cannot be read. */
function texts(node, depth = 0) {
  if (!node || depth > 4) return null
  if (ts.isStringLiteralLike(node) || ts.isJsxText(node)) return [node.text]
  if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node)) return node.expression ? texts(node.expression, depth) : []
  if (ts.isConditionalExpression(node)) return join(texts(node.whenTrue, depth), texts(node.whenFalse, depth))
  if (ts.isBinaryExpression(node)) {
    const operator = node.operatorToken.kind
    if (operator === ts.SyntaxKind.AmpersandAmpersandToken) return texts(node.right, depth)
    if (operator === ts.SyntaxKind.BarBarToken || operator === ts.SyntaxKind.QuestionQuestionToken) return join(texts(node.left, depth), texts(node.right, depth))
  }
  if (ts.isTemplateExpression(node)) return [[node.head.text, ...node.templateSpans.map(span => `${texts(span.expression, depth + 1)?.[0] ?? ''}${span.literal.text}`)].join('')]
  const names = literalTypes(checker.getTypeAtLocation(node))
  if (names.length) return names
  if (ts.isIdentifier(node)) {
    const declaration = checker.getSymbolAtLocation(node)?.valueDeclaration
    if (declaration && ts.isVariableDeclaration(declaration) && declaration.initializer) return texts(declaration.initializer, depth + 1)
  }
  return null
}
const join = (a, b) => (a || b ? [...(a ?? []), ...(b ?? [])] : null)

/** Wrappers that hand their own prop on as the label (a dialog's confirmLabel): their uses are read instead. */
const forwarders = new Map() // declaration → [{ pick, prop, fallback }]
const forwardQueue = []
function forwarded(expression, info, pick, context) {
  while (expression && (ts.isJsxExpression(expression) || ts.isParenthesizedExpression(expression))) expression = expression.expression
  if (!expression || !ts.isIdentifier(expression)) return false
  const declaration = checker.getSymbolAtLocation(expression)?.valueDeclaration
  if (!declaration || !ts.isBindingElement(declaration) || !ts.isParameter(declaration.parent.parent)) return false
  const prop = (declaration.propertyName ?? declaration.name).getText()
  const fallback = declaration.initializer ? texts(declaration.initializer) : null
  const list = forwarders.get(info) ?? []
  if (!list.some(known => known.pick === pick && known.prop === prop)) {
    list.push({ pick, prop, fallback, context })
    forwarders.set(info, list)
    forwardQueue.push(info)
  }
  return true
}
/** Draws the icons for whatever a label expression can say, or hands the question to the callers. */
function readLabel(expression, info, pick, context) {
  while (expression && (ts.isJsxExpression(expression) || ts.isParenthesizedExpression(expression))) expression = expression.expression
  if (!expression) return false
  if (ts.isConditionalExpression(expression)) return [expression.whenTrue, expression.whenFalse].map(part => readLabel(part, info, pick, context)).some(Boolean)
  if (ts.isBinaryExpression(expression)) {
    const operator = expression.operatorToken.kind
    if (operator === ts.SyntaxKind.AmpersandAmpersandToken) return readLabel(expression.right, info, pick, context)
    if (operator === ts.SyntaxKind.BarBarToken || operator === ts.SyntaxKind.QuestionQuestionToken) return [expression.left, expression.right].map(part => readLabel(part, info, pick, context)).some(Boolean)
  }
  if (forwarded(expression, info, pick, context)) return true
  const labels = texts(expression)
  if (labels) show(info, pick, labels, context)
  return Boolean(labels)
}
const show = (info, pick, labels, context) => { for (const label of labels) if (label.trim()) addIcon(info, `interface/${pick(label.replace(/\s+/g, ' ').trim())}`, context) }
const where = (node, info) => `${info.file}:${node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1}`

function labelledIcons(opening, info) {
  const component = LABELLED[opening.tagName.getText()]
  if (!component) return
  const icon = attributeOf(opening, 'icon')
  if (icon) {
    // An icon that may be undefined (a wrapper's optional prop) still falls back to the label.
    const type = icon.initializer && ts.isJsxExpression(icon.initializer) && checker.getTypeAtLocation(icon.initializer.expression)
    if (!(type && type.isUnion() && type.types.some(part => part.flags & ts.TypeFlags.Undefined))) return
  }
  let expressions
  if (component.prop) {
    // Only an outermost group header draws one.
    for (let node = component.outermost ? opening.parent.parent : undefined; node; node = node.parent) if (ts.isJsxElement(node) && node.openingElement.tagName.getText() === opening.tagName.getText()) return
    const value = attributeOf(opening, component.prop)?.initializer
    expressions = value ? [value] : []
  } else {
    if (!ts.isJsxOpeningElement(opening)) return
    expressions = []
    const collect = children => { for (const child of children) {
      if (ts.isJsxElement(child)) collect(child.children)
      else if (ts.isJsxText(child) ? child.text.trim() : ts.isJsxExpression(child) && child.expression) expressions.push(child)
    } }
    collect(opening.parent.children)
  }
  if (!expressions.length) return
  const context = hostsOf(opening)
  if (expressions.length === 1) {
    if (!readLabel(expressions[0], info, component.pick, context)) unreadLabels.push(where(opening, info))
    return
  }
  const read = expressions.map(expression => texts(expression)).filter(Boolean)
  if (!read.length) { unreadLabels.push(where(opening, info)); return }
  // Fixed words with a changing count or name between them are read together; alternatives are each tried.
  show(info, component.pick, read.reduce((all, part) => all.flatMap(start => (part.length ? part : ['']).slice(0, 6).map(end => `${start} ${end}`.trim())), ['']), context)
}

/** After every declaration has been scanned: read the labels passed to the forwarding wrappers. */
function readForwarded() {
  const uses = []
  for (const [statement, info] of nodes) {
    const visit = node => {
      if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && /^[A-Z]/.test(node.tagName.getText())) {
        for (const target of targets(checker.getSymbolAtLocation(node.tagName))) uses.push({ opening: node, info, target })
      }
      ts.forEachChild(node, visit)
    }
    visit(statement)
  }
  while (forwardQueue.length) {
    const wrapper = forwardQueue.shift()
    for (const { opening, info, target } of uses) {
      if (target !== wrapper) continue
      for (const { pick, prop, fallback, context } of forwarders.get(wrapper)) {
        const value = attributeOf(opening, prop)?.initializer
        if (!value) { if (fallback) show(info, pick, fallback, context); continue }
        if (!readLabel(value, info, pick, context)) unreadLabels.push(where(opening, info))
      }
    }
  }
}

function scan(statement, info) {
  const visit = node => {
    if (ts.isTypeNode(node) && !ts.isExpressionWithTypeArguments(node)) return
    if (ts.isIdentifier(node)) {
      const symbol = ts.isShorthandPropertyAssignment(node.parent) && node.parent.name === node ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node)
      for (const target of targets(symbol)) if (target !== info && !RULE_FILES.test(target.file)) info.edges.add(target)
      // An imported .svg file.
      const imported = symbol?.declarations?.[0]
      if (imported && ts.isImportClause(imported) && imported.parent.moduleSpecifier.text.endsWith('.svg') && !info.file.endsWith('navMedallionIcons.tsx')) {
        const asset = imported.parent.moduleSpecifier.text
        const key = path.basename(asset, '.svg')
        if (asset.includes('preset-trait-icons')) info.icons.add(`scene-trait/${key}`)
        if (asset.includes('preset-engine-icons')) info.icons.add(`scene-engine/${key}`)
      }
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && !ts.isPropertyAccessExpression(node.parent)) {
      const module = checker.getSymbolAtLocation(node.arguments[0])
      const fallback = module && checker.getExportsOfModule(module).find(symbol => symbol.name === 'default')
      for (const target of targets(fallback)) info.edges.add(target)
    }
    if (ts.isStringLiteralLike(node)) {
      info.strings.add(node.text)
      if (!DEFINES.test(info.file) && !RULE_FILES.test(info.file) && !compared(node)) {
        if (NAV_KINDS.has(node.text)) info.icons.add(`navigation/${node.text}`)
        if (kinds.has(node.text)) {
          // Only where an AppIcon name is expected: 'play' or 'close' are ordinary words elsewhere.
          const expected = literalTypes(checker.getContextualType(node))
          // ...or in an `icon:` field, which `as const` leaves without an expected type.
          const field = ts.isAsExpression(node.parent) ? node.parent.parent : node.parent
          const iconField = ts.isPropertyAssignment(field) && field.name.getText() === 'icon'
          if (iconField || (expected.length >= 20 && expected.every(value => kinds.has(value)))) addIcon(info, `interface/${node.text}`, hostsOf(node))
        }
      }
    }
    if (ts.isTemplateExpression(node)) for (const part of [node.head, ...node.templateSpans.map(span => span.literal)]) info.strings.add(part.text)
    if (ts.isJsxText(node)) info.strings.add(node.text)
    // <AppIcon kind={playing ? 'pause' : 'play'}>, or a variable holding one of a few names.
    if (ts.isJsxAttribute(node) && node.name.getText() === 'kind' && node.parent.parent.tagName.getText() === 'AppIcon' && node.initializer && ts.isJsxExpression(node.initializer) && node.initializer.expression) {
      const names = literalTypes(checker.getTypeAtLocation(node.initializer.expression))
      if (names.length < 20) for (const name of names) addIcon(info, `interface/${name}`, hostsOf(node))
    }
    if (ts.isJsxExpression(node) && node.expression) {
      const handed = ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : ts.isIdentifier(node.expression) ? node.expression.text : ''
      const attribute = ts.isJsxAttribute(node.parent) ? node.parent.name.getText() : undefined
      // `{item.icon}` as a child, `icon={icon}` on a button, or `<AppIcon kind={kind}>` with a name that arrives from outside.
      if ((/icon|glyph/i.test(handed) && (!attribute || attribute === 'icon')) || (attribute === 'kind' && node.parent.parent.parent.tagName.getText() === 'AppIcon' && !ts.isStringLiteralLike(node.expression))) {
        const { hosts } = hostsOf(node)
        info.slots.push(...hosts)
      }
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      labelledIcons(node, info)
      for (const id of COMPONENTS[node.tagName.getText()] ?? []) if (/^(interface|status)\//.test(id)) addIcon(info, id, hostsOf(node))
    }
    ts.forEachChild(node, visit)
  }
  visit(statement)
  for (const [component, ids] of Object.entries(COMPONENTS)) if (info.name === component) for (const id of ids) info.icons.add(id)
}
for (const [statement, info] of nodes) scan(statement, info)
readForwarded()

// ── Icons drawn by a stylesheet ──────────────────────────────────────────────
function cssFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(item => {
    const full = path.join(directory, item.name)
    return item.isDirectory() ? cssFiles(full) : full.endsWith('.css') && !full.includes('/features/admin/design/') ? [full] : []
  })
}
const words = info => (info.words ??= new Set([...info.strings].flatMap(text => text.split(/\s+/))))
const cssUse = []
for (const file of cssFiles(src)) {
  const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const ids = [...body.matchAll(/url\(\s*['"]?[^'")]*?shared\/icons\/css\/([\w-]+)\.svg/g)].map(match => `control/${match[1]}`)
    if (/assets\/media\/transparent-background\.svg/.test(body)) ids.push('media-type/transparent-background')
    if (/url\("data:image\/svg\+xml/.test(body) && /spin-button/.test(selectors)) ids.push('control/stepper-plus', 'control/stepper-minus')
    if (ids.length) for (const selector of selectors.split(/,(?![^(]*\))/)) cssUse.push({ selector: selector.trim(), ids })
  }
}
const unmatched = []
for (const { selector, ids } of cssUse) {
  // The rarest of the selector's classes is the one that names where it applies.
  const classes = [...selector.replace(/:not\([^)]*\)/g, '').matchAll(/\.([\w-]+)/g)].map(match => match[1])
  const holders = classes.map(name => [...nodes.values()].filter(info => words(info).has(name))).filter(list => list.length)
  if (!holders.length) { unmatched.push(selector); continue }
  const rarest = holders.sort((a, b) => a.length - b.length)[0]
  const stepper = ids[0].startsWith('control/stepper')
  for (const info of rarest) if (!stepper || info.strings.has('number')) for (const id of ids) info.icons.add(id)
}

// ── Text characters used as icons ───────────────────────────────────────────
for (const { key, uses } of JSON.parse(fs.readFileSync(path.join(src, 'features/admin/design/textSymbols.json'), 'utf8'))) {
  for (const { file, marker } of uses) {
    if (!fs.readFileSync(path.join(root, file), 'utf8').includes(marker)) throw new Error(`${file} no longer draws ${key}. Update textSymbols.json.`)
    if (file.startsWith('src/dev/')) continue
    const holders = [...nodes].filter(([statement, info]) => info.file === file && statement.getText().includes(marker))
    if (!holders.length) throw new Error(`No declaration in ${file} holds ${key}.`)
    for (const [, info] of holders) info.icons.add(`text-symbol/${key}`)
  }
}

// ── Reachability ─────────────────────────────────────────────────────────────
const find = key => {
  const info = byName.get(key)
  if (!info) throw new Error(`Page root not found: ${key}. Update the list in scripts/generate-icon-usage.mjs.`)
  return info
}
const allRoots = new Set([...Object.values(ROOTS).flat(), ...SHELL].map(find))
/** Every declaration the given components lead to, each with the one it was first reached from. */
function reach(keys) {
  const own = new Set(keys.map(find))
  const seen = new Map([...own].map(info => [info, null]))
  const queue = [...own]
  for (let next = 0; next < queue.length; next++) {
    const info = queue[next]
    for (const target of [...info.edges, ...(moduleNode.get(path.join(root, info.file)) ?? [])]) {
      if (seen.has(target) || allRoots.has(target)) continue
      seen.set(target, info)
      queue.push(target)
    }
  }
  return seen
}

const usage = new Map()
const evidence = new Map()
function record(location, declarations) {
  for (const info of declarations.keys()) for (const id of info.icons) {
    if (!usage.has(id)) usage.set(id, new Set())
    usage.get(id).add(location)
    if (!evidence.has(id)) evidence.set(id, new Set())
    evidence.get(id).add(`${info.file}#${info.name}`)
  }
}
for (const location of Object.keys(ROOTS)) record(location, reach(ROOTS[location]))
const shell = reach(SHELL)
for (const page of PAGES) record(page, shell)
for (const [part, roots] of Object.entries(PARTS)) record(part, reach(roots))

const why = process.argv.indexOf('--why')
if (why > 0) {
  const [id, location] = process.argv.slice(why + 1)
  const seen = location === 'Shell' ? shell : reach(ROOTS[location])
  const found = [...seen.keys()].find(info => info.icons.has(id))
  const chain = []
  for (let info = found; info; info = seen.get(info)) chain.unshift(`${info.file}#${info.name}`)
  console.log(chain.length ? chain.join('\n  → ') : `${location} does not reach ${id} (it may come from the frame around every page: try Shell).`)
  process.exit(0)
}

// The sidebar shows the second Performance Manager drawing only while that page is open.
usage.set('navigation/navPerformanceActive', new Set(['Performance Manager']))
for (const id of LEFT_NAV_ICONS) usage.set(id, (usage.get(id) ?? new Set()).add(LEFT_NAV))
const placeIn = (id, location) => usage.set(id, (usage.get(id) ?? new Set()).add(location))
for (const [id, locations] of Object.entries(DEV_ICONS)) for (const location of locations) placeIn(id, location)
for (const id of HEADER_BY_HAND) placeIn(id, HEADER)
for (const info of new Set([shell, ...Object.values(ROOTS).map(reach)].flatMap(seen => [...seen.keys()]))) {
  if (!PANEL_HEADER_KEYS.has(info.name)) for (const [id, { hosts }] of info.hosts) if ([...hosts.values()].some(host => host.header)) placeIn(id, HEADER)
  if (HEADER_READOUTS.includes(info.name)) for (const id of info.icons) placeIn(id, HEADER)
}

const result = Object.fromEntries([...usage.keys()].sort().map(id => [id, LOCATIONS.filter(location => usage.get(id).has(location))]))
// ── States ───────────────────────────────────────────────────────────────────
const carbon = new Set(Object.keys((await rule('components/shared/icons/carbonGlyphs.ts', 'CARBON_GLYPHS'))))
const contexts = new Map() // icon id → { hosts, spin }
const reached = new Set([shell, ...Object.values(ROOTS).map(reach)].flatMap(seen => [...seen.keys()]))
function place(id, host, spin = false) {
  const known = contexts.get(id) ?? { hosts: new Map(), uses: new Map(), spin: false }
  known.spin ||= spin
  if (host) {
    const key = JSON.stringify(host)
    known.hosts.set(key, host)
    known.uses.set(key, (known.uses.get(key) ?? 0) + 1)
  }
  contexts.set(id, known)
}
for (const info of reached) for (const [id, { hosts, spin }] of info.hosts) { place(id, null, spin); for (const host of hosts.values()) place(id, host) }

// An icon named away from any button (a table of toolbar items, a small wrapper component) takes the button of whatever
// draws it: the components it is passed through, then its own declaration, then those it uses, then those that use it.
const users = new Map()
for (const info of reached) for (const target of info.edges) users.set(target, [...(users.get(target) ?? []), info])
const usesOf = new Map() // declaration → the buttons around each `<Declaration />`
for (const [statement, info] of nodes) {
  const visit = node => {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && /^[A-Z]/.test(node.tagName.getText())) {
      for (const target of targets(checker.getSymbolAtLocation(node.tagName))) {
        const { hosts } = hostsOf(node.parent)
        if (hosts.length && reached.has(info)) usesOf.set(target, [...(usesOf.get(target) ?? []), ...hosts])
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(statement)
}
for (const info of reached) for (const [id, { through, spin }] of info.loose) {
  const levels = [
    [...through].flatMap(target => target.slots),
    [...info.slots, ...(usesOf.get(info) ?? [])],
    [...info.edges].flatMap(target => target.slots),
    (users.get(info) ?? []).flatMap(user => [...user.slots, ...[...user.edges].flatMap(target => target.slots)]),
  ]
  place(id, null, spin)
  for (const host of levels.find(list => list.length) ?? []) place(id, host)
}
for (const id of Object.keys(result)) if (id.startsWith('navigation/') && id !== 'navigation/navPerformanceActive') place(id, { type: 'nav', canDisable: id === 'navigation/navShow' })
for (const on of [true, false]) place(`control/toggle-${on ? 'on' : 'off'}`, { type: 'toggle', on })

const unique = [...new Map([...contexts.values()].flatMap(context => [...context.hosts])).entries()]
const measured = new Map((await measureStates(src, unique.map(([, host]) => host))).map((value, index) => [unique[index][0], value]))
const ORDER = ['Default', 'Hover', 'Pressed', 'Active', 'Selected', 'On', 'Open', 'Expanded', 'Checked', 'Playing', 'Recording', 'Lit', 'Primary', 'Primary hover', 'Danger', 'Danger hover', 'Disabled', 'Spinning']
const states = {}
/** AppIcon drawings with no separately coloured accent part. */
const PLAIN = new Set(['stagelessLink', 'lyricVersions', 'metronome', 'audioTrack'])
// ...and the drawings whose accent path is empty.
const findEmpty = node => {
  if (ts.isPropertyAssignment(node) && ts.isArrayLiteralExpression(node.initializer) && node.initializer.elements[1] && ts.isStringLiteral(node.initializer.elements[1]) && node.initializer.elements[1].text === '') PLAIN.add(node.name.getText())
  ts.forEachChild(node, findEmpty)
}
findEmpty(appIconFile)
// The shared controls come first, so a state is drawn as the standard button shows it; then the one-off buttons, most used first.
const RANK = { chip: 0, header: 1, nav: 2, toggle: 3, button: 4 }
for (const [id, { hosts, uses, spin }] of [...contexts].sort()) {
  // An icon drawn without an accent part cannot show an accent change; a file or nav icon keeps its own.
  const kind = id.slice(id.indexOf('/') + 1)
  const accented = id === 'navigation/navAdmin' || (id.startsWith('interface/') && kinds.has(kind) && !carbon.has(kind) && !PLAIN.has(kind))
  const tidy = (name, look, rest, type) => ({ name, color: look.color, ...(accented && look.accent && look.accent !== 'none' ? { accent: look.accent } : {}), ...(look.opacity !== 1 ? { opacity: look.opacity } : {}), ...(look.filter !== rest.filter ? { filter: look.filter || 'none' } : {}), in: type })
  const key = state => JSON.stringify([state.color, state.accent, state.opacity, state.filter])
  const ranked = [...hosts].sort(([a, first], [b, second]) => RANK[first.type] - RANK[second.type] || uses.get(b) - uses.get(a) || a.localeCompare(b))
  const found = new Map() // state name → every look it has, the standard one first
  const add = state => {
    const looks = found.get(state.name) ?? new Map()
    if (!looks.has(key(state))) looks.set(key(state), state)
    found.set(state.name, looks)
  }
  let changes = false
  for (const [hostKey, host] of ranked) {
    const { rest, states: forced } = measured.get(hostKey)
    const variant = host.variant ? host.variant[0].toUpperCase() + host.variant.slice(1) : ''
    const where = host.type === 'chip' ? (host.header ? 'header button' : 'icon button') : host.type === 'header' ? 'header button' : host.type === 'nav' ? 'sidebar' : host.type === 'toggle' ? 'toggle' : 'button'
    const base = tidy(variant || 'Default', rest, rest, where)
    add(base)
    if (variant) changes = true
    for (const state of forced) {
      // A primary or danger button's other states are the plain button's; only its own hover is new.
      if (variant && !['Hover', 'Pressed'].includes(state.name)) continue
      const next = tidy(variant ? `${variant} hover` : state.name, state, rest, where)
      // A change that only the accent carries does not show on an icon without one.
      if (key(next) === key(base)) continue
      add(next)
      changes = true
    }
  }
  if (spin) { add({ name: 'Spinning', color: 'rgb(232, 244, 248)', spin: true, in: 'loading' }); changes = true }
  if (!changes) continue
  // A state that draws the icon exactly as at rest is not a state of the icon.
  const atRest = found.get('Default')?.keys().next().value
  const list = [...found].sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b)).flatMap(([name, looks]) => {
    const shown = [...looks].filter(([look, state]) => name === 'Default' || state.spin || look !== atRest).map(([, state]) => state)
    return shown.length ? [shown.length > 1 ? { ...shown[0], others: shown.length - 1 } : shown[0]] : []
  })
  if (list.some(state => state.name !== 'Default')) states[id] = list
}
// The number stepper swaps to a white drawing under the pointer (canonicalControls.css).
for (const id of ['control/stepper-plus', 'control/stepper-minus']) states[id] = [{ name: 'Hover', color: 'rgb(255, 255, 255)', in: 'number field' }]

const lines = Object.entries(result).map(([id, list]) => `    ${JSON.stringify(id)}: ${JSON.stringify(list)}`).join(',\n')
const stateLines = Object.entries(states).map(([id, list]) => `    ${JSON.stringify(id)}: ${JSON.stringify(list)}`).join(',\n')
const json = `{\n  "pages": ${JSON.stringify(LOCATIONS)},\n  "icons": {\n${lines}\n  },\n  "states": {\n${stateLines}\n  }\n}\n`
fs.writeFileSync(path.join(root, OUTPUT), json)
console.log(`${OUTPUT}: ${Object.keys(result).length} icons from ${files.length} source files; ${Object.keys(states).length} with states, from ${unique.length} controls`)

if (process.argv.includes('--report')) {
  const everywhere = [...kinds].map(kind => `interface/${kind}`)
  console.log('\nApp icons found on no page:', everywhere.filter(id => !usage.has(id)).join(' '))
  console.log('\nStylesheet selectors no component uses:', unmatched)
  console.log(`\nButtons and group headers whose label could not be read from the code (${new Set(unreadLabels).size}):\n  ${[...new Set(unreadLabels)].join('\n  ')}`)
  for (const id of [...evidence.keys()].sort()) console.log(`\n${id} [${(result[id] ?? []).join(', ')}]\n  ${[...evidence.get(id)].slice(0, 6).join('\n  ')}`)
}
