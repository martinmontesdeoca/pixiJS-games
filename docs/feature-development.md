# From a feature request to a reviewable implementation

Use this workflow for a change that affects behavior, a public contract or an important technical decision. A small copy edit does not need a design dossier. The [implementation studies](features/README.md) show completed examples; they were recorded retrospectively.

## 1. Define the observable result

Write the trigger, expected behavior and acceptance criteria before implementation. Include a failure or interruption when relevant: a lost reply, reload, cancelled animation, missing asset or expired session. Identify what remains outside the change.

## 2. Inspect the existing boundaries

Read `AGENTS.md`, affected code and contracts. Identify the authoritative data owner, state transitions, commands and resource lifetimes. An economic feature must specify integer units, request/round identifiers, idempotency and recovery. An art change must respect the [theme contract](themes.md).

## 3. Record decisions with reasons

For a meaningful choice, note the selected approach, a relevant alternative and its consequence. Keep the decision next to the feature explanation; a separate architecture record is useful only when the decision spans features. Do not invent an earlier discussion or rejected prototype after the fact.

## 4. Implement a focused change

Keep domain/application logic independent of rendering and network details. Update runtime validators at system boundaries. Add cleanup for owned requests, subscriptions, timers, audio and assets. Reusing a component must preserve its invariants; UI locks do not replace server-side validation.

## 5. Validate the claims

- Run the independent TypeScript/architecture checks for code changes and a production build when bundling or rendering is affected.
- Add relevant regression checks for changed behavior, especially money, retries and recovery. Use controlled clocks/transports for logic instead of real sleeps.
- Observe the actual UI for timing, layout and localization changes. Identify the build and conditions.
- Record commands executed, results, skipped checks and limitations. A test plan is not an executed test. The Motorola check remains the author's responsibility; record its results only after they are supplied.
- For documentation-only changes, check the diff, relative links and agreement with current code. Application tests need not be rerun without a relevant claim to verify.

## 6. Make the result reviewable

Update the feature explanation, affected protocol/asset documentation and the reviewer entry points. Reference implementation paths and the commit containing behavior. Keep secrets, cookies, private keys, raw sensitive responses, local reports and the personal PDF out of published material.

Use the [pull request template](../.github/pull_request_template.md) to describe the final problem, behavior, decisions and validation. Do not leave the description centered on an abandoned approach.

## AI-assisted development

Record the concrete role of AI: exploring an approach, drafting a component, suggesting edge cases, producing tests or reviewing a diff. Identify the checks that accepted or rejected its output and any meaningful correction. Store no secrets in prompts or documentation.

The author remains responsible for understanding the code and personally reviewing it. Generated code that compiles, generated tests that pass, or another AI's approval do not by themselves establish correctness. Distinguish tool-executed validation from human review that has actually happened.

## Suggested feature outline

1. Problem and observable acceptance criteria.
2. Scope, boundaries and public contract.
3. Design decisions, alternatives and consequences.
4. Implementation flow and source entry points.
5. Failure behavior, recovery and cleanup.
6. Executed validation, reproducibility and limitations.
7. AI assistance and review evidence, when relevant.

Link to the authoritative protocol, mathematics or theme document instead of copying an entire specification. Update these sections when behavior changes so the documentation does not become another source of stale state.
