// High-level 8086 Assembly runner:
// 1. Reads an .asm template file (or inline source)
// 2. Replaces {{KEY}} placeholders with live business values
// 3. Assembles the real .asm source using EMU8086's bundled FASM.EXE -> genuine 8086 machine code (.COM)
// 4. Executes the machine code on our real 16-bit Intel 8086 CPU emulator (cpu8086.js)
// 5. Returns stdout output, parsed JSON (if printed), register state, flags, byte size & trace
const fs = require('fs');
const path = require('path');
const { assembleSource, findFasm } = require('./assembler');
const { CPU8086 } = require('./cpu8086');

const ASM_DIR = path.join(__dirname, '..', 'assembly');

function renderTemplate(template, vars = {}) {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{{${k}}}`).join(String(v));
  }
  return out;
}

function runAssemblySource(asmSource, { name = 'job', stdin = '', maxSteps = 500000 } = {}) {
  const start = Date.now();
  const compiled = assembleSource(asmSource, name);
  const cpu = new CPU8086();
  cpu.loadCOM(compiled.binary, stdin);
  const snap = cpu.run(maxSteps);
  const durationMs = Date.now() - start;

  if (snap.error) {
    throw new Error(`8086 execution error in ${name}: ${snap.error}`);
  }

  // Parse key=value lines printed by INT 21H AH=09H/02H output
  const values = {};
  for (const line of snap.output.split(/\r?\n/)) {
    const idx = line.indexOf('=');
    if (idx > 0) {
      const key = line.slice(0, idx).trim();
      const raw = line.slice(idx + 1).trim();
      values[key] = raw;
    }
  }

  return {
    engine: 'FASM 1.64 (from EMU8086) + Intel 8086 CPU Emulator',
    assembler: compiled.assembler,
    program: name,
    machineCodeBytes: compiled.binary.length,
    compilerLog: compiled.compilerLog,
    instructionsExecuted: snap.steps,
    exitCode: snap.exitCode,
    durationMs,
    output: snap.output,
    values,
    registers: snap.registers,
    flags: snap.flags,
    traceSample: snap.traceSample,
  };
}

function runAssemblyFile(filename, vars = {}, opts = {}) {
  const fullPath = path.join(ASM_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Assembly module not found: ${filename}`);
  }
  const raw = fs.readFileSync(fullPath, 'utf8');
  const source = renderTemplate(raw, vars);
  return runAssemblySource(source, { name: path.basename(filename, '.asm'), ...opts });
}

function getEngineStatus() {
  const fasmPath = findFasm();
  return {
    ready: Boolean(fasmPath),
    assembler: fasmPath || null,
    emu8086GuiInstalled: fs.existsSync('C:\\emu8086\\emu8086.exe'),
    mode: fasmPath
      ? 'Real 8086 Machine Code (EMU8086 bundled FASM.EXE + Built-in 16-bit 8086 CPU Emulator)'
      : 'FASM.EXE not found',
  };
}

module.exports = { runAssemblyFile, runAssemblySource, getEngineStatus, ASM_DIR };
