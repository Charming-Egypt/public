# Discover Sharm — Restaurant Page Redesign

## Implemented
- Added an app-only premium ivory / orange / navy restaurant-page visual layer in `shared/site-app.css`, scoped to `#restaurantDetailPage` so other app screens are unchanged.
- Refined the restaurant hero, floating actions, overlapping logo, rating/location, information cards, gallery, segmented tabs, circular menu categories, search field, dish cards, and bottom navigation styling.
- Made restaurant title, location, cuisine, opening hours, description, menu category, dish name, and dish description rendering multilingual-safe in `shared/booking.js`.
- Preserved existing routes, favorites, review loading, menu search/filter/sort, call, directions, and share actions.

## Files changed
- `shared/site-app.css`
- `shared/booking.js`

## Important content requirement
The current `shared/data/restaurants.json` record for `r1` has empty `image`, `images`, `description`, `fullDescription`, and `menu` fields. Real restaurant photos, logo, description and menu items must be supplied through the existing catalog/database to reproduce the complete photo-rich Mahony reference. No demo content was fabricated.

## Build verification
- `node --check shared/booking.js` passed.
- `node tools/build.mjs app` passed and generated `dist/app`.
- Configure existing Supabase credentials in Cloudflare; local environment does not include them.
