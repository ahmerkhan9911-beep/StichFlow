#fasm#
; StitchFlow Pro - Flags & Interrupts Module (Emu8086-1.pptx Slides 9, 21, 22)
; Demonstrates: CLC, STC, CMC, CLD, STD, CLI, STI, LAHF, SAHF, PUSHF, POPF
;               INT 21H Functions: 01H, 02H, 08H, 09H, 0AH, 4CH
use16
org 100h
JMP start

input_buf   DB 16, 0, 16 DUP(0)
m_stc       DB 'STC_CF=$'
m_clc       DB 'CLC_CF=$'
m_cmc       DB 'CMC_CF=$'
m_std       DB 'STD_DF=$'
m_cld       DB 'CLD_DF=$'
m_cli       DB 'CLI_IF=$'
m_sti       DB 'STI_IF=$'
m_ah01      DB 'INT21_01H_echo=$'
m_ah08      DB 'INT21_08H_silent=$'
m_ah0a      DB 'INT21_0AH_len=$'
m_ah09      DB 'INT21_09H=OK$'

start:
    ; STC (CF = 1)
    STC
    LEA DX, [m_stc]
    CALL print_flag_cf

    ; CLC (CF = 0)
    CLC
    LEA DX, [m_clc]
    CALL print_flag_cf

    ; CMC (complement CF: 0 -> 1)
    CMC
    LEA DX, [m_cmc]
    CALL print_flag_cf

    ; STD (DF = 1) & check via PUSHF / POP AX
    STD
    PUSHF
    POP AX
    TEST AX, 0400H
    LEA DX, [m_std]
    CALL print_bit

    ; CLD (DF = 0)
    CLD
    PUSHF
    POP AX
    TEST AX, 0400H
    LEA DX, [m_cld]
    CALL print_bit

    ; CLI (IF = 0)
    CLI
    PUSHF
    POP AX
    TEST AX, 0200H
    LEA DX, [m_cli]
    CALL print_bit

    ; STI (IF = 1)
    STI
    PUSHF
    POP AX
    TEST AX, 0200H
    LEA DX, [m_sti]
    CALL print_bit

    ; LAHF / SAHF demo
    LAHF
    SAHF

    ; INT 21H AH=09H (print string)
    LEA DX, [m_ah09]
    MOV AH, 09H
    INT 21H
    CALL print_newline

    ; INT 21H AH=01H (read char with echo from stdin)
    LEA DX, [m_ah01]
    MOV AH, 09H
    INT 21H
    MOV AH, 01H
    INT 21H
    CALL print_newline

    ; INT 21H AH=08H (read char without echo, print with AH=02H)
    LEA DX, [m_ah08]
    MOV AH, 09H
    INT 21H
    MOV AH, 08H
    INT 21H
    MOV DL, AL
    MOV AH, 02H
    INT 21H
    CALL print_newline

    ; INT 21H AH=0AH (buffered input)
    LEA DX, [input_buf]
    MOV AH, 0AH
    INT 21H
    LEA DX, [m_ah0a]
    MOV AH, 09H
    INT 21H
    XOR AH, AH
    MOV AL, [input_buf + 1]
    ADD AL, '0'
    MOV DL, AL
    MOV AH, 02H
    INT 21H
    CALL print_newline

    ; INT 21H AH=4CH (exit program)
    MOV AH, 4CH
    MOV AL, 0
    INT 21H

print_flag_cf:
    PUSHF
    MOV AH, 09H
    INT 21H
    POPF
    JC .one
    MOV DL, '0'
    JMP .out
.one:
    MOV DL, '1'
.out:
    MOV AH, 02H
    INT 21H
    CALL print_newline
    RET

print_bit:
    PUSHF
    MOV AH, 09H
    INT 21H
    POPF
    JNZ .one
    MOV DL, '0'
    JMP .out
.one:
    MOV DL, '1'
.out:
    MOV AH, 02H
    INT 21H
    CALL print_newline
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
