# ReCoTurn README Editorial Guidelines

ReCoTurn's `README.md` is a **60-second conceptual pitch**, not an API dump. Developers should immediately understand *why* naive voice/text agents interrupt, go stale, and talk over each other — and how ReCoTurn solves all three.

## Principles
1. **Lead with the breakthrough:** *"Everyone listens. Everyone thinks in parallel. Only the right participant takes the floor."*
2. **Problem → direct answer:** frame every feature as a concrete conversational failure mode paired with ReCoTurn's minimal primitive.
3. **Show the mental model visually:** include both the **cognitive pipeline** (`Impression → Hypothesis → Intent → Revise/Revoke → Moderation`) and a **parallel conversation timeline**.
4. **Stay lean (`<= 120` lines):** move exhaustive API inventories, JSONL recipes, and version histories to `docs/` and `CHANGELOG.md`.
5. **Nothing perishable:** no hand-typed test counts or hardcoded patch numbers in prose — let CI badges communicate live health.
6. **Honest scope:** separate what the SDK owns (protocol, queue, moderation, append-only log) from what the host owns (audio transport, LLMs, UI).
