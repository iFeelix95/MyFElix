// Every *.json file in this folder is a list of questions; order follows file name.
const files = import.meta.glob('./*.json', { eager: true, import: 'default' })

export const QUESTIONS = Object.keys(files).sort().flatMap(k => files[k])
export const questionById = Object.fromEntries(QUESTIONS.map(q => [q.id, q]))
