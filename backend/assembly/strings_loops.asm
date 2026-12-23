#fasm#
; StitchFlow Pro - String & Loop Instructions Module (Emu8086-1.pptx Slides 19-20)
; Demonstrates: MOVSB, MOVSW, CMPSB, CMPSW, SCASB, LODSB, LODSW, STOSB, STOSW
;               LOOP, LOOPE, LOOPNE, JCXZ, CLD, STD
use16
org 100h
JMP start

src_str     DB 'STITCHFLOW$'
dst_str     DB 12 DUP(0)
cmp_same    DB 'STITCHFLOW'
words_src   DW 10, 20, 30, 40
words_dst   DW 4 DUP(0)
fill_buf    DB 6 DUP(0), '$'
fill_wbuf   DW 3 DUP(0)
scan_str    DB 'TAILORING'

m_movsb     DB 'MOVSB_copy=$'
m_cmpsb     DB 'CMPSB_equal=$'
m_cmpsw     DB 'CMPSW_equal=$'
m_scasb     DB 'SCASB_found=$'
m_lodsb     DB 'LODSB_first=$'
m_lodsw     DB 'LODSW_sum=$'
m_stosb     DB 'STOSB_fill=$'
m_stosw     DB 'STOSW_val=$'
m_loop      DB 'LOOP_sum=$'
m_loope     DB 'LOOPE_left=$'
m_loopne    DB 'LOOPNE_left=$'
m_jcxz      DB 'JCXZ_skipped=$'

start:
    MOV AX, DS
    MOV ES, AX
    CLD

    ; MOVSB: copy src_str (11 bytes incl '$') to dst_str
    LEA SI, [src_str]
    LEA DI, [dst_str]
    MOV CX, 11
    REP MOVSB
    LEA DX, [m_movsb]
    CALL print_str
    LEA DX, [dst_str]
    CALL print_str
    CALL print_newline

    ; MOVSW: copy 4 words to words_dst
    LEA SI, [words_src]
    LEA DI, [words_dst]
    MOV CX, 4
    REP MOVSW

    ; CMPSB: compare dst_str vs cmp_same
    LEA SI, [dst_str]
    LEA DI, [cmp_same]
    MOV CX, 10
    REPE CMPSB
    LEA DX, [m_cmpsb]
    CALL print_str
    JE .sb_eq
    MOV AX, 0
    JMP .sb_p
.sb_eq:
    MOV AX, 1
.sb_p:
    CALL print_u16
    CALL print_newline

    ; CMPSW: compare words_src vs words_dst
    LEA SI, [words_src]
    LEA DI, [words_dst]
    MOV CX, 4
    REPE CMPSW
    LEA DX, [m_cmpsw]
    CALL print_str
    JE .sw_eq
    MOV AX, 0
    JMP .sw_p
.sw_eq:
    MOV AX, 1
.sw_p:
    CALL print_u16
    CALL print_newline

    ; SCASB: search for 'R' in 'TAILORING'
    LEA DI, [scan_str]
    MOV AL, 'R'
    MOV CX, 9
    REPNE SCASB
    LEA DX, [m_scasb]
    CALL print_str
    JE .sc_f
    MOV AX, 0
    JMP .sc_p
.sc_f:
    MOV AX, 1
.sc_p:
    CALL print_u16
    CALL print_newline

    ; LODSB: load first char of src_str
    LEA SI, [src_str]
    LODSB
    LEA DX, [m_lodsb]
    CALL print_str
    MOV DL, AL
    MOV AH, 02H
    INT 21H
    CALL print_newline

    ; LODSW + LOOP: sum 4 words
    LEA SI, [words_src]
    MOV CX, 4
    XOR BX, BX
.sum_w:
    LODSW
    ADD BX, AX
    LOOP .sum_w
    LEA DX, [m_lodsw]
    CALL print_str
    MOV AX, BX
    CALL print_u16
    CALL print_newline

    ; STOSB: fill 6 bytes with '*'
    LEA DI, [fill_buf]
    MOV AL, '*'
    MOV CX, 6
    REP STOSB
    LEA DX, [m_stosb]
    CALL print_str
    LEA DX, [fill_buf]
    CALL print_str
    CALL print_newline

    ; STOSW: store word 1234 three times
    LEA DI, [fill_wbuf]
    MOV AX, 1234
    MOV CX, 3
    REP STOSW
    LEA DX, [m_stosw]
    CALL print_str
    MOV AX, [fill_wbuf]
    CALL print_u16
    CALL print_newline

    ; LOOP: sum 1..5
    MOV CX, 5
    XOR AX, AX
.lp5:
    ADD AX, CX
    LOOP .lp5
    LEA DX, [m_loop]
    CALL print_str
    CALL print_u16
    CALL print_newline

    ; LOOPE: decrement while ZF=1
    MOV CX, 4
.lpe:
    CMP AX, AX          ; ZF=1
    LOOPE .lpe
    LEA DX, [m_loope]
    CALL print_str
    MOV AX, CX
    CALL print_u16
    CALL print_newline

    ; LOOPNE: decrement while ZF=0
    MOV CX, 3
.lpne:
    CMP CX, 1           ; ZF=0 until CX==1
    LOOPNE .lpne
    LEA DX, [m_loopne]
    CALL print_str
    MOV AX, CX
    CALL print_u16
    CALL print_newline

    ; JCXZ: skip when CX = 0
    XOR CX, CX
    JCXZ .skipped
    MOV AX, 0
    JMP .jp
.skipped:
    MOV AX, 1
.jp:
    LEA DX, [m_jcxz]
    CALL print_str
    CALL print_u16
    CALL print_newline

    ; STD + CLD demo (restore DF=0)
    STD
    CLD

    MOV AH, 4CH
    MOV AL, 0
    INT 21H

print_str:
    PUSH AX
    MOV AH, 09H
    INT 21H
    POP AX
    RET
print_newline:
    PUSH AX
    PUSH DX
    MOV AH, 02H
    MOV DL, 0DH
    INT 21H
    MOV DL, 0AH
    INT 21H
    POP DX
    POP AX
    RET
print_u16:
    PUSH AX
    PUSH BX
    PUSH CX
    PUSH DX
    MOV CX, 0
    MOV BX, 10
    CMP AX, 0
    JNE .l
    MOV DL, '0'
    MOV AH, 02H
    INT 21H
    JMP .d
.l:
    XOR DX, DX
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE .l
.p:
    POP DX
    ADD DL, '0'
    MOV AH, 02H
    INT 21H
    LOOP .p
.d:
    POP DX
    POP CX
    POP BX
    POP AX
    RET
