import { runChat } from './_lib/gemini';
import { createPostHandler } from './_lib/http';

export default createPostHandler(
  runChat,
  'Could not complete your assistant request. Please try again.'
);
