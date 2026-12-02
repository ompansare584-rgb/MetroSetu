import { runFindDuplicates } from './_lib/gemini';
import { createPostHandler } from './_lib/http';

export default createPostHandler(
  runFindDuplicates,
  'Could not complete duplicate scan.'
);
