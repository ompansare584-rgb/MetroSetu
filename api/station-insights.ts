import { runStationInsights } from './_lib/gemini';
import { createPostHandler } from './_lib/http';

export default createPostHandler(
  runStationInsights,
  'Could not generate station insights.'
);
