import { Component, type ReactNode } from 'react'

export class SceneBoundary extends Component<{
  children: ReactNode
  back: () => void
}> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <div className="notice" role="alert">
        Не удалось открыть 3D. Проверьте поддержку WebGL 2 в браузере.
        <button onClick={this.props.back}>Вернуться к плану</button>
      </div>
    ) : (
      this.props.children
    )
  }
}
