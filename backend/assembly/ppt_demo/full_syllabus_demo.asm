; =============================================================================
; StitchFlow Pro - EMU8086 GUI Classroom Demonstration Program
; Strictly follows Engr. Aleem Ali's Emu8086-1.pptx program structure:
;   .MODEL SMALL / .STACK 100H / .DATA / .CODE / MAIN PROC / END MAIN
; Open directly in EMU8086 v4.08 -> Click "Emulate" -> Step through registers!
; =============================================================================

.MODEL SMALL
.STACK 100H

.DATA
    msg_title   DB '=== StitchFlow Pro 8086 COAL Demo ===', 0DH, 0AH, '$'
    msg_total   DB 'Order Total   : Rs. 6500', 0DH, 0AH, '$'
    msg_adv     DB 'Advance Paid  : Rs. 3000', 0DH, 0AH, '$'
    msg_bal     DB 'Balance Due   : Rs. $'
    msg_ok      DB 0DH, 0AH, 'Validation: Advance <= Total (VALID)', 0DH, 0AH, '$'
    msg_err     DB 0DH, 0AH, 'Validation: Advance > Total (INVALID)', 0DH, 0AH, '$'
    msg_end     DB 'Demo Completed. All PPT Instructions Verified.$'

    ; Data Types (DB, DW, DD, DQ, DT)
    num_db      DB 25
    order_total DW 6500
    advance_amt DW 3000
    balance_amt DW 0
    big_rev     DD 139000
    big_quad    DQ 123456789ABCDEF0H
    big_ten     DT 1234567890
    samples     DW 4 DUP(10)

.CODE
MAIN PROC
    ; Initialize DS register (Emu8086-1.pptx Slide 6)
    MOV AX, @DATA
    MOV DS, AX
    MOV ES, AX

    ; Print Title via INT 21H AH=09H (Slide 11)
    MOV AH, 09H
    LEA DX, msg_title
    INT 21H

    LEA DX, msg_total
    INT 21H

    LEA DX, msg_adv
    INT 21H

    ; Data Transfer: MOV, PUSH, POP, XCHG, LEA
    MOV AX, order_total
    MOV BX, advance_amt
    PUSH AX
    PUSH BX
    XCHG AX, BX
    POP BX
    POP AX

    ; Arithmetic & Comparison: CMP + JA / JBE + SUB
    CMP BX, AX
    JA  INVALID_ADV

    SUB AX, BX
    MOV balance_amt, AX

    LEA DX, msg_bal
    MOV AH, 09H
    INT 21H

    MOV AX, balance_amt
    CALL PRINT_NUMBER

    LEA DX, msg_ok
    MOV AH, 09H
    INT 21H
    JMP EXTRA_DEMOS

INVALID_ADV:
    LEA DX, msg_err
    MOV AH, 09H
    INT 21H

EXTRA_DEMOS:
    ; Logical: AND, OR, XOR, NOT, TEST
    MOV AL, 0FH
    AND AL, 05H
    OR  AL, 02H
    XOR AL, 01H
    NOT AL
    TEST AL, 01H

    ; Shift & Rotate: SHL, SHR, SAL, SAR, ROL, ROR, RCL, RCR
    MOV AL, 4
    SHL AL, 1
    SHR AL, 1
    SAL AL, 1
    SAR AL, 1
    ROL AL, 1
    ROR AL, 1
    STC
    RCL AL, 1
    RCR AL, 1

    ; Flags: CLC, STC, CMC, CLD, STD, CLI, STI
    CLC
    STC
    CMC
    CLD
    STD
    CLD
    CLI
    STI

    ; Loop & String demo
    MOV CX, 3
    LEA SI, samples
    MOV AX, 0
SUM_LOOP:
    ADD AX, [SI]
    ADD SI, 2
    LOOP SUM_LOOP

    LEA DX, msg_end
    MOV AH, 09H
    INT 21H

    ; Exit program (Slide 10)
    MOV AH, 4CH
    INT 21H
MAIN ENDP

; Procedure to print unsigned 16-bit integer in AX (CALL / RET)
PRINT_NUMBER PROC
    PUSH AX
    PUSH BX
    PUSH CX
    PUSH DX
    MOV CX, 0
    MOV BX, 10
PN_DIV:
    XOR DX, DX
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE PN_DIV
PN_OUT:
    POP DX
    ADD DL, '0'     ; number -> ASCII (Slide 26)
    MOV AH, 02H
    INT 21H
    LOOP PN_OUT
    POP DX
    POP CX
    POP BX
    POP AX
    RET
PRINT_NUMBER ENDP

END MAIN
