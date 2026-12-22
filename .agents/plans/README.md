# Plans

<!-- BEGIN shared TODO spec -->

## TODO spec

Start at `.agents/plans/TODO.md`, the repository-wide index. Each plan has a
README for its design and a TODO for current state and remaining work. Git
holds implementation and verification history.

### Layout

```text
.agents/plans/
  README.md              planning conventions
  TODO.md                index: Active / Icebox / Closed
  <plan>/README.md       scope, owners, design and decisions
  <plan>/TODO.md         current state, remaining work and relevant checks
```

Use one directory per plan. Keep its ID stable across priority changes,
closeout and reopening. Do not create per-run plans, checkpoint receipts,
dated continuation files or a separate append-only history ledger.

### Index — `TODO.md`

One line per plan. Keep priority here, not in a second queue or symlink.
Sort Active from P0 to P2; P0 requires human promotion and a named incident
coordinator.

```markdown
## Active

- [~] P2 <plan> — @owner — <summary> — [TODO](<plan>/TODO.md)

## Icebox

- [ ] <plan> — [TODO](<plan>/TODO.md)

## Closed

- [x] <plan> — <summary> — [record](<plan>/TODO.md)
```

`[ ]` open · `[~]` active · `[!]` blocked · `[x]` done.

### Plan — `README.md`

State the owner, scope and rationale. Keep durable design, decisions,
research and provenance here; split out substantial design sections only
when useful. Keep live status in the TODO.

### Plan — `TODO.md`

```markdown
# <plan>

Owner: @owner

## Current state

<what works and the decisions that matter now>

## Remaining work

- [ ] <next meaningful outcome or actual blocker>

## Validation

<brief applicable results and remaining uncertainty>
```

Record meaningful checks honestly. Static checks do not establish runtime
behavior, and unrun checks are not passes. Only checks applicable to the
assigned outcome affect its completion; separate local work from publication
and device follow-ups. Do not require hosted results for unrelated local work.

Reference an implementation commit when useful for understanding a decision;
do not build a per-commit ledger, pin every result or commit solely to record
a commit hash. Update current state in place and let Git retain prior versions.
Close a plan when its assigned scope is complete, keeping any separate
follow-up with its actual owner. Closeout does not move or archive files.

### Parallel work

One coordinator reconciles shared plan state; agents do not append concurrently.
Return changed paths, concise results and remaining work. Transient coordination,
raw logs, diagnostics and generated experiments belong in ignored `.cache/`.
Do not check them in or make their retention a prerequisite for continuation.
A script consuming an experiment does not make the output a maintained fixture.

Follow [working material and commit hygiene](../../AGENTS.md#working-material-and-commit-hygiene).

<!-- END shared TODO spec -->
