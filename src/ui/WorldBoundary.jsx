import { Component } from 'react';
import { useStore } from '../systems/store.js';

/** No WebGL, a failed download, a lost chunk: visitors still get the portfolio instead of a blank page. */
export default class WorldBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.error(error); const s = useStore.getState(); s.set({ loadError: 'The 3D world could not start in this browser.', worldReady: false, ...(s.phase === 'world' ? { phase: 'entering' } : {}) }); }
  render() { return this.state.failed ? null : this.props.children; }
}
