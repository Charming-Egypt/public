# Discover Sharm — Restaurant Profile UI Update

Updated the restaurant detail page to match the supplied Mahony Restaurant reference.

## Changed files
- `shared/booking.js`
  - Refined the restaurant profile header.
  - Added quick actions for Call, Directions, Menu, and Share.
  - Added opening-hours, cuisine, and feature information cards.
  - Added live menu search while preserving category filtering, favorites, reviews, gallery, and existing data bindings.
- `shared/style.css`
  - Added a responsive cream/orange/navy restaurant profile and menu design.
  - Improved the hero, logo overlap, restaurant details, action row, tabs, category chips, search field, and menu item cards.

## Build check
`node --check shared/booking.js` passed.
`node tools/build.mjs app` completed successfully.

The build emitted the existing warning that Supabase credentials were not provided in the local environment. Configure the project's existing environment variables before deploying if Supabase-backed sign-in, bookings, and catalog access are required.



.