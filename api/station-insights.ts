import { runStationInsights } from './_lib/gemini.js';
import { createPostHandler } from './_lib/http.js';

export default createPostHandler(
  runStationInsights,
  'Could not generate station insights.'
);
