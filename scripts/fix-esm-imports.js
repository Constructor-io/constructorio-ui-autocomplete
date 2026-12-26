/*
 * tsc keeps relative import paths exactly as written in src, so lib/mjs ends up with
 * imports like `./components/Autocomplete/CioAutocomplete/CioAutocomplete`. Bundlers resolve
 * those, but Node's ESM loader requires the full file path, so `import` of the package fails
 * with ERR_MODULE_NOT_FOUND. This rewrites each relative specifier in lib/mjs to point at the
 * actual file (`.js` or `/index.js`) and marks the folder as ESM so Node doesn't load it as
 * CommonJS.
 *
 * https://nodejs.org/api/esm.html#mandatory-file-extensions
 */
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const esmDir = path.resolve(__dirname, '..', 'lib', 'mjs');

function resolveSpecifier(file, specifier) {
  if (!/^\.\.?(\/|$)/.test(specifier) || /\.(c|m)?js$/.test(specifier)) return specifier;

  const from = path.relative(esmDir, file);
  if (/\.(json|css)$/.test(specifier)) {
    throw new Error(`Node can't import "${specifier}" (imported from ${from}) as ESM`);
  }

  const target = path.resolve(path.dirname(file), specifier);
  const isDirectory = /(^|\/)\.\.?$|\/$/.test(specifier);
  const base = specifier.replace(/\/$/, '');
  if (!isDirectory && fs.existsSync(`${target}.js`)) return `${base}.js`;
  if (fs.existsSync(path.join(target, 'index.js'))) return `${base}/index.js`;

  throw new Error(`Cannot resolve "${specifier}" imported from ${from}`);
}

// Module specifiers of import/export declarations and import() calls. Strings and comments
// that merely look like imports are left alone.
function findSpecifiers(sourceFile) {
  const specifiers = [];
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        specifiers.push(node.moduleSpecifier);
      }
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length > 0 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      specifiers.push(node.arguments[0]);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return specifiers;
}

function listJsFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return listJsFiles(entryPath);
    return entry.name.endsWith('.js') ? [entryPath] : [];
  });
}

let rewritten = 0;

listJsFiles(esmDir).forEach((file) => {
  const source = fs.readFileSync(file, 'utf8');
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.JS
  );
  let output = source;

  // Replace from the end of the file so earlier positions stay valid.
  findSpecifiers(sourceFile)
    .reverse()
    .forEach((literal) => {
      const resolved = resolveSpecifier(file, literal.text);
      if (resolved === literal.text) return;
      const start = literal.getStart(sourceFile) + 1;
      const end = literal.getEnd() - 1;
      output = output.slice(0, start) + resolved + output.slice(end);
      rewritten += 1;
    });

  if (output !== source) fs.writeFileSync(file, output);
});

fs.writeFileSync(path.join(esmDir, 'package.json'), `${JSON.stringify({ type: 'module' })}\n`);

console.log(`fix-esm-imports: rewrote ${rewritten} relative imports in lib/mjs`);
