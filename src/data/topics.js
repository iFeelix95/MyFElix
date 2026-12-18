// The 14 FE Civil knowledge areas and question ranges from the NCEES FE Civil CBT exam specification
// (110 questions total). "pilot" marks the areas that have questions in MyFElix (all 14 now).
export const TOPICS = [
  { id: 'math', name: 'Mathematics and Statistics', min: 8, max: 12, pilot: true },
  { id: 'ethics', name: 'Ethics and Professional Practice', min: 4, max: 6, pilot: true },
  { id: 'econ', name: 'Engineering Economics', min: 5, max: 8, pilot: true },
  { id: 'statics', name: 'Statics', min: 8, max: 12, pilot: true },
  { id: 'dynamics', name: 'Dynamics', min: 4, max: 6, pilot: true },
  { id: 'mom', name: 'Mechanics of Materials', min: 7, max: 11, pilot: true },
  { id: 'materials', name: 'Materials', min: 5, max: 8, pilot: true },
  { id: 'fluids', name: 'Fluid Mechanics', min: 6, max: 9, pilot: true },
  { id: 'survey', name: 'Surveying', min: 6, max: 9, pilot: true },
  { id: 'water', name: 'Water Resources and Environmental', min: 10, max: 15, pilot: true },
  { id: 'structural', name: 'Structural Engineering', min: 10, max: 15, pilot: true },
  { id: 'geotech', name: 'Geotechnical Engineering', min: 10, max: 15, pilot: true },
  { id: 'transport', name: 'Transportation Engineering', min: 9, max: 14, pilot: true },
  { id: 'construction', name: 'Construction Engineering', min: 8, max: 12, pilot: true },
]
export const topicById = Object.fromEntries(TOPICS.map(t => [t.id, t]))
export const EXAM = { questions: 110, minutes: 320 }
