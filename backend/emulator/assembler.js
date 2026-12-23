```javascript
// Calls FASM to assemble genuine 16-bit 8086 .asm source
// into real .COM binary machine code bytes.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const IS_LINUX = process.platform === 'linux';

const LINUX_FASM_PATH = path.join(__dirname, '..', 'bin', 'fasm.x64');

const CANDIDATE_FASM_PATHS = IS_LINUX
  ? [
      process.env.FASM_PATH,
      LINUX_FASM_PATH,
      path.join(__dirname, '..', 'bin', 'fasm'),
    ].filter(Boolean)
  : [
      process.env.FASM_PATH,
      'C:\\emu8086\\fasm\\FASM.EXE',
      'C:\\Program Files (x86)\\emu8086\\fasm\\FASM.EXE',
      'C:\\Program Files\\emu8086\\fasm\\FASM.EXE',
    ].filter(Boolean);

function findFasm() {
  for (const p of CANDIDATE_FASM_PATHS) {
    if (fs.existsSync(p)) {
      if (IS_LINUX) {
        try {
          fs.chmodSync(p, 0o755);
        } catch (err) {
          console.error('Could not set FASM permissions:', err.message);
        }
      }
      return p;
    }
  }
  return null;
}

const BUILD_DIR = path.join(__dirname, '..', 'build');

function ensureBuildDir() {
  if (!fs.existsSync(BUILD_DIR)) {
    fs.mkdirSync(BUILD_DIR, { recursive: true });
  }
}

function assembleSource(asmSource, jobName = 'program') {
  const fasmPath = findFasm();

  if (!fasmPath) {
    throw new Error(
      'FASM was not found. Checked: ' + CANDIDATE_FASM_PATHS.join(', ')
    );
  }

  ensureBuildDir();

  const safeName = jobName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const unique = `${safeName}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

  const asmFile = path.join(BUILD_DIR, `${unique}.asm`);
  const comFile = path.join(BUILD_DIR, `${unique}.com`);

  // Remove EMU8086 IDE preprocessor directive before assembling.
  const fasmReadySource = asmSource.replace(/^\s*#fasm#\s*\r?\n/i, '');

  fs.writeFileSync(asmFile, fasmReadySource, 'utf8');

  let compilerLog = '';

  try {
    compilerLog = execFileSync(fasmPath, [asmFile, comFile], {
      encoding: 'utf8',
      timeout: 10000,
      windowsHide: true,
    });

    const binary = fs.readFileSync(comFile);

    return {
      binary,
      asmFile,
      comFile,
      compilerLog: compilerLog.trim(),
      assembler: fasmPath,
    };
  } catch (err) {
    const details = [
      err.stdout,
      err.stderr,
      err.message,
    ].filter(Boolean).join('\n').trim();

    throw new Error(`FASM assembly failed for ${jobName}: ${details}`);
  } finally {
    try {
      if (fs.existsSync(asmFile)) fs.unlinkSync(asmFile);
    } catch {}

    try {
      if (fs.existsSync(comFile)) fs.unlinkSync(comFile);
    } catch {}
  }
}

module.exports = { assembleSource, findFasm };
```