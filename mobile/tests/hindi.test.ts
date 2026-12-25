import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';
import { HINDI, NAMES } from '../i18n/hindi';

const root = path.join(__dirname, '..');
const filesIn = (folder: string) =>
  (fs.readdirSync(path.join(root, folder), { recursive: true }) as string[])
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => path.join(root, folder, name));

function eachNode(file: string, visit: (node: ts.Node, source: ts.SourceFile) => void) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const walk = (node: ts.Node) => {
    visit(node, source);
    ts.forEachChild(node, walk);
  };
  walk(source);
}

const known = (text: string) => {
  const words = text.replace(/( \*|:)$/, '');
  return text in NAMES || text in HINDI || words in HINDI;
};

test('every phrase on the screens and every error has Hindi', () => {
  const missing = new Set<string>();
  const check = (node: ts.Node) => {
    if (ts.isStringLiteral(node) && node.text && !known(node.text)) missing.add(node.text);
    if (ts.isConditionalExpression(node)) [node.whenTrue, node.whenFalse].forEach(check);
    if (ts.isBinaryExpression(node)) check(node.right);
  };
  for (const file of [...filesIn('app'), ...filesIn('components'), ...filesIn('domain')]) {
    eachNode(file, (node, source) => {
      if (ts.isNewExpression(node) && node.expression.getText(source) === 'AppError' && node.arguments) check(node.arguments[0]);
      if (!ts.isCallExpression(node)) return;
      const name = node.expression.getText(source);
      if (name === 'tr') check(node.arguments[0]);
      if (name === 'getErrorMessage') check(node.arguments[1]);
      if (/domain/.test(file) && /\.(min|max|positive|nonnegative|regex|refine|gt|gte)$/.test(name)) node.arguments.slice(-1).forEach(check);
    });
  }
  assert.deepEqual([...missing], []);
});

test('screens have no text outside the translation helper', () => {
  const loose: string[] = [];
  // The first setup screen is where the language is chosen, so it shows both.
  const files = filesIn('app').filter((file) => !file.endsWith(path.join('setup', 'index.tsx')));
  for (const file of files) {
    eachNode(file, (node, source) => {
      const plain =
        (ts.isJsxText(node) && /[A-Za-z\u0900-\u097f]{2}/.test(node.text)) ||
        (ts.isJsxAttribute(node) &&
          ['title', 'subtitle', 'label', 'placeholder'].includes(node.name.getText(source)) &&
          !!node.initializer &&
          ts.isStringLiteral(node.initializer) &&
          /[A-Za-z\u0900-\u097f]{2}/.test(node.initializer.text));
      // Words picked inside braces or kept in a list, such as {n === 1 ? 'customer' : 'customers'}.
      const inTag = (at: ts.Node): boolean =>
        ts.isConditionalExpression(at.parent) || ts.isParenthesizedExpression(at.parent)
          ? inTag(at.parent)
          : ts.isJsxExpression(at.parent) && ts.isJsxElement(at.parent.parent);
      const named =
        ts.isPropertyAssignment(node.parent ?? node) &&
        /^(label|title)$/.test((node.parent as ts.PropertyAssignment).name.getText(source)) &&
        (node.parent as ts.PropertyAssignment).initializer === node;
      const picked =
        ts.isStringLiteral(node) && /[A-Za-z\u0900-\u097f]{2}/.test(node.text) && (named ? !known(node.text) : inTag(node));
      const languageName = ts.isStringLiteral(node) && ['हिन्दी', 'English'].includes(node.text);
      if (plain || (picked && !languageName)) loose.push(`${path.relative(root, file)}: ${node.getText(source).trim()}`);
    });
  }
  assert.deepEqual(loose, []);
});
