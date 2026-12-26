#fasm#
; StitchFlow Pro - Production Counting & Progress Module (8086 Assembly)
; 12-status workflow:
;   0=Pending, 1=Approved, 2=Rejected, 3=Assigned, 4=Measurements Review,
;   5=Cutting, 6=Stitching, 7=Fitting, 8=Quality Check,
;   9=Ready for Delivery, 10=Delivered, 11=Completed
; Uses: LOOP, JCXZ, LODSW, CMP, JE/JNE/JB/JA, MUL/DIV, INC, CALL/RET, INT 21H
use16
org 100h
JMP start

order_count DW {{ORDER_COUNT}}
statuses    DW {{STATUS_LIST}}

cnt_cutting DW 0    ; Assigned(3), Measurements Review(4), Cutting(5)
cnt_stitch  DW 0    ; Stitching(6)
cnt_fitting DW 0    ; Fitting(7), Quality Check(8)
cnt_wip     DW 0    ; Cutting(5)..Quality Check(8)
cnt_ready   DW 0    ; Ready for Delivery(9)
cnt_done    DW 0    ; Ready(9), Delivered(10), Completed(11)
cnt_pending DW 0    ; Active (not Rejected(2), Delivered(10), Completed(11))
cnt_deliv   DW 0    ; Delivered(10) or Completed(11)
cnt_active  DW 0    ; Total non-rejected orders

lbl_total   DB 'totalOrders=$'
lbl_cut     DB 'cuttingQueue=$'
lbl_st      DB 'stitchingQueue=$'
lbl_fit     DB 'fittingQueue=$'
lbl_wip     DB 'wipCount=$'
lbl_ready   DB 'readyCount=$'
lbl_done    DB 'completedWork=$'
lbl_deliv   DB 'deliveredCount=$'
lbl_pend    DB 'pendingOrders=$'
lbl_pct     DB 'completionPercent=$'

start:
    CLD
    LEA SI, [statuses]
    MOV CX, [order_count]
    JCXZ done_loop

prod_loop:
    LODSW               ; AX = status code, SI += 2

    ; Skip Rejected(2) from active totals
    CMP AX, 2
    JE  next_ord
    INC word [cnt_active]

    ; Cutting queue: Assigned(3), Measurements Review(4), Cutting(5)
    CMP AX, 3
    JB  check_st
    CMP AX, 5
    JA  check_st
    INC word [cnt_cutting]

check_st:
    ; Stitching queue: Stitching(6)
    CMP AX, 6
    JNE check_fit
    INC word [cnt_stitch]

check_fit:
    ; Fitting / QC queue: Fitting(7), Quality Check(8)
    CMP AX, 7
    JB  check_wip
    CMP AX, 8
    JA  check_wip
    INC word [cnt_fitting]

check_wip:
    ; Work in progress: Cutting(5)..Quality Check(8)
    CMP AX, 5
    JB  check_ready
    CMP AX, 8
    JA  check_ready
    INC word [cnt_wip]

check_ready:
    ; Ready for Delivery(9)
    CMP AX, 9
    JNE check_done
    INC word [cnt_ready]

check_done:
    ; Completed work: Ready(9), Delivered(10), Completed(11)
    CMP AX, 9
    JB  check_deliv
    INC word [cnt_done]

check_deliv:
    CMP AX, 10
    JAE is_deliv
    INC word [cnt_pending]
    JMP next_ord
is_deliv:
    INC word [cnt_deliv]

next_ord:
    LOOP prod_loop

done_loop:
    LEA DX, [lbl_total]
    CALL print_str
    MOV AX, [order_count]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_cut]
    CALL print_str
    MOV AX, [cnt_cutting]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_st]
    CALL print_str
    MOV AX, [cnt_stitch]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_fit]
    CALL print_str
    MOV AX, [cnt_fitting]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_wip]
    CALL print_str
    MOV AX, [cnt_wip]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_ready]
    CALL print_str
    MOV AX, [cnt_ready]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_done]
    CALL print_str
    MOV AX, [cnt_done]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_deliv]
    CALL print_str
    MOV AX, [cnt_deliv]
    CALL print_u16
    CALL print_newline

    LEA DX, [lbl_pend]
    CALL print_str
    MOV AX, [cnt_pending]
    CALL print_u16
    CALL print_newline

    ; Completion % = (completedWork * 100) / activeOrders
    LEA DX, [lbl_pct]
    CALL print_str
    MOV CX, [cnt_active]
    CMP CX, 0
    JE  pct_zero
    MOV AX, [cnt_done]
    MOV BX, 100
    MUL BX
    DIV CX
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

exit_program:
    MOV AH, 4CH
    INT 21H
