import * as Cesium from 'cesium';

// Provide a default access token for Cesium Ion (needed for World Terrain and Default Imagery)
// In a real production app, users should swap this with their own token.
// Cesium.Ion.defaultAccessToken = 'YOUR_TOKEN'; // Leaving commented or using default for local dev. The default token allows basic map loading but prompts a console warning.

const viewer = new Cesium.Viewer('cesiumContainer', {
  terrain: Cesium.Terrain.fromWorldTerrain(), // High Res 3D Terrain
  animation: false,
  timeline: false,
  baseLayerPicker: false,
  geocoder: false, // We use our own custom UI
  homeButton: true,
  infoBox: false, // We use our own custom popup
  selectionIndicator: false,
  navigationHelpButton: false,
  sceneModePicker: false
});

// Configure High dynamic range for better lighting
viewer.scene.highDynamicRange = true;

// Add a Cloud Layer 
const clouds = new Cesium.CloudCollection();
viewer.scene.primitives.add(clouds);

// Generate some random fluffy clouds sparsely across the globe
for (let i = 0; i < 200; i++) {
   clouds.add({
     position: Cesium.Cartesian3.fromDegrees((Math.random()-0.5)*360, (Math.random()-0.5)*180, 5000 + Math.random()*2000),
     scale: new Cesium.Cartesian2(Math.random() * 200 + 100, Math.random() * 100 + 50), // Realistic sizes
     maximumSize: new Cesium.Cartesian3(300, 150, 100),
     slice: Math.random()
   });
}

// ----------------------------------------
// Layer Controls
// ----------------------------------------
const imageryCheckbox = document.getElementById('toggle-imagery') as HTMLInputElement;
const bordersCheckbox = document.getElementById('toggle-borders') as HTMLInputElement;
const cloudsCheckbox = document.getElementById('toggle-clouds') as HTMLInputElement;

let bordersDataSource: Cesium.GeoJsonDataSource | null = null;

// Load Political borders online (Use a lightweight 2MB GeoJSON instead of the 25MB one to prevent Web Worker memory crashes!)
Cesium.GeoJsonDataSource.load('https://raw.githubusercontent.com/johan/world.geo.json/master/countries.geo.json', {
  stroke: Cesium.Color.fromCssColorString('#4444ff').withAlpha(0.6),
  fill: Cesium.Color.TRANSPARENT,
  strokeWidth: 2
}).then(ds => {
  // Fix "Too many properties to enumerate" by disabling Rhumb line subdivision
  ds.entities.values.forEach(entity => {
    if (entity.polygon) {
      entity.polygon.arcType = new Cesium.ConstantProperty(Cesium.ArcType.GEODESIC);
    }
    if (entity.polyline) {
      entity.polyline.arcType = new Cesium.ConstantProperty(Cesium.ArcType.GEODESIC);
    }
  });

  bordersDataSource = ds;
  viewer.dataSources.add(ds);
});

imageryCheckbox.addEventListener('change', (e) => {
  viewer.scene.imageryLayers.get(0).show = (e.target as HTMLInputElement).checked;
});

bordersCheckbox.addEventListener('change', (e) => {
  if (bordersDataSource) bordersDataSource.show = (e.target as HTMLInputElement).checked;
});

cloudsCheckbox.addEventListener('change', (e) => {
  clouds.show = (e.target as HTMLInputElement).checked;
});


// ----------------------------------------
// Search & Data
// ----------------------------------------
const searchInput = document.getElementById('country-search') as HTMLInputElement;
const btnSearch = document.getElementById('btn-search') as HTMLButtonElement;
const dataList = document.getElementById('country-list') as HTMLDataListElement;
const searchError = document.getElementById('search-error') as HTMLDivElement;

let countryData: any[] = [];
let markerData: any[] = [];

fetch('/data/countries.json')
  .then(res => res.json())
  .then(data => {
    countryData = data.countries;
    markerData = data.markers;
    
    // Populate autocomplete
    countryData.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.name;
      dataList.appendChild(opt);
    });

    // Populate markers as entities
    markerData.forEach(m => {
      viewer.entities.add({
        name: m.name,
        position: Cesium.Cartesian3.fromDegrees(m.lon, m.lat, 100),
        billboard: {
          image: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJyZWQiPjxwYXRoIGQ9Ik0xMiAyQzguMTMgMiA1IDUuMTMgNSA5YzAgNS4yNSA3IDEzIDcgMTNzNy03Ljc1IDctMTNjMC0zLjg3LTMuMTMtNy03LTd6bTAgOS41Yy0xLjM4IDAtMi41LTEuMTItMi41LTIuNXMxLjEyLTIuNSAyLjUtMi41IDIuNSAxLjEyIDIuNSAyLjUtMS4xMiAyLjUtMi41IDIuNXoiLz48L3N2Zz4=',
          width: 32,
          height: 32,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM
        },
        properties: {
          description: m.description,
          lat: m.lat,
          lon: m.lon,
          type: 'marker'
        }
      });
    });
  });

