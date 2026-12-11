import * as real from './api'
import * as mock from './projectsMock'

// true = Platzhalter-Daten · auf false stellen, sobald #39 gemergt ist
const USE_MOCK = true

const source = USE_MOCK ? mock : real
export const {
  getMe, getProjects, createProject, approveProject, rejectProject, updateProject, deleteProject,
  deactivateProject, activateProject
} = source