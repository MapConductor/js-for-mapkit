# @mapconductor/js-for-mapkit

The framework-independent half of the MapConductor Apple MapKit JS provider:
controller, overlay renderers, designs, view state and zoom/altitude
conversion, on top of MapKit JS (loaded from Apple's CDN). UI bindings add only a map view on top:
`@mapconductor/vue-for-mapkit` (and `react-for-mapkit` once it is switched over;
see `../VUE_PORT.md`).

Moved out of react-for-mapkit without behaviour changes; only `index.ts`, the
view-state file (the React hook `useMapKitViewState` stays with the React binding) differ.
Until react-for-mapkit is switched over, the same code exists in both places: fix bugs in both.

Apps do not install this directly; it comes with the binding package.

```shell
npm run build   # tsup
npm test        # 60 node:test cases, no DOM or WebGL needed
```