function flyToCountry(name: string) {
  const c = countryData.find(x => x.name.toLowerCase() === name.toLowerCase());
  if (c) {
    searchError.style.display = 'none';
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(c.lon, c.lat, 3000000), // Hover high
      duration: 2.0
    });
  } else {
    // Attempt online Nominatim Geocoding as fallback for locations not in our tiny local JSON!
    fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(name)}`)
      .then(r => r.json())
      .then(results => {
        if(results.length > 0) {
           searchError.style.display = 'none';
           viewer.camera.flyTo({
             destination: Cesium.Cartesian3.fromDegrees(parseFloat(results[0].lon), parseFloat(results[0].lat), 3000000),
             duration: 2.0
           });
        } else {
           searchError.style.display = 'block';
        }
      });
  }
}

btnSearch.addEventListener('click', () => { flyToCountry(searchInput.value); });
searchInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') flyToCountry(searchInput.value); });

// ----------------------------------------
// Information Panel & Picking 
// ----------------------------------------
const infoCard = document.getElementById('info-card') as HTMLDivElement;
const closeCard = document.getElementById('close-card') as HTMLButtonElement;
const cardTitle = document.getElementById('card-title') as HTMLHeadingElement;
const cardCoords = document.getElementById('card-coords') as HTMLParagraphElement;
const cardDesc = document.getElementById('card-desc') as HTMLParagraphElement;
const btnZoomCard = document.getElementById('btn-zoom-card') as HTMLButtonElement;

let currentSelectedPosition: Cesium.Cartesian3 | null = null;

closeCard.addEventListener('click', () => { infoCard.style.display = 'none'; });

btnZoomCard.addEventListener('click', () => {
  if (currentSelectedPosition) {
    viewer.camera.flyTo({
      destination: currentSelectedPosition, // dive down to the marker/surface point
      duration: 1.5,
      orientation: {
          heading: Cesium.Math.toRadians(0),
          pitch: Cesium.Math.toRadians(-35), // Google Earth style angled pitch
          roll: 0.0
      }
    });
  }
});

const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
handler.setInputAction((click: any) => {
  const pickedObject = viewer.scene.pick(click.position);
  if (Cesium.defined(pickedObject) && pickedObject.id && pickedObject.id.properties) {
    // Clicked an entity (marker)
    const entity = pickedObject.id;
    const props = entity.properties.getValue(Cesium.JulianDate.now());
    
    cardTitle.innerText = entity.name || "Unknown Location";
    cardCoords.innerText = `Lat: ${props.lat.toFixed(4)}, Lon: ${props.lon.toFixed(4)}`;
    cardDesc.innerText = props.description || "No description available.";
    
    currentSelectedPosition = Cesium.Cartesian3.fromDegrees(props.lon, props.lat, 2000); // 2km above marker
    
    infoCard.style.top = `${click.position.y}px`;
    infoCard.style.left = `${click.position.x + 20}px`;
    infoCard.style.display = 'block';
  } else {
    // Clicked the globe surface itself
    const earthPosition = viewer.camera.pickEllipsoid(click.position, viewer.scene.globe.ellipsoid);
    if(Cesium.defined(earthPosition)) {
       const cartographic = Cesium.Cartographic.fromCartesian(earthPosition);
       const lng = Cesium.Math.toDegrees(cartographic.longitude);
       const lat = Cesium.Math.toDegrees(cartographic.latitude);
       
       cardTitle.innerText = "Surface Location";
       cardCoords.innerText = `Lat: ${lat.toFixed(4)}, Lon: ${lng.toFixed(4)}`;
       cardDesc.innerText = "Custom location clicked on the terrain.";
       
       currentSelectedPosition = Cesium.Cartesian3.fromDegrees(lng, lat, 5000); // 5km above surface
       
       infoCard.style.top = `${click.position.y}px`;
       infoCard.style.left = `${click.position.x + 20}px`;
       infoCard.style.display = 'block';
    } else {
       infoCard.style.display = 'none';
    }
  }
}, Cesium.ScreenSpaceEventType.LEFT_CLICK);
