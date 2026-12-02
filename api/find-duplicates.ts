import { runFindDuplicates } from './_lib/gemini.js';
import { createPostHandler } from './_lib/http.js';

export default createPostHandler(
  runFindDuplicates,
  'Could not complete duplicate scan.'
);
