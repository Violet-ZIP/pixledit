import React from 'react';

// Code-split heavy studio dialogs so initial startup bundle stays lightweight on slow PCs!
export const LazyTutorialModal = React.lazy(() =>
  import('./StudioDialogs').then((m) => ({ default: m.TutorialModal }))
);
export const LazyLayerStylesModal = React.lazy(() =>
  import('./StudioDialogs').then((m) => ({ default: m.LayerStylesModal }))
);
export const LazyCameraRawModal = React.lazy(() =>
  import('./StudioDialogs').then((m) => ({ default: m.CameraRawModal }))
);
export const LazyLiquifyModal = React.lazy(() =>
  import('./StudioDialogs').then((m) => ({ default: m.LiquifyModal }))
);
export const LazySelectAndMaskModal = React.lazy(() =>
  import('./StudioDialogs').then((m) => ({ default: m.SelectAndMaskModal }))
);
export const LazyColorRangeModal = React.lazy(() =>
  import('./StudioDialogs').then((m) => ({ default: m.ColorRangeModal }))
);
export const LazySaveForWebModal = React.lazy(() =>
  import('./StudioDialogs').then((m) => ({ default: m.SaveForWebModal }))
);
export const LazyBatchProcessorModal = React.lazy(() =>
  import('./StudioDialogs').then((m) => ({ default: m.BatchProcessorModal }))
);
export const LazyCsvTemplateModal = React.lazy(() =>
  import('./StudioDialogs').then((m) => ({ default: m.CsvTemplateModal }))
);
export const LazyScriptRunnerModal = React.lazy(() =>
  import('./StudioDialogs').then((m) => ({ default: m.ScriptRunnerModal }))
);
export const LazyQuickSearchModal = React.lazy(() =>
  import('./StudioDialogs').then((m) => ({ default: m.QuickSearchModal }))
);
export const LazySettingsModal = React.lazy(() =>
  import('./SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
