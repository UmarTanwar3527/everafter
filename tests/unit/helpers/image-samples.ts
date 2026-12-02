/** Leading bytes of real image formats (and of things that must never pass as images). */
const bytes = (...values: (number | string)[]) =>
  new Uint8Array(
    values.flatMap((value) =>
      typeof value === "string" ? [...value].map((char) => char.charCodeAt(0)) : [value]
    )
  )

export const SAMPLES = {
  jpeg: bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0x10, "JFIF"),
  png: bytes(0x89, "PNG", 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d),
  webp: bytes("RIFF", 0x24, 0, 0, 0, "WEBPVP8 "),
  avif: bytes(0, 0, 0, 0x1c, "ftyp", "avif", 0, 0, 0, 0, "avifmif1miaf"),
  avifCompatible: bytes(0, 0, 0, 0x1c, "ftyp", "mif1", 0, 0, 0, 0, "mif1avifmiaf"),
  heic: bytes(0, 0, 0, 0x18, "ftyp", "heic", 0, 0, 0, 0, "mif1heic"),
  gif: bytes("GIF89a", 1, 0),
  svg: bytes('<svg xmlns="http://www.w3.org/2000/svg">'),
  html: bytes("<!doctype html><script>"),
}
