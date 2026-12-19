const attribute = (node, name) => node?.attrs?.find(attr => attr.name === name)?.value

// Validate the actual SidePages head. Metadata inside the React body must not
// satisfy these checks, and duplicated tags must not hide behind the first one.
export function auditHead(html, expected) {
  const errors = []
  const head = html.childNodes.find(node => node.tagName === 'head').childNodes
  function unique(tag, key, value) {
    const matches = head.filter(node => node.tagName === tag && (!key || attribute(node, key) === value))
    if (matches.length > 1) errors.push('duplicate ' + (value ?? tag))
    return matches[0]
  }

  const title = unique('title')
  const description = unique('meta', 'name', 'description')
  const canonical = unique('link', 'rel', 'canonical')
  const robots = unique('meta', 'name', 'robots')
  const viewport = unique('meta', 'name', 'viewport')
  const icon = unique('link', 'rel', 'icon')
  if (attribute(html, 'lang') !== 'zh-CN') errors.push('expected zh-CN document language')
  if (attribute(viewport, 'content') !== 'width=device-width, initial-scale=1.0, viewport-fit=cover') {
    errors.push('missing or incorrect viewport')
  }
  if (attribute(icon, 'href') !== '/favicon.svg') errors.push('missing or incorrect site icon')
  if (title?.childNodes.map(node => node.value).join('') !== expected.title) errors.push('title differs from catalog')
  if (attribute(description, 'content') !== expected.description) errors.push('description differs from catalog')
  if (attribute(canonical, 'href') !== expected.canonical) errors.push('canonical differs from catalog')
  if (expected.noindex ? attribute(robots, 'content') !== 'noindex' : robots) errors.push('robots differs from catalog status')
  return errors
}
