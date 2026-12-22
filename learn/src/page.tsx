import { coachOverview, coachUnits } from './coachPaths'
import { inputs } from './foundation'
import { markdownUnits } from './markdownUnits'
import { filterPath, rankingPath } from './retrievalPaths'
import { App, Frame } from './App'
import { library, route } from './course'

export async function page(path: string) {
  const chapter = coachUnits.findIndex(u=>u.path===path)
  if (chapter>=0 || path===coachOverview.path) {
    const {CoachCourse}=await import('./CoachCourse')
    return <Frame reading><CoachCourse index={chapter}/></Frame>
  }
  const input = inputs.findIndex(u=>u.path===path)
  if (input >= 0) {
    const { InputLesson } = await import('./InputLesson')
    return <Frame reading><InputLesson index={input}/></Frame>
  }
  const index = markdownUnits.findIndex(u=>u.path===path)
  if (index >= 0) {
    const { MarkdownLesson } = await import('./MarkdownLesson')
    return <Frame reading><MarkdownLesson index={index}/></Frame>
  }
  if (path === filterPath || path === rankingPath) {
    const { Retrieval } = await import('./Retrieval')
    return <Frame><Retrieval ranking={path === rankingPath}/></Frame>
  }
  if (path === '/practice/') {
    const { Practice } = await import('./practice/Practice')
    return <Frame active="practice"><Practice/></Frame>
  }
  if (path === '/projects/') {
    const { Studio } = await import('./studio/Studio')
    return <Frame active="projects"><Studio/></Frame>
  }
  const { unit, lab, concept, project } = route(path)
  if (concept) {
    const { ConceptArticle } = await import('./Concept')
    return <Frame reading><ConceptArticle concept={concept}/></Frame>
  }
  const reference = unit && 'concept' in unit ? unit : undefined
  const [lesson, guide, reading] = await Promise.all([
    unit && project !== library ? import('./Lesson') : undefined,
    project === library ? import('./GuideLesson') : undefined,
    reference && import('./Concept'),
  ])
  const lookup = reading && reference && <reading.ConceptLookup unit={reference} lab={lab}/>
  const demo = !unit && guide && <guide.Demo/>
  return <App path={path} project={project} unit={unit} lab={lab} Lesson={guide?.Lesson ?? lesson?.Lesson} lookup={lookup} demo={demo}/>
}
