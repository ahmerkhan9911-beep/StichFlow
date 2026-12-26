#fasm#
; StitchFlow Pro - Dashboard & Reports Aggregation Module (8086 Assembly)
; 12-status workflow:
;   0=Pending, 1=Approved, 2=Rejected, 3=Assigned, 4=Measurements Review,
;   5=Cutting, 6=Stitching, 7=Fitting, 8=Quality Check,
;   9=Ready for Delivery, 10=Delivered, 11=Completed
; Computes 32-bit total revenue (ADD/ADC), 32-bit total order value (ADD/ADC),
; 32-bit outstanding balance (SUB/SBB), 12-status histogram,
; pending/completed/overdue/due48/today's deliveries counts on real 8086 code!
use16
org 100h
JMP start

today_day   DW {{TODAY_DAY}}
cust_count  DW {{CUST_COUNT}}
ord_count   DW {{ORD_COUNT}}
pay_count   DW {{PAY_COUNT}}

ord_lo      DW {{ORD_LO_LIST}}
ord_hi      DW {{ORD_HI_LIST}}
ord_status  DW {{ORD_STATUS_LIST}}
ord_due     DW {{ORD_DUE_LIST}}

pay_lo      DW {{PAY_LO_LIST}}
pay_hi      DW {{PAY_HI_LIST}}

rev_lo      DW 0
rev_hi      DW 0
val_lo      DW 0
val_hi      DW 0
out_lo      DW 0
out_hi      DW 0
pending_cnt DW 0
comp_cnt    DW 0
over_cnt    DW 0
due48_cnt   DW 0
today_cnt   DW 0
status_hist DW 12 DUP(0)

lbl_cust    DB 'totalCustomers=$'
lbl_ord     DB 'totalOrders=$'
lbl_pend    DB 'pendingOrders=$'
lbl_comp    DB 'completedOrders=$'
lbl_today   DB 'todaysDeliveries=$'
lbl_over    DB 'overdueOrders=$'
lbl_due48   DB 'due48Orders=$'
lbl_rev     DB 'totalRevenue=$'
lbl_val     DB 'totalOrderValue=$'
lbl_out     DB 'outstandingBalance=$'
lbl_s       DB 'status_$'
lbl_eq      DB '=$'

start:
    ; 1) 32-bit Total Revenue = SUM(payments) via ADD + ADC + LOOP
    XOR AX, AX
    XOR DX, DX
    MOV CX, [pay_count]
    JCXZ rev_done
    LEA SI, [pay_lo]
    LEA DI, [pay_hi]
rev_loop:
    ADD AX, [SI]
    ADC DX, [DI]
    ADD SI, 2
    ADD DI, 2
    LOOP rev_loop
rev_done:
    MOV [rev_lo], AX
    MOV [rev_hi], DX

    ; 2) 32-bit Total Order Value + Status Counts + Deadline Checks
    MOV CX, [ord_count]
    JCXZ ord_done
    XOR BX, BX          ; word offset (0, 2, 4...)
ord_loop:
    ; Status histogram (status_hist[status]++)
    MOV SI, [ord_status + BX]
    CMP SI, 11
    JA  skip_hist
    PUSH BX
    MOV BX, SI
    SHL BX, 1           ; * 2 for word index
    INC word [status_hist + BX]
    POP BX
skip_hist:
    ; Skip Rejected(2) from order value / pending / overdue totals
    CMP SI, 2
    JE  next_order

    ; Total order value (ADD/ADC)
    MOV AX, [ord_lo + BX]
    ADD [val_lo], AX
    MOV AX, [ord_hi + BX]
    ADC [val_hi], AX

    ; Delivered(10) or Completed(11)
    CMP SI, 10
    JAE is_completed
    INC word [pending_cnt]

    ; Deadline comparisons against today_day
    MOV AX, [ord_due + BX]
    CMP AX, [today_day]
    JB  mark_overdue
    JE  mark_today
    ; Check today < due <= today + 2
    MOV DX, [today_day]
    ADD DX, 2
    CMP AX, DX
    JA  next_order
    INC word [due48_cnt]
    JMP next_order

mark_overdue:
    INC word [over_cnt]
    JMP next_order

mark_today:
    INC word [today_cnt]
    INC word [due48_cnt]
    JMP next_order

is_completed:
    INC word [comp_cnt]

next_order:
    ADD BX, 2
    LOOP ord_loop
ord_done:

    ; 3) Outstanding Balance = totalOrderValue - totalRevenue (32-bit SUB + SBB)
    MOV AX, [val_lo]
    SUB AX, [rev_lo]
    MOV [out_lo], AX
    MOV AX, [val_hi]
    SBB AX, [rev_hi]
    MOV [out_hi], AX
    JNC out_ok
    MOV word [out_lo], 0
    MOV word [out_hi], 0
out_ok:

    ; ---- Print all key=value results via INT 21H ----
    LEA DX, [lbl_cust]
    CALL print_str
    MOV AX, [cust_count]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_ord]
    CALL print_str
    MOV AX, [ord_count]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_pend]
    CALL print_str
    MOV AX, [pending_cnt]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_comp]
    CALL print_str
    MOV AX, [comp_cnt]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_today]
    CALL print_str
    MOV AX, [today_cnt]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_over]
    CALL print_str
    MOV AX, [over_cnt]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_due48]
    CALL print_str
    MOV AX, [due48_cnt]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_rev]
    CALL print_str
    MOV AX, [rev_lo]
    MOV DX, [rev_hi]
    CALL print_u32
    CALL print_newline

    LEA DX, [lbl_val]
    CALL print_str
    MOV AX, [val_lo]
    MOV DX, [val_hi]
    CALL print_u32
    CALL print_newline

    LEA DX, [lbl_out]
    CALL print_str
    MOV AX, [out_lo]
    MOV DX, [out_hi]
    CALL print_u32
    CALL print_newline

    ; Print 12 status histogram counts
    MOV CX, 12
    XOR BX, BX
hist_print:
    LEA DX, [lbl_s]
    CALL print_str
    MOV AX, BX
    SHR AX, 1
    CALL print_u16
    LEA DX, [lbl_eq]
    CALL print_str
    MOV AX, [status_hist + BX]
    CALL print_u16
    CALL print_newline
    ADD BX, 2
    LOOP hist_print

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
