# Ask subject-matter experts

Questions about 834 business meaning that the guides we have don't settle and that code can't decide. Each is for someone who works with real 834 files: an HCA enrollment analyst, a carrier's EDI team, or an eligibility consultant.

## How to use this list

- Add a question when a scenario, rule or profile value has to guess what a guide means. Say what we do today, so the guess is visible.
- Number questions in order and never reuse a number. Other documents link to them as `ASK-SUBJECT-MATTER-EXPERTS.md#q1-…`.
- Once a question is answered, write the answer and the date under it (`Answered 2027-01-05: …`), cite who answered, and change the code and fixtures the answer affects in their own pull request. Leave answered questions in the list.
- Engineering choices that are ours to make (API shape, citation formats and so on) don't belong here. They go in an RFC or a plan.

Sources are cited as the code cites them: `HCA-4.12 #N` is row N of the draft HCA PEBB/SEBB guide v4.12 in [external-sources](external-sources/), and "the TR3" is X12 005010X220A1, which we don't have ([RFC 00002](rfc/00002-x12-834-faker.md), decision 3).

## Maintenance reason codes (INS04)

### Q1. Does INS04 `03` mean death or an involuntary termination?

HCA-4.12 #71 reads `03` as an involuntary termination. In the TR3, `03` is "Deceased", and the involuntary reasons are codes such as `07` (termination of benefits) and `08` (termination of employment). The `07` in HCA's list (01, 02, 03, 04, 07, 09, 20, 21, 22, XN) may not mean what it means in the TR3 either.

