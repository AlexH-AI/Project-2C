import { Component, type ReactNode } from 'react';

type State = { readonly failed: false } | { readonly failed: true; readonly error: unknown };

interface Props {
  fallback: (error: unknown, retry: () => void) => ReactNode;
  /**
   * What the part is drawn for (a scope, a period, the view of a chart): once it changes, a part
   * that failed is drawn again, as the shell's `ErrorBoundary` does for a screen. Compared by
   * identity: give a value kept the same while nothing changed, not a new object at each render.
   */
  resetKey?: unknown;
  children: ReactNode;
}

/**
 * What a part of a screen shows when rendering it threw (mockup search-rm-team.html `#states`,
 * tong-quan.html `#states`): the RM page as a whole in place of the shell's note (review of PR
 * 1485), Tổng quan, Forecast, a chart of Tổng quan in its card, the strip "Nhịp gặp · 8 tuần" in its
 * card, the five numbers above it still there. `retry` renders the part again; so does a new
 * `resetKey`.
 */
export class Boundary extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(error: unknown): State {
    return { failed: true, error };
  }

  override componentDidUpdate(previous: Props): void {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return this.props.fallback(this.state.error, () => this.setState({ failed: false }));
  }
}
