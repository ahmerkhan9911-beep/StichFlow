; Shared 8086 I/O Procedures (CALL / RET)
; Uses INT 21H Functions 02H (display char), 09H (display $-string), 4CH (exit)
; and ASCII rule from Emu8086-1.pptx Slide 26: number -> ASCII : ADD DL, '0'

; Print $-terminated string pointed to by DS:DX
print_str:
    PUSH AX
    MOV AH, 09H
    INT 21H
    POP AX
    RET

; Print CRLF newline (Emu8086-1.pptx Slide 27)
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

; Print unsigned 16-bit integer in AX using DIV 10, PUSH/POP digits, INT 21H AH=02H
print_u16:
    PUSH AX
    PUSH BX
    PUSH CX
    PUSH DX
    MOV CX, 0
    MOV BX, 10
    CMP AX, 0
    JNE .u16_loop
    MOV DL, '0'
    MOV AH, 02H
    INT 21H
    JMP .u16_done
.u16_loop:
    XOR DX, DX
    DIV BX          ; AX = quotient, DX = remainder (digit 0..9)
    PUSH DX
    INC CX
    CMP AX, 0
    JNE .u16_loop
.u16_print:
    POP DX
    ADD DL, '0'     ; number -> ASCII
    MOV AH, 02H
    INT 21H
    LOOP .u16_print
.u16_done:
    POP DX
    POP CX
    POP BX
    POP AX
    RET

; Print signed 16-bit integer in AX (handles negative via NEG)
print_s16:
    PUSH AX
    PUSH DX
    CMP AX, 0
    JGE .s16_pos
    PUSH AX
    MOV DL, '-'
    MOV AH, 02H
    INT 21H
    POP AX
    NEG AX
.s16_pos:
    CALL print_u16
    POP DX
    POP AX
    RET

; Print unsigned 32-bit integer in DX:AX (DX = high word, AX = low word)
; Uses two-step 16-bit DIV 10 so values up to 4,294,967,295 work on 16-bit 8086!
print_u32:
    PUSH AX
    PUSH BX
    PUSH CX
    PUSH DX
    PUSH SI
    MOV SI, DX      ; SI = high word
    MOV CX, 0       ; digit count
    MOV BX, 10
    CMP SI, 0
    JNE .u32_loop
    CMP AX, 0
    JNE .u32_loop
    MOV DL, '0'
    MOV AH, 02H
    INT 21H
    JMP .u32_done
.u32_loop:
    ; Divide (SI:AX) by BX (=10)
    PUSH AX         ; save low word
    MOV AX, SI      ; AX = high word
    XOR DX, DX
    DIV BX          ; AX = new high word, DX = remainder for low word
    MOV SI, AX      ; update high word
    POP AX          ; restore low word (DX already holds high remainder!)
    DIV BX          ; AX = new low word, DX = final digit (0..9)
    PUSH DX
    INC CX
    CMP SI, 0
    JNE .u32_loop
    CMP AX, 0
    JNE .u32_loop
.u32_print:
    POP DX
    ADD DL, '0'
    MOV AH, 02H
    INT 21H
    LOOP .u32_print
.u32_done:
    POP SI
    POP DX
    POP CX
    POP BX
    POP AX
    RET

; Exit DOS program (Emu8086-1.pptx Slide 10)
exit_program:
    MOV AH, 4CH
    INT 21H
