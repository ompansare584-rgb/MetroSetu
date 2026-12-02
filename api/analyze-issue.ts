import { runAnalyzeIssue } from './_lib/gemini';
import { createPostHandler } from './_lib/http';

export default createPostHandler(
  runAnalyzeIssue,
  'Could not analyze the issue with Gemini. Please try again.'
);
