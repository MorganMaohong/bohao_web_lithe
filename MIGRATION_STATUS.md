# bohao_web_lithe migration status

## Current state

- Scaffolded from `lithe-admin`
- Renamed package and aligned environment variables with the current `bohao_web`
- Added legacy-compatible proxy, token cookie utility, and request interceptor shell
- Added base dependencies needed for `Element Plus`, `vxe-table`, `mqtt`, `vue-flow`, and `echarts-gl`
- Connected the Lite sign-in page to legacy `bohao_web` login and user-info APIs
- Added legacy menu adapter and dynamic route bootstrap with migration placeholder pages
- Replaced the demo dashboard with a real `boot-admin` dashboard shell backed by statistics, gateway distribution, and active warning APIs
- `npm run type-check` passes
- `npm run build` passes

## Next slices

1. Refine the login experience with captcha, failure hints, and old-brand visuals as needed
2. Replace placeholder routes with migrated business pages
3. Extend dashboard with announcements, carousel media, and quick-entry widgets from the old home page
4. Migrate high-frequency modules:
   - project monitor
   - warn record
   - operations repair

## Local dev

- Default dev port: `3334`
