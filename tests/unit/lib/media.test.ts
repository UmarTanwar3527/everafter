import { describe, expect, it } from "vitest"

import { fitWithin } from "@/lib/images/prepare-upload"
import { isStoragePath, isStoragePathIn, mediaUrl, storagePublicUrl } from "@/lib/media"

const SUPABASE = "https://project.supabase.co"
const WEDDING = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const FILE = "c0ffee00-0000-4000-8000-000000000001"

describe("media references", () => {
  it("recognises our storage paths only", () => {
    expect(isStoragePath(`weddings/${WEDDING}/${FILE}.webp`)).toBe(true)
    expect(isStoragePath(`users/${WEDDING}/${FILE}.jpg`)).toBe(true)
    expect(isStoragePath(`weddings/${WEDDING}/../secret.webp`)).toBe(false)
    expect(isStoragePath(`weddings/${WEDDING}/${FILE}.svg`)).toBe(false)
    expect(isStoragePath(`other/${WEDDING}/${FILE}.webp`)).toBe(false)
    expect(isStoragePath(`weddings/not-a-uuid/${FILE}.webp`)).toBe(false)
  })

  it("checks the folder a path belongs to", () => {
    const path = `weddings/${WEDDING}/${FILE}.webp`
    expect(isStoragePathIn(path, "weddings", WEDDING)).toBe(true)
    expect(isStoragePathIn(path, "weddings", FILE)).toBe(false)
    expect(isStoragePathIn(path, "users", WEDDING)).toBe(false)
  })

  it("builds public URLs for the wedding-media bucket", () => {
    expect(storagePublicUrl(`weddings/${WEDDING}/${FILE}.webp`, `${SUPABASE}/`)).toBe(
      `${SUPABASE}/storage/v1/object/public/wedding-media/weddings/${WEDDING}/${FILE}.webp`
    )
    expect(storagePublicUrl(`weddings/${WEDDING}/${FILE}.webp`, undefined)).toBeNull()
  })

  it("renders bundled site images and our storage, never arbitrary external URLs", () => {
    expect(mediaUrl("/images/samples/coffee-machine.jpg", SUPABASE)).toBe(
      "/images/samples/coffee-machine.jpg"
    )
    expect(mediaUrl(`users/${WEDDING}/${FILE}.png`, SUPABASE)).toContain("/wedding-media/users/")
    // A third-party image on a public page could track every guest who opens it.
    expect(mediaUrl("https://tracker.example.com/pixel.png", SUPABASE)).toBeNull()
    expect(mediaUrl("//evil.example.com/a.jpg", SUPABASE)).toBeNull()
    expect(mediaUrl("javascript:alert(1)", SUPABASE)).toBeNull()
    expect(mediaUrl(null, SUPABASE)).toBeNull()
    expect(mediaUrl("", SUPABASE)).toBeNull()
  })
})

describe("fitWithin (browser photo resizing)", () => {
  it("keeps small photos as they are", () => {
    expect(fitWithin(1200, 800, 2400)).toEqual({ width: 1200, height: 800 })
  })

  it("scales the longest side down, preserving the aspect ratio", () => {
    expect(fitWithin(6000, 4000, 2400)).toEqual({ width: 2400, height: 1600 })
    expect(fitWithin(3024, 4032, 2400)).toEqual({ width: 1800, height: 2400 })
  })

  it("never produces a zero dimension", () => {
    expect(fitWithin(10000, 1, 2400)).toEqual({ width: 2400, height: 1 })
  })
})
