export type GateAction = 'yield' | 'ignore' | 'unsure'

export interface GateInput {
  readonly text: string
  readonly durationMs?: number
  readonly keptSpeaking?: boolean
}

export interface GateOptions {
  readonly ease?: number
}

export interface GateDecision {
  readonly action: GateAction
  readonly reason: string
}

export function gate(input: string | GateInput, options?: GateOptions): GateDecision
