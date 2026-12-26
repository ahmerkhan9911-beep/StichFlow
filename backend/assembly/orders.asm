#fasm#
; StitchFlow Pro - Orders Calculation Module (8086 Assembly)
; Uses: DD (32-bit amounts), DB (status strings), SUB/SBB, CMP, JA/JBE/JE,
;       CMPSB (string status compare), CLD, MUL/DIV, CALL/RET, INT 21H
use16
org 100h
JMP start

; ---- DATA SECTION ----
total_lo    DW {{TOTAL_LO}}
total_hi    DW {{TOTAL_HI}}
adv_lo      DW {{ADV_LO}}
adv_hi      DW {{ADV_HI}}
bal_lo      DW 0
bal_hi      DW 0
valid_flag  DB 1
status_code DW {{STATUS_CODE}}    ; 0=Pending..10=Delivered, 11=Completed
ord_day     DW {{ORD_DAY}}
del_day     DW {{DEL_DAY}}
today_day   DW {{TODAY_DAY}}

target_st   DB '{{STATUS_STR}}'
deliv_st    DB 'DELIVERED'
compl_st    DB 'COMPLETED'
rejec_st    DB 'REJECTED '
st_len      EQU 9

lbl_bal     DB 'balance=$'
lbl_valid   DB 'advanceValid=$'
lbl_dateok  DB 'dateValid=$'
lbl_pct     DB 'advancePercent=$'
lbl_over    DB 'isOverdue=$'
lbl_due48   DB 'isDue48=$'
lbl_isdel   DB 'isDelivered=$'

start:
    ; Ensure ES = DS for CMPSB
    MOV AX, DS
    MOV ES, AX
    CLD

    ; 1) Validate advance <= total using 32-bit comparison (high word then low word)
    MOV AX, [adv_hi]
    CMP AX, [total_hi]
    JA  adv_invalid
    JB  adv_ok
    MOV AX, [adv_lo]
    CMP AX, [total_lo]
    JA  adv_invalid
adv_ok:
    MOV byte [valid_flag], 1
    ; 2) Calculate 32-bit remaining balance = total - advance (SUB + SBB)
    MOV AX, [total_lo]
    SUB AX, [adv_lo]
    MOV [bal_lo], AX
    MOV AX, [total_hi]
    SBB AX, [adv_hi]
    MOV [bal_hi], AX
    JMP check_dates

adv_invalid:
    MOV byte [valid_flag], 0
    MOV word [bal_lo], 0
    MOV word [bal_hi], 0

check_dates:
    ; Print balance=
    LEA DX, [lbl_bal]
    CALL print_str
    MOV AX, [bal_lo]
    MOV DX, [bal_hi]
    CALL print_u32
    CALL print_newline

    ; Print advanceValid=
    LEA DX, [lbl_valid]
    CALL print_str
    XOR AH, AH
    MOV AL, [valid_flag]
    CALL print_u16
    CALL print_newline

    ; 3) Compare delivery date >= order date (CMP / JAE)
    LEA DX, [lbl_dateok]
    CALL print_str
    MOV AX, [del_day]
    CMP AX, [ord_day]
    JAE date_ok
    MOV AX, 0
    JMP print_date
date_ok:
    MOV AX, 1
print_date:
    CALL print_u16
    CALL print_newline

    ; 4) Calculate advance percent = (advance * 100) / total (MUL + DIV)
    ; Uses safe 16-bit scaling when total fits in 16-bit, else shift right by 8 first
    LEA DX, [lbl_pct]
    CALL print_str
    MOV CX, [total_lo]
    CMP word [total_hi], 0
    JNE pct_big
    CMP CX, 0
    JE  pct_zero
    MOV AX, [adv_lo]
    MOV BX, 100
    MUL BX          ; DX:AX = advance * 100 (32-bit product!)
    DIV CX          ; AX = percent (0..100)
    JMP print_pct
pct_big:
    MOV AX, [adv_hi]
    MOV BX, 100
    MUL BX
    MOV CX, [total_hi]
    CMP CX, 0
    JE  pct_zero
    DIV CX
    JMP print_pct
pct_zero:
    MOV AX, 0
print_pct:
    CALL print_u16
    CALL print_newline

    ; 5) Compare status string against 'DELIVERED', 'COMPLETED', 'REJECTED ' using CMPSB + REPE
    LEA SI, [target_st]
    LEA DI, [deliv_st]
    MOV CX, st_len
    REPE CMPSB
    MOV BX, 0       ; BX = isClosed (Delivered/Completed/Rejected)
    JE  mark_closed

    LEA SI, [target_st]
    LEA DI, [compl_st]
    MOV CX, st_len
    REPE CMPSB
    JE  mark_closed

    LEA SI, [target_st]
    LEA DI, [rejec_st]
    MOV CX, st_len
    REPE CMPSB
    JNE not_deliv
mark_closed:
    MOV BX, 1
not_deliv:
    LEA DX, [lbl_isdel]
    CALL print_str
    MOV AX, BX
    CALL print_u16
    CALL print_newline

    ; 6) Check overdue: del_day < today_day AND not delivered
    LEA DX, [lbl_over]
    CALL print_str
    CMP BX, 1
    JE  not_over
    MOV AX, [del_day]
    CMP AX, [today_day]
    JB  is_over
not_over:
    MOV AX, 0
    JMP print_over
is_over:
    MOV AX, 1
print_over:
    CALL print_u16
    CALL print_newline

    ; 7) Check due within 48h: today_day <= del_day <= today_day + 2 AND not delivered
    LEA DX, [lbl_due48]
    CALL print_str
    CMP BX, 1
    JE  not_due48
    MOV AX, [del_day]
    CMP AX, [today_day]
    JB  not_due48
    MOV CX, [today_day]
    ADD CX, 2
    CMP AX, CX
    JA  not_due48
    MOV AX, 1
    JMP print_due48
not_due48:
    MOV AX, 0
print_due48:
    CALL print_u16
    CALL print_newline

    MOV AL, 0
    CALL exit_program

; ---- Shared I/O helper procedures ----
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
    JNE .u16_l
    MOV DL, '0'
    MOV AH, 02H
    INT 21H
    JMP .u16_d
.u16_l:
    XOR DX, DX
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE .u16_l
.u16_p:
    POP DX
    ADD DL, '0'
    MOV AH, 02H
    INT 21H
    LOOP .u16_p
.u16_d:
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
    JNE .u32_l
    CMP AX, 0
    JNE .u32_l
    MOV DL, '0'
    MOV AH, 02H
    INT 21H
    JMP .u32_d
.u32_l:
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
    JNE .u32_l
    CMP AX, 0
    JNE .u32_l
.u32_p:
    POP DX
    ADD DL, '0'
    MOV AH, 02H
    INT 21H
    LOOP .u32_p
.u32_d:
    POP SI
    POP DX
    POP CX
    POP BX
    POP AX
    RET

exit_program:
    MOV AH, 4CH
    INT 21H
