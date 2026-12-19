# Glossary

Terms used in the faker's code and docs. The X12 terms come first, in roughly the order a file uses them, then the faker's own terms. Element names such as `INS03` mean "the third element of the INS segment".

## X12 terms

### X12

The ASC X12 family of standards for business documents exchanged as text files, also called EDI (electronic data interchange). Healthcare in the US uses X12 version 5010.

### 834

The X12 transaction for benefit enrollment and maintenance. An employer or agency (the [sponsor](#sponsor)) uses it to tell a carrier (the [payer](#payer)) who is enrolled in which plan, and what changed.

### TR3

The X12 implementation guide for one transaction, formally a Technical Report Type 3. The 834's is `005010X220A1`, the value of ST03 and GS08 in every file the faker writes. It defines the loops, segments and codes. edigami hasn't bought it, so rules taken from it are marked `(inferred)`.

### Companion guide

A sender's own rules on top of the TR3: which codes it uses, which situational segments it sends, what its IDs are. The faker's `hcaPebb` profile follows the HCA PEBB/SEBB 834 companion guide v4.12, cited as `HCA-4.12 #N` (row N of the guide's SORT column).

### Segment

One line of an X12 file, such as `DMG*D8*19800115*F~`. It starts with a segment ID (`DMG`) and ends with the segment terminator.

### Element

One value in a segment, between element separators. In `DMG*D8*19800115*F~`, DMG01 is `D8`, DMG02 is `19800115` and DMG03 is `F`. An element left empty at the end of a segment is dropped. An empty element in the middle stays as two separators in a row, as in `HD*021**DEN`.

### Composite

An element made of components, split by the component separator.

### Delimiters

The four characters that split a file: the element separator (`*` by default), the component separator (`:`, ISA16), the repetition separator (`^`, ISA11) and the segment terminator (`~`). The ISA segment declares them, so a file may use others. Some envelope fixtures do.

### Interchange

The outer envelope: everything from `ISA` to `IEA`. ISA is fixed-width (106 characters): it names the sender (ISA05–06), the receiver (ISA07–08), the date and time (ISA09–10), a control number (ISA13) and whether the file is test or production data (ISA15, always `T` here). IEA01 counts the functional groups, and IEA02 repeats ISA13.

### Functional group

Everything from `GS` to `GE`, inside an interchange. GS01 is `BE` for an 834. GS06 is the group's control number. GE01 counts the transaction sets, and GE02 repeats GS06.

### Transaction set

One 834, from `ST` to `SE`. ST02 is its control number. SE01 counts its segments, ST and SE included, and SE02 repeats ST02.

### Envelope

The ISA, GS, ST, SE, GE and IEA segments around the 834's own content. They are the same for every X12 transaction, so `x12-core` parses them and the envelope fixtures test them.

### Loop

A group of segments that repeats as a unit. The 834 loops the faker writes:

| Loop  | First segment | Holds                                                    |
| ----- | ------------- | -------------------------------------------------------- |
| 1000A | `N1*P5`       | the sponsor                                              |
| 1000B | `N1*IN`       | the payer                                                |
| 1000C | `N1*BO`       | a broker                                                 |
| 1100C | `ACT`         | the broker's account                                     |
| 2000  | `INS`         | one member: who they are in the household, what happened |
| 2100A | `NM1*IL`      | the member's name, address and birth date                |
| 2100B | `NM1*70`      | what the member was known as before a correction         |
| 2100C | `NM1*31`      | where the member's mail goes, if not to the residence    |
| 2100D | `NM1*36`      | the member's employer, and its phone                     |
| 2200  | `DSB`         | one disability and its dates                             |
| 2300  | `HD`          | one coverage and its dates                               |
| 2310  | `LX`          | the member's primary care provider under a coverage      |
| 2320  | `COB`         | other insurance the member has, under a coverage         |
| 2330  | `NM1`         | who provides that other insurance                        |

### BGN

The 834's header segment: BGN02 is the file's reference, BGN03 and BGN04 its date and time. BGN08 says what kind of file it is: `2` for a [changes-only file](#changes-only-file), `4` for an [audit file](#audit-file).

### Changes-only file

An 834 that sends only what changed since the last file (BGN08 `2`). HCA sends one daily.

### Audit file

An 834 that sends every enrolled member (BGN08 `4`), so the carrier can compare it with its own records. Every member and coverage in it has maintenance type `030`. HCA sends one monthly.

### Sponsor

The employer or agency that offers the coverage: loop 1000A, `N1*P5`. In `hcaPebb` files, the Washington State Health Care Authority (HCA).

### Payer

The carrier that receives the file and provides the coverage: loop 1000B, `N1*IN`. In the faker, the [receiver profile](#receiver-profile).

### Broker

The agency or agent the members enrolled through: loop 1000C, `N1*BO`, after the [payer](#payer). WAHBE sends one for the broker agency, with its federal tax ID (N103 `FI`), and one for the broker person, with their state license number (N103 `94`) (WAHBE-2025 pp.30–31). HCA doesn't send it. A group sending to Blue Cross of Idaho may follow the `N1*BO` with the broker's account: loop 1100C, `ACT`, with the account number in ACT01 and a second one in ACT06 (BCI-1.3 p.9).

### Member

One person in the file: loop 2000 and the loops under it. A member is a [subscriber](#subscriber) or a [dependent](#dependent).

### Subscriber

The employee who holds the coverage: INS01 `Y`, INS02 `18` (self).

### Dependent

A family member covered through a subscriber: INS01 `N`, with INS02 saying how they're related (`01` spouse, `19` child, `10` foster child, `53` domestic partner). Dependents follow their subscriber in the file. A subscriber and their dependents are a household.

### Contact

`PER` in loop 2100A, right after the member's name: PER01 `IP` (insured party), then up to three pairs of a type and a number: `TE` telephone, `AP` alternate phone, `EM` email. WAHBE sends it on the subscriber and leaves out the ones it doesn't have (WAHBE-2025 pp.33–34); HCA doesn't send it.

### Income

`ICM` in loop 2100A, after `DMG`: how much the member earns. ICM01 is the period (`4` monthly) and ICM02 the amount, in dollars. Indiana sends it, monthly, for HIP, Hoosier Healthwise and PATH members when the eligibility system has it (IHCP-6.8 p.18); HCA and WAHBE don't send it.

### Member amounts

`AMT` in loop 2100A, after `ICM`: an amount tied to the member's policy. AMT01 says which, AMT02 is the amount, in dollars. Indiana sends two, for HIP members only: `D2`, the member's monthly POWER account contribution, and `B9`, the member's outstanding debt (IHCP-6.8 pp.18–19). HCA and WAHBE don't send it.

### Health information

`HLH` in loop 2100A, after `AMT`: the member's health. HLH01 is the code: WAHBE sends `T` tobacco use or `N` no tobacco use, for subscribers and dependents (WAHBE-2025 p.34). WAHBE also sends `1` in HLH02 and HLH03, height and weight, but says it will stop, so the faker leaves them out. HCA and Indiana don't send it.

### Language

`LUI` in loop 2100A, after `HLH`: a language the member writes or speaks, one LUI each. LUI01 is `LE`, the ISO 639 code list, and LUI02 the three-letter code, such as `eng`. LUI04 is the use: `6` writing, `7` speaking. WAHBE sends one LUI for each use (WAHBE-2025 pp.34–35). Indiana sends it too, with its own codes (IHCP-6.8 p.19, §4.1); the faker doesn't model those yet. HCA doesn't send it.

### Maintenance type

What happened to a member (INS03) or a coverage (HD01): `021` addition, `001` change, `024` cancellation or termination, `025` reinstatement (WAHBE sends it to take back a termination or cancel it sent earlier), `030` audit. A cancel is a `024` whose end date equals its start date: the coverage never started.

### Maintenance reason

Why it happened (INS04), for example `28` initial enrollment, `XN` notification only, `03` involuntary termination (HCA sends a death this way, with the date of death in INS12), `14` voluntary withdrawal, `01` divorce, `09` COBRA and `21` disability.

### Benefit status

INS05: `A` for active.

### Employment status

INS08, for example `AC` (active) in `hcaPebb` files and `FT` (full-time) in the base profile.

### Disability

INS10 `Y` marks a disabled member, for example a child who stays covered past 26. Loop 2200 says what kind: `DSB01` is `1` short-term or `3` permanent, `DTP*360` the date it begins and `DTP*361` the date it ends. A permanent disability has no end date.

### COBRA

Coverage a former employee keeps paying for after leaving the job. HCA doesn't use INS07, the COBRA qualifying event: it sends INS04 `09` and puts eligibility type `C` in the first byte of `REF*1L`.

### Retiree

A former employee who keeps their coverage after retiring. HCA sends INS04 `04`, puts eligibility type `R` in the first byte of `REF*1L`, and gives the retirement date in `DTP*286`, on the subscriber only. INS08 stays `AC`, as on all HCA records.

### Medicare

The federal health plan for people 65 and older. INS06 says which parts the member has: `A`, `B`, or `C` for both. A member with INS06 also has `REF*F6`, the Medicare claim number, and `DTP*338`, the date Part A and/or Part B starts.

### Medicare Advantage

A private health plan that takes the place of Original Medicare; one with prescription drugs is a MAPD plan. UnitedHealthcare's MAPD Balance and Complete (HD04 `MB`, `MC`) are two (HCA-4.12 PEBB codes). Like a [Medicare Supplement](#medicare-supplement) plan, only a member with Medicare (INS06) can have one.

### Medicare Part D

Medicare's prescription drug coverage. HCA sends it in loop 2700, after the member's coverages: `LS*2700`, an LX loop with `N1*75` `MCARE PRTD IND` and `REF*ZZ` `Y` or `N`, another with `N1*75` `MCARE PRTD DT` and `DTP*007`, the date Part D takes effect, then `LE*2700` (HCA-4.12 #212–239). The guide sends it only to [Regence](#regence), and only a member with Medicare (INS06) has it.

### Medicare Supplement

A health plan that pays what Medicare leaves to the member. Premera's Plans F and G (HD04 `F`, `G`) are two (HCA-4.12 PEBB codes). Only a member with Medicare (INS06) can have one, so the builder refuses it for anyone else.

### Subscriber number

`REF*0F`: the subscriber's ID, repeated on each dependent. Usually the subscriber's SSN.

### Group number

`REF*1L`: the group or policy number. HCA sends 9 bytes: the eligibility type (for example `C` COBRA or `R` retiree), the agency and subagency (3 bytes each), a blank ESRD byte and the gender.

### Coverage

One plan for one member: loop 2300. HD03 is the line of business, HD04 the plan, HD05 the coverage level. `DTP*348` is the start date and `DTP*349` the end date. On a subscriber's dental coverage, HCA can add `REF*17`: whether the family is in an HSA/CDHP health plan, set by the scenario (`familyHsa`).

### Signature date

`DTP*300` in loop 2300: when the member signed the enrollment, or, on a termination (HD01 `024`), when the signature ends. HCA sends it only to Medicare Advantage, Kaiser WA, Kaiser NW and [Regence](#regence) (HCA-4.12 #202).

### Coverage amounts

`AMT` in loop 2300, after the DTPs and before `REF*17`: an amount tied to the coverage. AMT01 says which, AMT02 is the amount, in dollars. Indiana sends two, for HIP only, on a second loop 2300 that says the member may get HIP Plus (Potential Plus, HD01 `030`): `FK`, the member's income, and `P3`, the member's POWER account contribution (IHCP-6.8 pp.20, 37). HCA and WAHBE don't send it.

### Coverage provider

The member's primary care provider under one coverage: loop 2310, after the rest of loop 2300. `LX*1` opens it and `NM1*P3` names the provider: NM102 a person (`1`) or an organization (`2`), NM103 the name, NM108–109 the ID, and NM110 whether the member is already their patient. Indiana sends the member's primary medical provider (PMP), an organization by its NPI (NM108 `XX`) (IHCP-6.8 p.38); Blue Cross of Idaho sends the primary care physician (BCI-1.3 p.19). The faker writes only those two segments. HCA and WAHBE don't send it.

### Other insurance

Coordination of benefits: insurance the member has besides this coverage, one loop 2320 for each, at most five, after loop 2310. `COB` opens it: COB01 whether the other insurer pays first (`P`), second (`S`), third (`T`) or in an unknown order (`U`), COB02 the member's policy or group number there, and COB03 whether benefits are coordinated. `DTP*344` and `DTP*345` say when the other coverage began and ended, if known, and loop 2330's `NM1` names the other insurer, an organization (NM102 `2`). Apex Health Solutions asks for COB02, the dates and the insurer's name (APEX-1.1 p.12), but not for COB01 or COB03; it processes every contract holder as Apex being primary (APEX-1.1 p.18). Indiana sends up to five for HHW, HCC and PATH members, not for HIP (IHCP-6.8 p.39). The faker writes only those segments. HCA, WAHBE and Blue Cross of Idaho don't send it.

### Regence

The company that administers the Uniform Medical Plan. The HCA guide names Regence where UMP's file differs (REF\*38, DTP\*300, loop 2700), and its sample Regence file is addressed to UMP: `UNIFORM MEDICAL ALL PLANS`, with UMP's tax ID and the policy number the plan sheet lists for UMP's plans. So the faker has no Regence profile: Regence is `ump`.

### Line of business

HD03: `HLT` health, `DEN` dental, `VIS` vision. Each receiver profile declares the lines it offers.

### Coverage level

HD05, who the coverage is for: `EMP` the employee alone, `ESP` employee and spouse, `ECH` employee and children, `FAM` the family. Every member of a household carries the same level for a line of business.

WAHBE sends only `FAM` and `DEP`: `FAM` when everyone in the household is covered, the subscriber included, even a subscriber alone; `DEP` when only the dependents are (WAHBE-2025 p.22).

### Correction

A member sent with a mistake fixed. Loop 2100A starts with `NM1*74` (the corrected name), and loop 2100B (`NM1*70`) carries the name, SSN or birth date as they were before. It is always a change (INS03 `001`).

### pyx12

An open-source Python validator that checks X12 files against an XML map of each TR3. The faker never reads that map, so the faker and the check stay independent. See [correctness levels](correctness-levels.md).

## Faker terms

### Scenario

A named case, written by hand: one TypeScript file in `src/scenarios/` that says what happens in plain domain terms, such as "a subscriber enrolls with a spouse and two children". Each registered scenario becomes one committed fixture, named by its id.

### Builder

`Transaction834Builder`: the fluent API a scenario calls (`file()`, `addSubscriber()`, `addDependent()`, `addCoverage()`). It fills in what the profiles and the seed provide, then `build()` runs the [business rules](#business-rule) and returns the [model](#model).

### Model

`Enrollment834`: what a file says, as plain JSON-safe data. It holds no X12 text. Field comments name the element each value lands in.

### Profile

A layer of default values with a citation for each. There are three kinds: the base profile, a [sender profile](#sender-profile) and a [receiver profile](#receiver-profile). See [profiles](profiles.md).

### Sender profile

One sender's companion guide rules, such as `hcaPebb`. Today it is the only sender profile.

### Receiver profile

One carrier, typed to its sender: `ump`, `kpWa`, `kpNw`, `premera` and `uhcMedicare` (health); `deltaCare`, `udp` and `willamette` (dental); and `eyeMed`, `davisVision` and `metLifeVision` (vision). It also declares the carrier's lines of business and plans.

### Override

A value a scenario pins. It wins over every profile.

### Seed

An integer that picks every value a scenario leaves out. The same scenario and seed always give the same bytes. See [determinism](determinism.md).

### Field path

The name of one generated value, such as `member[0].dmg.birthDate`. Each field path has its own random stream under the seed.

### asOf

A scenario's date. The file's dates and times come from it and from date helpers such as `firstOfNextMonth`, never from the system clock.

### Business rule

A Level 3 check on the model, with a citation, run inside `build()`. A model that breaks one fails the build. [reference/rules.md](../reference/rules.md) lists them.

### Citation

Where a value or rule comes from, such as `HCA-4.12 #75`. `(inferred)` marks something the source implies but doesn't state, and `(placeholder)` marks a real value the faker replaces with a fake one.

### Fixture

A committed test file under `fixtures/`, plus its sidecar.

### Sidecar

The JSON file next to a fixture. A valid fixture has a `.truth.json` (the model, with the scenario id, seed and profiles). An invalid one has a `.error.json` (the error a parser should report).

### Mutation

A change made to the rendered segments to break a valid file on purpose, for invalid fixtures.

### Combination

One scenario built for another carrier of its sender. It is committed only if it differs in more than the carrier's IDs and plan codes.

### Cross-check

A fixture written by hand from the companion guide, without the faker. The faker must write the same bytes for the same case, which catches mistakes in the faker itself.

### Drift check

CI runs `pnpm fixtures` and fails if `fixtures/`, `docs/x12-834-faker/reference/` or the annotated sample in the [834 primer](../../x12/834-primer.md) changes. A code change that changes output must commit the new output with it.
