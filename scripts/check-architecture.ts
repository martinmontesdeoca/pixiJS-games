import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import ts from 'typescript';

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : entry.name.endsWith('.ts') ? [path] : [];
  }));
  return nested.flat();
}

const files = (await Promise.all(['src', 'server', 'shared'].map(sourceFiles))).flat();
const violations: string[] = [];
let classCount = 0;
let largest = { name: '', lines: 0 };
for (const path of files) {
  const content = await readFile(path, 'utf8');
  const source = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true);
  const normalized = relative('.', path).replaceAll('\\', '/');
  const visit = (node: ts.Node): void => {
    if (ts.isClassDeclaration(node) || ts.isClassExpression(node)) {
      classCount++;
      const start = source.getLineAndCharacterOfPosition(node.getStart(source)).line;
      const end = source.getLineAndCharacterOfPosition(node.getEnd()).line;
      if (end - start + 1 > largest.lines) largest = { name: node.name?.text ?? 'anonymous class', lines: end - start + 1 };
      if (end - start + 1 > 300) violations.push(`${normalized}: ${node.name?.text ?? 'anonymous class'} exceeds 300 lines`);
    }
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const dependency = node.moduleSpecifier.text;
      if (normalized.startsWith('src/application/') && /presentation|infrastructure|pixi\.js|themes/.test(dependency))
        violations.push(`${normalized}: application depends on ${dependency}`);
      if (normalized.startsWith('shared/') && /pixi\.js|node:|\/src\/|\/server\//.test(dependency))
        violations.push(`${normalized}: protocol depends on runtime ${dependency}`);
      if (normalized.startsWith('server/') && /\/src\//.test(dependency))
        violations.push(`${normalized}: server depends on client implementation`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}
if (violations.length) { console.error(violations.join('\n')); process.exitCode = 1; }
else console.log(`Architecture checks passed: ${files.length} files, ${classCount} classes. Largest: ${largest.name} (${largest.lines}/300 lines).`);
