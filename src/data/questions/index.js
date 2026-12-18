import statics from './statics.json'
import statics2 from './statics2.json'
import mom from './mom.json'
import mom2 from './mom2.json'
import geotech from './geotech.json'
import geotech2 from './geotech2.json'

export const QUESTIONS = [...statics, ...statics2, ...mom, ...mom2, ...geotech, ...geotech2]
export const questionById = Object.fromEntries(QUESTIONS.map(q => [q.id, q]))
