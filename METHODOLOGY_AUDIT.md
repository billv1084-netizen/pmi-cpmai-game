# CPMAI Game — Methodology Audit
**Date:** 2026-04-29
**App version audited:** v0.14
**Authoritative references (in your folder):**
- `929196391-PMI-CPMAI-Exam-Content-Outline2025-Released-in-September-2025.pdf` (PMI ECO Sep 2025) — domain weights, task lists
- `863497239-CPMAI-Methodology-overview.pdf` (PMI Methodology Overview) — phase definitions, Seven Patterns, Trustworthy AI
- `PMI-CPMAI+Questions+Book.pdf` (50Q Study Book aligned to ECO Sep 2025 / Workbook v8) — canonical answer framings, common exam traps
- `Mock+Questions+Ebook+Advanced.pdf` (50Q Mock Questions) — Domain/Task-numbered question patterns

---

## Severity scale

- **Critical** — taught content directly disagrees with PMI authoritative sources. *Could lose exam points.*
- **Material** — terminology variance with PMI's published terms; unlikely to lose points but the app's vocabulary is non-canonical.
- **Minor** — small wording or framing differences; cosmetic.
- **Looks good** — area I checked and found consistent with the PDFs.

---

## CRITICAL findings (1)

### C1. Campaign teaches FOUR Go/No-Go dimensions; PMI teaches THREE.

**Where:** `cpmai.html` Chapter 2 (Prologue / Chapter 1 sequence — search lines 2099–2217). The campaign tells you to memorize:

> "the four dimensions are Technical, Data, Business, Implementation. **Memorize them. The exam will test them by name.**" (line 2111)

> "Task 2: AI Go/No-Go Assessment across four feasibility dimensions: Technical, Data, Business, Implementation." (line 2217, in the chapter debrief key terms)

**What PMI actually says:**

