# RFCs

An RFC (request for comments) records a decision that affects more than one change: what we'll build, how, and why. Each is a numbered Markdown file in this folder, `NNNNN-short-title.md`, numbered in the order they were written.

## Status

Every RFC begins with a status line right under its title:

```markdown
> **Status: DRAFT.** One sentence on where it stands.
```

An RFC is always in exactly one of these states:

| Status       | Meaning                                                                                                  | Binding? |
| ------------ | -------------------------------------------------------------------------------------------------------- | -------- |
| `DRAFT`      | Still being written or discussed. Work may go ahead on it, but anything in it can change.                | No       |
| `ACCEPTED`   | The design is settled. Some of the work it describes may still be ahead, tracked as follow-ups.          | Yes      |
| `DONE`       | Everything it promises is delivered. It stays as the record of why things are the way they are.          | Yes      |
| `SUPERSEDED` | A later RFC replaced it. The status line links to that RFC.                                              | No       |
| `REJECTED`   | Considered and turned down. The status line says why, briefly, so the idea isn't proposed again unaware. | No       |

## Moving between states

- **`DRAFT` → `ACCEPTED`:** it has no open questions left, every decision in it matches the code that has been built on it, and any work still ahead is listed in a **Follow-ups** section (or in a linked plan in `docs/plans/`), each with a trigger or an owner.
- **`ACCEPTED` → `DONE`:** every follow-up is delivered, or moved to another RFC or plan that owns it.
- **Any state → `SUPERSEDED`:** a later RFC replaces it. Update the old RFC's status line to link to the new one.
- **`DRAFT` → `REJECTED`:** decided against.

Add the date to the status line whenever it changes, for example `> **Status: ACCEPTED** (2026-12-15).`

An accepted RFC can still change. Small corrections (a fixed link, a clearer sentence, a follow-up ticked off) go straight in. A change to a decision needs the same discussion that accepted it, and the RFC records what changed and when.
