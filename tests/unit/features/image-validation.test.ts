import { describe, expect, it } from "vitest"

import { MAX_IMAGE_BYTES, sniffImageType, validateImage } from "@/features/media/image-validation"

import { SAMPLES } from "../helpers/image-samples"

describe("image signature checks", () => {
  it.each([
    ["jpeg", "image/jpeg"],
    ["png", "image/png"],
    ["webp", "image/webp"],
    ["avif", "image/avif"],
    ["avifCompatible", "image/avif"],
  ] as const)("recognises %s", (name, type) => {
    expect(sniffImageType(SAMPLES[name])).toBe(type)
  })

  it.each(["heic", "gif", "svg", "html"] as const)("rejects %s", (name) => {
    expect(sniffImageType(SAMPLES[name])).toBeNull()
  })

  it("ignores the browser-declared type: a script renamed .jpg is rejected", () => {
    const result = validateImage({ size: 100 }, SAMPLES.html)
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } })
  })

  it("enforces the size limit and rejects empty files", () => {
    expect(validateImage({ size: MAX_IMAGE_BYTES + 1 }, SAMPLES.jpeg).ok).toBe(false)
    expect(validateImage({ size: 0 }, SAMPLES.jpeg).ok).toBe(false)
    expect(validateImage({ size: MAX_IMAGE_BYTES }, SAMPLES.jpeg)).toEqual({
      ok: true,
      data: "image/jpeg",
    })
  })
})
