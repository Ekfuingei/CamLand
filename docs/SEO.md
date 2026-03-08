# CamLand SEO Guide

## Overview

CamLand web apps are configured for search engine optimization (SEO) and social sharing. This document describes the setup and how to customize it for production.

## Public-Facing Apps (Indexed)

| App | Purpose | Base URL (production) |
|-----|---------|----------------------|
| **public-verification** | Parcel lookup, QR verify | `https://verify.camland.cm` |
| **citizen-portal** | Land registration, tax, sales | `https://citizen.camland.cm` |

These apps use `robots: index, follow` and have sitemaps.

## Internal Apps (No Index)

Ministry, Notary, Court, and Whistleblower portals use `robots: noindex, nofollow` to avoid appearing in search results.

## What's Configured

### Meta Tags
- **description** — Unique, keyword-rich descriptions per app
- **keywords** — Relevant terms (registre foncier, Cameroun, titre foncier, etc.)
- **theme-color** — `#2d5016` (CamLand green) for browser chrome

### Open Graph (Social Sharing)
- `og:type`, `og:title`, `og:description`
- `og:locale` (fr_CM), `og:locale:alternate` (en_CM)
- `og:image` — 1200×630 PNG for Facebook, LinkedIn, etc.

### Twitter Card
- `twitter:card`, `twitter:title`, `twitter:description`

### Structured Data (public-verification only)
- **GovernmentOrganization** — CamLand as the national land registry
- **GovernmentService** — Public parcel verification service
- Bilingual (French/English), area served: Cameroon

### robots.txt
- Allows all crawlers
- References `Sitemap: /sitemap.xml`

### sitemap.xml
- Lists main routes with `changefreq` and `priority`
- `hreflang` alternates for FR/EN on homepage

## Production Checklist

1. **Base URLs** — Update sitemaps and canonical links if your production domains differ:
   - `apps/public-verification/public/sitemap.xml`
   - `apps/citizen-portal/public/sitemap.xml`
   - `og:image` and `canonical` in `index.html`

2. **og-image.png** — Add a 1200×630 PNG to each app's `public/` folder for social sharing:
   - `apps/public-verification/public/og-image.png`
   - `apps/citizen-portal/public/og-image.png`
   
   Export from `packages/brand/assets/logo.svg` or create a branded image. Without this, social previews may fall back to favicon or show no image.

3. **Submit sitemaps** — After deployment, submit to:
   - [Google Search Console](https://search.google.com/search-console)
   - [Bing Webmaster Tools](https://www.bing.com/webmasters)

4. **Environment-specific URLs** — For staging, consider build-time replacement of base URLs (e.g. via `VITE_SITE_URL` and a Vite plugin).

## Per-Route SEO (Optional)

SPAs render a single HTML shell; title and meta don't change on client-side navigation. For per-route SEO (e.g. different titles for `/verify` vs `/verify/generate`), add `react-helmet-async` and set meta in each route component.
