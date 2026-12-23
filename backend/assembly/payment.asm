#fasm#
; StitchFlow Pro - Payments Calculation Module (8086 Assembly)
; Sums all payments using 32-bit ADD + ADC inside a LOOP,
; computes balance using 32-bit SUB + SBB, validates new payment (CMP/JA/JBE),
; and computes progress percentage using 32-bit MUL / DIV.
use16
org 100h
JMP start

total_lo    DW {{TOTAL_LO}}
total_hi    DW {{TOTAL_HI}}
new_lo      DW {{NEW_LO}}
new_hi      DW {{NEW_HI}}
pay_count   DW {{PAY_COUNT}}
pay_lo      DW {{PAY_LO_LIST}}
pay_hi      DW {{PAY_HI_LIST}}

paid_lo     DW 0
paid_hi     DW 0
bal_lo      DW 0
bal_hi      DW 0

lbl_paid    DB 'totalPaid=$'
lbl_bal     DB 'balance=$'
lbl_pct     DB 'progressPercent=$'
lbl_valid   DB 'paymentValid=$'
lbl_ispaid  DB 'fullyPaid=$'

start:
    ; 1) Sum all existing payments using LOOP + LODSW + 32-bit ADD/ADC
    XOR AX, AX
    XOR DX, DX
    MOV CX, [pay_count]
    JCXZ sum_done
    LEA SI, [pay_lo]
    LEA DI, [pay_hi]
    CLD
sum_loop:
    ADD AX, [SI]        ; low word addition
    ADC DX, [DI]        ; high word add WITH CARRY (ADC!)
    ADD SI, 2
    ADD DI, 2
    LOOP sum_loop
sum_done:
    MOV [paid_lo], AX
    MOV [paid_hi], DX

    ; 2) Remaining balance = total - totalPaid (32-bit SUB + SBB)
    MOV AX, [total_lo]
    SUB AX, [paid_lo]
    MOV [bal_lo], AX
    MOV AX, [total_hi]
    SBB AX, [paid_hi]
    MOV [bal_hi], AX
    ; Clamp negative balance to 0 using JNC (no borrow)
    JNC bal_ready
    MOV word [bal_lo], 0
    MOV word [bal_hi], 0
bal_ready:

    ; Print totalPaid=
    LEA DX, [lbl_paid]
    CALL print_str
    MOV AX, [paid_lo]
    MOV DX, [paid_hi]
    CALL print_u32
    CALL print_newline

    ; Print balance=
    LEA DX, [lbl_bal]
    CALL print_str
    MOV AX, [bal_lo]
    MOV DX, [bal_hi]
    CALL print_u32
    CALL print_newline

    ; Print fullyPaid= (balance == 0)
    LEA DX, [lbl_ispaid]
    CALL print_str
    MOV AX, [bal_lo]
    OR  AX, [bal_hi]    ; OR sets ZF=1 only if both words are 0
    JZ  is_full
    MOV AX, 0
    JMP print_full
is_full:
    MOV AX, 1
print_full:
    CALL print_u16
    CALL print_newline

    ; 3) Validate proposed payment: 0 < new_payment <= balance
    LEA DX, [lbl_valid]
    CALL print_str
    MOV AX, [new_lo]
    OR  AX, [new_hi]
    JZ  pay_bad         ; amount == 0 is invalid
    MOV AX, [new_hi]
    CMP AX, [bal_hi]
    JA  pay_bad
    JB  pay_good
    MOV AX, [new_lo]
    CMP AX, [bal_lo]
    JA  pay_bad
pay_good:
    MOV AX, 1
    JMP print_valid
pay_bad:
    MOV AX, 0
print_valid:
    CALL print_u16
    CALL print_newline

    ; 4) Progress percent = (totalPaid * 100) / total using MUL & DIV
    LEA DX, [lbl_pct]
    CALL print_str
    MOV AX, [total_lo]
    OR  AX, [total_hi]
    JZ  pct_zero
    CMP word [total_hi], 0
    JNE pct_big
    MOV AX, [paid_lo]
    MOV BX, 100
    MUL BX
    DIV word [total_lo]
    JMP pct_cap
pct_big:
    MOV AX, [paid_hi]
    MOV BX, 100
    MUL BX
    DIV word [total_hi]
pct_cap:
    CMP AX, 100
    JBE print_pct
    MOV AX, 100
    JMP print_pct
pct_zero:
    MOV AX, 0
print_pct:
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
