// Calls EMU8086's bundled Flat Assembler (FASM.EXE) to assemble genuine 16-bit 8086 .asm source
// into real .COM binary machine code bytes.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const CANDIDATE_FASM_PATHS = [
  process.env.FASM_PATH,
  'C:\\emu8086\\fasm\\FASM.EXE',
  'C:\\Program Files (x86)\\emu8086\\fasm\\FASM.EXE',
  'C:\\Program Files\\emu8086\\fasm\\FASM.EXE',
].filter(Boolean);

function findFasm() {
  for (const p of CANDIDATE_FASM_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const BUILD_DIR = path.join(__dirname, '..', 'build');

function ensureBuildDir() {
  if (!fs.existsSync(BUILD_DIR)) fs.mkdirSync(BUILD_DIR, { recursive: true });
}

function assembleSource(asmSource, jobName = 'program') {
  const fasmPath = findFasm();
  if (!fasmPath) {
    throw new Error(
      'FASM.EXE (bundled with EMU8086) was not found. Checked: ' + CANDIDATE_FASM_PATHS.join(', ')
    );
  }
  ensureBuildDir();
  const safeName = jobName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const unique = `${safeName}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const asmFile = path.join(BUILD_DIR, `${unique}.asm`);
  const comFile = path.join(BUILD_DIR, `${unique}.com`);

  // EMU8086's IDE pre-parses `#fasm#` before invoking FASM.EXE; strip it when calling FASM.EXE directly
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
    return { binary, asmFile, comFile, compilerLog: compilerLog.trim(), assembler: fasmPath };
  } catch (err) {
    const details = [err.stdout, err.stderr, err.message].filter(Boolean).join('\n').trim();
    throw new Error(`FASM assembly failed for ${jobName}: ${details}`);
  } finally {
    // Keep build folder tidy after reading machine code bytes
    try { if (fs.existsSync(asmFile)) fs.unlinkSync(asmFile); } catch {}
    try { if (fs.existsSync(comFile)) fs.unlinkSync(comFile); } catch {}
  }
}

module.exports = { assembleSource, findFasm };
