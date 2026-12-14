# Profiles

A scenario says what happens: who enrolls, in what, from when. It doesn't say what HCA's sender ID is or which plan code UMP uses. Those values come from profiles, so each one is written once, with its source, and every scenario gets it ([RFC 00002](../../rfc/00002-x12-834-faker.md), decision 6). [reference/profiles.md](../reference/profiles.md) lists every value of every profile, with its element and source, generated from the code.

## The layers

Every builder stacks four layers. When two layers set the same value, the higher one wins:

```text
scenario override   values a scenario pins, such as employmentStatus: 'FT'
receiver            one carrier: ump, deltaCare, eyeMed, udp, willamette, davisVision, metLifeVision, kpWa, kpNw, premera, uhcMedicare
sender              one sender's companion guide: hcaPebb
base                TR3 structure and edigami's placeholders
```

- **Base** (`profiles/base.ts`) sets every value, so a resolved profile is never missing one. It holds nothing specific to a sender: placeholder IDs such as `EDIGAMI-SENDER`, and code values from the TR3.
- **Sender** (`profiles/hca-pebb.ts`) holds one sender's rules from its [companion guide](glossary.md#companion-guide). The guide is also the sender's Level 3 authority (see [correctness levels](correctness-levels.md)).
- **Receiver** (`profiles/ump.ts`, `delta-care.ts`, `eye-med.ts`, `udp.ts`, `willamette.ts`, `davis-vision.ts`, `met-life-vision.ts`, `kp-wa.ts`, `kp-nw.ts`, `premera.ts`, `uhc-medicare.ts`) holds one carrier's IDs, and declares the [lines of business](glossary.md#line-of-business) and plans it offers.
- **Override** is a plain value a scenario passes as `profiles.overrides`. It needs no citation: the scenario's comment says why. A key that is present pins its value even when the value is `undefined`: a cross-check pins `masterPolicyNumber: undefined` to keep `REF*38` out of a hand-written file.

Profiles are always passed explicitly. There is no default sender or receiver, so a scenario can't quietly pick up the wrong one.

## The values

A profile can set 16 values (`ProfileValues` in `profiles/profile.ts`). Each fills one X12 element:

| Value                                            | Element                                               |
| ------------------------------------------------ | ----------------------------------------------------- |
| `senderQualifier`, `senderId`                    | ISA05, ISA06                                          |
| `receiverQualifier`, `receiverId`                | ISA07, ISA08                                          |
| `usage`                                          | ISA15 (`T` test, `P` production)                      |
| `groupSenderCode`, `groupReceiverCode`           | GS02, GS03                                            |
| `sponsorName`, `sponsorIdQualifier`, `sponsorId` | 1000A N102, N103, N104                                |
| `payerName`, `payerIdQualifier`, `payerId`       | 1000B N102, N103, N104                                |
| `groupNumber`                                    | 2000 `REF*1L`                                         |
| `employmentStatus`                               | INS08                                                 |
| `masterPolicyNumber`                             | `REF*38` after BGN, one value or one per kind of file |

Member data such as names, SSNs and birth dates isn't a profile value. The scenario gives it, or the [seed](determinism.md) generates it.

## Every value has a source

A profile value is a value and its source:

```ts
employmentStatus: { value: 'AC', source: 'HCA-4.12 #75' },
```

`resolveProfile()` stacks the layers and returns, for each value, where it came from: the layer, the profile's name and the source. `Transaction834Builder.profile` exposes it, so a test or a reviewer can ask why a file says `AC` and get `hcaPebb`, `HCA-4.12 #75`.

Source markers:

- `HCA-4.12 #75`: row 75 of the HCA guide's SORT column. `HCA-4.12 PEBB codes` is the guide's PEBB Codes Description sheet.
- `(placeholder)`: the guide gives a real value, such as a carrier's tax ID, and the profile uses a fake one instead. Real trading-partner IDs never appear in the repo ([RFC 00002](../../rfc/00002-x12-834-faker.md), decision 14).
- `(inferred)`: the source implies the value but doesn't state it.

## Receivers belong to a sender

A receiver profile is typed to its sender: `ump` is a `ReceiverProfile<'hcaPebb'>`. Pairing it with another sender is a type error, and `resolveProfile()` refuses it at run time too.

A receiver also lists what it offers:

```ts
lines: { value: ['DEN'], source: 'HCA-4.12 PEBB codes' },
plans: [{ code: 'EDIGAMI-DELTACARE', line: 'DEN', name: 'DeltaCare', source: '…' }],
```

`addCoverage()` uses them two ways:

- **Defaults.** Leave out `insuranceLine` (HD03) and `plan` (HD04), and the builder uses the receiver's only line and its first plan for that line.
- **Refusal.** Ask DeltaCare for `HLT`, or for a plan it doesn't have, and the builder throws a `CoverageRefusedError`.

## Carrier-neutral scenarios and combinations

A scenario that leaves out the line and plan builds for any receiver of its sender, unless the receiver's plans are for Medicare members only and the scenario's members have no Medicare (Premera's [Medicare Supplement](glossary.md#medicare-supplement) plans, UnitedHealthcare's [Medicare Advantage](glossary.md#medicare-advantage) plans). `Scenario.build(seed, receiver)` builds it for another carrier, and the combination check (`combinations.ts`) builds every scenario for every carrier.

Most of those builds differ only in the carrier's identity: ISA08, GS03, the payer's name and ID, and each HD03 and HD04. A parser reads those the same way for every carrier, so a fixture per carrier would add bytes but no new case. Only a build that differs in anything else is committed, as its own scenario with `combinationOf` naming the one it repeats. A test fails while such a combination isn't committed.

Some differences are the carrier's constants: the same in every file the carrier gets. The `REF*38` master policy numbers of DeltaCare, the Uniform Dental Plan and UMP are three (HCA-4.12 #45). UnitedHealthcare's is a fourth, but it depends on the kind of file: one number for changes (BGN08 `2`), another for the full file (`4`). The profile gives both (`PolicyNumberByFile`), and either is the carrier's constant in a file of its kind. Repeating it for every scenario would add files but no case, so a build that differs only in the carrier's constants is `carrier-constant`, and exactly one such combination per carrier is committed (`add-subscriber-alone-delta-care` for DeltaCare, `add-subscriber-alone-udp` for UDP, `change-subscriber-retire-uhc-medicare` for UnitedHealthcare). A carrier that receives scenarios of its own, as UMP and UDP do, needs no such combination, and keeps at most one (UDP's predates `all-at-once-dental`): its own fixtures show its constants, and they come out of the reference build, so a carrier without constants still compares `same`. A value counts as a constant only while the file carries exactly the receiver profile's value. If a file carries another, the build differs and must be committed.

## Departures from the guide

A profile follows its guide except where the header comment says otherwise. Today `hcaPebb` departs in two places:

- ISA05 and ISA07 stay `ZZ` (mutually defined). The guide says `30` (federal tax ID), but the placeholder IDs aren't tax IDs.
- The sponsor's name stays a placeholder, because the guide gives two different names.

The receivers' plan codes are placeholders too, such as `EDIGAMI-UMP-CLASSIC` for UMP's `U`.

## Adding a value

A new value goes in `ProfileValues` and must be set in `base`, so every resolved profile has it. An optional element, such as `masterPolicyNumber`, is set to `undefined` in `base`, and the segment is left out. Set it in a sender or receiver profile only when the guide says so, with a citation. Then render it from the model, and update this page's table.
