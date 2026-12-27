// Repeat the scan to make a short computation measurable. Each bin counts
// pixels across all scans, including the opaque background under the icon.
export function histogram(pixels: Uint8ClampedArray) {
  const bins = new Uint32Array(16)
  for (let pass = 0; pass < 48; pass++) {
    for (let i = 0; i < pixels.length; i += 4) {
      const gray = (77 * pixels[i] + 150 * pixels[i + 1] + 29 * pixels[i + 2]) >> 8
      bins[gray >> 4]++
    }
  }
  return bins
}
