# Darna

Darna is a frontend-only Tunisian property marketplace built with Angular 19, TypeScript, RxJS, and Leaflet. Listings are served by typed mock data so the UI runs without a backend; `PropertyService` is the integration point for replacing the mock implementation with REST calls.

## Run locally

```bash
npm install
npm start
```

Open [http://localhost:4200](http://localhost:4200). Maps use Leaflet and OpenStreetMap tiles and need no API key. The public OpenStreetMap tile service has a usage policy and is not unlimited production infrastructure; choose a suitable tile provider for production traffic.

The dedicated `/rentals` page offers synchronized listing/map results, location suggestions from the local Tunisian mock listings, filters, sorting, paging, and map-area search. Location suggestions are local-only; no geocoding service is called.

## Included

- Search and filter listings by transaction, governorate, delegation, type, price, bedrooms, furnishing, and parking.
- Explore synchronized list and Leaflet/OpenStreetMap views with price markers, clustering, popups, and map-bound filtering.
- Browse property details, owner contact information, and mock listings across nine Tunisian governorates.
- Publish and manage owner-scoped listings, agency profiles and community reviews, property questions, and support requests using browser-local mock data.
- Explore nearby OpenStreetMap points of interest through the public Overpass API. POI requests are cached and are not required for the property map to work.
- Responsive desktop and mobile layouts, including a mobile map/list switch.

## Project structure

- `src/app/core/models/` — strongly typed property and search contracts.
- `src/app/data/mock-properties.ts` — local mock listings.
- `src/app/features/properties/services/property.service.ts` — data access abstraction.
- `src/app/features/home/` — search and listing experience.
- `src/app/features/map/` — Leaflet lifecycle, marker synchronization, and OpenStreetMap tile configuration.
- `src/app/features/properties/pages/` — property detail route.
- `src/app/features/agencies/` — mock agency directory and user-managed agency reviews.
- `src/app/features/map/services/overpass.service.ts` — public nearby-places data integration.

## Development demo accounts

These mock-only credentials work in the frontend demo; they are not production accounts:

| Account    | Email             | Password        |
| ---------- | ----------------- | --------------- |
| Individual | `demo@darna.tn`   | `DarnaDemo123!` |
| Agency     | `agence@darna.tn` | `DarnaDemo123!` |
| Admin      | `admin@darna.tn`  | `DarnaDemo123!` |

Created mock listings, favorites, reviews, discussions, and session metadata use browser storage. The demo does not store passwords in browser storage and does not send contact forms or verify real transactions.

## Validate

```bash
npm run build
npm test -- --watch=false
```