- Methodology Overview (page 7): "CPMAI prescribes an 'AI Go/No-Go' process that looks at **business feasibility, data feasibility, and implementation feasibility**." — *three.*
- Methodology Overview (page 13/14): same three.
- Study Book: "CPMAI Go/No-Go Gate: **Three Feasibility Dimensions** — Business Feasibility, Data Feasibility, **Execution Feasibility**." (Note: Study Book uses *Execution* where the Methodology Overview uses *Implementation*. PMI is internally inconsistent on this term, but they agree it's three.)
- Study Book lists this exact mistake as a common exam trap: **"Treating Go/No-Go as a single feasibility check. CPMAI requires three distinct assessments: business, data, and execution feasibility."**

**Why it matters:** If the exam tests "name the Go/No-Go dimensions," answering with four (Technical separate from Implementation) is wrong. The campaign is specifically telling you to memorize the wrong number.

**Probable origin:** A prior Claude session conflated "technical feasibility" (informal category many people think exists) with PMI's "implementation feasibility." The correct PMI framing rolls technical-readiness into implementation/execution feasibility.

**Recommended fix:** Change the campaign to teach **three dimensions: Business Feasibility, Data Feasibility, Implementation Feasibility (sometimes called Execution Feasibility)**. Update line 2102, 2111, 2148, 2217. Add a note that PMI uses both "Implementation" and "Execution" interchangeably so you recognize either on the exam. I do *not* recommend auto-fixing this — the campaign decision scenario at line 2113 (`ch2-data-feas`) is structured around the four-dimension framing and likely needs prose adjustment too. This is a focused content rewrite session, not a script.

---

## MATERIAL findings (4)

### M1. Predictive Analytics — campaign uses short name, PMI uses longer names (and is itself inconsistent).

**Where:** Campaign line 1955, 2081 — campaign teaches the seven patterns as: "Recognition, Conversation & Human Interaction, **Predictive Analytics**, Patterns & Anomalies, Autonomous Systems, Goal-Driven Systems, and Hyperpersonalization."

**What PMI says:**
- Methodology Overview: "Predictive Analytics & Decision Support"
- Study Book: "Predictive Analytics and Decisions"

PMI is itself inconsistent on the full name, but always carries the decision-support/decisions phrase. The campaign drops it.

**Why it matters:** Low risk — multiple-choice options are usually distinguishable by clearly wrong patterns. But if the exam asks "which pattern fits a churn model," the answer choices may use the long form. Knowing both forms helps.

**Recommended fix:** Update the seven-pattern list to "Predictive Analytics & Decision Support (also called Predictive Analytics and Decisions)." Same edit in line 1955, 2081, and any pattern-naming consequence text.

### M2. Phase numbers use Arabic ("Phase 1") throughout; PMI uses Roman ("Phase I").

**Where:** 29 occurrences of "Phase 1," 17 of "Phase 4," etc. across cpmai.html.

**What PMI says:** "CPMAI Phase I: Business Understanding" through "Phase VI: Model Operationalization" (Methodology Overview; Study Book also uses Roman).

**Why it matters:** Arabic numerals will be understood, but exam answer options will use Roman numerals. Reading "Phase IV" as "Phase 4" is an extra cognitive hop you don't need under time pressure.

**Recommended fix:** Find-replace "Phase 1" → "Phase I", "Phase 2" → "Phase II", … "Phase 6" → "Phase VI" across the app. Tedious but mechanical, and improves recognition fluency. *Watch:* don't break references to numbered tasks like "Task 1" or numbered scenarios like "B01."

### M3. Trustworthy AI principles — the app's framing is incomplete relative to either of PMI's two published lists.

**Where:** TRAP_EXPLAINERS for `governance_skipped` (line 1876): "PIA, bias review, transparency artifact, audit trail."

**What PMI says:**
- Methodology Overview lists 5 Trustworthy AI principles: **Ethical, Responsible, Transparent, Governed, Explainable**.
- Study Book lists 5 different Responsible AI core concepts: **Fairness, Transparency, Explainability, Accountability, Privacy**.

(PMI is itself inconsistent here, with two overlapping but distinct frameworks. Either list is defensible on the exam if the answer maps to it.)

**Why it matters:** The app's `governance_skipped` trap is meaningful but isn't tied to either of these named frameworks. If the exam asks "name the principles of Trustworthy AI," you need to recognize one of PMI's two lists.

**Recommended fix:** Add a brief reference card in the campaign or report screen listing both lists and noting they overlap. Optionally rename the `governance_skipped` trap to `trustworthy_ai_skipped` for closer alignment, though this is cosmetic.

### M4. The four-tools framing for Task 1 omits one official enabler.

**Where:** Campaign line 1954: "Use the four tools of Task 1: stakeholder interviews, process analysis, user personas, and pattern mapping."

**What PMI says:** ECO Domain II Task 1 lists **five** enablers:
1. Conduct stakeholder interviews
2. Analyze existing processes
3. Define target user personas
4. Map business problems to AI patterns
5. **Validate problem statements with subject matter experts** *(the missing one)*

**Why it matters:** "SME validation" is a discrete enabler that the exam may test. If a question asks "which of these is NOT a Task 1 enabler," picking the wrong absent one costs a point.

**Recommended fix:** Add SME validation to the four-tools list. Make it five tools. Trivial wording change.

---

## Looks-good areas (verified consistent with PDFs)

- **Six phases of CPMAI** (Business Understanding → Data Understanding → Data Preparation → Model Development → Model Evaluation → Model Operationalization) — campaign and scenarios match. ✓
- **Five exam domains and weights** (15% / 26% / 26% / 16% / 17%) — `DOMAIN_EXAM_WEIGHT` matches; the app's internal 6-domain split (modeling 8% + evaluation 8% = 16% combined) is a study-tool granularity choice that adds up correctly. ✓
- **80% AI failure rate** — confirmed in Methodology Overview. ✓
- **Task 1 — Identify the problem to be solved (with persona and pattern enablers)** — campaign matches ECO Domain II Task 1. ✓
- **Task 8 — Define success criteria (with KPIs/metrics)** — campaign uses "Determine" instead of PMI's "Define" but the substance matches. ✓ (minor wording — flagging here to note)
- **General-principle scenarios** — accuracy on imbalanced data → use PR-AUC (E01), random splits leak temporal info (D03), normalization stats fit only on training (D10), transfer learning preferred at small data scale (M04, D09), interpretability constraint shapes model selection (M02), subgroup evaluation as gate (E04, BOSS1.s3, BOSS4.s2), train-serve skew (O07), MLOps and rollback (O01–O10), dual-use governance (G07, BOSS3.s3) — all consistent with how PMI frames these in the Methodology Overview and Study Book. ✓
- **Pattern mapping in Chapter 1** — Recognition + Patterns & Anomalies for an unknown-signal classification is defensible. ✓
- **Domain I scenarios (G01–G10)** — all map cleanly to the five official Domain I tasks (privacy/security, transparency, bias, regulatory compliance, accountability/audit trail). ✓
- **Trap-label taxonomy** (`wrong_phase`, `data_feasibility`, `metric_misuse`, `governance_skipped`, `conceptual`) — these are *study scaffolding*, not PMI-published trap names. The TRAP_EXPLAINERS make this clear by framing them as patterns the exam tests, not terms the exam uses. Acceptable as-is. ✓

---

## Things I did NOT verify in this pass

- **Every individual scenario's "why" text** for nuance. I verified the *correct answer* lines up with the methodology; I did not run a sentence-by-sentence cross-check of every "why" explanation. Highest risk for cosmetic methodology drift; lowest impact on exam outcomes.
- **Edge-case PMI questions** that my training data may not cover. The exam can test things like the precise wording of the Four V's of Big Data, specific regulation names (GDPR, CCPA), or the precise definitions of CRISP-DM-vs-CPMAI distinctions. The app's scenarios don't go that specific, so coverage gap rather than wrong content.
- **Study Manuals Domain I–V individually** — I read the Methodology Overview and Exam Outline cover-to-cover and sampled the question banks heavily, but did not exhaustively read each Domain Study Manual. The Methodology Overview and ECO are the most authoritative sources, so this is a low-yield gap.
- **Coverage of PMI vocabulary the app doesn't currently use.** The Four V's of Big Data (Volume, Variety, Velocity, Veracity), the specific Data Quality Dimensions list (Completeness, Accuracy, Consistency, Timeliness, Representativeness), specific Deployment Modes (Batch / Real-time / Streaming / Edge / On-demand) — these are *content gaps*, not errors. The app may want to add scenarios that exercise this vocabulary. Out of scope for this audit.

---

## Recommended priority

If you have limited time before the exam:

1. **Fix C1** (Go/No-Go three vs four dimensions). Highest-impact, single point. ~15 minutes of careful campaign rewrites.
2. **Fix M2** (Roman numerals). Mechanical find-replace. ~5 minutes if scripted, makes everything else read like PMI material.
3. **Fix M1** (Predictive Analytics naming). One line in the campaign reference card. ~2 minutes.
4. **Fix M4** (add SME validation as 5th Task 1 tool). One line. ~2 minutes.
5. **M3** (Trustworthy AI principles list) — only if you have appetite for adding a new reference card. Lower priority; the exam will give you context to disambiguate.

I do **not** recommend running another automated rewrite pass for these. C1 in particular needs careful prose work in the campaign, not a regex replacement. Tell me which fixes you want and I'll write a script (or do them by hand if small).
