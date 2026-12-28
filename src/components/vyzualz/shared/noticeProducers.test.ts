import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

// Every notice card in the app must be given its own message. NoticeCard only says that nothing was recorded when a
// message turns out empty at runtime; it does not write one for the producer.

const SRC = join(process.cwd(), 'src')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return ['__tests__', '__fixtures__', 'layoutLab', 'test'].includes(entry.name) ? [] : sourceFiles(path)
    return /\.tsx$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : []
  })
}

/** Whether a JSX child can put words on the card. A button on its own cannot. */
function saysSomething(node: ts.JsxChild, file: ts.SourceFile): boolean {
  if (ts.isJsxText(node)) return node.text.trim().length > 0
  if (ts.isJsxExpression(node)) {
    const value = node.expression
    if (!value) return false
    return !(ts.isStringLiteralLike(value) && !value.text.trim())
  }
  if (ts.isJsxSelfClosingElement(node)) return false
  if (ts.isJsxElement(node) && /^(button|IconChipButton)$/.test(node.openingElement.tagName.getText(file))) return false
  return node.children.some(child => saysSomething(child, file))
}

function silentCards(path: string): string[] {
  const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const found: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const open = ts.isJsxElement(node) ? node.openingElement : node
      const tag = open.tagName.getText(file)
      const attributes = open.attributes.properties
      // The notice components hand their own props on to NoticeCard.
      const forwards = attributes.some(ts.isJsxSpreadAttribute)
      const silent = tag === 'PostedNotice'
        ? !attributes.some(attribute => ts.isJsxAttribute(attribute) && attribute.name.getText(file) === 'message'
          && attribute.initializer !== undefined && attribute.initializer.getText(file).replace(/["'{}`\s]/g, '') !== '')
        : (tag === 'NoticeCard' || tag === 'DrawerNotice') && !forwards
          && !(ts.isJsxElement(node) && node.children.some(child => saysSomething(child, file)))
      if (silent) found.push(`${relative(SRC, path)}:${file.getLineAndCharacterOfPosition(open.getStart(file)).line + 1}`)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

describe('notice card producers', () => {
  it('gives every card its own message', () => {
    expect(sourceFiles(SRC).flatMap(silentCards)).toEqual([])
  })
})
