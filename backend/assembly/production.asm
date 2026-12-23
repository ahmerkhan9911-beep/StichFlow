#fasm#
; StitchFlow Pro - Production Counting & Progress Module (8086 Assembly)
; Status codes: 0=Pending, 1=Confirmed, 2=Cutting, 3=Stitching,
;               4=Fitting, 5=Alteration, 6=Ready, 7=Delivered
; Uses: LOOP, JCXZ, LODSW, CMP, JE/JNE, MUL/DIV, INC, CALL/RET, INT 21H
use16
org 100h
JMP start

order_count DW {{ORDER_COUNT}}
statuses    DW {{STATUS_LIST}}

cnt_cutting DW 0    ; Confirmed(1) or Cutting(2)
cnt_stitch  DW 0    ; Stitching(3)
cnt_wip     DW 0    ; Cutting(2), Stitching(3), Fitting(4), Alteration(5)
cnt_done    DW 0    ; Ready(6), Delivered(7)
cnt_pending DW 0    ; status != Delivered(7)
cnt_deliv   DW 0    ; status == Delivered(7)

lbl_total   DB 'totalOrders=$'
lbl_cut     DB 'cuttingQueue=$'
lbl_st      DB 'stitchingQueue=$'
lbl_wip     DB 'wipCount=$'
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
    ; Cutting queue: Confirmed(1) or Cutting(2)
    CMP AX, 1
    JE  add_cut
    CMP AX, 2
    JE  add_cut
    JMP check_st
add_cut:
    INC word [cnt_cutting]

check_st:
    ; Stitching queue: Stitching(3)
    CMP AX, 3
    JNE check_wip
    INC word [cnt_stitch]

check_wip:
    ; Work in progress: Cutting(2)..Alteration(5)
    CMP AX, 2
    JB  check_done
    CMP AX, 5
    JA  check_done
    INC word [cnt_wip]

check_done:
    ; Completed work: Ready(6) or Delivered(7)
    CMP AX, 6
    JB  check_deliv
    INC word [cnt_done]

check_deliv:
    CMP AX, 7
    JE  is_deliv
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

    LEA DX, [lbl_wip]
    CALL print_str
    MOV AX, [cnt_wip]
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

    ; Completion % = (completedWork * 100) / totalOrders
    LEA DX, [lbl_pct]
    CALL print_str
    MOV CX, [order_count]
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
