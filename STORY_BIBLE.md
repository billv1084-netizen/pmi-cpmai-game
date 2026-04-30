# CPMAI Campaign Mode — Story Bible

## Premise
The year is 2147. Humanity's deep-space rescue fleet relies on AI systems for everything from navigation to medical triage. You are **Commander Vega Okafor**, newly appointed AI Program Lead aboard the ISV Resolute — a long-range rescue vessel with a 200-person crew, heading toward a faint signal in the Deepfield: possibly a lost ship, possibly something else. Every decision you make mirrors a CPMAI task, taught on the job by a seasoned crew who have lost projects before and do not want to lose this one.

## Protagonist
**Commander Vega Okafor** — 34, mid-career project leader. Holds a PMP and has led software programs, but AI is new to her. She is sharp, skeptical of hype, and deeply aware that her people's lives ride on whether she makes good calls. The reader speaks through Vega.

## Cast

| Character | Role | Teaching Lens |
|---|---|---|
| **Captain Elena Ibarra** | Ship's commander | Stakeholder pressure, business outcomes, scope discipline |
| **Dr. Yusuf "Ren" Tanaka** | Chief Data Scientist, primary mentor | CPMAI methodology, phases, iteration, data discipline |
| **Dr. Amira Khoury** | AI Ethics & Safety Officer | Responsible AI, bias, privacy, audit trail |
| **Chief Engineer Marcus Wei** | Head of Operations | Deployment, monitoring, incident response, infrastructure |
| **Lt. Priya Shah** | Data Engineering Lead | Data understanding, preparation, quality, pipelines |
| **KATO** | Ship's general-purpose AI assistant | The system you manage — never the decision-maker |
| **Director Holt (Earthside, via comms)** | Corporate sponsor | Business case, ROI, go/no-go pressure |

## Central Arc
The Resolute is responding to the "Deepfield Signal" — a broadcast of uncertain origin from beyond the Oort cloud. The ship must deploy new AI systems under pressure: signal classification, medical triage, navigation hazards, autonomous repair drones. Each system is a real CPMAI project in miniature. By the finale, Vega must make a decision about the Signal itself that synthesizes every domain she has learned.

The arc is not about beating an enemy. It is about building trust — in process, in data, in people — so that when the real decision arrives, the team can make it responsibly.

## Tone
Grounded sci-fi. Closer to The Expanse than Star Wars. People make mistakes. Machines are tools. Ethics are not decoration.

## Structure

**Chapters: 12.** Each chapter targets one CPMAI phase or cross-cutting concern, roughly mapped to the 2025 Exam Content Outline domain weights. Each chapter contains:

1. **Cold open** — a scene establishing the immediate crisis (1-2 short paragraphs).
2. **Mentor briefing** — a senior crew member teaches the relevant CPMAI concept in plain language (2-4 paragraphs of *real teaching content* drawn from the PDFs). This is the study text.
3. **Rising action** — characters present the problem in concrete form.
4. **Decision point #1** — 3-4 options, each with a CPMAI rationale. Wrong choices are tagged with a trap type and explained.
5. **Consequence** — the story changes based on the choice; a flag is set for later callbacks.
6. **Escalation** — new wrinkle introduced that builds on the first decision.
7. **Decision point #2** — often higher-stakes, tests the same concept under pressure.
8. **Resolution** — short closing beat, XP awarded, chapter summary of key terms, preview of next chapter.

## Soft-Branching Rules
- Choices set persistent flags on the `campaign` object in localStorage.
- Flags modify later dialog and available options, but do NOT split the story into incompatible paths (that would 10x the writing).
- Example: if Vega skipped the PIA in Ch. 1, Dr. Khoury calls her out in Ch. 4 and a remediation decision point opens.

## Chapter Outline (12 chapters)

| # | Title | Primary Domain | Key CPMAI Concepts |
|---|---|---|---|
| 0 | **Prologue: Arrival** | — | Framing, meet-the-cast, set stakes |
| 1 | **First Contact Protocol** | Business (II) | Identify problem, stakeholder interviews, Seven Patterns, map problem→pattern |
| 2 | **The Feasibility Review** | Business (II) | Four dimensions of feasibility, AI Go/No-Go, PoC vs pilot |
| 3 | **What Does the Data Know?** | Data (III) | Define data needs, SMEs, sources, fit-for-purpose |
| 4 | **Bias in the Beacon** | Resp. AI (I) | PIA, bias sources, data vs algorithm vs model bias |
| 5 | **Preparing the Signal** | Data (III) | Data preparation, cleaning, labeling, leakage, splits |
| 6 | **The Model Selection Meeting** | Model Dev (IV) | Pattern→algorithm fit, baseline first, interpretability trade-offs |
| 7 | **Transparency Under Pressure** | Resp. AI (I) | Transparency vs explainability, audit trail, documentation |
| 8 | **Evaluation Day** | Model Eval (IV) | Metric selection, confusion matrix, precision/recall trade-offs, cost of errors |
| 9 | **The Drift** | Operationalize (V) | Monitoring, data drift, concept drift, thresholds, retraining triggers |
| 10 | **Deploy or Delay** | Operationalize (V) | Deployment modes, rollback, pilot→production, change management |
| 11 | **Incident in the Dark** | Resp. AI (I) + Ops (V) | Accountability, chain of custody, incident response, go/no-go under fire |
| 12 | **The Deepfield Decision** | All | Synthesis — final multi-step decision drawing on every domain |

## Scoring (Campaign-specific)
- Best decision (CPMAI-correct): +15 XP
- Acceptable decision (tradeoff, not optimal): +7 XP
- Trap decision (wrong-phase, skipped governance, metric misuse, data feasibility, conceptual): +0 XP + trap tag + teaching callback
- Chapter completion: +25 XP
- Perfect chapter (all best decisions): +50 XP bonus

## Persistence
- `campaign.progress` — current chapter and scene
- `campaign.flags` — set of flags from choices
- `campaign.chapterStats` — per-chapter scores and decisions
- `campaign.traps` — cumulative trap tags (feeds Drill Mode weakness tracker)

## Writing Style Notes
- Mentor briefings are the *study content*. They must be accurate, specific, and use PMI-CPMAI language (e.g., "Go/No-Go Assessment," "PIA," "the Seven Patterns," "chain of custody").
- Decision options are written in-world ("Call for a 48-hour PIA before we touch the logs" not "Choose option A: conduct Privacy Impact Assessment").
- Consequence text names the CPMAI concept explicitly so the player can connect narrative to exam.
- Each chapter ends with a **Chapter Debrief** block that names every key term introduced, the correct framing, and common exam traps.
