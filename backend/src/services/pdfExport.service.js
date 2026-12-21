import PDFDocument from 'pdfkit';
import { buildStructuredFields, mergeFieldOverrides } from './briefFields.js';

const COLORS = {
  ink: '#142131',
  body: '#334155',
  muted: '#64748B',
  teal: '#087F78',
  tealTint: '#F0F8F7',
  paperTint: '#F8F7F4',
  rule: '#CBD5E1',
  lightRule: '#E2E8F0',
  amberText: '#92400E',
  amberBg: '#FFFBEB',
  redText: '#991B1B',
  redBg: '#FEF2F2',
  greenText: '#166534',
  greenBg: '#F0FDF4',
  white: '#FFFFFF',
};

export function sanitizePdfFilename(title) {
  const slug = String(title || 'project-brief')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${slug || 'project-brief'}-report.pdf`;
}

function formatDate(value) {
  try {
    return new Date(value).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return 'Not available';
  }
}

function formatInr(amount) {
  const num = Number(amount || 0);
  return `INR ${num.toLocaleString('en-IN')}`;
}

/**
 * Generates a print-friendly A4 Project Scoping Report from real database
 * records (Project, ProjectBrief, CostEstimate, TimeEstimate).
 */
export function generateBriefPdfBuffer({ project = {}, brief = {}, estimates = {} }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 52, bottom: 56, left: 50, right: 50 },
      bufferPages: true,
      info: {
        Title: `${brief.title || 'Project'} — BriefReady Report`,
        Author: 'BriefReady',
        Subject: 'Project Scoping & Requirements Report',
        Creator: 'BriefReady Report Engine',
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const leftX = doc.page.margins.left;
    const contentWidth = pageWidth - doc.page.margins.left - doc.page.margins.right;
    const bottomLimit = doc.page.height - doc.page.margins.bottom;

    const ensureSpace = (neededHeight) => {
      if (doc.y + neededHeight > bottomLimit) {
        doc.addPage();
        doc.y = doc.page.margins.top;
      }
    };

    const drawSectionHeading = (numLabel, title, rightMeta = '') => {
      ensureSpace(42);
      doc.moveDown(0.6);
      const y = doc.y;

      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor(COLORS.teal)
        .text(numLabel, leftX, y, { continued: true })
        .fillColor(COLORS.ink)
        .fontSize(12.5)
        .text(`  ${title}`, { continued: false });

      if (rightMeta) {
        doc
          .font('Helvetica')
          .fontSize(8.5)
          .fillColor(COLORS.muted)
          .text(rightMeta, leftX, y + 3, {
            width: contentWidth,
            align: 'right',
          });
      }

      const ruleY = y + 18;
      doc
        .moveTo(leftX, ruleY)
        .lineTo(leftX + contentWidth, ruleY)
        .lineWidth(0.75)
        .strokeColor(COLORS.rule)
        .stroke();

      doc.y = ruleY + 10;
    };

    const drawSubheading = (title, badgeText, badgeColor, badgeBg) => {
      ensureSpace(26);
      const y = doc.y;
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(COLORS.ink)
        .text(title, leftX, y);

      if (badgeText) {
        doc.font('Helvetica-Bold').fontSize(7.5);
        const bw = doc.widthOfString(badgeText) + 12;
        const bx = leftX + contentWidth - bw;
        doc.roundedRect(bx, y - 1, bw, 14, 3).fill(badgeBg);
        doc.fillColor(badgeColor).text(badgeText, bx, y + 2.5, {
          width: bw,
          align: 'center',
        });
      }
      doc.y = y + 18;
    };

    // === PRINT-FRIENDLY EDITORIAL LETTERHEAD (White paper + restrained teal rule) ===
    const topY = doc.page.margins.top;

    // Small geometric BriefReady mark
    doc.roundedRect(leftX, topY, 22, 22, 4).fill(COLORS.ink);
    doc.rect(leftX + 5, topY + 6, 12, 2).fill(COLORS.white);
    doc.rect(leftX + 5, topY + 10, 9, 2).fill('#2DD4BF');
    doc.rect(leftX + 5, topY + 14, 6, 2).fill(COLORS.white);

    doc
      .font('Helvetica-Bold')
      .fontSize(13)
      .fillColor(COLORS.ink)
      .text('Brief', leftX + 29, topY + 3, { continued: true })
      .fillColor(COLORS.teal)
      .text('Ready');

    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text('PROJECT SCOPING & REQUIREMENT REPORT', leftX, topY + 5, {
        width: contentWidth,
        align: 'right',
      });

    doc
      .moveTo(leftX, topY + 30)
      .lineTo(leftX + contentWidth, topY + 30)
      .lineWidth(1.5)
      .strokeColor(COLORS.teal)
      .stroke();

    doc.y = topY + 42;

    // Report Title
    doc
      .font('Helvetica-Bold')
      .fontSize(20)
      .fillColor(COLORS.ink)
      .text(brief.title || project.title || 'Untitled Project Brief', leftX, doc.y, {
        width: contentWidth,
      });

    doc.moveDown(0.5);

    // Clean 4-column metadata table
    const metaY = doc.y;
    const metaH = 40;
    doc
      .rect(leftX, metaY, contentWidth, metaH)
      .fillAndStroke(COLORS.paperTint, COLORS.lightRule);

    const colW = contentWidth / 4;
    const reportDate = formatDate(brief.generatedFromSnapshotAt || brief.updatedAt || new Date());
    const metaCols = [
      { label: 'CLIENT', value: project.clientName || 'Not specified' },
      { label: 'PROJECT STATUS', value: project.status || 'DRAFT' },
      { label: 'REPORT DATE', value: reportDate },
      { label: 'VERSION', value: `v${brief.version || 1}` },
    ];

    metaCols.forEach((col, i) => {
      const cx = leftX + i * colW;
      if (i > 0) {
        doc
          .moveTo(cx, metaY + 6)
          .lineTo(cx, metaY + metaH - 6)
          .lineWidth(0.5)
          .strokeColor(COLORS.lightRule)
          .stroke();
      }
      doc
        .font('Helvetica-Bold')
        .fontSize(6.8)
        .fillColor(COLORS.muted)
        .text(col.label, cx + 10, metaY + 8, { width: colW - 18 });
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor(COLORS.ink)
        .text(col.value, cx + 10, metaY + 20, { width: colW - 18, ellipsis: true });
    });

    doc.y = metaY + metaH + 14;

    const confirmed = Array.isArray(brief.confirmedRequirements) ? brief.confirmedRequirements : [];
    const deliverables = Array.isArray(brief.deliverables) ? brief.deliverables : [];
    const unresolved = Array.isArray(brief.unresolvedRequirements) ? brief.unresolvedRequirements : [];
    const unclear = unresolved.filter((r) => r.category === 'UNCLEAR');
    const missing = unresolved.filter((r) => r.category === 'MISSING');
    const questions = Array.isArray(brief.clientQuestions) ? brief.clientQuestions : [];
    const answeredCount = questions.filter((q) => q.response?.responseText).length;

    // === 01. EXECUTIVE SUMMARY ===
    drawSectionHeading('01', 'Executive Summary');

    const overviewText =
      (project.description && project.description.trim()) ||
      (brief.description && brief.description.trim()) ||
      'No project overview was provided. Scope below is compiled directly from captured client requirements.';

    doc
      .font('Helvetica')
      .fontSize(9.8)
      .fillColor(COLORS.body)
      .text(overviewText, leftX, doc.y, { width: contentWidth, lineGap: 3 });

    doc.moveDown(0.7);

    // Compact summary metrics table
    ensureSpace(44);
    const sumY = doc.y;
    const sumW = contentWidth / 5;
    const sumCells = [
      { label: 'Confirmed', value: String(confirmed.length), color: COLORS.greenText },
      { label: 'Unclear', value: String(unclear.length), color: COLORS.amberText },
      { label: 'Missing', value: String(missing.length), color: COLORS.redText },
      { label: 'Deliverables', value: String(deliverables.length), color: COLORS.teal },
      { label: 'Q&A Answered', value: `${answeredCount}/${questions.length}`, color: COLORS.ink },
    ];
    doc.rect(leftX, sumY, contentWidth, 38).fillAndStroke(COLORS.white, COLORS.lightRule);
    sumCells.forEach((cell, i) => {
      const sx = leftX + i * sumW;
      if (i > 0) {
        doc
          .moveTo(sx, sumY + 6)
          .lineTo(sx, sumY + 32)
          .lineWidth(0.5)
          .strokeColor(COLORS.lightRule)
          .stroke();
      }
      doc
        .font('Helvetica-Bold')
        .fontSize(12)
        .fillColor(cell.color)
        .text(cell.value, sx + 10, sumY + 7, { width: sumW - 16 });
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor(COLORS.muted)
        .text(cell.label, sx + 10, sumY + 23, { width: sumW - 16 });
    });
    doc.y = sumY + 48;

    // === 02. PROJECT SCOPE & CONFIRMED REQUIREMENTS ===
    drawSectionHeading(
      '02',
      'Project Scope & Confirmed Requirements',
      `${confirmed.length} confirmed · ${deliverables.length} deliverables`
    );

    if (deliverables.length > 0) {
      drawSubheading('Planned Deliverables', `${deliverables.length} items`, COLORS.teal, COLORS.tealTint);
      deliverables.forEach((deliv, idx) => {
        const title = typeof deliv === 'string' ? deliv : deliv.title;
        ensureSpace(20);
        const dy = doc.y;
        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor(COLORS.teal)
          .text(`${idx + 1}.`, leftX + 4, dy, { width: 18 });
        doc
          .font('Helvetica')
          .fontSize(9.5)
          .fillColor(COLORS.ink)
          .text(title, leftX + 22, dy, { width: contentWidth - 24, lineGap: 2 });
        doc.moveDown(0.25);
      });
      doc.moveDown(0.4);
    }

    drawSubheading(
      'Confirmed Requirements',
      `${confirmed.length} items`,
      COLORS.greenText,
      COLORS.greenBg
    );

    if (confirmed.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9)
        .fillColor(COLORS.muted)
        .text('No requirements have been marked Confirmed yet.', leftX, doc.y);
      doc.moveDown(0.6);
    } else {
      confirmed.forEach((req, idx) => {
        doc.font('Helvetica').fontSize(9.5);
        const textH = doc.heightOfString(req.text || '', {
          width: contentWidth - 36,
          lineGap: 2,
        });
        const quoteText = req.originalQuote ? `Client quote: "${req.originalQuote}"` : null;
        doc.font('Helvetica-Oblique').fontSize(8.2);
        const quoteH = quoteText
          ? doc.heightOfString(quoteText, { width: contentWidth - 36, lineGap: 1.5 }) + 4
          : 0;
        const rowH = textH + quoteH + 14;

        ensureSpace(rowH + 4);
        const ry = doc.y;

        doc
          .moveTo(leftX, ry + rowH)
          .lineTo(leftX + contentWidth, ry + rowH)
          .lineWidth(0.5)
          .strokeColor(COLORS.lightRule)
          .stroke();

        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor(COLORS.teal)
          .text(`${idx + 1}.`, leftX + 4, ry + 6, { width: 20 });

        doc
          .font('Helvetica')
          .fontSize(9.5)
          .fillColor(COLORS.ink)
          .text(req.text || '', leftX + 26, ry + 6, {
            width: contentWidth - 32,
            lineGap: 2,
          });

        if (quoteText) {
          doc
            .font('Helvetica-Oblique')
            .fontSize(8.2)
            .fillColor(COLORS.muted)
            .text(quoteText, leftX + 26, ry + 9 + textH, {
              width: contentWidth - 32,
              lineGap: 1.5,
            });
        }

        doc.y = ry + rowH + 2;
      });
      doc.moveDown(0.5);
    }

    // === 03. UNCLEAR & MISSING REQUIREMENTS (SEPARATED) ===
    drawSectionHeading(
      '03',
      'Unclear & Missing Requirements',
      `${unclear.length} unclear · ${missing.length} missing`
    );

    drawSubheading(
      '3A. Unclear Requirements (Needs Clarification)',
      `${unclear.length} items`,
      COLORS.amberText,
      COLORS.amberBg
    );

    if (unclear.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9)
        .fillColor(COLORS.muted)
        .text('No unclear requirements remaining.', leftX, doc.y);
      doc.moveDown(0.6);
    } else {
      unclear.forEach((req, idx) => {
        doc.font('Helvetica').fontSize(9.3);
        const textH = doc.heightOfString(req.text || '', {
          width: contentWidth - 30,
          lineGap: 2,
        });
        const quoteText = req.originalQuote ? `Client quote: "${req.originalQuote}"` : null;
        doc.font('Helvetica-Oblique').fontSize(8);
        const quoteH = quoteText
          ? doc.heightOfString(quoteText, { width: contentWidth - 30, lineGap: 1.5 }) + 4
          : 0;
        const rowH = textH + quoteH + 12;

        ensureSpace(rowH + 4);
        const ry = doc.y;
        doc.rect(leftX, ry, 2.5, rowH - 2).fill('#D97706');

        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor(COLORS.amberText)
          .text(`${idx + 1}.`, leftX + 8, ry + 4, { width: 18 });

        doc
          .font('Helvetica')
          .fontSize(9.3)
          .fillColor(COLORS.ink)
          .text(req.text || '', leftX + 26, ry + 4, {
            width: contentWidth - 30,
            lineGap: 2,
          });

        if (quoteText) {
          doc
            .font('Helvetica-Oblique')
            .fontSize(8)
            .fillColor(COLORS.muted)
            .text(quoteText, leftX + 26, ry + 7 + textH, {
              width: contentWidth - 30,
              lineGap: 1.5,
            });
        }
        doc.y = ry + rowH + 4;
      });
      doc.moveDown(0.4);
    }

    drawSubheading(
      '3B. Missing Information (Not Provided)',
      `${missing.length} items`,
      COLORS.redText,
      COLORS.redBg
    );

    if (missing.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9)
        .fillColor(COLORS.muted)
        .text('No missing project details identified.', leftX, doc.y);
      doc.moveDown(0.6);
    } else {
      missing.forEach((req, idx) => {
        doc.font('Helvetica').fontSize(9.3);
        const textH = doc.heightOfString(req.text || '', {
          width: contentWidth - 30,
          lineGap: 2,
        });
        const rowH = textH + 10;

        ensureSpace(rowH + 4);
        const ry = doc.y;
        doc.rect(leftX, ry, 2.5, rowH - 2).fill('#DC2626');

        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor(COLORS.redText)
          .text(`${idx + 1}.`, leftX + 8, ry + 4, { width: 18 });

        doc
          .font('Helvetica')
          .fontSize(9.3)
          .fillColor(COLORS.ink)
          .text(req.text || '', leftX + 26, ry + 4, {
            width: contentWidth - 30,
            lineGap: 2,
          });

        doc.y = ry + rowH + 4;
      });
      doc.moveDown(0.4);
    }

    // === 04. CLIENT RESPONSES & DECISIONS ===
    drawSectionHeading(
      '04',
      'Client Responses & Decisions',
      `${answeredCount}/${questions.length} answered`
    );

    if (questions.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9)
        .fillColor(COLORS.muted)
        .text('No client follow-up questions have been recorded.', leftX, doc.y);
      doc.moveDown(0.6);
    } else {
      questions.forEach((q, idx) => {
        const qTitle = `Q${idx + 1}. ${q.questionText}`;
        doc.font('Helvetica-Bold').fontSize(9.3);
        const qH = doc.heightOfString(qTitle, { width: contentWidth - 16, lineGap: 2 });

        const hasResponse = Boolean(q.response?.responseText);
        const respText = hasResponse
          ? `Decision / Response: ${q.response.responseText}`
          : 'Pending client response.';
        doc.font(hasResponse ? 'Helvetica' : 'Helvetica-Oblique').fontSize(9);
        const rH = doc.heightOfString(respText, { width: contentWidth - 20, lineGap: 2 });

        const cardH = qH + rH + 22;
        ensureSpace(cardH + 6);
        const cy = doc.y;

        doc
          .rect(leftX, cy, contentWidth, cardH)
          .fillAndStroke(COLORS.paperTint, COLORS.lightRule);

        doc
          .font('Helvetica-Bold')
          .fontSize(9.3)
          .fillColor(COLORS.ink)
          .text(qTitle, leftX + 10, cy + 8, { width: contentWidth - 20, lineGap: 2 });

        doc
          .font(hasResponse ? 'Helvetica' : 'Helvetica-Oblique')
          .fontSize(9)
          .fillColor(hasResponse ? COLORS.body : COLORS.muted)
          .text(respText, leftX + 10, cy + 12 + qH, {
            width: contentWidth - 20,
            lineGap: 2,
          });

        doc.y = cy + cardH + 6;
      });
      doc.moveDown(0.4);
    }

    // === 05. COST & TIME ESTIMATES WITH ASSUMPTIONS ===
    drawSectionHeading('05', 'Cost & Time Estimates');

    const costEst = estimates?.cost || null;
    const timeEst = estimates?.time || null;

    if (!costEst) {
      drawSubheading('Cost Estimate', 'Not generated', COLORS.muted, COLORS.paperTint);
      doc
        .font('Helvetica-Oblique')
        .fontSize(9)
        .fillColor(COLORS.muted)
        .text('No cost estimate has been generated for this project yet.', leftX, doc.y);
      doc.moveDown(0.7);
    } else {
      drawSubheading(
        `Cost Estimate: ${formatInr(costEst.minCost)} – ${formatInr(costEst.maxCost)}`,
        'Indicative',
        COLORS.teal,
        COLORS.tealTint
      );

      const breakdown = Array.isArray(costEst.breakdown) ? costEst.breakdown : [];
      if (breakdown.length > 0) {
        ensureSpace(24);
        const thY = doc.y;
        doc.rect(leftX, thY, contentWidth, 20).fillAndStroke(COLORS.paperTint, COLORS.lightRule);
        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor(COLORS.muted)
          .text('WORK AREA / FEATURE', leftX + 8, thY + 6, { width: contentWidth - 150 })
          .text('ESTIMATED RANGE', leftX + contentWidth - 138, thY + 6, {
            width: 130,
            align: 'right',
          });
        doc.y = thY + 20;

        breakdown.forEach((item) => {
          doc.font('Helvetica').fontSize(8.8);
          const fh = doc.heightOfString(item.feature || '', { width: contentWidth - 150 });
          const rowH = Math.max(20, fh + 10);
          ensureSpace(rowH);
          const ry = doc.y;
          doc
            .moveTo(leftX, ry + rowH)
            .lineTo(leftX + contentWidth, ry + rowH)
            .lineWidth(0.5)
            .strokeColor(COLORS.lightRule)
            .stroke();

          doc
            .font('Helvetica')
            .fontSize(8.8)
            .fillColor(COLORS.ink)
            .text(item.feature || '', leftX + 8, ry + 5, { width: contentWidth - 150 });
          doc
            .font('Helvetica-Bold')
            .fontSize(8.8)
            .fillColor(COLORS.ink)
            .text(`${formatInr(item.minCost)} – ${formatInr(item.maxCost)}`, leftX + contentWidth - 138, ry + 5, {
              width: 130,
              align: 'right',
            });
          doc.y = ry + rowH;
        });
        doc.moveDown(0.4);
      }

      const costAssumptions = Array.isArray(costEst.assumptions) ? costEst.assumptions : [];
      if (costAssumptions.length > 0) {
        ensureSpace(26);
        doc
          .font('Helvetica-Bold')
          .fontSize(8.2)
          .fillColor(COLORS.muted)
          .text('COST ASSUMPTIONS', leftX, doc.y);
        doc.moveDown(0.2);
        costAssumptions.forEach((a) => {
          ensureSpace(16);
          doc
            .font('Helvetica')
            .fontSize(8.5)
            .fillColor(COLORS.body)
            .text(`• ${a}`, leftX + 6, doc.y, { width: contentWidth - 8, lineGap: 1.5 });
        });
        doc.moveDown(0.6);
      }
    }

    if (!timeEst) {
      drawSubheading('Timeline Estimate', 'Not generated', COLORS.muted, COLORS.paperTint);
      doc
        .font('Helvetica-Oblique')
        .fontSize(9)
        .fillColor(COLORS.muted)
        .text('No delivery timeline estimate has been generated for this project yet.', leftX, doc.y);
      doc.moveDown(0.7);
    } else {
      drawSubheading(
        `Timeline Estimate: ${timeEst.minDays}–${timeEst.maxDays} calendar days`,
        'Indicative',
        COLORS.teal,
        COLORS.tealTint
      );

      const phases = Array.isArray(timeEst.phases) ? timeEst.phases : [];
      if (phases.length > 0) {
        ensureSpace(24);
        const thY = doc.y;
        doc.rect(leftX, thY, contentWidth, 20).fillAndStroke(COLORS.paperTint, COLORS.lightRule);
        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor(COLORS.muted)
          .text('DELIVERY PHASE', leftX + 8, thY + 6, { width: contentWidth - 110 })
          .text('DURATION', leftX + contentWidth - 98, thY + 6, {
            width: 90,
            align: 'right',
          });
        doc.y = thY + 20;

        phases.forEach((p, idx) => {
          const tasksText = Array.isArray(p.tasks) ? p.tasks.join(' · ') : '';
          doc.font('Helvetica-Bold').fontSize(8.8);
          const ph = doc.heightOfString(`${idx + 1}. ${p.phase}`, { width: contentWidth - 110 });
          doc.font('Helvetica').fontSize(8);
          const th = tasksText
            ? doc.heightOfString(tasksText, { width: contentWidth - 110 }) + 2
            : 0;
          const rowH = Math.max(22, ph + th + 10);
          ensureSpace(rowH);
          const ry = doc.y;
          doc
            .moveTo(leftX, ry + rowH)
            .lineTo(leftX + contentWidth, ry + rowH)
            .lineWidth(0.5)
            .strokeColor(COLORS.lightRule)
            .stroke();

          doc
            .font('Helvetica-Bold')
            .fontSize(8.8)
            .fillColor(COLORS.ink)
            .text(`${idx + 1}. ${p.phase}`, leftX + 8, ry + 5, { width: contentWidth - 110 });
          if (tasksText) {
            doc
              .font('Helvetica')
              .fontSize(8)
              .fillColor(COLORS.muted)
              .text(tasksText, leftX + 8, ry + 7 + ph, { width: contentWidth - 110 });
          }
          doc
            .font('Helvetica-Bold')
            .fontSize(8.8)
            .fillColor(COLORS.teal)
            .text(`${p.minDays}–${p.maxDays} days`, leftX + contentWidth - 98, ry + 5, {
              width: 90,
              align: 'right',
            });
          doc.y = ry + rowH;
        });
        doc.moveDown(0.4);
      }

      const timeAssumptions = Array.isArray(timeEst.assumptions) ? timeEst.assumptions : [];
      if (timeAssumptions.length > 0) {
        ensureSpace(26);
        doc
          .font('Helvetica-Bold')
          .fontSize(8.2)
          .fillColor(COLORS.muted)
          .text('TIMELINE ASSUMPTIONS', leftX, doc.y);
        doc.moveDown(0.2);
        timeAssumptions.forEach((a) => {
          ensureSpace(16);
          doc
            .font('Helvetica')
            .fontSize(8.5)
            .fillColor(COLORS.body)
            .text(`• ${a}`, leftX + 6, doc.y, { width: contentWidth - 8, lineGap: 1.5 });
        });
        doc.moveDown(0.6);
      }
    }

    // === 06. NEXT STEPS ===
    drawSectionHeading('06', 'Next Steps');

    const nextSteps = [];
    if (unclear.length > 0) {
      nextSteps.push(
        `Clarify ${unclear.length} unclear requirement${unclear.length === 1 ? '' : 's'} with the client before locking final scope.`
      );
    }
    if (missing.length > 0) {
      nextSteps.push(
        `Collect ${missing.length} missing project detail${missing.length === 1 ? '' : 's'} (e.g., timeline, budget, roles, or integrations).`
      );
    }
    const unanswered = questions.length - answeredCount;
    if (unanswered > 0) {
      nextSteps.push(
        `Send and follow up on ${unanswered} unanswered client question${unanswered === 1 ? '' : 's'}.`
      );
    }
    if (!costEst || !timeEst) {
      nextSteps.push('Generate and review final cost and delivery timeline estimates.');
    }
    if (nextSteps.length === 0) {
      nextSteps.push(
        'All identified requirements and questions are resolved. Share this report for final client sign-off and project kickoff.'
      );
    }

    nextSteps.forEach((step, idx) => {
      ensureSpace(20);
      doc
        .font('Helvetica-Bold')
        .fontSize(9.2)
        .fillColor(COLORS.teal)
        .text(`${idx + 1}.`, leftX + 4, doc.y, { continued: true })
        .font('Helvetica')
        .fillColor(COLORS.ink)
        .text(` ${step}`, { width: contentWidth - 10, lineGap: 2 });
      doc.moveDown(0.25);
    });

    // === FOOTER ON EVERY PAGE ===
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const savedBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;

      const footerY = doc.page.height - 34;
      doc
        .moveTo(leftX, footerY - 8)
        .lineTo(leftX + contentWidth, footerY - 8)
        .lineWidth(0.5)
        .strokeColor(COLORS.lightRule)
        .stroke();

      doc
        .font('Helvetica')
        .fontSize(7.8)
        .fillColor(COLORS.muted)
        .text(`BriefReady · ${brief.title || project.title || 'Project Report'}`, leftX, footerY, {
          width: contentWidth - 80,
          ellipsis: true,
          lineBreak: false,
        });

      doc
        .font('Helvetica')
        .fontSize(7.8)
        .fillColor(COLORS.muted)
        .text(`Page ${i + 1} of ${range.count}`, leftX, footerY, {
          width: contentWidth,
          align: 'right',
          lineBreak: false,
        });

      doc.page.margins.bottom = savedBottom;
    }

    doc.end();
  });
}
