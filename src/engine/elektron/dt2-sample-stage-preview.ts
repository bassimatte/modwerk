// SPDX-License-Identifier: GPL-3.0-or-later
import { machineReady, machineSlots } from './dt2-machine-slots.ts'
import { assembleSharc, sharcProgramCounter } from './sharc-asm.ts'

/** Local audio emulator fixture for the proposed type 10 sampler handoff. */
export function assembleDt2SampleStagePreview() {
  const index = machineSlots.findIndex(slot => slot.type === 10)
  if (index < 0) throw new Error('Missing preview type 10 slot')
  const blend = sharcProgramCounter(machineSlots[index].start + 0x40)
  const restore = `  R0 = DM(saved_r0)
  ASTATX = DM(saved_astat)
  STKYX = DM(saved_stky)
  MODE1 = DM(saved_mode)
  NOP`
  return assembleSharc(`
.data 0x200c0fd0
.equ request, 0x200c0fd4 / 4
.equ saved_mode, request + 1
.equ saved_r0, request + 2
.equ saved_astat, request + 3
.equ saved_stky, request + 4
.equ shadow_reads, request + 5
.word 0x58465331, 0, 0, 0, 0, 0, 0
.code 0x200c1800
sample_stage_gate:
  DM(saved_mode) = MODE1
  BIT CLR MODE1 0xe00000
  NOP
  DM(saved_r0) = R0
  DM(saved_astat) = ASTATX
  DM(saved_stky) = STKYX
  R0 = DM(${machineReady / 4 + index})
  R0 = PASS R0
  IF EQ JUMP sample_stage_ordinary
  R0 = DM(request)
  R0 = R0 - 1
  IF EQ JUMP sample_stage_shadow
  R0 = R0 - 1
  IF NE JUMP sample_stage_ordinary
  R0 = 0
  DM(request) = R0
${restore}
  CALL ${blend}
  JUMP sample_stage_continue
sample_stage_shadow:
  R0 = DM(shadow_reads)
  R0 = R0 + 1
  DM(shadow_reads) = R0
  R0 = 0
  DM(request) = R0
${restore}
  CRET
sample_stage_ordinary:
${restore}
sample_stage_continue:
  NOP  // The fixture supplies the original, in-process audio instruction.
  JUMP 0xb80003
`)
}
