import { coachOverview } from './coachPaths'
import { TopicStudy } from './Directory'
import { App, Frame } from './App'
import { library, route, type LessonEntry } from './course'

async function topic({ renderer, index, id }: LessonEntry) {
  switch (renderer) {
    case 'transfer': {
      const { TransferCourse } = await import('./TransferCourse')
      return <TransferCourse index={index}/>
    }
    case 'research': {
      const { ResearchCourse } = await import('./ResearchCourse')
      return <ResearchCourse index={index}/>
    }
    case 'evidence': {
      const { Evidence } = await import('./Evidence')
      return <Evidence index={index}/>
    }
    case 'coach': {
      const { CoachCourse } = await import('./CoachCourse')
      return <CoachCourse index={index}/>
    }
    case 'input': {
      const { InputLesson } = await import('./InputLesson')
      return <InputLesson index={index}/>
    }
    case 'markdown': {
      const { MarkdownLesson } = await import('./MarkdownLesson')
      return <MarkdownLesson index={index}/>
    }
    case 'retrieval': {
      const { Retrieval } = await import('./Retrieval')
      return <Retrieval ranking={id === 'ranking'}/>
    }
  }
}

export async function page(path: string) {
  const { unit, lab, concept, project, lesson } = route(path)
  if (lesson && lesson.renderer !== 'project') {
    return <Frame reading={lesson.renderer !== 'retrieval'}>
      <TopicStudy lesson={lesson}>{await topic(lesson)}</TopicStudy>
    </Frame>
  }
  if (path === coachOverview.path) {
    const { CoachCourse } = await import('./CoachCourse')
    return <Frame reading><CoachCourse index={-1}/></Frame>
  }
  if (path === '/backup/') {
    const { Backup } = await import('./Backup')
    return <Frame reading><Backup/></Frame>
  }
  if (path === '/practice/') {
    const { Practice } = await import('./practice/Practice')
    return <Frame active="practice"><Practice/></Frame>
  }
  if (path === '/projects/') {
    const { Studio } = await import('./studio/Studio')
    return <Frame active="projects"><Studio/></Frame>
  }
  if (concept) {
    const { ConceptArticle } = await import('./Concept')
    return <Frame reading><ConceptArticle concept={concept}/></Frame>
  }
  const reference = unit && 'concept' in unit ? unit : undefined
  const [lessonModule, guide, reading] = await Promise.all([
    unit && project !== library ? import('./Lesson') : undefined,
    project === library ? import('./GuideLesson') : undefined,
    reference && import('./Concept'),
  ])
  const lookup = reading && reference && <reading.ConceptLookup unit={reference} lab={lab}/>
  const demo = !unit && guide && <guide.Demo/>
  return <App path={path} project={project} unit={unit} lab={lab} Lesson={guide?.Lesson ?? lessonModule?.Lesson} lookup={lookup} demo={demo}/>
}
