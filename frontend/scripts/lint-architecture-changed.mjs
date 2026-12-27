import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDir = path.resolve(__dirname, '..');
const strictMode = process.argv.includes('--strict');

const IGNORE_PREFIXES = ['dist/', 'coverage/', 'node_modules/'];

function getChangedFiles() {
  const repoRootResult = spawnSync('git', ['rev-parse', '--show-toplevel'], {
    cwd: frontendDir,
    encoding: 'utf8',
  });

  if (repoRootResult.status !== 0) {
    console.error('No se pudo determinar la raíz del repositorio Git.');
    process.exit(repoRootResult.status ?? 1);
  }

  const repoRoot = repoRootResult.stdout.trim();
  const statusResult = spawnSync(
    'git',
    ['status', '--porcelain', '--untracked-files=all', '--', '.'],
    {
      cwd: frontendDir,
      encoding: 'utf8',
    }
  );

  if (statusResult.status !== 0) {
    console.error('No se pudo consultar el estado de Git para lint de arquitectura.');
    process.exit(statusResult.status ?? 1);
  }

  const files = new Set();
  for (const rawLine of statusResult.stdout.split(/\r?\n/)) {
    if (!rawLine || rawLine.length < 4) continue;
    const statusCode = rawLine.slice(0, 2);
    if (statusCode.includes('D')) continue;

    let entryPath = rawLine.slice(3).trim();
    if (entryPath.includes(' -> ')) {
      entryPath = entryPath.split(' -> ').pop().trim();
    }
    entryPath = entryPath.replace(/^"|"$/g, '');

    const absolutePath = path.resolve(repoRoot, entryPath);
    const relativeToFrontend = path.relative(frontendDir, absolutePath).replace(/\\/g, '/');

    if (relativeToFrontend.startsWith('..')) continue;
    if (!/\.(ts|tsx)$/.test(relativeToFrontend)) continue;
    if (IGNORE_PREFIXES.some((prefix) => relativeToFrontend.startsWith(prefix))) continue;
    if (!fs.existsSync(absolutePath)) continue;

    files.add(relativeToFrontend);
  }

  return Array.from(files).sort();
}

const targetFiles = getChangedFiles();

if (targetFiles.length === 0) {
  console.log('Sin archivos .ts/.tsx nuevos o modificados en frontend/. No se requiere lint de arquitectura.');
  process.exit(0);
}

const eslintBin = path.join(frontendDir, 'node_modules', 'eslint', 'bin', 'eslint.js');
if (!fs.existsSync(eslintBin)) {
  console.error('No se encontró ESLint en frontend/node_modules/eslint/bin/eslint.js.');
  process.exit(1);
}

console.log(
  `Ejecutando lint de arquitectura incremental sobre ${targetFiles.length} archivo(s)${strictMode ? ' (modo estricto)' : ''}...`
);

const eslintArgs = [
  eslintBin,
  '--config',
  path.join(frontendDir, 'eslint.architecture.config.js'),
  ...(strictMode ? ['--max-warnings=0'] : []),
  ...targetFiles,
];

const result = spawnSync(process.execPath, eslintArgs, {
  cwd: frontendDir,
  stdio: 'inherit',
});

process.exit(result.status ?? 1);
