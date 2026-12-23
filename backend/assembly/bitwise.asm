#fasm#
; StitchFlow Pro - Shift & Rotate Instructions Module (Emu8086-1.pptx Slides 16-17)
; Demonstrates: SHL, SAL, SHR, SAR, ROL, ROR, RCL, RCR
use16
org 100h
JMP start

val_x   DW {{A}}
cnt_n   DB {{B}}

m_shl   DB 'SHL=$'
m_sal   DB 'SAL=$'
m_shr   DB 'SHR=$'
m_sar   DB 'SAR=$'
m_rol   DB 'ROL=$'
m_ror   DB 'ROR=$'
m_rcl   DB 'RCL=$'
m_rcr   DB 'RCR=$'

start:
    MOV CL, [cnt_n]

    LEA DX, [m_shl]
    CALL print_str
    MOV AX, [val_x]
    SHL AX, CL
    CALL print_u16
    CALL print_newline

    LEA DX, [m_sal]
    CALL print_str
    MOV AX, [val_x]
    SAL AX, CL
    CALL print_u16
    CALL print_newline

    LEA DX, [m_shr]
    CALL print_str
    MOV AX, [val_x]
    SHR AX, CL
    CALL print_u16
    CALL print_newline

    LEA DX, [m_sar]
    CALL print_str
    MOV AX, [val_x]
    SAR AX, CL
    CALL print_u16
    CALL print_newline

    LEA DX, [m_rol]
    CALL print_str
    MOV AX, [val_x]
    ROL AX, CL
    CALL print_u16
    CALL print_newline

    LEA DX, [m_ror]
    CALL print_str
    MOV AX, [val_x]
    ROR AX, CL
    CALL print_u16
    CALL print_newline

    LEA DX, [m_rcl]
    CALL print_str
    STC
    MOV AX, [val_x]
    RCL AX, 1
    CALL print_u16
    CALL print_newline

    LEA DX, [m_rcr]
    CALL print_str
    STC
    MOV AX, [val_x]
    RCR AX, 1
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
