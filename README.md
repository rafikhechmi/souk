# Darna

Darna is a frontend-only Tunisian property marketplace built with Angular 19, TypeScript, RxJS, Leaflet, and OpenStreetMap. Listings are served by a typed mock-data service so the UI runs without a backend; `PropertyService` is the integration point for replacing the mock implementation with REST calls.

## Run locally

```bash
npm install
npm start
```

Open [http://localhost:4200](http://localhost:4200). The map uses OpenStreetMap tiles and needs an internet connection; map attribution is displayed on the map.

## Included

- Search and filter listings by transaction, governorate, delegation, type, price, bedrooms, furnishing, and parking.
- Explore synchronized list and Leaflet map views with price markers, clustering, popups, and map-bound filtering.
- Browse property details, owner contact information, and mock listings across nine Tunisian governorates.
- Responsive desktop and mobile layouts, including a mobile map/list switch.

## Project structure

- `src/app/core/models/` — strongly typed property and search contracts.
- `src/app/data/mock-properties.ts` — local mock listings.
- `src/app/features/properties/services/property.service.ts` — data access abstraction.
- `src/app/features/home/` — search and listing experience.
- `src/app/features/map/` — Leaflet map lifecycle and marker synchronization.
- `src/app/features/properties/pages/` — property detail route.

## Validate

```bash
npm run build
npm test -- --watch=false
```
