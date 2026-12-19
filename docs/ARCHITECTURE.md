# Architecture and validation

```mermaid
flowchart LR
  Operator[Inspector or QC manager] --> UI[React web application]
  UI --> KNN[Local k-NN image screening]
  UI --> Node[Node.js API]
  Camera[Cognex In-Sight job] -->|TCP CRLF| Node
  Node --> Store[(SQLite · image evidence and audit log)]
  Store --> Queue[Transactional outbox]
  Queue -.->|summary upserts| Atlas[(MongoDB Atlas)]
  Node --> Retrieval[Site and language filtered SOP retrieval]
  Retrieval -->|Top passages| Java[Spring Boot 4 · Java 21]
  Java -.-> LLM[Private Ollama chat model]
  Node -.->|Confirmed issues| GH[GitHub or Jira]
  Remote[Remote inspector] -.-> Access[Cloudflare Access and Tunnel]
  Access -.-> Node
  Actions[GitHub Actions] -.-> Registry[Private GHCR images]
  Registry -.-> Runner[Factory runner and Compose]
```

## Decision boundary

The licensed server verifies the customer entitlement, authenticates a user and enforces one of three roles. An inspector can submit checks and close actions. A viewer can read both factory slots. Administrators also see audit entries and may create external issues. This is one organisation per instance, with two logical sites, eight lines each, a single Node writer and an in-memory session store. Site selection filters data. It does not isolate users of the same organisation from one another.

Four gates cover fabric, in-line, end-line and final audit. Eight manual domains cover fabric, shade, measurements, construction, trims, labels, packaging and safety. The checklist follows practices described in [QIMA’s apparel checklist](https://www.qima.com/blog/quality-control/garment-quality-control-textile-apparel-inspections) and [measurement guidance](https://www.qima.com/blog/inspection/garment-quality-inspection-procedures). Buyer-specific tests and tolerances must come from the approved specification.

AQL sampling uses entered acceptance counts and a plan identifier. Production and packing must each reach 80% and packing cannot exceed production. The client draws unique cartons using cryptographic random values with rejection sampling. The server checks quantities, uniqueness, applicability and the computed verdict. A critical unit fails the audit. Major or minor counts above their corresponding acceptance counts also fail. Count each nonconforming unit once at its highest severity. The supplied defaults are examples. The software does not implement a complete ISO or ANSI table lookup and cannot verify the authenticity of an entered plan.

## Vision

The browser normalises an uploaded JPEG, PNG or WebP into JPEG and downsamples it for analysis. It compares multi-scale RGB, local variation and horizontal/vertical texture features. With an aligned good image it looks for the nearest local reference patch. Without one it estimates novelty from three nearby neighbours, excludes a small region around the test patch, and adjusts scores for similar repeated features, isolated dark areas and high contrast. Robust score thresholds and overlap suppression return up to six regions. Source files are never sent to a hosted image API. Saving uploads a compressed inspection image to the local server. The optional reference stays in the browser.

This is a lightweight nearest-neighbour model inspired by patch-level anomaly detection, including [Roth et al., CVPR 2022](https://openaccess.thecvf.com/content/CVPR2022/papers/Roth_Towards_Total_Recall_in_Industrial_Anomaly_Detection_CVPR_2022_paper.pdf). It uses engineered features. It does not implement the paper’s neural backbone, report calibrated probabilities or claim its accuracy. The two percentages shown in the static demo are illustrative. Real screening flags numbered regions for review. It may miss edge defects, subtle flaws, large uniform changes and defects smaller than the downsampled patches. Seams, buttons, lighting, folds and trim can trigger false positives. A human must confirm categories, counts and disposition.

[Cognex’s textile tutorial](https://docs.cognex.com/deep-learning_110/web/EN/deep-learning/Content/deep-learning-Topics/tutorials/tutorials-textiles.htm) describes the impact of positioning and weave variability. Use controlled lighting, fixture alignment, calibrated optics and per-style recipes during evaluation. Compare results to blind double inspection across colours, sizes, shifts and changeovers. Measure true positives, false rejects, escapes by severity, time per item, late events and recovery after connection loss. Set site-specific thresholds and obtain owner signoff before relying on automated results. Independently validate physical tests such as metal detection.

## Retrieval and generation

The Node API filters by site and language before scoring token overlap with inverse document frequency and higher keyword weight. Matching site-specific SOP sections take priority over the six built-in topics. The assistant returns up to three passages, with source identifiers and no cross-site fallback. If no documents match, the model is not called. This first implementation uses lexical retrieval. Atlas is a summary mirror. It does not perform vector retrieval.

The [Spring Boot](https://docs.spring.io/spring-boot/system-requirements.html) service checks a private bearer token, constrains request size, and submits only the question, language and retrieved excerpts to a configured [Ollama chat endpoint](https://docs.ollama.com/api/chat). It accepts a draft only if it contains a matching source ID. A matching ID does not establish factual accuracy. Empty, unavailable or invalid model responses fall back to retrieved text. Operators should inspect the sources. The assistant cannot update production records, approve lots or call issue trackers. Never include secrets in questions.

## Records and metrics

Pass rate is units in passing inspections divided by all recorded units in the chosen period. An AQL entry contributes its sample size. Multiple inspections of one garment can be counted more than once. It is not a unique-garment first-pass yield. AQL defect units are grouped under Other for the defect chart. Pending review counts unresolved review records. Closure leaves the original status unchanged. The dashboard uses the browser’s calendar day. Sparklines show the recent daily series. The monitor shows the latest saved photo independently of the date filter.

The API returns at most 5,000 recent records per site and the latest 100 admin audit events. Both reports and CSV exports use that working set. Retention, cursor-based history, site-specific time zones, multi-writer failover and throughput testing should be defined for production scale. A SHA-256 chain covers recorded creation, resolution and confirmed external issue events. A database administrator can rewrite a local chain. Archive independent checkpoints and protect the database before regulated use. Account event logging and immutable external retention are separate deployment work.

The supplied TSX and PDF informed the production gates, domains and sampling workflow. The requested proprietary branding and optional Cognex interface govern this implementation. No Cognex model, camera firmware, OCR engine, private factory dataset, cloud account or standards license is included. The project has no authority to present an endorsement from a vendor.

## Scan ERP integration

The [factory tools guide](SCANERP.md) describes the optional AQL reference, inline DHU, bundle validation and planning calculators. The shared adapter in `server/factory.mjs` runs in the browser and the Node process. Saved reference plans are checked against the calculator by the server. The buyer plan and zero critical acceptance rule still govern the inspection.
