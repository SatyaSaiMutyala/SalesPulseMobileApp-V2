# Sales Pulse 365 — mobile app (V2)

React Native CLI app (TypeScript). The UI is built from the approved prototype and
currently runs on **dummy data**; API integration comes next.

## Run

```bash
npm install
cd ios && pod install && cd ..     # iOS only, after installing or adding native libraries
npm start                          # Metro
npm run ios                        # or: npm run android
```

## Checks

```bash
npx tsc --noEmit    # types
npm run lint        # eslint
npm test            # renders every screen with the dummy data + mounts the whole app
```

## Structure

```
src/
  App.tsx                 providers + navigation + toasts
  navigation/             RootNavigator (stack), TabNavigator (5 tabs), routes.ts (all route names)
  theme/                  colors, fonts (Poppins), radius, shadow, responsive helpers s / vs / ms / fs
  components/ui/          shared UI kit: Screen, AppText, Card, Button, Pill, Segmented, Field, Sheet, ...
  screens/<feature>/      one folder per feature (home, pipeline, field, dcr, pricing, camps, ...)
  services/               business rules: visits, camps, pricing, partnering, geo
  store/AppStore.tsx      app state (useAppStore) for data the screens change
  data/                   dummy data — one JSON file per future API response
  utils/format.ts         INR / NUM formatting
  assets/                 fonts (Poppins) and images
```

## Conventions

- **Sizes** — never a raw pixel value. Use the helpers from `src/theme` (built on
  `react-native-size-matters`, with the 390 × 844 design as the reference):
  `s()` horizontal, `vs()` vertical, `ms()` padding / gap / radius, `fs()` font sizes.
- **Fonts** — Poppins. Set `fontFamily: fonts.regular | medium | semibold | bold`
  instead of `fontWeight` (Android picks the face from the family name).
  New font files: add to `src/assets/fonts`, then `npx react-native-asset`.
- **Text** — use `AppText` from the UI kit; it applies Poppins and the standard sizes.
- **Data** — screens import from `src/data` or read `useAppStore()`. To connect an API,
  replace the JSON import / `useState(seed)` for that feature; screens do not change.
- **Device features** — `src/services/visits.ts` → `getLoc()` and `takeSelfie()` return sample
  values for now; the real GPS and camera plug in there.
