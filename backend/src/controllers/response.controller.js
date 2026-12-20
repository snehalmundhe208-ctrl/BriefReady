import * as responseService from '../services/response.service.js';

export async function createQuestion(req, res, next) {
  try {
    const question = await responseService.createQuestion(
      req.params.projectId,
      req.validatedBody
    );
    res.status(201).json({
      success: true,
      data: question,
    });
  } catch (error) {
    next(error);
  }
}

export async function createResponse(req, res, next) {
  try {
    const response = await responseService.saveClientResponse(
      req.params.questionId,
      req.validatedBody
    );
    res.status(201).json({
      success: true,
      data: response,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateResponse(req, res, next) {
  try {
    const response = await responseService.updateClientResponse(
      req.params.id,
      req.validatedBody
    );
    res.status(200).json({
      success: true,
      data: response,
    });
  } catch (error) {
    next(error);
  }
}

export async function suggestUpdate(req, res, next) {
  try {
    const suggestion = await responseService.createUpdateSuggestionForResponse(
      req.params.id
    );
    res.status(201).json({
      success: true,
      data: suggestion,
    });
  } catch (error) {
    next(error);
  }
}

export async function approveSuggestion(req, res, next) {
  try {
    const result = await responseService.approveSuggestion(
      req.params.id,
      req.validatedBody || {}
    );
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function rejectSuggestion(req, res, next) {
  try {
    const suggestion = await responseService.rejectSuggestion(req.params.id);
    res.status(200).json({
      success: true,
      data: suggestion,
    });
  } catch (error) {
    next(error);
  }
}
