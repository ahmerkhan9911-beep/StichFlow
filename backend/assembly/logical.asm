#fasm#
; StitchFlow Pro - Logical Instructions Module (Emu8086-1.pptx Slide 15)
; Demonstrates: AND, OR, XOR, NOT, TEST
use16
org 100h
JMP start

val_a   DW {{A}}
val_b   DW {{B}}

m_and   DB 'AND=$'
m_or    DB 'OR=$'
m_xor   DB 'XOR=$'
m_not   DB 'NOT=$'
m_test  DB 'TEST_zero=$'

start:
    LEA DX, [m_and]
    CALL print_str
    MOV AX, [val_a]
    AND AX, [val_b]
    CALL print_u16
    CALL print_newline

    LEA DX, [m_or]
    CALL print_str
    MOV AX, [val_a]
    OR  AX, [val_b]
    CALL print_u16
    CALL print_newline

    LEA DX, [m_xor]
    CALL print_str
    MOV AX, [val_a]
    XOR AX, [val_b]
    CALL print_u16
    CALL print_newline

    LEA DX, [m_not]
    CALL print_str
    MOV AX, [val_a]
    NOT AX
    CALL print_u16
    CALL print_newline

    LEA DX, [m_test]
    CALL print_str
    MOV AX, [val_a]
    TEST AX, [val_b]
    JZ  .tz
    MOV AX, 0
    JMP .tp
.tz:
    MOV AX, 1
.tp:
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
