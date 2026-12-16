import type { ExploreRequest } from '../../lib/explore/entry'
import { Component, lazy, Suspense } from 'react'

const ExploreHost = lazy(() => import('./ExploreHost'))

export default class ExploreBoundary extends Component<{ request: ExploreRequest; onClose: () => void }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }

  render() {
    const notice = <div role="status" className="explore-notice">
      {this.state.failed ? '探索工具暂时不可用，请刷新后再试。' : '正在打开探索工具…'}
      <button type="button" onClick={this.props.onClose}>关闭</button>
    </div>
    return this.state.failed ? notice : <Suspense fallback={notice}><ExploreHost request={this.props.request} onClose={this.props.onClose} /></Suspense>
  }
}
