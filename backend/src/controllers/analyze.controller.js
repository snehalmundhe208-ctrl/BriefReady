import { analyzeStatelessRequest } from '../services/aiAnalysis.service.js';
import {
  generateBriefPdfBuffer,
  sanitizePdfFilename,
} from '../services/pdfExport.service.js';

export async function analyzeText(req, res, next) {
  try {
    const result = await analyzeStatelessRequest(req.validatedBody);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function exportStatelessBriefPdf(req, res, next) {
  try {
    const {
      title,
      projectType,
      sections,
      deliverables,
      unclearItems,
      missingItems,
      questions,
    } = req.validatedBody;

    const overviewSection = sections.find(
      (s) => s.label.toLowerCase() === 'overview'
    );
    const description =
      overviewSection?.value?.trim() ||
      `Draft ${projectType} project brief generated from client notes.`;

    const confirmedRequirements = sections
      .filter((s) => s.label.toLowerCase() !== 'overview')
      .map((s) => ({
        text: `${s.label}: ${(s.value || '').trim() || 'To be confirmed'}`,
        originalQuote: null,
      }));

    const unresolvedRequirements = [
      ...unclearItems.map((item) => ({
        category: 'UNCLEAR',
        text: item.text,
        originalQuote: item.originalQuote || null,
      })),
      ...missingItems.map((item) => ({
        category: 'MISSING',
        text: item.reason ? `${item.title}: ${item.reason}` : item.title,
        originalQuote: null,
      })),
    ];

    const clientQuestions = questions.map((q) => ({
      questionText: q.priority ? `[${q.priority}] ${q.question}` : q.question,
      requirementText: q.originalQuote ? `Client quote: "${q.originalQuote}"` : null,
      response: null,
    }));

    const now = new Date();
    const filename = sanitizePdfFilename(title);
    const pdfBuffer = await generateBriefPdfBuffer({
      project: {
        clientName: `${projectType} Draft`,
        status: 'DRAFT',
      },
      brief: {
        title,
        version: 1,
        description,
        generatedFromSnapshotAt: now,
        updatedAt: now,
        confirmedRequirements,
        deliverables: deliverables.map((d) => ({
          title:
            d.status === 'CONFIRMED'
              ? `${d.title} (Confirmed)`
              : `${d.title} (To be confirmed)`,
        })),
        unresolvedRequirements,
        clientQuestions,
      },
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.status(200).send(pdfBuffer);
  } catch (error) {
    next(error);
  }
}