- **Today:** `03` is used for both a death (`terminate-spouse-death`, the death in `all-at-once`) and an involuntary termination (`cross-check-terminate-vision-involuntary`). `terminate-subscriber` and `cancel-subscriber` use `14` (voluntary withdrawal), which means the same in both sources.
- **Ask:** what HCA sends for a death, an involuntary termination and the end of employment, and whether carriers read `03` the HCA way or the TR3 way.
- **Blocks:** the planned scenarios for termination because employment ended and for the subscriber dying ([gaps](#gaps-this-list-blocks)).
- Source: [thin-slice plan](plans/x12-834-faker-thin-slice.md), step 20.

### Q2. What INS04 does HCA send on an initial enrollment?

INS04 `28` (initial enrollment) isn't in HCA-4.12's INS04 list.

- **Today:** every add uses `28`, the TR3 code.
- **Ask:** whether HCA sends `28` anyway, another code, or none.
- Source: thin-slice plan, step 17.

### Q3. What INS04 goes with a demographic change?

HCA-4.12 #71 has no code for one. The TR3's code is `25` (change in identifying data elements).

- **Today:** `XN` (notification only), on name, mailing address and identity changes.
- **Ask:** what HCA actually sends, and whether a carrier treats `XN` and `25` differently.
- Source: thin-slice plan, step 19.

## Dates

### Q4. How does a carrier learn when a change takes effect without DTP\*303?

HCA-4.12 has no DTP\*303 (maintenance effective date) row.

- **Today:**
  - A name change doesn't say when the name changed.
  - When a newborn moves coverage from `EMP` to `ECH`, the subscriber's DTP\*348 keeps the coverage's original start, so only the child's DTP\*348 says when `ECH` starts.
  - When a spouse leaves, only the spouse's DTP\*349 says when `EMP` starts.
- **Ask:** whether HCA sends DTP\*303 anyway. If it doesn't, should the subscriber's DTP\*348 move to the new coverage level's start date?
- Source: thin-slice plan, steps 19 and 21.

### Q5. Should member-level DTP\*357 (eligibility end) be sent on a termination?

HCA-4.12 #110 lists it as situational.

- **Today:** the faker doesn't model it, so a file says when coverage ends only in loop 2300 (DTP\*349).
- **Ask:** when HCA sends it, and whether carriers rely on it.
- Source: thin-slice plan, step 20.

### Q6. Can an audit file carry DTP\*349?

HCA-4.12 #197 allows DTP\*349 only "on subscriber of dep only acct".

- **Today:** no rule forbids DTP\*349 in an audit file. The rule waits for a dependent-only account to define it by.
- **Ask:** what a dependent-only account is in HCA's terms, and whether ended coverage ever appears in a full file. The answer also decides the planned audit scenario that includes terminated members.
- Source: thin-slice plan, step 24.

## Coverage levels and lifecycle

### Q7. What coverage level does a leaving dependent's ended coverage carry?

- **Today:** the rule `household-shares-coverage-level` gives the spouse's ended coverage the household's new level (`EMP`), not the `ESP` it had while it ran. This fits HCA-4.12 #194 (FAM-COMPOSITION).
- **Ask:** whether carriers expect the old level on the ended coverage.
- Source: thin-slice plan, step 21.

### Q8. How does a carrier tell a cancellation from a one-day termination?

HCA-4.12 has no cancellation code.

- **Today:** a cancellation is a `024` whose end date equals its start date ([RFC 00002](rfc/00002-x12-834-faker.md), decision 8). A carrier could read it as one day of coverage.
- **Ask:** how HCA sends a cancellation, and how carriers read it.
- Source: thin-slice plan, step 22.

### Q9. How is a reinstatement sent when the guide has no `025`?

HCA-4.12's INS03 list has only `001`, `021`, `024` and `030`, so no `hcaPebb` fixture reinstates anyone ([RFC 00002](rfc/00002-x12-834-faker.md), follow-ups). WAHBE's guide does define `025` (WAHBE-2025 pp.21–22, 43), and the `wahbe-reinstate-subscriber` fixture sends it with INS04 `EC` and HD01 `025`.

- **Ask:** how HCA sends a termination that's reversed: a new `021` with the original start date, a `001`, or something else. And does the WA Medicaid guide use `025` the way WAHBE's does?

### Q10. Does ending a household's coverage send a `024` for every member?

- **Today:** no fixture ends coverage for a subscriber who has dependents.
- **Ask:** whether HCA sends a `024` INS loop for each dependent, or a subscriber's `024` alone is enough. Is each member's DTP\*349 the same date?

### Q11. How is a child aging out at 26 sent?

- **Ask:**
  - Which INS04 reason a child aging out gets, and which a child losing student status gets.
  - Whether coverage ends on the birthday or at the end of that month.
  - Whether HCA sends the termination or expects the carrier to end coverage on its own.

### Q12. How is a COBRA qualifying event sent?

The TR3 has INS05 `C` (COBRA) and INS04 `09` (COBRA).

- **Today:** `change-subscriber-cobra` is a `001` with INS04 `09` and INS05 `A`.
- **Ask:** whether the move to COBRA is a `001` on the same coverage, or a `024` of the employee coverage plus a `021` of the COBRA coverage. Which INS05 does HCA send?

### Q13. Is INS08 `AC` sent on dependents too?

HCA-4.12 #75 says INS08 is `AC` "on all records".

- **Today:** INS08 goes on subscribers only.
- **Ask:** whether HCA sends `AC` on dependent INS loops as well.
- Source: thin-slice plan, step 17.

## Sender and receiver facts

### Q14. Does "Apple Health" mean the ProviderOne Medicaid feed?

- **Ask:** confirm that it means the ProviderOne Medicaid feed, not a PEBB or SEBB plan.
- **Blocks:** Milestone 4, the `hcaMedicaid` profile ([RFC 00002](rfc/00002-x12-834-faker.md), follow-ups).

### Q15. What REF02 does HCA hard-code in UHC audit files?

HCA-4.12 #45 gives UHC audit files a different REF02.

- **Ask:** what the value is and what it identifies. It matters only once there's a UHC receiver.
- Source: thin-slice plan, step 24.

### Q16. Are the TR3 guesses what real senders send?

The base profile guesses six values from the TR3: ISA05 and ISA07 `ZZ`, 1000A and 1000B N103 `FI`, REF\*38 left out, and INS08 `FT`. The list is generated in [reference/rules.md](x12-834-faker/reference/rules.md#guessed-from-the-tr3).

- **Ask:** whether these are typical. In particular, do senders default INS08 to `FT`?

## Gaps this list blocks

The scenarios planned to close the lifecycle gaps depend on these answers:

| Planned scenario                                              | Waits on |
| ------------------------------------------------------------- | -------- |
| End coverage for a whole household                            | Q10      |
| A child aging out at 26, or losing student status             | Q11      |
| Termination because employment ended                          | Q1       |
| The subscriber dying, with dependents continuing as survivors | Q1, Q10  |
| The COBRA qualifying event                                    | Q1, Q12  |
| Reinstatement                                                 | Q9       |
| An audit file that includes terminated members                | Q6       |
