import { courseGroups } from '../course'
import { unitValue } from './links'

export function UnitOptions() {
  return courseGroups.map(group => (
    <optgroup key={group.key} label={group.short}>
      {group.lessons.map(lesson => <option key={lesson.uid} value={unitValue(lesson)}>
        {group.short} · {lesson.title}
      </option>)}
    </optgroup>
  ))
}
