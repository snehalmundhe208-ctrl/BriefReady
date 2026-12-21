import * as testCaseService from '../services/testCase.service.js';

export async function generateTestCases(req, res, next) {
  try {
    const result = await testCaseService.generateProjectTestCases(req.params.id);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
