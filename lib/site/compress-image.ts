/**
 * Phone photos are often 5–10 MB: resize to `maxWidth` and re-encode as
 * JPEG in the browser, so uploads are quick and pages stay light.
 * Browser only.
 */
export async function compressImage(file: File, maxWidth = 2000, targetBytes = 2 * 1024 * 1024): Promise<File> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxWidth / bitmap.width)
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  for (const quality of [0.85, 0.75, 0.65]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality))
    if (blob && (blob.size <= targetBytes || quality === 0.65)) {
      return new File([blob], "photo.jpg", { type: "image/jpeg" })
    }
  }
  return file
}
