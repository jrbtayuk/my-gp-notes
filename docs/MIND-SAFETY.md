# Mind: urgent-help verification, hazard log, evidence register (working draft, 20 Dec 2026)
Status: drafted by Claude. Not reviewed by any clinician, privacy professional or regulator.

## Urgent-help sources (checked 20 Dec 2026 via web search of the pages below)
| Region | Entry | Source | Verified |
|---|---|---|---|
| UK | NHS 111, mental health option (call or 111 online) | nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health | Yes |
| UK/Ireland | Samaritans 116 123 | samaritans.org/how-we-can-help/contact-samaritan | Yes |
| UK | Shout, text SHOUT to 85258 | nhs.uk/mental-health/.../help-for-suicidal-thoughts | Yes |
| US | 988 call, text, chat | samhsa.gov/mental-health/988 | Yes |
| Canada | 988 call or text | 988.ca | Yes |
| Australia | Lifeline 13 11 14 | lifeline.org.au (search snippet only) | Partly |
| 999 / 112 / 911 / 000 emergency numbers | standard numbers | not individually sourced | NO: verify |
Not done: other countries, per-nation UK variations (Scotland, Wales, NI), offline copy, annual re-check. "Elsewhere" lists findahelpline.com unchecked.
Rule: do not link Mind from the live app until a clinician and safeguarding lead have reviewed this table and the dialog wording.

## Hazard log (initial; severity/likelihood not yet scored)
| ID | Hazard | Mitigation in code now | Verification | Open |
|---|---|---|---|---|
| H1 | Urgent help not reachable | Button in header on every screen, works without input | Opens at 360px (smoke) | Clinical review, offline |
| H2 | Wrong or outdated number | Source table above | Manual check 20 Dec | Annual re-check, other countries |
| H3 | Report discloses sensitive info unintentionally | Sensitive sections off by default for non-clinician recipients; preview lists included/left out; no sending | Preview tested | Employer default needs review |
| H4 | Report read as diagnosis | Fixed disclaimer, only user wording | Not tested | Wording review |
| H5 | False reassurance from check-in | No scoring or interpretation | By design | None |
| H6 | Physical symptoms attributed to feelings | Body step warns to seek medical help | Not tested | Clinical wording review |
| H7 | Data left on shared device | Memory-only default, delete-all | Not tested | Shared-device mode |
| H8 | AI misuse | No AI built | n/a | Spec needed before any AI |
| H9 | Translation or accessibility barriers | English only; larger text only | Not tested | Audit |

## Evidence register
Empty by design: no clinical claim is made beyond generic grounding/breathing wording and a CBT-informed prompt list. Before adding any feature, record: feature, population, source and DOI, date, strength, limits, harms, licence, review status. The NHS and NICE pages above are the only sources consulted so far, and only for helplines.

## Assessment licensing register
No instrument is implemented. PHQ-9, GAD-7, WHO-5, AQ-10, ASRS, ISI, CORE-10: licence and digital-use permission not yet checked.
