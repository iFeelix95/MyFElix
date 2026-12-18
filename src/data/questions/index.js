import statics from './statics.json'
import mom from './mom.json'
import geotech from './geotech.json'

export const QUESTIONS = [...statics, ...mom, ...geotech]
export const questionById = Object.fromEntries(QUESTIONS.map(q => [q.id, q]))
