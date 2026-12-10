# Correctness levels

A fixture is only useful if it is right. "Right" means three different things, and each has its own authority and its own check ([RFC 00002](../../rfc/00002-x12-834-faker.md), decision 3).

| Level               | The question                                                 | Authority                                                   | Checked by                                                           |
| ------------------- | ------------------------------------------------------------ | ----------------------------------------------------------- | -------------------------------------------------------------------- |
| 1. Syntax           | Can the file be split into segments and elements?            | The X12 standard                                            | the serializer, the faker's tests and pyx12                          |
| 2. Structure        | Are the right segments in the right order, with valid codes? | the [TR3](glossary.md#tr3), through pyx12's map             | pyx12, on every valid fixture                                        |
| 3. Business meaning | Does the file make sense for this sender?                    | the sender's [companion guide](glossary.md#companion-guide) | the faker's business rules, the many-seed tests and the cross-checks |

## Level 1: syntax

The [delimiters](glossary.md#delimiters) are distinct, ISA has its fixed widths, and every count and control number matches: SE01 counts the segments, GE01 the sets, IEA01 the groups, and each trailer repeats its header's control number.

- The serializer (`serialize.ts`) refuses delimiters that aren't four distinct characters, a value that contains a delimiter or a line break, and an ISA of the wrong widths. X12 has no escaping, so it never writes a file it can't write correctly.
- The envelope renderer (`envelope.ts`) writes every count and control number, so no scenario sets them. The many-seed test checks SE, GE and IEA for every seed.
- pyx12 checks them again from outside.

## Level 2: structure

[Loops](glossary.md#loop) in order, required segments present, situational segments only where they apply, and code values from the TR3's lists.

The authority is the TR3, but edigami hasn't bought it. pyx12's map of the 834 (`834.5010.X220.A1.xml`) stands in for it: every file in a `valid/` folder must pass pyx12, and every file in an `invalid/` folder must fail for the reason its `.error.json` records. CI runs `pnpm fixtures:check` on every pull request.

The faker never reads pyx12's map. Scenarios and templates are written by hand, so if the faker and pyx12 disagree, one of them has a bug, and neither can hide the other's. pyx12 isn't the official X12 validator either: when it disagrees with the faker, look again before deciding which one is wrong.

## Level 3: business meaning

No outside tool knows that a terminated coverage needs an end date, or that HCA's audit files use only maintenance type `030`. These rules come from each sender's companion guide, so the authority is chosen per [sender profile](profiles.md):

| Sender profile | Authority                                                 |
| -------------- | --------------------------------------------------------- |
| `hcaPebb`      | HCA PEBB/SEBB 834 companion guide v4.12 (draft, May 2026) |

The RFC names more for later senders. Four checks share Level 3 (RFC 00002, decision 10):

- **Business rules.** Each rule is code with a [citation](glossary.md#citation), run inside `build()`. A model that breaks one fails the build with the rule's id and source. [reference/rules.md](../reference/rules.md) lists every rule, generated from the code.
- **Many seeds.** Every scenario is built with 500 seeds, not just its own, through the rules and the other invariants. pyx12 checks all 500 on every pull request, and 500 new seeds nightly. A rule that holds for the committed fixture but not for a seed the author didn't try fails here.
- **Cross-checks.** A few fixtures are written by hand from the guide, without the faker. With every value pinned, the faker must write the same bytes. These catch a faker that is consistently wrong, which the first two checks can't.
- **Review.** Because every rule and profile value carries a citation, a reviewer can check each one against the guide, and against a newer guide when one comes out.

There is no separate checker that reads the rendered X12 for Level 3: that would be a second 834 reader. The parser, tested against the [truth sidecars](glossary.md#sidecar), covers that ground.

## When the guide contradicts itself

The HCA v4.12 guide is a draft and disagrees with itself in places, for example on the sponsor's name. The faker follows the specification table, and the citation records the conflict. Where the faker departs from the guide on purpose, such as keeping placeholder IDs instead of real tax IDs, the profile's header comment says so.
