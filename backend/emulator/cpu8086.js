// Authentic 16-bit Intel 8086 Machine-Code CPU Emulator
// Executes genuine FASM-assembled 8086 .COM flat binaries in a 1 MB segmented memory space.
// Implements the registers, flags, instructions, and INT 21H DOS services from Emu8086-1.pptx.

const FLAG_CF = 0x0001;
const FLAG_PF = 0x0004;
const FLAG_AF = 0x0010;
const FLAG_ZF = 0x0040;
const FLAG_SF = 0x0080;
const FLAG_IF = 0x0200;
const FLAG_DF = 0x0400;
const FLAG_OF = 0x0800;

function parity8(v) {
  let x = v & 0xFF;
  x ^= x >> 4;
  x ^= x >> 2;
  x ^= x >> 1;
  return (~x) & 1; // 1 = even parity
}

function s8(v) {
  const b = v & 0xFF;
  return b >= 0x80 ? b - 0x100 : b;
}

function s16(v) {
  const w = v & 0xFFFF;
  return w >= 0x8000 ? w - 0x10000 : w;
}

function hex4(v) {
  return (v & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
}

class CPU8086 {
  constructor() {
    this.mem = new Uint8Array(1024 * 1024); // 1 MB real-mode memory
    this.reset();
  }

  reset() {
    this.mem.fill(0);
    // 16-bit registers: AX, CX, DX, BX, SP, BP, SI, DI (index matches Intel opcode encoding)
    this.regs = new Uint16Array(8);
    // Segment registers: ES, CS, SS, DS (index matches Intel opcode encoding)
    this.segs = new Uint16Array(4);
    this.ip = 0x0100;
    this.flags = 0x0202; // Bit 1 always 1, IF=1
    this.halted = false;
    this.exitCode = 0;
    this.output = '';
    this.input = '';
    this.inputPos = 0;
    this.steps = 0;
    this.error = null;
    this.trace = [];
  }

  // Named register getters/setters
  get AX() { return this.regs[0]; } set AX(v) { this.regs[0] = v & 0xFFFF; }
  get CX() { return this.regs[1]; } set CX(v) { this.regs[1] = v & 0xFFFF; }
  get DX() { return this.regs[2]; } set DX(v) { this.regs[2] = v & 0xFFFF; }
  get BX() { return this.regs[3]; } set BX(v) { this.regs[3] = v & 0xFFFF; }
  get SP() { return this.regs[4]; } set SP(v) { this.regs[4] = v & 0xFFFF; }
  get BP() { return this.regs[5]; } set BP(v) { this.regs[5] = v & 0xFFFF; }
  get SI() { return this.regs[6]; } set SI(v) { this.regs[6] = v & 0xFFFF; }
  get DI() { return this.regs[7]; } set DI(v) { this.regs[7] = v & 0xFFFF; }

  get ES() { return this.segs[0]; } set ES(v) { this.segs[0] = v & 0xFFFF; }
  get CS() { return this.segs[1]; } set CS(v) { this.segs[1] = v & 0xFFFF; }
  get SS() { return this.segs[2]; } set SS(v) { this.segs[2] = v & 0xFFFF; }
  get DS() { return this.segs[3]; } set DS(v) { this.segs[3] = v & 0xFFFF; }

  getReg8(idx) {
    const r = this.regs[idx & 3];
    return idx < 4 ? (r & 0xFF) : ((r >> 8) & 0xFF);
  }
  setReg8(idx, v) {
    const r = this.regs[idx & 3];
    const b = v & 0xFF;
    this.regs[idx & 3] = idx < 4 ? ((r & 0xFF00) | b) : ((r & 0x00FF) | (b << 8));
  }
  getReg(idx, w) { return w ? this.regs[idx] : this.getReg8(idx); }
  setReg(idx, v, w) { if (w) this.regs[idx] = v & 0xFFFF; else this.setReg8(idx, v); }

  getFlag(mask) { return (this.flags & mask) !== 0; }
  setFlag(mask, val) { if (val) this.flags |= mask; else this.flags &= ~mask; }

  phys(seg, off) { return (((seg & 0xFFFF) << 4) + (off & 0xFFFF)) & 0xFFFFF; }
  readByte(seg, off) { return this.mem[this.phys(seg, off)]; }
  writeByte(seg, off, v) { this.mem[this.phys(seg, off)] = v & 0xFF; }
  readWord(seg, off) {
    return this.readByte(seg, off) | (this.readByte(seg, (off + 1) & 0xFFFF) << 8);
  }
  writeWord(seg, off, v) {
    this.writeByte(seg, off, v & 0xFF);
    this.writeByte(seg, (off + 1) & 0xFFFF, (v >> 8) & 0xFF);
  }

  fetch8() {
    const b = this.readByte(this.CS, this.ip);
    this.ip = (this.ip + 1) & 0xFFFF;
    return b;
  }
  fetch16() {
    const lo = this.fetch8();
    const hi = this.fetch8();
    return lo | (hi << 8);
  }

  push16(v) {
    this.SP = (this.SP - 2) & 0xFFFF;
    this.writeWord(this.SS, this.SP, v);
  }
  pop16() {
    const v = this.readWord(this.SS, this.SP);
    this.SP = (this.SP + 2) & 0xFFFF;
    return v;
  }

  loadCOM(binary, stdin = '', segment = 0x0100) {
    this.reset();
    this.CS = segment;
    this.DS = segment;
    this.SS = segment;
    this.ES = segment;
    this.ip = 0x0100;
    this.SP = 0xFFFE;
    this.input = stdin || '';
    this.inputPos = 0;
    // PSP: offset 0x0000 = INT 20H (program terminate) so RET at top level halts cleanly
    this.writeByte(segment, 0x0000, 0xCD);
    this.writeByte(segment, 0x0001, 0x20);
    // Push return address 0x0000 on stack (standard DOS .COM startup)
    this.push16(0x0000);
    // Load binary at seg:0100h
    for (let i = 0; i < binary.length; i++) {
      this.writeByte(segment, 0x0100 + i, binary[i]);
    }
  }

  // Flag helpers
  setZSP(val, w) {
    const mask = w ? 0xFFFF : 0xFF;
    const sign = w ? 0x8000 : 0x80;
    const r = val & mask;
    this.setFlag(FLAG_ZF, r === 0);
    this.setFlag(FLAG_SF, (r & sign) !== 0);
    this.setFlag(FLAG_PF, parity8(r) === 1);
  }

  aluAdd(a, b, carryIn, w) {
    const mask = w ? 0xFFFF : 0xFF;
    const sign = w ? 0x8000 : 0x80;
    const ua = a & mask, ub = b & mask, c = carryIn ? 1 : 0;
    const sum = ua + ub + c;
    const r = sum & mask;
    this.setFlag(FLAG_CF, sum > mask);
    this.setFlag(FLAG_AF, ((ua & 0x0F) + (ub & 0x0F) + c) > 0x0F);
    this.setFlag(FLAG_OF, (((ua ^ r) & (ub ^ r)) & sign) !== 0);
    this.setZSP(r, w);
    return r;
  }

  aluSub(a, b, borrowIn, w) {
    const mask = w ? 0xFFFF : 0xFF;
    const sign = w ? 0x8000 : 0x80;
    const ua = a & mask, ub = b & mask, c = borrowIn ? 1 : 0;
    const diff = ua - ub - c;
    const r = diff & mask;
    this.setFlag(FLAG_CF, diff < 0);
    this.setFlag(FLAG_AF, ((ua & 0x0F) - (ub & 0x0F) - c) < 0);
    this.setFlag(FLAG_OF, (((ua ^ ub) & (ua ^ r)) & sign) !== 0);
    this.setZSP(r, w);
    return r;
  }

  aluLogic(r, w) {
    this.setFlag(FLAG_CF, false);
    this.setFlag(FLAG_OF, false);
    this.setFlag(FLAG_AF, false);
    this.setZSP(r, w);
    return r & (w ? 0xFFFF : 0xFF);
  }

  aluOp(op, a, b, w) {
    switch (op) {
      case 0: return this.aluAdd(a, b, 0, w);
      case 1: return this.aluLogic(a | b, w);
      case 2: return this.aluAdd(a, b, this.getFlag(FLAG_CF) ? 1 : 0, w);
      case 3: return this.aluSub(a, b, this.getFlag(FLAG_CF) ? 1 : 0, w);
      case 4: return this.aluLogic(a & b, w);
      case 5: return this.aluSub(a, b, 0, w);
      case 6: return this.aluLogic(a ^ b, w);
      case 7: this.aluSub(a, b, 0, w); return a; // CMP
      default: throw new Error(`Unknown ALU op ${op}`);
    }
  }

  shiftRotate(op, val, count, w) {
    const bits = w ? 16 : 8;
    const mask = w ? 0xFFFF : 0xFF;
    const sign = w ? 0x8000 : 0x80;
    let r = val & mask;
    let cnt = count & 0xFF;
    if (cnt === 0) return r;

    const origCnt = cnt;
    for (let i = 0; i < cnt; i++) {
      let cf = this.getFlag(FLAG_CF) ? 1 : 0;
      if (op === 0) { // ROL
        const msb = (r & sign) ? 1 : 0;
        r = ((r << 1) | msb) & mask;
        this.setFlag(FLAG_CF, msb === 1);
        if (origCnt === 1) this.setFlag(FLAG_OF, ((r & sign) ? 1 : 0) !== msb);
      } else if (op === 1) { // ROR
        const lsb = r & 1;
        r = ((r >> 1) | (lsb << (bits - 1))) & mask;
        this.setFlag(FLAG_CF, lsb === 1);
        if (origCnt === 1) this.setFlag(FLAG_OF, (((r >> (bits - 1)) ^ (r >> (bits - 2))) & 1) === 1);
      } else if (op === 2) { // RCL
        const msb = (r & sign) ? 1 : 0;
        r = ((r << 1) | cf) & mask;
        this.setFlag(FLAG_CF, msb === 1);
        if (origCnt === 1) this.setFlag(FLAG_OF, ((r & sign) ? 1 : 0) !== msb);
      } else if (op === 3) { // RCR
        const lsb = r & 1;
        const oldMsb = (r & sign) ? 1 : 0;
        r = ((r >> 1) | (cf << (bits - 1))) & mask;
        this.setFlag(FLAG_CF, lsb === 1);
        if (origCnt === 1) this.setFlag(FLAG_OF, oldMsb !== cf);
      } else if (op === 4 || op === 6) { // SHL / SAL
        const msb = (r & sign) ? 1 : 0;
        r = (r << 1) & mask;
        this.setFlag(FLAG_CF, msb === 1);
        if (origCnt === 1) this.setFlag(FLAG_OF, ((r & sign) ? 1 : 0) !== msb);
        this.setZSP(r, w);
      } else if (op === 5) { // SHR
        const lsb = r & 1;
        const oldMsb = (r & sign) ? 1 : 0;
        r = (r >> 1) & mask;
        this.setFlag(FLAG_CF, lsb === 1);
        if (origCnt === 1) this.setFlag(FLAG_OF, oldMsb === 1);
        this.setZSP(r, w);
      } else if (op === 7) { // SAR
        const lsb = r & 1;
        const oldMsb = r & sign;
        r = ((r >> 1) | oldMsb) & mask;
        this.setFlag(FLAG_CF, lsb === 1);
        if (origCnt === 1) this.setFlag(FLAG_OF, false);
        this.setZSP(r, w);
      }
    }
    return r;
  }

  decodeModRM(segOverride) {
    const modrm = this.fetch8();
    const mod = (modrm >> 6) & 3;
    const reg = (modrm >> 3) & 7;
    const rm = modrm & 7;
    if (mod === 3) {
      return { mod, reg, rm, isReg: true, seg: 0, off: 0 };
    }
    let off = 0;
    let defaultSeg = this.DS;
    if (mod === 0 && rm === 6) {
      off = this.fetch16();
    } else {
      switch (rm) {
        case 0: off = this.BX + this.SI; break;
        case 1: off = this.BX + this.DI; break;
        case 2: off = this.BP + this.SI; defaultSeg = this.SS; break;
        case 3: off = this.BP + this.DI; defaultSeg = this.SS; break;
        case 4: off = this.SI; break;
        case 5: off = this.DI; break;
        case 6: off = this.BP; defaultSeg = this.SS; break;
        case 7: off = this.BX; break;
      }
      if (mod === 1) off += s8(this.fetch8());
      else if (mod === 2) off += s16(this.fetch16());
    }
    const seg = segOverride !== null ? segOverride : defaultSeg;
    return { mod, reg, rm, isReg: false, seg, off: off & 0xFFFF };
  }

  readRM(m, w) {
    if (m.isReg) return this.getReg(m.rm, w);
    return w ? this.readWord(m.seg, m.off) : this.readByte(m.seg, m.off);
  }
  writeRM(m, val, w) {
    if (m.isReg) this.setReg(m.rm, val, w);
    else if (w) this.writeWord(m.seg, m.off, val);
    else this.writeByte(m.seg, m.off, val);
  }

  checkCond(cc) {
    const cf = this.getFlag(FLAG_CF);
    const zf = this.getFlag(FLAG_ZF);
    const sf = this.getFlag(FLAG_SF);
    const of = this.getFlag(FLAG_OF);
    const pf = this.getFlag(FLAG_PF);
    switch (cc & 0x0F) {
      case 0x0: return of;                  // JO
      case 0x1: return !of;                 // JNO
      case 0x2: return cf;                  // JB / JC / JNAE
      case 0x3: return !cf;                 // JAE / JNC / JNB
      case 0x4: return zf;                  // JE / JZ
      case 0x5: return !zf;                 // JNE / JNZ
      case 0x6: return cf || zf;            // JBE / JNA
      case 0x7: return !cf && !zf;          // JA / JNBE
      case 0x8: return sf;                  // JS
      case 0x9: return !sf;                 // JNS
      case 0xA: return pf;                  // JP / JPE
      case 0xB: return !pf;                 // JNP / JPO
      case 0xC: return sf !== of;           // JL / JNGE
      case 0xD: return sf === of;           // JGE / JNL
      case 0xE: return zf || (sf !== of);   // JLE / JNG
      case 0xF: return !zf && (sf === of);  // JG / JNLE
      default: return false;
    }
  }

  readInputChar() {
    if (this.inputPos < this.input.length) {
      return this.input.charCodeAt(this.inputPos++) & 0xFF;
    }
    return 0x0D; // CR (Enter) when buffer exhausted
  }

  handleInt(vec) {
    if (vec === 0x20) {
      this.halted = true;
      this.exitCode = 0;
      return;
    }
    if (vec === 0x16) {
      // BIOS keyboard wait (non-blocking in server mode)
      const ah = (this.AX >> 8) & 0xFF;
      if (ah === 0x00) {
        this.AX = (this.AX & 0xFF00) | this.readInputChar();
      }
      return;
    }
    if (vec !== 0x21) return;

    const ah = (this.AX >> 8) & 0xFF;
    switch (ah) {
      case 0x01: { // Read char with echo -> AL
        const ch = this.readInputChar();
        this.setReg8(0, ch);
        this.output += String.fromCharCode(ch);
        break;
      }
      case 0x02: { // Display char in DL
        const ch = this.DX & 0xFF;
        this.output += String.fromCharCode(ch);
        this.setReg8(0, ch);
        break;
      }
      case 0x08: { // Read char without echo -> AL
        const ch = this.readInputChar();
        this.setReg8(0, ch);
        break;
      }
      case 0x09: { // Print $-terminated string at DS:DX
        let off = this.DX;
        let guard = 0;
        while (guard++ < 4096) {
          const ch = this.readByte(this.DS, off);
          if (ch === 0x24) break; // '$'
          this.output += String.fromCharCode(ch);
          off = (off + 1) & 0xFFFF;
        }
        break;
      }
      case 0x0A: { // Buffered line input at DS:DX
        const maxLen = this.readByte(this.DS, this.DX);
        let count = 0;
        while (count < maxLen - 1 && this.inputPos < this.input.length) {
          const ch = this.input.charCodeAt(this.inputPos++) & 0xFF;
          if (ch === 0x0A || ch === 0x0D) break;
          this.writeByte(this.DS, (this.DX + 2 + count) & 0xFFFF, ch);
          count++;
        }
        this.writeByte(this.DS, (this.DX + 1) & 0xFFFF, count);
        this.writeByte(this.DS, (this.DX + 2 + count) & 0xFFFF, 0x0D);
        break;
      }
      case 0x0C: { // Clear buffer and run input fn in AL
        const fn = this.AX & 0xFF;
        if (fn === 0x01 || fn === 0x08 || fn === 0x0A) {
          this.setReg8(4, fn);
          this.handleInt(0x21);
        }
        break;
      }
      case 0x4C: { // Exit program with return code in AL
        this.exitCode = this.AX & 0xFF;
        this.halted = true;
        break;
      }
      default:
        break;
    }
  }

  step() {
    if (this.halted) return;
    let segOverride = null;
    let repMode = 0; // 0=none, 1=REPNE(F2), 2=REPE/REP(F3)
    let op;
    const startIP = this.ip;

    // Decode prefixes
    while (true) {
      op = this.fetch8();
      if (op === 0x26) segOverride = this.ES;
      else if (op === 0x2E) segOverride = this.CS;
      else if (op === 0x36) segOverride = this.SS;
      else if (op === 0x3E) segOverride = this.DS;
      else if (op === 0xF2) repMode = 1;
      else if (op === 0xF3) repMode = 2;
      else if (op === 0xF0) { /* LOCK */ }
      else break;
    }

    if (this.trace.length < 40) {
      this.trace.push(`${hex4(this.CS)}:${hex4(startIP)} OP=${op.toString(16).toUpperCase().padStart(2, '0')} AX=${hex4(this.AX)} BX=${hex4(this.BX)} CX=${hex4(this.CX)} DX=${hex4(this.DX)}`);
    }

    this.steps++;

    // ALU r/m, reg and reg, r/m and AL/AX, imm (0x00..0x3F excluding segment prefixes & DAA/AAA/etc.)
    if ((op & 0xC0) === 0x00 && (op & 0x07) < 6) {
      const alu = (op >> 3) & 7;
      const d = (op >> 1) & 1;
      const w = op & 1;
      if ((op & 0x06) === 0x04) {
        // ALU AL/AX, imm
        const imm = w ? this.fetch16() : this.fetch8();
        const a = this.getReg(0, w);
        const r = this.aluOp(alu, a, imm, w);
        if (alu !== 7) this.setReg(0, r, w);
      } else {
        const m = this.decodeModRM(segOverride);
        const a = d ? this.getReg(m.reg, w) : this.readRM(m, w);
        const b = d ? this.readRM(m, w) : this.getReg(m.reg, w);
        const r = this.aluOp(alu, a, b, w);
        if (alu !== 7) {
          if (d) this.setReg(m.reg, r, w);
          else this.writeRM(m, r, w);
        }
      }
      return;
    }

    // PUSH/POP segment registers
    if (op === 0x06) { this.push16(this.ES); return; }
    if (op === 0x07) { this.ES = this.pop16(); return; }
    if (op === 0x0E) { this.push16(this.CS); return; }
    if (op === 0x16) { this.push16(this.SS); return; }
    if (op === 0x17) { this.SS = this.pop16(); return; }
    if (op === 0x1E) { this.push16(this.DS); return; }
    if (op === 0x1F) { this.DS = this.pop16(); return; }

    // Two-byte opcode escape (0x0F 0x80..0x8F near Jcc)
    if (op === 0x0F) {
      const op2 = this.fetch8();
      if (op2 >= 0x80 && op2 <= 0x8F) {
        const rel = s16(this.fetch16());
        if (this.checkCond(op2 & 0x0F)) this.ip = (this.ip + rel) & 0xFFFF;
        return;
      }
      throw new Error(`Unsupported 0F opcode: 0F ${op2.toString(16).toUpperCase()} at IP=${hex4(startIP)}`);
    }

    // INC r16 (0x40..0x47)
    if (op >= 0x40 && op <= 0x47) {
      const r = op & 7;
      const oldCF = this.getFlag(FLAG_CF);
      this.regs[r] = this.aluAdd(this.regs[r], 1, 0, 1);
      this.setFlag(FLAG_CF, oldCF);
      return;
    }
    // DEC r16 (0x48..0x4F)
    if (op >= 0x48 && op <= 0x4F) {
      const r = op & 7;
      const oldCF = this.getFlag(FLAG_CF);
      this.regs[r] = this.aluSub(this.regs[r], 1, 0, 1);
      this.setFlag(FLAG_CF, oldCF);
      return;
    }
    // PUSH r16 (0x50..0x57)
    if (op >= 0x50 && op <= 0x57) { this.push16(this.regs[op & 7]); return; }
    // POP r16 (0x58..0x5F)
    if (op >= 0x58 && op <= 0x5F) { this.regs[op & 7] = this.pop16(); return; }

    // Jcc short (0x70..0x7F)
    if (op >= 0x70 && op <= 0x7F) {
      const rel = s8(this.fetch8());
      if (this.checkCond(op & 0x0F)) this.ip = (this.ip + rel) & 0xFFFF;
      return;
    }

    // Group 1: ALU r/m, imm (0x80..0x83)
    if (op >= 0x80 && op <= 0x83) {
      const w = op & 1;
      const m = this.decodeModRM(segOverride);
      const imm = (op === 0x81) ? this.fetch16() : (op === 0x83 ? (s8(this.fetch8()) & 0xFFFF) : this.fetch8());
      const a = this.readRM(m, w);
      const r = this.aluOp(m.reg, a, imm, w);
      if (m.reg !== 7) this.writeRM(m, r, w);
      return;
    }

    // TEST r/m, r (0x84, 0x85)
    if (op === 0x84 || op === 0x85) {
      const w = op & 1;
      const m = this.decodeModRM(segOverride);
      this.aluLogic(this.readRM(m, w) & this.getReg(m.reg, w), w);
      return;
    }

    // XCHG r/m, r (0x86, 0x87)
    if (op === 0x86 || op === 0x87) {
      const w = op & 1;
      const m = this.decodeModRM(segOverride);
      const a = this.readRM(m, w);
      const b = this.getReg(m.reg, w);
      this.writeRM(m, b, w);
      this.setReg(m.reg, a, w);
      return;
    }

    // MOV r/m, r / r, r/m (0x88..0x8B)
    if (op >= 0x88 && op <= 0x8B) {
      const d = (op >> 1) & 1;
      const w = op & 1;
      const m = this.decodeModRM(segOverride);
      if (d) this.setReg(m.reg, this.readRM(m, w), w);
      else this.writeRM(m, this.getReg(m.reg, w), w);
      return;
    }

    // MOV r/m16, sreg (0x8C)
    if (op === 0x8C) {
      const m = this.decodeModRM(segOverride);
      this.writeRM(m, this.segs[m.reg & 3], 1);
      return;
    }

    // LEA r16, m (0x8D)
    if (op === 0x8D) {
      const m = this.decodeModRM(segOverride);
      this.regs[m.reg] = m.off;
      return;
    }

    // MOV sreg, r/m16 (0x8E)
    if (op === 0x8E) {
      const m = this.decodeModRM(segOverride);
      this.segs[m.reg & 3] = this.readRM(m, 1);
      return;
    }

    // POP r/m16 (0x8F)
    if (op === 0x8F) {
      const m = this.decodeModRM(segOverride);
      this.writeRM(m, this.pop16(), 1);
      return;
    }

    // NOP / XCHG AX, r16 (0x90..0x97)
    if (op >= 0x90 && op <= 0x97) {
      const r = op & 7;
      if (r !== 0) { const t = this.AX; this.AX = this.regs[r]; this.regs[r] = t; }
      return;
    }

    // CBW / CWD
    if (op === 0x98) { this.AX = s8(this.AX & 0xFF) & 0xFFFF; return; }
    if (op === 0x99) { this.DX = (this.AX & 0x8000) ? 0xFFFF : 0x0000; return; }

    // PUSHF / POPF / SAHF / LAHF
    if (op === 0x9C) { this.push16(this.flags); return; }
    if (op === 0x9D) { this.flags = (this.pop16() & 0x0FD5) | 0x0002; return; }
    if (op === 0x9E) { this.flags = (this.flags & 0xFF00) | (this.getReg8(4) & 0xD5) | 0x0002; return; }
    if (op === 0x9F) { this.setReg8(4, this.flags & 0xFF); return; }

    // MOV AL/AX, moffs (0xA0, 0xA1) & MOV moffs, AL/AX (0xA2, 0xA3)
    if (op >= 0xA0 && op <= 0xA3) {
      const w = op & 1;
      const off = this.fetch16();
      const seg = segOverride !== null ? segOverride : this.DS;
      if (op < 0xA2) this.setReg(0, w ? this.readWord(seg, off) : this.readByte(seg, off), w);
      else if (w) this.writeWord(seg, off, this.AX);
      else this.writeByte(seg, off, this.AX & 0xFF);
      return;
    }

    // String instructions (0xA4..0xA7, 0xAA..0xAF) with optional REP/REPE/REPNE
    if ((op >= 0xA4 && op <= 0xA7) || (op >= 0xAA && op <= 0xAF)) {
      const w = op & 1;
      const inc = (this.getFlag(FLAG_DF) ? -1 : 1) * (w ? 2 : 1);
      const srcSeg = segOverride !== null ? segOverride : this.DS;
      const runOnce = () => {
        if (op === 0xA4 || op === 0xA5) { // MOVSB/MOVSW
          const v = w ? this.readWord(srcSeg, this.SI) : this.readByte(srcSeg, this.SI);
          if (w) this.writeWord(this.ES, this.DI, v); else this.writeByte(this.ES, this.DI, v);
          this.SI = (this.SI + inc) & 0xFFFF;
          this.DI = (this.DI + inc) & 0xFFFF;
        } else if (op === 0xA6 || op === 0xA7) { // CMPSB/CMPSW
          const a = w ? this.readWord(srcSeg, this.SI) : this.readByte(srcSeg, this.SI);
          const b = w ? this.readWord(this.ES, this.DI) : this.readByte(this.ES, this.DI);
          this.aluSub(a, b, 0, w);
          this.SI = (this.SI + inc) & 0xFFFF;
          this.DI = (this.DI + inc) & 0xFFFF;
        } else if (op === 0xAA || op === 0xAB) { // STOSB/STOSW
          const v = this.getReg(0, w);
          if (w) this.writeWord(this.ES, this.DI, v); else this.writeByte(this.ES, this.DI, v);
          this.DI = (this.DI + inc) & 0xFFFF;
        } else if (op === 0xAC || op === 0xAD) { // LODSB/LODSW
          const v = w ? this.readWord(srcSeg, this.SI) : this.readByte(srcSeg, this.SI);
          this.setReg(0, v, w);
          this.SI = (this.SI + inc) & 0xFFFF;
        } else if (op === 0xAE || op === 0xAF) { // SCASB/SCASW
          const a = this.getReg(0, w);
          const b = w ? this.readWord(this.ES, this.DI) : this.readByte(this.ES, this.DI);
          this.aluSub(a, b, 0, w);
          this.DI = (this.DI + inc) & 0xFFFF;
        }
      };
      if (repMode === 0) {
        runOnce();
      } else {
        const isCmp = (op === 0xA6 || op === 0xA7 || op === 0xAE || op === 0xAF);
        while (this.CX !== 0) {
          runOnce();
          this.CX = (this.CX - 1) & 0xFFFF;
          if (isCmp) {
            if (repMode === 2 && !this.getFlag(FLAG_ZF)) break; // REPE/REPZ
            if (repMode === 1 && this.getFlag(FLAG_ZF)) break;  // REPNE/REPNZ
          }
        }
      }
      return;
    }

    // TEST AL/AX, imm (0xA8, 0xA9)
    if (op === 0xA8 || op === 0xA9) {
      const w = op & 1;
      const imm = w ? this.fetch16() : this.fetch8();
      this.aluLogic(this.getReg(0, w) & imm, w);
      return;
    }

    // MOV r8, imm8 (0xB0..0xB7)
    if (op >= 0xB0 && op <= 0xB7) {
      this.setReg8(op & 7, this.fetch8());
      return;
    }
    // MOV r16, imm16 (0xB8..0xBF)
    if (op >= 0xB8 && op <= 0xBF) {
      this.regs[op & 7] = this.fetch16();
      return;
    }

    // RET near imm16 / RET near
    if (op === 0xC2) { const n = this.fetch16(); this.ip = this.pop16(); this.SP = (this.SP + n) & 0xFFFF; return; }
    if (op === 0xC3) { this.ip = this.pop16(); return; }

    // LES / LDS
    if (op === 0xC4 || op === 0xC5) {
      const m = this.decodeModRM(segOverride);
      this.regs[m.reg] = this.readWord(m.seg, m.off);
      this.segs[op === 0xC4 ? 0 : 3] = this.readWord(m.seg, (m.off + 2) & 0xFFFF);
      return;
    }

    // MOV r/m, imm (0xC6, 0xC7)
    if (op === 0xC6 || op === 0xC7) {
      const w = op & 1;
      const m = this.decodeModRM(segOverride);
      const imm = w ? this.fetch16() : this.fetch8();
      this.writeRM(m, imm, w);
      return;
    }

    // INT 3 / INT imm8
    if (op === 0xCC) { this.handleInt(3); return; }
    if (op === 0xCD) { this.handleInt(this.fetch8()); return; }

    // Shift/Rotate Group 2 (0xD0..0xD3)
    if (op >= 0xD0 && op <= 0xD3) {
      const w = op & 1;
      const useCL = (op & 2) !== 0;
      const m = this.decodeModRM(segOverride);
      const cnt = useCL ? (this.CX & 0xFF) : 1;
      const r = this.shiftRotate(m.reg, this.readRM(m, w), cnt, w);
      this.writeRM(m, r, w);
      return;
    }

    // LOOPNE / LOOPE / LOOP / JCXZ (0xE0..0xE3)
    if (op === 0xE0) { const rel = s8(this.fetch8()); this.CX = (this.CX - 1) & 0xFFFF; if (this.CX !== 0 && !this.getFlag(FLAG_ZF)) this.ip = (this.ip + rel) & 0xFFFF; return; }
    if (op === 0xE1) { const rel = s8(this.fetch8()); this.CX = (this.CX - 1) & 0xFFFF; if (this.CX !== 0 && this.getFlag(FLAG_ZF)) this.ip = (this.ip + rel) & 0xFFFF; return; }
    if (op === 0xE2) { const rel = s8(this.fetch8()); this.CX = (this.CX - 1) & 0xFFFF; if (this.CX !== 0) this.ip = (this.ip + rel) & 0xFFFF; return; }
    if (op === 0xE3) { const rel = s8(this.fetch8()); if (this.CX === 0) this.ip = (this.ip + rel) & 0xFFFF; return; }

    // CALL rel16 / JMP rel16 / JMP rel8
    if (op === 0xE8) { const rel = s16(this.fetch16()); this.push16(this.ip); this.ip = (this.ip + rel) & 0xFFFF; return; }
    if (op === 0xE9) { const rel = s16(this.fetch16()); this.ip = (this.ip + rel) & 0xFFFF; return; }
    if (op === 0xEB) { const rel = s8(this.fetch8()); this.ip = (this.ip + rel) & 0xFFFF; return; }

    // HLT
    if (op === 0xF4) { this.halted = true; return; }

    // Flag instructions: CMC, CLC, STC, CLI, STI, CLD, STD
    if (op === 0xF5) { this.setFlag(FLAG_CF, !this.getFlag(FLAG_CF)); return; }
    if (op === 0xF8) { this.setFlag(FLAG_CF, false); return; }
    if (op === 0xF9) { this.setFlag(FLAG_CF, true); return; }
    if (op === 0xFA) { this.setFlag(FLAG_IF, false); return; }
    if (op === 0xFB) { this.setFlag(FLAG_IF, true); return; }
    if (op === 0xFC) { this.setFlag(FLAG_DF, false); return; }
    if (op === 0xFD) { this.setFlag(FLAG_DF, true); return; }

    // Group 3: TEST, NOT, NEG, MUL, IMUL, DIV, IDIV (0xF6, 0xF7)
    if (op === 0xF6 || op === 0xF7) {
      const w = op & 1;
      const m = this.decodeModRM(segOverride);
      const val = this.readRM(m, w);
      switch (m.reg) {
        case 0: // TEST r/m, imm
        case 1: {
          const imm = w ? this.fetch16() : this.fetch8();
          this.aluLogic(val & imm, w);
          break;
        }
        case 2: // NOT
          this.writeRM(m, (~val) & (w ? 0xFFFF : 0xFF), w);
          break;
        case 3: // NEG
          this.writeRM(m, this.aluSub(0, val, 0, w), w);
          break;
        case 4: // MUL
          if (w) {
            const prod = (this.AX * val) >>> 0;
            this.AX = prod & 0xFFFF;
            this.DX = (prod >>> 16) & 0xFFFF;
            this.setFlag(FLAG_CF, this.DX !== 0);
            this.setFlag(FLAG_OF, this.DX !== 0);
          } else {
            const prod = (this.AX & 0xFF) * (val & 0xFF);
            this.AX = prod & 0xFFFF;
            const hi = (prod >> 8) & 0xFF;
            this.setFlag(FLAG_CF, hi !== 0);
            this.setFlag(FLAG_OF, hi !== 0);
          }
          break;
        case 5: // IMUL
          if (w) {
            const prod = s16(this.AX) * s16(val);
            this.AX = prod & 0xFFFF;
            this.DX = (prod >> 16) & 0xFFFF;
            const fits = s16(this.AX) === prod;
            this.setFlag(FLAG_CF, !fits);
            this.setFlag(FLAG_OF, !fits);
          } else {
            const prod = s8(this.AX & 0xFF) * s8(val & 0xFF);
            this.AX = prod & 0xFFFF;
            const fits = s8(this.AX & 0xFF) === prod;
            this.setFlag(FLAG_CF, !fits);
            this.setFlag(FLAG_OF, !fits);
          }
          break;
        case 6: // DIV
          if (val === 0) throw new Error('8086 Divide by zero interrupt (INT 00H)');
          if (w) {
            const dividend = ((this.DX * 65536) + this.AX);
            const q = Math.floor(dividend / val);
            const rem = dividend % val;
            if (q > 0xFFFF) throw new Error('8086 Division overflow (INT 00H)');
            this.AX = q & 0xFFFF;
            this.DX = rem & 0xFFFF;
          } else {
            const q = Math.floor(this.AX / val);
            const rem = this.AX % val;
            if (q > 0xFF) throw new Error('8086 Division overflow (INT 00H)');
            this.AX = (q & 0xFF) | ((rem & 0xFF) << 8);
          }
          break;
        case 7: // IDIV
          if (val === 0) throw new Error('8086 Divide by zero interrupt (INT 00H)');
          if (w) {
            const dividend = s16(this.DX) * 65536 + this.AX;
            const divisor = s16(val);
            const q = Math.trunc(dividend / divisor);
            const rem = dividend - q * divisor;
            if (q < -32768 || q > 32767) throw new Error('8086 Signed division overflow (INT 00H)');
            this.AX = q & 0xFFFF;
            this.DX = rem & 0xFFFF;
          } else {
            const dividend = s16(this.AX);
            const divisor = s8(val);
            const q = Math.trunc(dividend / divisor);
            const rem = dividend - q * divisor;
            if (q < -128 || q > 127) throw new Error('8086 Signed division overflow (INT 00H)');
            this.AX = (q & 0xFF) | ((rem & 0xFF) << 8);
          }
          break;
      }
      return;
    }

    // Group 4/5: INC/DEC r/m, CALL/JMP indirect, PUSH r/m (0xFE, 0xFF)
    if (op === 0xFE || op === 0xFF) {
      const w = op & 1;
      const m = this.decodeModRM(segOverride);
      const val = this.readRM(m, w);
      switch (m.reg) {
        case 0: { const cf = this.getFlag(FLAG_CF); this.writeRM(m, this.aluAdd(val, 1, 0, w), w); this.setFlag(FLAG_CF, cf); break; }
        case 1: { const cf = this.getFlag(FLAG_CF); this.writeRM(m, this.aluSub(val, 1, 0, w), w); this.setFlag(FLAG_CF, cf); break; }
        case 2: this.push16(this.ip); this.ip = val & 0xFFFF; break; // CALL near indirect
        case 4: this.ip = val & 0xFFFF; break; // JMP near indirect
        case 6: this.push16(val); break; // PUSH r/m16
        default: throw new Error(`Unsupported FF/${m.reg} op at IP=${hex4(startIP)}`);
      }
      return;
    }

    throw new Error(`Unsupported 8086 opcode: 0x${op.toString(16).toUpperCase().padStart(2, '0')} at ${hex4(this.CS)}:${hex4(startIP)}`);
  }

  run(maxSteps = 500000) {
    try {
      while (!this.halted && this.steps < maxSteps) {
        this.step();
      }
      if (!this.halted) {
        this.error = `Execution halted: exceeded max instruction limit (${maxSteps})`;
      }
    } catch (err) {
      this.error = err.message;
      this.halted = true;
    }
    return this.snapshot();
  }

  snapshot() {
    return {
      halted: this.halted,
      exitCode: this.exitCode,
      steps: this.steps,
      error: this.error,
      output: this.output,
      registers: {
        AX: hex4(this.AX), BX: hex4(this.BX), CX: hex4(this.CX), DX: hex4(this.DX),
        CS: hex4(this.CS), DS: hex4(this.DS), SS: hex4(this.SS), ES: hex4(this.ES),
        SP: hex4(this.SP), BP: hex4(this.BP), SI: hex4(this.SI), DI: hex4(this.DI),
        IP: hex4(this.ip),
        decimal: {
          AX: this.AX, BX: this.BX, CX: this.CX, DX: this.DX,
          SI: this.SI, DI: this.DI, SP: this.SP, BP: this.BP,
        },
      },
      flags: {
        raw: hex4(this.flags),
        ZF: this.getFlag(FLAG_ZF) ? 1 : 0,
        CF: this.getFlag(FLAG_CF) ? 1 : 0,
        SF: this.getFlag(FLAG_SF) ? 1 : 0,
        OF: this.getFlag(FLAG_OF) ? 1 : 0,
        PF: this.getFlag(FLAG_PF) ? 1 : 0,
        AF: this.getFlag(FLAG_AF) ? 1 : 0,
        IF: this.getFlag(FLAG_IF) ? 1 : 0,
        DF: this.getFlag(FLAG_DF) ? 1 : 0,
      },
      traceSample: this.trace,
    };
  }
}

module.exports = { CPU8086, FLAG_CF, FLAG_ZF, FLAG_SF, FLAG_OF, FLAG_PF, FLAG_AF, FLAG_IF, FLAG_DF };
