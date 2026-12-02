import { runAnalyzeIssue } from './_lib/gemini.js';
import { createPostHandler } from './_lib/http.js';

export default createPostHandler(
  runAnalyzeIssue,
  'Could not analyze the issue with Gemini. Please try again.'
);
