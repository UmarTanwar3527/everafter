# EverAfter — Asset Credits and Licensing

## Photography (interim)

All photographs in `public/images/` were downloaded from Unsplash's free image CDN (`images.unsplash.com`) and are used
under the [Unsplash License](https://unsplash.com/license), which permits free commercial use without mandatory attribution.
No Unsplash+ (paid) images are used.

**Before public launch, review these points with the client:**

1. **Model releases.** Unsplash does not provide model or property releases. Images were chosen so that, where possible,
   no faces are identifiable (hands, details, venues, objects). `marketing/couple-bouquet.jpg` shows a couple with faces
   cropped out; `marketing/mandap-celebration.jpg` contains small, distant figures.
2. **Brand ownership.** Commissioned or licensed photography of Indian weddings is recommended for a premium brand.
   Replacing an image only requires swapping the file and updating alt text in `src/config/images.ts`.
3. **Attribution.** Photographer names were not recorded at download time; look them up from the source IDs below if
   attribution is desired.

| File                                   | Unsplash source ID (`images.unsplash.com/photo-…`) | Used for                             |
| -------------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `marketing/hero-henna-hands.jpg`       | `1597157639073-69284dc0fdaf`                       | Homepage hero, social preview image  |
| `marketing/rings-bouquet.jpg`          | `1465495976277-4387d4b0b4c6`                       | Hero inset, How It Works, auth pages |
| `marketing/mandap-celebration.jpg`     | `1587271407850-8d438ca9fdf2`                       | Group gifting section                |
| `marketing/holding-hands.jpg`          | `1520854221256-17451cc331bf`                       | Closing call to action               |
| `marketing/couple-bouquet.jpg`         | `1550005809-91ad75fb315f`                          | About page                           |
| `marketing/aisle-florals.jpg`          | `1469371670807-013ccf25f16a`                       | Inspiration page                     |
| `marketing/mr-mrs-sign.jpg`            | `1507504031003-b417219a0fde`                       | About page                           |
| `marketing/interior-reading-chair.jpg` | `1586023492125-27b2c045efd7`                       | Physical gifts section               |
| `categories/honeymoon-travel.jpg`      | `1514282401047-d79a71a590e8`                       | Category card                        |
| `categories/first-home.jpg`            | `1502672260266-1c1ef2d93688`                       | Category card                        |
| `categories/experiences.jpg`           | `1507608616759-54f48f0af0ee`                       | Category card                        |
| `categories/home-essentials.jpg`       | `1556911220-bff31c812dba`                          | Category card                        |
| `categories/gadgets-lifestyle.jpg`     | `1516035069371-29a1b244cc32`                       | Category card                        |
| `categories/special-dreams.jpg`        | `1515934751635-c81c6bc9a2d8`                       | Category card                        |
| `samples/singapore-honeymoon.jpg`      | `1525625293386-3f8f99389edd`                       | Sample wishlist                      |
| `samples/first-home.jpg`               | `1512917774080-9991f1c4c750`                       | Sample wishlist                      |
| `samples/coffee-machine.jpg`           | `1570222094114-d054a817e56b`                       | Sample wishlist                      |
| `samples/living-room-furniture.jpg`    | `1555041469-a586c61ea9bc`                          | Sample wishlist                      |
| `samples/dream-vacation.jpg`           | `1520250497591-112f2f40a3f4`                       | Sample wishlist                      |
| `samples/first-car.jpg`                | `1494976388531-d1058494cdd8`                       | Reserved for seed data / inspiration |
| `samples/anniversary-trip.jpg`         | `1570077188670-e3a8d69ac5ff`                       | Reserved for seed data / inspiration |
| `samples/spa-experience.jpg`           | `1540555700478-4be289fbecef`                       | Reserved for seed data / inspiration |

## Fonts

Playfair Display, Inter and Cormorant Garamond — SIL Open Font License 1.1, self-hosted via `next/font/google`.

## Icons

Lucide — ISC License.

## Fonts for generated share images

`src/assets/fonts/` — Playfair Display (500, 500 italic) and Inter (500), WOFF files from Fontsource; both under the SIL Open Font License 1.1.
