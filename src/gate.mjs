function optionsOf(value) {
  if (value == null) return {}
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('options must be a plain object')
  }
  return value
}

function normalize(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

function tokenize(norm) {
  return norm.match(/[a-z0-9'-]+/g) ?? []
}

const BACKCHANNEL_WORDS = new Set([
  'uh-huh', 'uhuh', 'mm-hm', 'mhm', 'mmhm', 'uhum', 'aham', 'aha',
  'hmm', 'hm', 'mm', 'huh', 'yeah', 'yep', 'yup', 'yes',
  'ok', 'okay', 'right', 'sure', 'true', 'exactly', 'totally', 'absolutely',
  'nice', 'perfect', 'great', 'cool', 'good', 'gotcha', 'wow',
  'sim', 'claro', 'certo', 'exato', 'isso', 'beleza', 'joia', 'massa',
  'legal', 'otimo', 'perfeito', 'entendi', 'saquei', 'verdade', 'nossa',
  'oba', 'eba', 'ah', 'oh', 'ha'
])

const AMBIGUOUS_WORDS = new Set([
  'well', 'so', 'maybe', 'perhaps', 'anyway', 'um', 'uh', 'er',
  'entao', 'bom', 'bem', 'talvez', 'olha', 'tipo', 'assim'
])

const BACKCHANNEL_PHRASES = [
  'got it', 'makes sense', 'fair enough', 'fair point', 'of course',
  'no problem', 'no worries', 'not bad', 'sounds good', 'good point',
  'i see', 'that tracks', 'keep going', 'go on', 'go ahead',
  'oh no', 'oh wow', 'same here', 'me too', 'love that', 'that is true',
  'pois e', 'faz sentido', 'com certeza', 'sem duvida', 'pode seguir',
  'pode continuar', 'vai la', 'tudo bem', 'que legal', 'que bom',
  'que pena', 'que massa', 'eu tambem', 'sem problema', 'nao tem problema'
]

const SURPRISE_REACTION = /\b(really|seriously|serio|wow|nossa|mentira|verdade|mesmo)\b/
const REASSURANCE_PHRASE = /\b(no,?\s+(of course|problem|worries)|not bad|nao,?\s+(claro|tudo bem|imagina|sem problema)|nao tem problema)\b/

const CONTRAST_PIVOT = /\b(but|except|however|though|although|actually|instead|rather|mas|porem|contudo|entretanto|alias)\b|so que|na verdade/
const FLOOR_CLAIM = /\b(let me|allow me|can i|could i|may i|i need to|i have to|i want to|i would rather|we need to|we have to|let us|let's|jump in|cut in|correct|spoil|deixa eu|posso|preciso|tenho que|quero|precisamos|vamos|cortar|interromper|corrigir)\b/
const STOP_SIGNAL = /\b(wait|hold on|hang on|stop|pause|skip|excuse me|pardon|listen|espera|espere|pera|perai|calma|com licenca|licenca|escuta|ouve|cuidado|atencao|volta)\b|^(para|pare)\b/
const APOLOGY_PREFIX = /^(sorry|desculpa|desculpe)\b/
const DIRECTIVE_SHORT = /\b(do it|check|sign off|faca|faz|olha)\b/
const NEGATION = /\b(not|never|disagree|wrong|no|nao|errado|discordo|don't|doesn't|won't|can't|cannot)\b/
const INTERROGATIVE_OPEN = /^(who|what|which|when|where|why|how|can|could|would|should|do|does|did|is|are|will|quem|qual|quais|onde|quando|por que|como|sera)\b/

function evaluateSignals(text, durationMs, keptSpeaking) {
  const norm = normalize(text)
  const tokens = tokenize(norm)
  const reasons = []
  let score = 0

  if (tokens.length === 0) {
    reasons.push('empty')
  } else {
    const first = tokens[0]
    const hasQuestion = text.includes('?')
    const hasSurprise = SURPRISE_REACTION.test(norm)
    const hasReassurance = REASSURANCE_PHRASE.test(norm)
    const hasBackchannelPhrase = BACKCHANNEL_PHRASES.some((p) => ` ${tokens.join(' ')} `.includes(` ${p} `))
    const allBackchannelOrFiller = tokens.every((t) => BACKCHANNEL_WORDS.has(t) || AMBIGUOUS_WORDS.has(t))

    if (hasReassurance) {
      score -= 1.0
      reasons.push('reassurance')
    } else if (hasBackchannelPhrase || BACKCHANNEL_WORDS.has(first)) {
      score -= 0.95
      reasons.push('backchannel')
      if (tokens.length > 1 && allBackchannelOrFiller) {
        score -= 0.25
      }
    } else if (tokens.length <= 2 && AMBIGUOUS_WORDS.has(first)) {
      reasons.push('ambiguous')
    }

    if (CONTRAST_PIVOT.test(norm)) {
      score += 1.45
      reasons.push('contrast-pivot')
    }

    if (FLOOR_CLAIM.test(norm)) {
      score += 1.3
      reasons.push('floor-claim')
    }

    if (STOP_SIGNAL.test(norm)) {
      if (hasSurprise && tokens.length <= 4) {
        score -= 0.1
        reasons.push('surprise-reaction')
      } else {
        score += 1.2
        reasons.push('stop-signal')
      }
    }

    if (APOLOGY_PREFIX.test(norm) && tokens.length >= 3 && !hasBackchannelPhrase) {
      score += 0.95
      reasons.push('apology-cut')
    }

    if (!hasReassurance && NEGATION.test(norm)) {
      score += 1.35
      reasons.push('disagreement')
    }

    if (hasQuestion || (INTERROGATIVE_OPEN.test(norm) && tokens.length >= 3)) {
      if (hasSurprise && tokens.length <= 4) {
        score -= 0.2
        reasons.push('surprise-reaction')
      } else {
        score += 0.95
        reasons.push('question')
      }
    }

    if (!hasBackchannelPhrase && DIRECTIVE_SHORT.test(norm) && tokens.length <= 5 && !BACKCHANNEL_WORDS.has(first) && !AMBIGUOUS_WORDS.has(first)) {
      score += 0.7
      reasons.push('directive')
    }

    // Long supportive elaboration after a backchannel opener with no conflict markers.
    if (BACKCHANNEL_WORDS.has(first) && tokens.length >= 5 && score < 0) {
      score -= 0.2
    }
  }

  if (keptSpeaking === true) {
    score += 0.65
    reasons.push('kept-speaking')
  } else if (keptSpeaking === false) {
    score -= 0.2
    reasons.push('stopped-speaking')
  }

  if (durationMs !== undefined) {
    if (durationMs >= 1200) {
      score += Math.min(0.85, (durationMs - 800) / 1200)
      reasons.push('sustained-speech')
    } else if (durationMs <= 350 && tokens.length <= 2) {
      score -= 0.2
    }
  }

  return { score, reason: reasons[0] ?? 'ambiguous' }
}

/**
 * Pure turn-taking gate deciding whether overlapping speech warrants interrupting
 * the current speaker ('yield'), letting them continue ('ignore'), or deferring ('unsure').
 */
export function gate(input, options) {
  let raw
  if (typeof input === 'string') {
    raw = { text: input }
  } else if (input && typeof input === 'object' && !Array.isArray(input)) {
    raw = input
  } else {
    throw new TypeError('Expected overlapping text or input object')
  }

  const { text, durationMs, keptSpeaking } = raw
  if (typeof text !== 'string') throw new TypeError('text must be a string')
  if (durationMs != null && (typeof durationMs !== 'number' || !Number.isFinite(durationMs) || durationMs < 0)) {
    throw new RangeError('durationMs must be a non-negative finite number')
  }
  if (keptSpeaking != null && typeof keptSpeaking !== 'boolean') {
    throw new TypeError('keptSpeaking must be a boolean')
  }

  const { ease = 0.5 } = optionsOf(options)
  if (typeof ease !== 'number' || !Number.isFinite(ease) || ease < 0 || ease > 1) {
    throw new RangeError('ease must be a finite number between 0 and 1')
  }

  const { score, reason } = evaluateSignals(text, durationMs ?? undefined, keptSpeaking ?? undefined)
  const shift = (ease - 0.5) * 1.4
  const yieldThreshold = 0.45 - shift
  const ignoreThreshold = -0.35 - shift

  if (score >= yieldThreshold) return Object.freeze({ action: 'yield', reason })
  if (score <= ignoreThreshold) return Object.freeze({ action: 'ignore', reason })
  return Object.freeze({ action: 'unsure', reason: reason === 'empty' ? 'empty' : 'ambiguous' })
}
