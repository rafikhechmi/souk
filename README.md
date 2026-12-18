# Darna

Darna is a frontend-only Tunisian property marketplace built with Angular 19, TypeScript, RxJS, and Google Maps. Listings are served by a typed mock-data service so the UI runs without a backend; `PropertyService` is the integration point for replacing the mock implementation with REST calls.

## Run locally

```bash
npm install
npm start
```

Open [http://localhost:4200](http://localhost:4200). To enable maps, set your Google Maps JavaScript API key in the local, ignored `public/google-maps-config.js` file (use `public/google-maps-config.example.js` as the template). Restrict the key by referrer and enabled APIs in Google Cloud. The Maps JavaScript API must be enabled and billing configured; otherwise Google may display “For development purposes only” or refuse to load the map.

## Included

- Search and filter listings by transaction, governorate, delegation, type, price, bedrooms, furnishing, and parking.
- Explore synchronized list and Google Maps views with price markers, clustering, popups, and map-bound filtering.
- Browse property details, owner contact information, and mock listings across nine Tunisian governorates.
- Publish and manage owner-scoped listings, agency profiles and community reviews, property questions, and support requests using browser-local mock data.
- Explore nearby OpenStreetMap points of interest through the public Overpass API. POI requests are cached and are not required for the property map to work.
- Responsive desktop and mobile layouts, including a mobile map/list switch.

## Project structure

- `src/app/core/models/` — strongly typed property and search contracts.
- `src/app/data/mock-properties.ts` — local mock listings.
- `src/app/features/properties/services/property.service.ts` — data access abstraction.
- `src/app/features/home/` — search and listing experience.
- `src/app/features/map/` — Google Maps lifecycle, marker synchronization, and local API-key configuration.
- `src/app/features/properties/pages/` — property detail route.
- `src/app/features/agencies/` — mock agency directory and user-managed agency reviews.
- `src/app/features/map/services/overpass.service.ts` — public nearby-places data integration.

## Development demo accounts

These mock-only credentials work in the frontend demo; they are not production accounts:

| Account | Email | Password |
| --- | --- | --- |
| Individual | `demo@darna.tn` | `DarnaDemo123!` |
| Agency | `agence@darna.tn` | `DarnaDemo123!` |
| Admin | `admin@darna.tn` | `DarnaDemo123!` |

Created mock listings, favorites, reviews, discussions, and session metadata use browser storage. The demo does not store passwords in browser storage and does not send contact forms or verify real transactions.

## Validate

```bash
npm run build
npm test -- --watch=false
```
