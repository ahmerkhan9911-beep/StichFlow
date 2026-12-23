#fasm#
; StitchFlow Pro - Arithmetic Instructions Module (Emu8086-1.pptx Slide 14)
; Demonstrates: ADD, ADC, SUB, SBB, INC, DEC, NEG, CMP, MUL, IMUL, DIV, IDIV
use16
org 100h
JMP start

a_val       DW {{A}}
b_val       DW {{B}}
s_a         DW {{SA}}
s_b         DW {{SB}}

lbl_add     DB 'ADD=$'
lbl_adc     DB 'ADC=$'
lbl_sub     DB 'SUB=$'
lbl_sbb     DB 'SBB=$'
lbl_inc     DB 'INC=$'
lbl_dec     DB 'DEC=$'
lbl_neg     DB 'NEG=$'
lbl_cmp     DB 'CMP_eq=$'
lbl_mul     DB 'MUL=$'
lbl_imul    DB 'IMUL=$'
lbl_div     DB 'DIV_q=$'
lbl_mod     DB 'DIV_r=$'
lbl_idiv    DB 'IDIV_q=$'

start:
    ; ADD
    LEA DX, [lbl_add]
    CALL print_str
    MOV AX, [a_val]
    ADD AX, [b_val]
    CALL print_u16
    CALL print_newline

    ; ADC (with Carry Flag set by STC)
    LEA DX, [lbl_adc]
    CALL print_str
    STC
    MOV AX, [a_val]
    ADC AX, [b_val]
    CALL print_u16
    CALL print_newline

    ; SUB
    LEA DX, [lbl_sub]
    CALL print_str
    MOV AX, [a_val]
    SUB AX, [b_val]
    CALL print_s16
    CALL print_newline

    ; SBB (with Carry/Borrow Flag set by STC)
    LEA DX, [lbl_sbb]
    CALL print_str
    STC
    MOV AX, [a_val]
    SBB AX, [b_val]
    CALL print_s16
    CALL print_newline

    ; INC
    LEA DX, [lbl_inc]
    CALL print_str
    MOV AX, [a_val]
    INC AX
    CALL print_u16
    CALL print_newline

    ; DEC
    LEA DX, [lbl_dec]
    CALL print_str
    MOV AX, [a_val]
    DEC AX
    CALL print_u16
    CALL print_newline

    ; NEG
    LEA DX, [lbl_neg]
    CALL print_str
    MOV AX, [s_a]
    NEG AX
    CALL print_s16
    CALL print_newline

    ; CMP
    LEA DX, [lbl_cmp]
    CALL print_str
    MOV AX, [a_val]
    CMP AX, [b_val]
    JE  .eq
    MOV AX, 0
    JMP .cp
.eq:
    MOV AX, 1
.cp:
    CALL print_u16
    CALL print_newline

    ; MUL (unsigned 16-bit -> DX:AX)
    LEA DX, [lbl_mul]
    CALL print_str
    MOV AX, [a_val]
    MOV BX, [b_val]
    MUL BX
    CALL print_u32
    CALL print_newline

    ; IMUL (signed 16-bit)
    LEA DX, [lbl_imul]
    CALL print_str
    MOV AX, [s_a]
    MOV BX, [s_b]
    IMUL BX
    CALL print_s16
    CALL print_newline

    ; DIV (unsigned)
    LEA DX, [lbl_div]
    CALL print_str
    MOV BX, [b_val]
    CMP BX, 0
    JE  .div_skip
    MOV AX, [a_val]
    XOR DX, DX
    DIV BX
    PUSH DX
    CALL print_u16
    CALL print_newline
    LEA DX, [lbl_mod]
    CALL print_str
    POP AX
    CALL print_u16
    CALL print_newline
    JMP .do_idiv
.div_skip:
    MOV AX, 0
    CALL print_u16
    CALL print_newline
    LEA DX, [lbl_mod]
    CALL print_str
    MOV AX, 0
    CALL print_u16
    CALL print_newline

.do_idiv:
    ; IDIV (signed)
    LEA DX, [lbl_idiv]
    CALL print_str
    MOV BX, [s_b]
    CMP BX, 0
    JE  .idiv_skip
    MOV AX, [s_a]
    CWD
    IDIV BX
    CALL print_s16
    CALL print_newline
    JMP .done
.idiv_skip:
    MOV AX, 0
    CALL print_s16
    CALL print_newline

.done:
    MOV AL, 0
    CALL exit_program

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
print_s16:
    PUSH AX
    PUSH DX
    CMP AX, 0
    JGE .pos
    PUSH AX
    MOV DL, '-'
    MOV AH, 02H
    INT 21H
    POP AX
    NEG AX
.pos:
    CALL print_u16
    POP DX
    POP AX
    RET
print_u32:
    PUSH AX
    PUSH BX
    PUSH CX
    PUSH DX
    PUSH SI
    MOV SI, DX
    MOV CX, 0
    MOV BX, 10
    CMP SI, 0
    JNE .l
    CMP AX, 0
    JNE .l
    MOV DL, '0'
    MOV AH, 02H
    INT 21H
    JMP .d
.l:
    PUSH AX
    MOV AX, SI
    XOR DX, DX
    DIV BX
    MOV SI, AX
    POP AX
    DIV BX
    PUSH DX
    INC CX
    CMP SI, 0
    JNE .l
    CMP AX, 0
    JNE .l
.p:
    POP DX
    ADD DL, '0'
    MOV AH, 02H
    INT 21H
    LOOP .p
.d:
    POP SI
    POP DX
    POP CX
    POP BX
    POP AX
    RET
exit_program:
    MOV AH, 4CH
    INT 21H
