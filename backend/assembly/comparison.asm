#fasm#
; StitchFlow Pro - Conditional Jumps & Comparison Module (Emu8086-1.pptx Slide 18)
; Demonstrates: CMP, JE/JZ, JNE/JNZ, JC, JNC, JO, JNO, JS, JNS, JP/JPE, JNP/JPO,
;               JA, JAE, JB, JBE, JG, JGE, JL, JLE
use16
org 100h
JMP start

u_a DW {{A}}
u_b DW {{B}}
s_a DW {{SA}}
s_b DW {{SB}}

m_je  DB 'JE=$'
m_jne DB 'JNE=$'
m_ja  DB 'JA=$'
m_jae DB 'JAE=$'
m_jb  DB 'JB=$'
m_jbe DB 'JBE=$'
m_jg  DB 'JG=$'
m_jge DB 'JGE=$'
m_jl  DB 'JL=$'
m_jle DB 'JLE=$'
m_jc  DB 'JC=$'
m_jnc DB 'JNC=$'
m_jo  DB 'JO=$'
m_jno DB 'JNO=$'
m_js  DB 'JS=$'
m_jns DB 'JNS=$'
m_jp  DB 'JP=$'
m_jnp DB 'JNP=$'

start:
    ; Unsigned comparisons between u_a and u_b
    MOV AX, [u_a]
    CMP AX, [u_b]
    PUSHF
    LEA DX, [m_je]
    POPF
    PUSHF
    JE .y1
    CALL p0
    JMP .n1
.y1: CALL p1
.n1:
    POPF
    PUSHF
    LEA DX, [m_jne]
    POPF
    PUSHF
    JNE .y2
    CALL p0
    JMP .n2
.y2: CALL p1
.n2:
    POPF
    PUSHF
    LEA DX, [m_ja]
    POPF
    PUSHF
    JA .y3
    CALL p0
    JMP .n3
.y3: CALL p1
.n3:
    POPF
    PUSHF
    LEA DX, [m_jae]
    POPF
    PUSHF
    JAE .y4
    CALL p0
    JMP .n4
.y4: CALL p1
.n4:
    POPF
    PUSHF
    LEA DX, [m_jb]
    POPF
    PUSHF
    JB .y5
    CALL p0
    JMP .n5
.y5: CALL p1
.n5:
    POPF
    PUSHF
    LEA DX, [m_jbe]
    POPF
    PUSHF
    JBE .y6
    CALL p0
    JMP .n6
.y6: CALL p1
.n6:
    POPF
    PUSHF
    LEA DX, [m_jc]
    POPF
    PUSHF
    JC .y7
    CALL p0
    JMP .n7
.y7: CALL p1
.n7:
    POPF
    PUSHF
    LEA DX, [m_jnc]
    POPF
    PUSHF
    JNC .y8
    CALL p0
    JMP .n8
.y8: CALL p1
.n8:
    POPF

    ; Signed comparisons between s_a and s_b
    MOV AX, [s_a]
    CMP AX, [s_b]
    PUSHF
    LEA DX, [m_jg]
    POPF
    PUSHF
    JG .s1
    CALL p0
    JMP .sd1
.s1: CALL p1
.sd1:
    POPF
    PUSHF
    LEA DX, [m_jge]
    POPF
    PUSHF
    JGE .s2
    CALL p0
    JMP .sd2
.s2: CALL p1
.sd2:
    POPF
    PUSHF
    LEA DX, [m_jl]
    POPF
    PUSHF
    JL .s3
    CALL p0
    JMP .sd3
.s3: CALL p1
.sd3:
    POPF
    PUSHF
    LEA DX, [m_jle]
    POPF
    PUSHF
    JLE .s4
    CALL p0
    JMP .sd4
.s4: CALL p1
.sd4:
    POPF
    PUSHF
    LEA DX, [m_jo]
    POPF
    PUSHF
    JO .s5
    CALL p0
    JMP .sd5
.s5: CALL p1
.sd5:
    POPF
    PUSHF
    LEA DX, [m_jno]
    POPF
    PUSHF
    JNO .s6
    CALL p0
    JMP .sd6
.s6: CALL p1
.sd6:
    POPF
    PUSHF
    LEA DX, [m_js]
    POPF
    PUSHF
    JS .s7
    CALL p0
    JMP .sd7
.s7: CALL p1
.sd7:
    POPF
    PUSHF
    LEA DX, [m_jns]
    POPF
    PUSHF
    JNS .s8
    CALL p0
    JMP .sd8
.s8: CALL p1
.sd8:
    POPF
    PUSHF
    LEA DX, [m_jp]
    POPF
    PUSHF
    JP .s9
    CALL p0
    JMP .sd9
.s9: CALL p1
.sd9:
    POPF
    PUSHF
    LEA DX, [m_jnp]
    POPF
    PUSHF
    JNP .s10
    CALL p0
    JMP .sd10
.s10: CALL p1
.sd10:
    POPF

    MOV AH, 4CH
    MOV AL, 0
    INT 21H

p1:
    MOV AH, 09H
    INT 21H
    MOV AH, 02H
    MOV DL, '1'
    INT 21H
    JMP pnl
p0:
    MOV AH, 09H
    INT 21H
    MOV AH, 02H
    MOV DL, '0'
    INT 21H
pnl:
    MOV DL, 0DH
    INT 21H
    MOV DL, 0AH
    INT 21H
    RET
