# Factory tools

Open **ফ্যাক্টরি টুলস** in the Quality control menu. Use the globe to switch between Bengali, English and Hindi. Each tool starts with editable example values. Changing tools keeps the current inputs until you leave the page. **Reset** restores the active example. Print or copy the result to keep a calculation.

## Audit a lot

1. Choose **AQL sampling**. Enter the lot quantity, inspection level and permitted major and minor AQL values. Major AQL cannot exceed minor AQL.
2. Check the recommended sample and acceptance numbers against the buyer’s current plan. For example, a lot of 2,400 at GII with AQL 2.5 and 4 returns K and 125 units. The major accept/reject pair is 7/8 and the minor pair is 10/11. Ritanya always uses 0/1 for critical units.
3. Choose **Start audit** to copy those settings into the audit form. Enter the buyer plan ID, confirm actual production, packing, carton counts and sample, then draw cartons. Record each nonconforming unit once at its most severe level.
4. If the buyer requires different limits, edit them before saving. A change to lot size, sample size or acceptance counts removes the Scan ERP reference. Changing the lot or sample also resets the carton draw. The server recalculates any retained reference before accepting the record. The shortcut in the audit form uses GII and 2.5/4.

**Limits.** The published package simplifies some table arrows to fixed acceptance counts. Treat its results as planning aids. Confirm sampling level, table, severity and any switching rules with the buyer. A buyer plan ID is mandatory and the app cannot authenticate that plan. No calculator alone releases a lot.

## Track bundles

In **Bundle & QR**, assign an unused serial for the style, lot, colour, size and component. Use up to 20 letters or digits for each style and lot and up to eight for colour and size. The QR holds a plain identifier such as `S27-8082-BLUE-M-001-SLV-L`. **Print / PDF** prints just the label. **Use in checklist** fills a new inspection draft.

An inspector can also paste a label ID, use a keyboard-mode scanner or select **Read QR from photo** in the checklist or vision form. Use a clear PNG, JPEG or WebP image up to 16 MB. Decoding takes place in the browser. The label photo stays on the device. The server checks the identifier format and saves it with the inspection. Search by the whole ID or a component in Inspections or Defect management. Multiple inspections can share the same ID. Labels are assigned by the operator and there is no central serial reservation.

## Review quality and plan production

- **DHU** uses total defects divided by total in-line garments inspected, multiplied by 100. Two defects on one unit count twice. Reports aggregate quantities across the selected period for the active factory. Rechecks count again. The calculator can load today’s available in-line rows. Disable demo records for actual figures. A blank rate means no inspected units. CSV exports include a bundle ID and per-record in-line DHU. Use the report for the weighted period rate.
- **SMV** takes seconds per piece, a rating and an allowance in percent. Use its minutes per piece in line efficiency or CMT costing. **Line efficiency** uses the shift’s operator count, hours, output and minutes per piece. The output target is rounded down to whole pieces.
- **Fabric consumption** estimates knit mass from flat measurements in centimetres and GSM, or woven length from marker metres and piece count. Totals include wastage.
- **CMT costing** uses minutes per piece, cost per minute, target efficiency, trims and packaging in one currency. Fabric is separate. **Piece rate** illustrates Scan ERP’s intermediate, single-needle scenario. A 5% bonus applies at 100% efficiency and 10% at 110%. Quality below 90 reduces the estimate by one percent of the base per missing point. Use these estimates for planning only. The tool does not issue payments or update payroll.

## Code and notices

Ritanya imports the JavaScript edition of the [Scan ERP open-source toolkit](https://scanerp.pro/tools/) through `server/factory.mjs`. These packages run locally without Scan ERP credentials or hosted ERP sync. The original MIT notices for Santosh Rijal / Scan ERP are in [THIRD-PARTY.txt](../THIRD-PARTY.txt). Ritanya's application license is separate.

| npm package | Pinned version |
| --- | --- |
| garment-aql-calculator | 1.0.1 |
| garment-dhu-calculator | 1.0.1 |
| garment-smv-calculator | 1.0.2 |
| garment-line-efficiency | 1.0.1 |
| garment-fabric-consumption | 1.0.1 |
| garment-cmt-cost | 1.0.1 |
| garment-piece-rate | 1.0.2 |
| garment-bundle-id | 1.0.2 |

QR rendering uses qrcode.react 4.2.0. Photo decoding uses jsQR 1.4.0, loaded on demand. After a dependency update, run `node ops/notices.mjs`, `npm test` and `npm run build` before packaging. Test reference cases are in [tests/factory.test.mjs](../tests/factory.test.mjs) in the source edition.
