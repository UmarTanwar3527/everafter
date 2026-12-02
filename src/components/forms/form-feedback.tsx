import { Alert } from "@/components/ui/alert"

/** Form-level outcome shown above the fields: a server error or a "saved" confirmation. */
export function FormFeedback({
  id,
  error,
  errorTitle = "We couldn't save your changes",
  saved,
  savedMessage = "Your changes are saved.",
}: {
  id: string
  error: string | null
  errorTitle?: string
  saved?: boolean
  savedMessage?: string
}) {
  if (error) {
    return (
      <Alert id={id} variant="error" title={errorTitle}>
        {error}
      </Alert>
    )
  }
  if (saved) {
    return (
      <Alert id={id} variant="success" title="Saved">
        {savedMessage}
      </Alert>
    )
  }
  return null
}
