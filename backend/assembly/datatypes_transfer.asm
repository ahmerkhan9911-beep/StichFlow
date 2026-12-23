#fasm#
; StitchFlow Pro - Data Types & Transfer Module (Emu8086-1.pptx Slides 8, 13, 24)
; Demonstrates: DB, DW, DD, DQ, DT, EQU, DUP
;               MOV, PUSH, POP, XCHG, LEA, LDS, LES, CALL, RET
use16
org 100h
JMP start

CONST_FEE   EQU 500
v_byte      DB 25
v_word      DW 1234
v_dword     DD 12345678H
v_qword     DQ 123456789ABCDEF0H
v_tbyte     DT 1234567890.0
v_dup       DB 4 DUP(7)

m_db        DB 'DB=$'
m_dw        DB 'DW=$'
m_equ       DB 'EQU=$'
m_xchg_a    DB 'XCHG_AX=$'
m_xchg_b    DB 'XCHG_BX=$'
m_stack     DB 'PUSH_POP=$'
m_lea       DB 'LEA_offset_nonzero=$'
m_dd_lo     DB 'DD_low=$'

start:
    ; DB
    LEA DX, [m_db]
    CALL print_str
    XOR AH, AH
    MOV AL, [v_byte]
    CALL print_u16
    CALL print_newline

    ; DW
    LEA DX, [m_dw]
    CALL print_str
    MOV AX, [v_word]
    CALL print_u16
    CALL print_newline

    ; EQU
    LEA DX, [m_equ]
    CALL print_str
    MOV AX, CONST_FEE
    CALL print_u16
    CALL print_newline

    ; DD (read low 16-bit word)
    LEA DX, [m_dd_lo]
    CALL print_str
    MOV AX, word [v_dword]
    CALL print_u16
    CALL print_newline

    ; XCHG AX, BX
    MOV AX, 111
    MOV BX, 222
    XCHG AX, BX
    PUSH AX
    PUSH BX
    LEA DX, [m_xchg_b]
    CALL print_str
    POP AX
    CALL print_u16
    CALL print_newline
    LEA DX, [m_xchg_a]
    CALL print_str
    POP AX
    CALL print_u16
    CALL print_newline

    ; PUSH / POP
    MOV AX, 999
    PUSH AX
    XOR AX, AX
    POP AX
    LEA DX, [m_stack]
    CALL print_str
    CALL print_u16
    CALL print_newline

    ; LEA
    LEA SI, [v_dup]
    LEA DX, [m_lea]
    CALL print_str
    CMP SI, 0
    JNE .nz
    MOV AX, 0
    JMP .lp
.nz:
    MOV AX, 1
.lp:
    CALL print_u16
    CALL print_newline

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
