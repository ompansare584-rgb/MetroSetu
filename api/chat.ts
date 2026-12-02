import { runChat } from './_lib/gemini.js';
import { createPostHandler } from './_lib/http.js';

export default createPostHandler(
  runChat,
  'Could not complete your assistant request. Please try again.'
);
