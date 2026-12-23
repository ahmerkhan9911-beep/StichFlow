# StitchFlow Pro — 8086 Assembly + Express Backend (COAL Project)

## How Real 8086 Assembly Executes

EMU8086 v4.08's GUI (`C:\emu8086\emu8086.exe`) cannot run headlessly as a REST API server. However, **EMU8086 bundles Flat Assembler (`C:\emu8086\fasm\FASM.EXE`)**, which runs from the command line!

For every calculation:
1. The Express backend inserts live request data into a genuine 16-bit 8086 `.asm` program inside `backend/assembly/`.
2. **`C:\emu8086\fasm\FASM.EXE`** compiles that `.asm` file into **real 8086 `.COM` binary machine code bytes**.
3. Our built-in **16-bit Intel 8086 CPU Emulator (`backend/emulator/cpu8086.js`)** loads that `.COM` binary into a real 1 MB segmented memory space (`CS, DS, SS, ES, IP, SP, BP, SI, DI, AX, BX, CX, DX, FLAGS`) and **genuinely fetches, decodes, and executes every machine-code opcode**, including DOS `INT 21H` (`01H, 02H, 08H, 09H, 0AH, 4CH`).
4. The backend parses the exact output printed by the 8086 program and returns it as JSON along with real register state, flags, byte count, and instruction count.

No Python. No Docker. No MongoDB. Zero hardcoded/faked JS math for the Assembly modules.

## Exact Run Commands

### 1. Start the Backend (Terminal 1)
```powershell
cd C:\Users\Eman\Desktop\StitchFlowPro-React\backend
npm start
```
Runs on `http://localhost:5000`.

### 2. Start the Frontend (Terminal 2)
```powershell
cd C:\Users\Eman\Desktop\StitchFlowPro-React
npm run dev
```
Open the Vite URL (usually `http://localhost:5173`).

### 3. Run Verification Tests
```powershell
cd C:\Users\Eman\Desktop\StitchFlowPro-React
node backend/tests/test_asm.js
node backend/tests/test_api.js
```

## Folder Structure

- `backend/server.js` — Express server entry point (port `5000`)
- `backend/routes/api.js` — All REST API routes under `/api`
- `backend/controllers/dataController.js` — CRUD + auth + production + FitFix
- `backend/controllers/asmController.js` — Real 8086 calculation & PPT demo endpoints
- `backend/services/dataStore.js` — JSON persistence in `backend/data/db.json`
- `backend/services/asmService.js` — Prepares live inputs & invokes 8086 runner
- `backend/emulator/assembler.js` — Invokes EMU8086's `FASM.EXE`
- `backend/emulator/cpu8086.js` — 16-bit Intel 8086 CPU emulator (real opcode execution)
- `backend/emulator/runner.js` — Compiles + executes `.asm` and parses `INT 21H` output
- `backend/assembly/` — Real 8086 `.asm` source modules:
  - `orders.asm` — 32-bit balance (`SUB`/`SBB`), advance validation (`CMP`/`JA`/`JBE`), date validation (`CMP`/`JAE`), `CMPSB` status check, overdue/48h alerts, advance % (`MUL`/`DIV`)
  - `payment.asm` — 32-bit sum of payments (`ADD`/`ADC` in `LOOP`), balance (`SUB`/`SBB`), payment validation (`OR`/`JZ`/`CMP`/`JA`), progress % (`MUL`/`DIV`)
  - `measurements.asm` — Quarter-inch integer diff (`SUB`/`NEG`/`CMP`/`JG`/`JL`/`JE`)
  - `production.asm` — Order queue counts (`LOOP`/`JCXZ`/`LODSW`/`CMP`) & completion % (`MUL`/`DIV`)
  - `reports.asm` — 32-bit total revenue & order value (`ADD`/`ADC`), outstanding balance (`SUB`/`SBB`), status histogram (8 statuses), overdue/due48/today's deliveries
  - `arithmetic.asm` — `ADD, ADC, SUB, SBB, INC, DEC, NEG, CMP, MUL, IMUL, DIV, IDIV`
  - `comparison.asm` — `JE/JZ, JNE/JNZ, JC, JNC, JO, JNO, JS, JNS, JP, JNP, JA, JAE, JB, JBE, JG, JGE, JL, JLE`
  - `logical.asm` — `AND, OR, XOR, NOT, TEST`
  - `bitwise.asm` — `SHL, SHR, SAL, SAR, ROL, ROR, RCL, RCR`
  - `strings_loops.asm` — `MOVSB, MOVSW, CMPSB, CMPSW, SCASB, LODSB, LODSW, STOSB, STOSW, LOOP, LOOPE, LOOPNE, JCXZ, CLD, STD`
  - `flags_interrupts.asm` — `CLC, STC, CMC, CLD, STD, CLI, STI, LAHF, SAHF, PUSHF, POPF, INT 21H (01H, 02H, 08H, 09H, 0AH, 4CH)`
  - `datatypes_transfer.asm` — `DB, DW, DD, DQ, DT, EQU, DUP, MOV, PUSH, POP, XCHG, LEA, CALL, RET`
  - `ppt_demo/full_syllabus_demo.asm` — Textbook `.MODEL SMALL / .STACK 100H / .DATA / .CODE / MAIN PROC / END MAIN` file to open & step through visually inside **EMU8086 v4.08 GUI**!

## How to Demonstrate to Your COAL Teacher

1. Open `http://localhost:5000/api/health` to confirm `FASM.EXE` is detected and active.
2. Start the React app, log in as `admin@stitchflow.pk` / `Admin@123` (Admin).
3. Show **Dashboard** & **Reports** — totals (including Rs. 139,000+ 32-bit revenue using `ADD`/`ADC`) come from `GET /api/db` and `GET /api/asm/dashboard` (`reports.asm`).
4. Create a new **Order** — show the live Remaining Balance (`orders.asm`), and try entering an advance higher than the total to see the 8086 `CMP`/`JA` validation error.
5. Open **Measurements → History** — show the version comparison table (`measurements.asm`).
6. Open **Payments → Add Payment** — try overpaying to see the 8086 `CMP`/`JA` validation error, then record a valid payment (`payment.asm`).
7. Run `node backend/tests/test_asm.js` to show all 13 Assembly verification checks passing.
8. Open `backend/assembly/ppt_demo/full_syllabus_demo.asm` in **EMU8086 v4.08** → click **Emulate** → **Single Step** to show registers, flags, and `INT 21H` output visually!
