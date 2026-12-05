import { Component } from 'react';

/**
 * Last-resort screen for unexpected rendering errors, so one broken record or
 * component can't leave a blank page. Saved data is not touched.
 */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('CareerFlow crashed while rendering:', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="mx-auto mt-24 max-w-md rounded-lg border border-rose-300 bg-rose-50 p-5 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
        <h1 className="text-base font-semibold">Something went wrong</h1>
        <p className="mt-2">CareerFlow hit an unexpected error. Your saved jobs are stored separately and have not been changed.</p>
        <p className="mt-2 font-mono text-xs break-words opacity-80">{String(this.state.error?.message || this.state.error)}</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-md bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700">
          Reload CareerFlow
        </button>
      </div>
    );
  }
}
