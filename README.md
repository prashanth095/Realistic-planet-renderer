# Cesium Earth Explorer

A standalone, minimal Google-Earth style globe utilizing [CesiumJS](https://cesium.com/cesiumjs/).

## Features
- **High Resolution Terrain:** Enabled natively via `Cesium World Terrain`.
- **Search & Fly:** Search countries using a local JSON fallback or Nominatim Geocoding API.
- **Markers & Layers:** Dropdown and overlay UI for picking landmarks, checking coordinates, and toggling clouds and borders.
- **Offline Capable Configuration:** Built cleanly so local map tiles and GeoJSON can be safely dropped into `public/data`.

## Running the Project
```bash
npm install
npm run dev
```

## Adding API Keys / Custom Providers
To completely stop the basic "Developer Token" console warning, you can assign your own Cesium Ion access token securely at the top of `src/main.ts`:
```javascript
import * as Cesium from 'cesium';
Cesium.Ion.defaultAccessToken = 'YOUR_KEY_HERE';
```

## Swapping Imagery 
You can easily swap out the default imagery for Mapbox, Bing, or OpenStreetMap natively by configuring the `imageryProvider` in `new Cesium.Viewer()` inside `src/main.ts`.
For example, to use an offline OSM server:
```javascript
imageryProvider: new Cesium.OpenStreetMapImageryProvider({
    url: 'http://localhost:8080/tiles/',
    credit: 'Local OSM'
})
```
