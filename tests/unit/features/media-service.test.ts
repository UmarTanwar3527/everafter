// @vitest-environment node
import { describe, expect, it, vi } from "vitest"

import { isAcceptableImage, removeReplacedImages, uploadImage } from "@/features/media/service"
import type { Db } from "@/features/weddings/service"

import {
  createFakeDb,
  FILE_ID,
  OTHER_USER_ID,
  OTHER_WEDDING_ID,
  USER_ID,
  WEDDING_ID,
} from "../helpers/fake-supabase"
import { SAMPLES } from "../helpers/image-samples"

const scope = { weddingId: WEDDING_ID, userId: USER_ID }
const weddingPhoto = `weddings/${WEDDING_ID}/${FILE_ID}.webp`
const userPhoto = `users/${USER_ID}/${FILE_ID}.webp`

describe("isAcceptableImage", () => {
  it.each([
    [null, null, true],
    ["/images/marketing/hero-henna-hands.jpg", "/images/marketing/hero-henna-hands.jpg", true], // unchanged
    [weddingPhoto, null, true],
    [userPhoto, null, true],
    [`weddings/${OTHER_WEDDING_ID}/${FILE_ID}.webp`, null, false],
    [`users/${OTHER_USER_ID}/${FILE_ID}.webp`, null, false],
    ["https://images.example.com/x.jpg", null, false],
    ["/images/marketing/hero-henna-hands.jpg", null, false], // new values must be fresh uploads
  ])("value %j (current %j) → %s", (value, current, expected) => {
    expect(isAcceptableImage(value, current, scope)).toBe(expected)
  })

  it("can be limited to the wedding folder (wishlist photos)", () => {
    expect(isAcceptableImage(userPhoto, null, scope, { allowUserFolder: false })).toBe(false)
  })
})

describe("uploadImage", () => {
  it("stores a valid photo under a random name with the detected type", async () => {
    const fake = createFakeDb()
    const file = new File([SAMPLES.png, new Uint8Array(100)], "anything.jpg", {
      type: "image/jpeg",
    })
    const result = await uploadImage(
      fake.db as unknown as Db,
      { kind: "wedding", weddingId: WEDDING_ID },
      file
    )

    expect(result.ok).toBe(true)
    const [path, , options] = fake.bucket.upload.mock.calls[0] as unknown as [
      string,
      File,
      { contentType: string; upsert: boolean },
    ]
    expect(path).toMatch(new RegExp(`^weddings/${WEDDING_ID}/[0-9a-f-]{36}\\.png$`))
    expect(options).toMatchObject({ contentType: "image/png", upsert: false })
  })

  it("rejects disguised files before anything is uploaded", async () => {
    const fake = createFakeDb()
    const file = new File([SAMPLES.html], "photo.jpg", { type: "image/jpeg" })
    const result = await uploadImage(
      fake.db as unknown as Db,
      { kind: "user", userId: USER_ID },
      file
    )
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } })
    expect(fake.bucket.upload).not.toHaveBeenCalled()
  })

  it("reports storage failures without leaking details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    const fake = createFakeDb()
    fake.bucket.upload.mockResolvedValueOnce({
      data: null,
      error: { name: "StorageApiError" },
    } as never)
    const file = new File([SAMPLES.jpeg, new Uint8Array(100)], "a.jpg")
    expect(
      await uploadImage(fake.db as unknown as Db, { kind: "user", userId: USER_ID }, file)
    ).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR" },
    })
  })
})

describe("removeReplacedImages", () => {
  it("only ever removes objects from the caller's own folders", async () => {
    const fake = createFakeDb()
    await removeReplacedImages(
      fake.db as unknown as Db,
      [
        weddingPhoto,
        userPhoto,
        null,
        "/images/samples/coffee-machine.jpg",
        `weddings/${OTHER_WEDDING_ID}/${FILE_ID}.webp`,
        `users/${OTHER_USER_ID}/${FILE_ID}.webp`,
      ],
      scope
    )
    expect(fake.bucket.remove).toHaveBeenCalledWith([weddingPhoto, userPhoto])
  })

  it("does nothing when there is nothing of ours to remove", async () => {
    const fake = createFakeDb()
    await removeReplacedImages(fake.db as unknown as Db, [null, "/images/a.jpg"], scope)
    expect(fake.bucket.remove).not.toHaveBeenCalled()
  })
})
