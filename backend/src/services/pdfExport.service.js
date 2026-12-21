import PDFDocument from 'pdfkit';
import { buildStructuredFields, mergeFieldOverrides } from './briefFields.js';

const COLORS = {
  navy: '#142131',
  teal: '#087F78',
  tealSoft: '#E6F2F1',
  ivory: '#F5F2EB',
  border: '#DFD9CC',
  muted: '#55606E',
  lightText: '#7B8490',
  amberBg: '#FEF7E6',
  amberText: '#9A5B00',
  roseBg: '#FCEEEF',
  roseText: '#A12636',
  white: '#FFFFFF',
};

export function sanitizePdfFilename(title) {
  const slug = String(title || 'project-brief')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${slug || 'project-brief'}-brief.pdf`;
}

function formatDate(value) {
  try {
    return new Date(value).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return 'N/A';
  }
}

/**
 * Generates a real, multi-page, shareable PDF document from the latest saved
 * ProjectBrief snapshot using PDFKit and streams it to the provided writable stream.
 */
export function generateBriefPdfBuffer({ project, brief }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 52, bottom: 58, left: 48, right: 48 },
      bufferPages: true,
      info: {
        Title: `${brief.title} — BriefReady Project Brief`,
        Author: 'BriefReady',
        Subject: 'Structured Project Brief',
        Creator: 'BriefReady PDF Export',
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - doc.page.margins.left - doc.page.margins.right;
    const leftX = doc.page.margins.left;
    const bottomLimit = doc.page.height - doc.page.margins.bottom;

    const ensureSpace = (neededHeight) => {
      if (doc.y + neededHeight > bottomLimit) {
        doc.addPage();
        doc.y = doc.page.margins.top;
      }
    };

    const drawSectionHeader = (indexLabel, title, count) => {
      ensureSpace(46);
      doc.moveDown(0.5);
      const y = doc.y;

      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor(COLORS.teal)
        .text(indexLabel.toUpperCase(), leftX, y, { continued: false });

      const titleY = y + 12;
      doc
        .font('Helvetica-Bold')
        .fontSize(14)
        .fillColor(COLORS.navy)
        .text(title, leftX, titleY, { continued: false });

      if (typeof count === 'number') {
        const badgeText = `${count} ${count === 1 ? 'item' : 'items'}`;
        doc.font('Helvetica').fontSize(9).fillColor(COLORS.muted);
        const badgeWidth = doc.widthOfString(badgeText) + 14;
        const badgeX = leftX + contentWidth - badgeWidth;
        doc
          .roundedRect(badgeX, titleY + 1, badgeWidth, 16, 8)
          .fillAndStroke(COLORS.ivory, COLORS.border);
        doc
          .fillColor(COLORS.navy)
          .text(badgeText, badgeX, titleY + 4.5, { width: badgeWidth, align: 'center' });
      }

      const ruleY = titleY + 22;
      doc
        .moveTo(leftX, ruleY)
        .lineTo(leftX + contentWidth, ruleY)
        .lineWidth(1)
        .strokeColor(COLORS.border)
        .stroke();

      doc.y = ruleY + 12;
    };

    // === COVER HEADER BANNER (Page 1) ===
    doc.rect(0, 0, pageWidth, 88).fill(COLORS.navy);
    doc.rect(0, 88, pageWidth, 4).fill(COLORS.teal);

    // BriefReady logo mark
    doc.roundedRect(leftX, 26, 30, 30, 6).fill(COLORS.teal);
    doc.roundedRect(leftX + 7, 32, 16, 18, 2).fill(COLORS.white);
    doc.rect(leftX + 10, 38, 10, 2).fill(COLORS.navy);
    doc.rect(leftX + 10, 42, 7, 2).fill(COLORS.teal);

    doc
      .font('Helvetica-Bold')
      .fontSize(18)
      .fillColor(COLORS.white)
      .text('Brief', leftX + 38, 30, { continued: true })
      .fillColor('#7FD3CD')
      .text('Ready');

    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#CBD5E1')
      .text('STRUCTURED PROJECT BRIEF', leftX + 38, 50);

    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor('#CBD5E1')
      .text(`VERSION ${brief.version}`, leftX, 34, {
        width: contentWidth,
        align: 'right',
      });
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#94A3B8')
      .text(formatDate(brief.generatedFromSnapshotAt || brief.updatedAt), leftX, 49, {
        width: contentWidth,
        align: 'right',
      });

    doc.y = 114;

    // === PROJECT TITLE & METADATA CARD ===
    doc
      .font('Helvetica-Bold')
      .fontSize(22)
      .fillColor(COLORS.navy)
      .text(brief.title, leftX, doc.y, { width: contentWidth });

    doc.moveDown(0.5);

    const metaY = doc.y;
    const metaBoxHeight = 46;
    doc
      .roundedRect(leftX, metaY, contentWidth, metaBoxHeight, 8)
      .fillAndStroke(COLORS.ivory, COLORS.border);

    const colW = contentWidth / 3;
    const metaItems = [
      { label: 'CLIENT', value: project.clientName || 'Not specified' },
      { label: 'PROJECT STATUS', value: project.status || 'DRAFT' },
      { label: 'LAST UPDATED', value: formatDate(brief.updatedAt) },
    ];

    metaItems.forEach((item, idx) => {
      const cx = leftX + idx * colW + 14;
      doc
        .font('Helvetica-Bold')
        .fontSize(7)
        .fillColor(COLORS.lightText)
        .text(item.label, cx, metaY + 11, { width: colW - 24 });
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(COLORS.navy)
        .text(item.value, cx, metaY + 23, { width: colW - 24, ellipsis: true });
    });

    doc.y = metaY + metaBoxHeight + 18;

    // === PROJECT DESCRIPTION ===
    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor(COLORS.navy)
      .text('Project Overview', leftX, doc.y);
    doc.moveDown(0.35);
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#334155')
      .text(brief.description || 'No project description provided.', leftX, doc.y, {
        width: contentWidth,
        lineGap: 3,
      });

    doc.moveDown(1);

    const confirmed = Array.isArray(brief.confirmedRequirements)
      ? brief.confirmedRequirements
      : [];
    const deliverables = Array.isArray(brief.deliverables) ? brief.deliverables : [];
    const unresolved = Array.isArray(brief.unresolvedRequirements)
      ? brief.unresolvedRequirements
      : [];
    const questions = Array.isArray(brief.clientQuestions)
      ? brief.clientQuestions
      : [];
    const structured =
      brief.structuredFields && Array.isArray(brief.structuredFields.fields)
        ? brief.structuredFields
        : mergeFieldOverrides(
            buildStructuredFields([...confirmed, ...unresolved]),
            brief.fieldOverrides
          );
    const structuredFields = Array.isArray(structured?.fields) ? structured.fields : [];

    // === SUMMARY STRIP ===
    ensureSpace(58);
    const sumY = doc.y;
    const sumW = (contentWidth - 24) / 4;
    const summaryMetrics = [
      { label: 'Confirmed', value: String(confirmed.length), color: COLORS.teal },
      { label: 'Deliverables', value: String(deliverables.length), color: COLORS.navy },
      { label: 'Unresolved', value: String(unresolved.length), color: COLORS.amberText },
      {
        label: 'Questions Answered',
        value: `${questions.filter((q) => q.response?.responseText).length}/${questions.length}`,
        color: COLORS.navy,
      },
    ];

    summaryMetrics.forEach((metric, idx) => {
      const sx = leftX + idx * (sumW + 8);
      doc
        .roundedRect(sx, sumY, sumW, 46, 6)
        .fillAndStroke(COLORS.white, COLORS.border);
      doc
        .font('Helvetica-Bold')
        .fontSize(15)
        .fillColor(metric.color)
        .text(metric.value, sx + 10, sumY + 9, { width: sumW - 20 });
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(metric.label, sx + 10, sumY + 29, { width: sumW - 20 });
    });

    doc.y = sumY + 62;

    // === STRUCTURED PROJECT BRIEF FIELDS ===
    const populatedFieldsCount = structuredFields.filter(
      (f) => f.effectiveValue && f.effectiveValue !== 'To be confirmed'
    ).length;
    drawSectionHeader(
      'Structured Brief',
      'Project Brief Fields',
      populatedFieldsCount
    );

    doc
      .font('Helvetica')
      .fontSize(8.8)
      .fillColor(COLORS.muted)
      .text(
        'This brief contains only details stated by the client. Fields marked To be confirmed need the client\'s answer.',
        leftX,
        doc.y,
        { width: contentWidth }
      );
    doc.moveDown(0.6);

    structuredFields.forEach((field) => {
      const valueText = field.effectiveValue || 'To be confirmed';
      const isTbc = valueText === 'To be confirmed' && !field.isEdited;
      const statusLabel = field.status || (isTbc ? 'To be confirmed' : 'From client request');
      const quotes = Array.isArray(field.values)
        ? field.values.map((v) => v.quote).filter(Boolean)
        : [];

      const labelColW = 140;
      const valueColX = leftX + labelColW + 14;
      const valueColW = contentWidth - labelColW - 24;

      doc.font(isTbc ? 'Helvetica-Oblique' : 'Helvetica').fontSize(9.5);
      const valH = doc.heightOfString(valueText, { width: valueColW, lineGap: 2 });

      let quotesH = 0;
      quotes.forEach((quote) => {
        doc.font('Helvetica-Oblique').fontSize(8.2);
        quotesH +=
          doc.heightOfString(`"${quote}"`, { width: valueColW - 10, lineGap: 1.5 }) + 4;
      });

      const rowH = Math.max(42, valH + quotesH + 22);
      ensureSpace(rowH + 6);
      const ry = doc.y;

      doc
        .roundedRect(leftX, ry, contentWidth, rowH, 6)
        .fillAndStroke(isTbc ? COLORS.amberBg : COLORS.white, COLORS.border);

      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(COLORS.navy)
        .text(field.label, leftX + 12, ry + 10, { width: labelColW - 8 });

      const statusColor = isTbc
        ? COLORS.amberText
        : field.isEdited
        ? COLORS.navy
        : COLORS.teal;
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor(statusColor)
        .text(statusLabel, leftX + 12, ry + 24, { width: labelColW - 8 });

      doc
        .font(isTbc ? 'Helvetica-Oblique' : 'Helvetica')
        .fontSize(9.5)
        .fillColor(isTbc ? COLORS.amberText : COLORS.navy)
        .text(valueText, valueColX, ry + 10, { width: valueColW, lineGap: 2 });

      let qY = ry + 14 + valH;
      quotes.forEach((quote) => {
        doc.font('Helvetica-Oblique').fontSize(8.2);
        const qH = doc.heightOfString(`"${quote}"`, {
          width: valueColW - 10,
          lineGap: 1.5,
        });
        doc.rect(valueColX, qY + 1, 2, qH).fill(COLORS.teal);
        doc
          .fillColor(COLORS.muted)
          .text(`"${quote}"`, valueColX + 8, qY, {
            width: valueColW - 10,
            lineGap: 1.5,
          });
        qY += qH + 4;
      });

      doc.y = ry + rowH + 6;
    });

    doc.moveDown(0.5);

    // === SECTION 1: CONFIRMED REQUIREMENTS ===
    drawSectionHeader('Section 01', 'Confirmed Requirements', confirmed.length);

    if (confirmed.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9.5)
        .fillColor(COLORS.muted)
        .text('No confirmed requirements have been recorded yet.', leftX, doc.y);
      doc.moveDown(0.8);
    } else {
      confirmed.forEach((req, idx) => {
        doc.font('Helvetica').fontSize(10);
        const textH = doc.heightOfString(req.text || '', {
          width: contentWidth - 40,
          lineGap: 2,
        });
        const quoteText = req.originalQuote ? `Original quote: "${req.originalQuote}"` : null;
        doc.font('Helvetica-Oblique').fontSize(8.5);
        const quoteH = quoteText
          ? doc.heightOfString(quoteText, { width: contentWidth - 40, lineGap: 1.5 }) + 5
          : 0;
        const cardH = Math.max(38, textH + quoteH + 22);

        ensureSpace(cardH + 8);
        const cy = doc.y;

        doc
          .roundedRect(leftX, cy, contentWidth, cardH, 6)
          .fillAndStroke(COLORS.white, COLORS.border);
        // Teal left accent bar
        doc.rect(leftX, cy, 4, cardH).fill(COLORS.teal);

        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor(COLORS.teal)
          .text(`${idx + 1}.`, leftX + 12, cy + 10, { width: 18 });

        doc
          .font('Helvetica')
          .fontSize(10)
          .fillColor(COLORS.navy)
          .text(req.text || '', leftX + 28, cy + 10, {
            width: contentWidth - 40,
            lineGap: 2,
          });

        if (quoteText) {
          doc
            .font('Helvetica-Oblique')
            .fontSize(8.5)
            .fillColor(COLORS.lightText)
            .text(quoteText, leftX + 28, cy + 14 + textH, {
              width: contentWidth - 40,
              lineGap: 1.5,
            });
        }

        doc.y = cy + cardH + 8;
      });
    }

    // === SECTION 2: DELIVERABLES ===
    drawSectionHeader('Section 02', 'Deliverables', deliverables.length);

    if (deliverables.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9.5)
        .fillColor(COLORS.muted)
        .text('Deliverables will appear once confirmed requirements are added.', leftX, doc.y);
      doc.moveDown(0.8);
    } else {
      deliverables.forEach((deliv, idx) => {
        const title =
          typeof deliv === 'string'
            ? deliv
            : deliv.text || deliv.title || '';
        const quote =
          typeof deliv === 'object' && deliv
            ? deliv.quote || deliv.originalQuote || null
            : null;
        doc.font('Helvetica-Bold').fontSize(10);
        const titleH = doc.heightOfString(title, { width: contentWidth - 28, lineGap: 2 });
        doc.font('Helvetica-Oblique').fontSize(8.3);
        const quoteH = quote
          ? doc.heightOfString(`"${quote}"`, { width: contentWidth - 36, lineGap: 1.5 }) + 4
          : 0;
        const neededH = Math.max(24, titleH + quoteH + 8);
        ensureSpace(neededH);
        const dy = doc.y;

        doc
          .roundedRect(leftX, dy + 3, 14, 14, 3)
          .fill(COLORS.tealSoft);
        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor(COLORS.teal)
          .text(`${idx + 1}`, leftX, dy + 6, { width: 14, align: 'center' });

        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor(COLORS.navy)
          .text(title, leftX + 22, dy + 3, { width: contentWidth - 28, lineGap: 2 });

        if (quote) {
          const qY = dy + 5 + titleH;
          doc.rect(leftX + 22, qY + 1, 2, quoteH - 4).fill(COLORS.teal);
          doc
            .font('Helvetica-Oblique')
            .fontSize(8.3)
            .fillColor(COLORS.muted)
            .text(`"${quote}"`, leftX + 30, qY, {
              width: contentWidth - 36,
              lineGap: 1.5,
            });
        }

        doc.y = dy + neededH + 4;
      });
      doc.moveDown(0.4);
    }

    // === SECTION 3: UNRESOLVED REQUIREMENTS ===
    drawSectionHeader(
      'Section 03',
      'Unresolved Requirements (Unclear & Missing)',
      unresolved.length
    );

    if (unresolved.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9.5)
        .fillColor(COLORS.teal)
        .text('All identified requirements are currently resolved and confirmed.', leftX, doc.y);
      doc.moveDown(0.8);
    } else {
      unresolved.forEach((req) => {
        const isMissing = req.category === 'MISSING';
        const pillBg = isMissing ? COLORS.roseBg : COLORS.amberBg;
        const pillText = isMissing ? COLORS.roseText : COLORS.amberText;

        doc.font('Helvetica').fontSize(9.8);
        const textH = doc.heightOfString(req.text || '', {
          width: contentWidth - 96,
          lineGap: 2,
        });
        const quoteText = req.originalQuote ? `Original quote: "${req.originalQuote}"` : null;
        doc.font('Helvetica-Oblique').fontSize(8.3);
        const quoteH = quoteText
          ? doc.heightOfString(quoteText, { width: contentWidth - 96, lineGap: 1.5 }) + 4
          : 0;
        const cardH = Math.max(36, textH + quoteH + 20);

        ensureSpace(cardH + 8);
        const cy = doc.y;

        doc
          .roundedRect(leftX, cy, contentWidth, cardH, 6)
          .fillAndStroke(COLORS.white, COLORS.border);

        doc
          .roundedRect(leftX + 10, cy + 10, 62, 16, 4)
          .fill(pillBg);
        doc
          .font('Helvetica-Bold')
          .fontSize(7.2)
          .fillColor(pillText)
          .text(req.category, leftX + 10, cy + 14.5, { width: 62, align: 'center' });

        doc
          .font('Helvetica')
          .fontSize(9.8)
          .fillColor(COLORS.navy)
          .text(req.text || '', leftX + 82, cy + 10, {
            width: contentWidth - 94,
            lineGap: 2,
          });

        if (quoteText) {
          doc
            .font('Helvetica-Oblique')
            .fontSize(8.3)
            .fillColor(COLORS.lightText)
            .text(quoteText, leftX + 82, cy + 14 + textH, {
              width: contentWidth - 94,
              lineGap: 1.5,
            });
        }

        doc.y = cy + cardH + 8;
      });
    }

    // === SECTION 4: CLIENT QUESTIONS & RESPONSES ===
    drawSectionHeader('Section 04', 'Client Questions & Responses', questions.length);

    if (questions.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9.5)
        .fillColor(COLORS.muted)
        .text('No client questions are recorded for this brief.', leftX, doc.y);
    } else {
      questions.forEach((q, idx) => {
        const qText = `Q${idx + 1}. ${q.questionText}`;
        doc.font('Helvetica-Bold').fontSize(9.8);
        const qH = doc.heightOfString(qText, { width: contentWidth - 28, lineGap: 2 });

        const respText = q.response?.responseText
          ? q.response.responseText
          : 'Awaiting client response.';
        doc.font(q.response?.responseText ? 'Helvetica' : 'Helvetica-Oblique').fontSize(9.3);
        const rH = doc.heightOfString(respText, { width: contentWidth - 36, lineGap: 2 });

        const relText = q.requirementText ? `Related: ${q.requirementText}` : null;
        doc.font('Helvetica').fontSize(8);
        const relH = relText
          ? doc.heightOfString(relText, { width: contentWidth - 28, lineGap: 1.5 }) + 4
          : 0;

        const cardH = qH + relH + rH + 38;
        ensureSpace(cardH + 10);
        const cy = doc.y;

        doc
          .roundedRect(leftX, cy, contentWidth, cardH, 6)
          .fillAndStroke(COLORS.ivory, COLORS.border);

        doc
          .font('Helvetica-Bold')
          .fontSize(9.8)
          .fillColor(COLORS.navy)
          .text(qText, leftX + 14, cy + 10, {
            width: contentWidth - 28,
            lineGap: 2,
          });

        let cursorY = cy + 13 + qH;
        if (relText) {
          doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor(COLORS.lightText)
            .text(relText, leftX + 14, cursorY, { width: contentWidth - 28, lineGap: 1.5 });
          cursorY += relH;
        }

        const respBoxY = cursorY + 4;
        const respBoxH = rH + 14;
        doc
          .roundedRect(leftX + 12, respBoxY, contentWidth - 24, respBoxH, 4)
          .fillAndStroke(COLORS.white, COLORS.border);

        doc
          .font(q.response?.responseText ? 'Helvetica' : 'Helvetica-Oblique')
          .fontSize(9.3)
          .fillColor(q.response?.responseText ? COLORS.navy : COLORS.muted)
          .text(respText, leftX + 18, respBoxY + 7, {
            width: contentWidth - 36,
            lineGap: 2,
          });

        doc.y = cy + cardH + 10;
      });
    }

    // === PAGE NUMBERS & FOOTER ON EVERY PAGE ===
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const savedBottomMargin = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;

      const footerY = doc.page.height - 34;

      doc
        .moveTo(leftX, footerY - 8)
        .lineTo(leftX + contentWidth, footerY - 8)
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();

      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(COLORS.lightText)
        .text('BriefReady · Structured Project Brief', leftX, footerY, {
          lineBreak: false,
        });

      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(`Page ${i + 1} of ${range.count}`, leftX, footerY, {
          width: contentWidth,
          align: 'right',
          lineBreak: false,
        });

      doc.page.margins.bottom = savedBottomMargin;
    }

    doc.end();
  });
}
