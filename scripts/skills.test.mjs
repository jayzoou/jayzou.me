import test from 'node:test'
import assert from 'node:assert/strict'
import { featuredSkills, skillTopics, getSkillSelection, skillResource, skillsForArticle } from '../src/content/skills.ts'
import { skillDirections } from '../src/content/skillDirections.ts'
import { featuredProjects, projectGroups } from '../src/content/projects.ts'
import { notes } from '../src/component/inside/scenes.ts'
import { parts } from '../src/component/inside/inventory.ts'

test('技能、关联和精选入口都能指向现有内容', () => {
  const projects = [...featuredProjects, ...projectGroups.flatMap(group => group.projects)]
  const ids = new Set(skillDirections.map(direction => direction.id))
  for (const direction of skillDirections) {
    assert.equal(featuredSkills(direction.id).length, 3)
    for (const topic of skillTopics[direction.id]) {
      assert.ok(!ids.has(topic.id), topic.id)
      ids.add(topic.id)
      assert.ok(getSkillSelection(topic.related.id).topic, topic.id)
      assert.notEqual(topic.related.id, topic.id)
      const paths = topic.resources.map(resource => {
        if (resource.spot) assert.ok(notes.some(note => note.id === resource.spot), resource.spot)
        if (resource.item) assert.ok(parts.some(part => part.id === resource.item), resource.item)
        if (resource.project) assert.ok(projects.some(project => project.id === resource.project), resource.project)
        return skillResource(resource).path
      })
      assert.ok(paths.length >= 2)
      assert.equal(new Set(paths).size, paths.length, topic.id)
    }
  }
})

test('按文章能反查系列和直接关联的技能', () => {
  assert.deepEqual(skillsForArticle('/posts/ai/how-attention-works/').map(t => t.id), ['model-basics'])
  assert.deepEqual(skillsForArticle('/posts/ai/llm-sse-streaming-chat/').map(t => t.id), ['sse', 'ai-apps'])
  assert.deepEqual(skillsForArticle('/posts/frontend/cache/').map(t => t.id), ['browser'])
})
