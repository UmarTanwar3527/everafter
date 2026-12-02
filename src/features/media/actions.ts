"use server"

import { authoriseUser } from "@/features/weddings/access"
import { uploadImage, type UploadedImage } from "@/features/media/service"
import { getWeddingContextForUser } from "@/features/weddings/queries"
import { fail, type ActionResult } from "@/lib/action-result"
import { isWithinRateLimit } from "@/lib/security/rate-limit"
import { createSupabaseServerClient } from "@/lib/supabase/server"

/**
 * Uploads one photo and returns its storage path; the form that owns the field saves the path.
 * Before onboarding creates the wedding (the couple photo in step 2) files go to the user's own
 * folder, afterwards to the wedding's folder. Storage policies enforce the same folders.
 */
export async function uploadImageAction(formData: FormData): Promise<ActionResult<UploadedImage>> {
  const user = await authoriseUser()
  if (!user.ok) return user

  const file = formData.get("file")
  if (!(file instanceof File)) return fail("VALIDATION_ERROR", "Please choose a photo to upload.")

  if (!(await isWithinRateLimit(`upload:${user.data.id}`, 40, 60 * 60))) {
    return fail(
      "RATE_LIMITED",
      "You've uploaded a lot of photos in a short time. Please try again later."
    )
  }

  const context = await getWeddingContextForUser(user.data.id)
  return uploadImage(
    await createSupabaseServerClient(),
    context
      ? { kind: "wedding", weddingId: context.wedding.id }
      : { kind: "user", userId: user.data.id },
    file
  )
}
