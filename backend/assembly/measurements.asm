#fasm#
; StitchFlow Pro - Measurements Comparison Module (8086 Assembly)
; Values are stored as quarter-inch integers (value * 4) so 0.25" precision
; executes natively on the 16-bit 8086 integer CPU using SUB, NEG, CMP, JG/JL/JE,
; LOOP, and SHR/AND to split whole inches and fractional quarter-inches!
use16
org 100h
JMP start

field_count DW 9
from_q      DW {{FROM_Q}}
to_q        DW {{TO_Q}}
diff_q      DW 9 DUP(0)

lbl_prefix  DB 'd$'
lbl_eq      DB '=$'
lbl_changed DB 'changedCount=$'
lbl_inc     DB 'increasedCount=$'
lbl_dec     DB 'decreasedCount=$'
lbl_total   DB 'sumQuarterInches=$'

changed_cnt DW 0
inc_cnt     DW 0
dec_cnt     DW 0
total_sum   DW 0

start:
    LEA SI, [from_q]
    LEA DI, [to_q]
    LEA BX, [diff_q]
    MOV CX, [field_count]
    XOR DX, DX          ; DX = index 0..8

cmp_loop:
    PUSH DX
    MOV AX, [DI]        ; to measurement (quarter inches)
    ADD [total_sum], AX
    SUB AX, [SI]        ; diff = to - from (signed 16-bit!)
    MOV [BX], AX

    ; Classify signed comparison using CMP / JG / JL / JE
    CMP AX, 0
    JE  no_change
    JG  is_inc
    INC word [changed_cnt]
    INC word [dec_cnt]
    JMP print_diff
is_inc:
    INC word [changed_cnt]
    INC word [inc_cnt]
    JMP print_diff
no_change:
print_diff:
    ; Print d<index>=<signed diff in quarter-inches>
    LEA DX, [lbl_prefix]
    CALL print_str
    POP DX
    PUSH DX
    MOV AX, DX
    CALL print_u16
    LEA DX, [lbl_eq]
    CALL print_str
    MOV AX, [BX]
    CALL print_s16
    CALL print_newline

    POP DX
    INC DX
    ADD SI, 2
    ADD DI, 2
    ADD BX, 2
    LOOP cmp_loop

    ; Print summary statistics
    LEA DX, [lbl_changed]
    CALL print_str
    MOV AX, [changed_cnt]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_inc]
    CALL print_str
    MOV AX, [inc_cnt]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_dec]
    CALL print_str
    MOV AX, [dec_cnt]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_total]
    CALL print_str
    MOV AX, [total_sum]
    CALL print_u16
    CALL print_newline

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

exit_program:
    MOV AH, 4CH
    INT 21H
