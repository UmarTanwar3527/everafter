import "server-only"

import { isAcceptableImage, removeReplacedImages } from "@/features/media/service"
import type { Db } from "@/features/weddings/service"
import type { WeddingContext } from "@/features/weddings/types"
import type { ItemValues } from "@/features/wishlist/schemas"
import type { ItemStatus } from "@/features/wishlist/types"
import { fail, ok, type ActionResult } from "@/lib/action-result"
import { formatINR } from "@/lib/money"
import { dbFailure, PG_ERROR } from "@/lib/supabase/errors"
import type { Database } from "@/types/database"

/**
 * Wishlist business rules. Runs as the signed-in member (RLS applies); the database also enforces
 * item-type consistency, positive amounts and the archive-not-delete rule for items with history.
 */

type ItemRow = Database["public"]["Tables"]["wishlist_items"]["Insert"]

const NOT_FOUND = fail("NOT_FOUND", "We couldn't find that item. It may have been removed.")

/** Maps validated form values to columns, clearing fields that do not apply to the item type. */
export function toItemColumns(values: ItemValues): Omit<ItemRow, "wedding_id" | "sort_order"> {
  const common = {
    title: values.title,
    description: values.description,
    category_id: values.categoryId,
    image_url: values.imageUrl,
    is_public: values.isPublic,
  }
  if (values.itemType === "cash") {
    return {
      ...common,
      item_type: "cash",
      target_amount: values.targetAmount,
      product_price: null,
      external_url: null,
      allow_reservation: false,
      allow_contributions: values.allowContributions,
      allow_overfunding: values.allowOverfunding,
      suggested_amounts: values.suggestedAmounts,
    }
  }
  return {
    ...common,
    item_type: "physical",
    target_amount: null,
    product_price: values.productPrice,
    external_url: values.externalUrl,
    allow_reservation: values.allowReservation,
    allow_contributions: values.allowContributions,
    allow_overfunding: false,
    suggested_amounts: values.allowContributions ? values.suggestedAmounts : [],
  }
}

/** Rules that depend on the wedding's own settings, checked before writing. */
export function checkAgainstWedding(
  values: ItemValues,
  wedding: WeddingContext["wedding"]
): ActionResult {
  const { minContribution, maxContribution } = wedding
  const outside = values.suggestedAmounts.filter(
    (amount) => amount < minContribution || amount > maxContribution
  )
  if (outside.length > 0) {
    return fail("VALIDATION_ERROR", "Please check the suggested amounts.", {
      suggestedAmounts: [
        `Suggested amounts must be between ${formatINR(minContribution)} and ${formatINR(maxContribution)} (your contribution limits).`,
      ],
    })
  }
  if (values.itemType === "cash" && values.targetAmount < minContribution) {
    return fail("VALIDATION_ERROR", "Please check the target amount.", {
      targetAmount: [
        `The target must be at least your minimum contribution (${formatINR(minContribution)}).`,
      ],
    })
  }
  return ok(undefined)
}

async function nextSortOrder(db: Db, weddingId: string): Promise<ActionResult<number>> {
  const { data, error } = await db
    .from("wishlist_items")
    .select("sort_order")
    .eq("wedding_id", weddingId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) return dbFailure(error, "nextSortOrder")
  return ok((data?.sort_order ?? 0) + 10)
}

export async function createItem(
  db: Db,
  { wedding }: WeddingContext,
  userId: string,
  values: ItemValues
): Promise<ActionResult<{ itemId: string }>> {
  // Item photos always live in the wedding's folder (the database check allows no other storage path).
  if (
    !isAcceptableImage(
      values.imageUrl,
      null,
      { weddingId: wedding.id, userId },
      { allowUserFolder: false }
    )
  ) {
    return fail("VALIDATION_ERROR", "Please upload that photo again.", {
      imageUrl: ["The photo could not be verified. Please upload it again."],
    })
  }
  const rules = checkAgainstWedding(values, wedding)
  if (!rules.ok) return rules

  const order = await nextSortOrder(db, wedding.id)
  if (!order.ok) return order

  const { data, error } = await db
    .from("wishlist_items")
    .insert({
      ...toItemColumns(values),
      wedding_id: wedding.id,
      sort_order: order.data,
      status: "active",
    })
    .select("id")
    .single()
  if (error) return dbFailure(error, "createItem")
  return ok({ itemId: data.id })
}

async function loadItem(db: Db, weddingId: string, itemId: string) {
  return db
    .from("wishlist_items")
    .select("id, item_type, image_url, status")
    .eq("id", itemId)
    .eq("wedding_id", weddingId)
    .maybeSingle()
}

export async function updateItem(
  db: Db,
  { wedding }: WeddingContext,
  userId: string,
  itemId: string,
  values: ItemValues
): Promise<ActionResult<{ itemId: string }>> {
  const existing = await loadItem(db, wedding.id, itemId)
  if (existing.error) return dbFailure(existing.error, "updateItem.load")
  if (!existing.data) return NOT_FOUND
  if (existing.data.item_type !== values.itemType) {
    return fail("VALIDATION_ERROR", "An item's type can't be changed. Create a new item instead.")
  }

  const scope = { weddingId: wedding.id, userId }
  if (
    !isAcceptableImage(values.imageUrl, existing.data.image_url, scope, { allowUserFolder: false })
  ) {
    return fail("VALIDATION_ERROR", "Please upload that photo again.", {
      imageUrl: ["The photo could not be verified. Please upload it again."],
    })
  }
  const rules = checkAgainstWedding(values, wedding)
  if (!rules.ok) return rules

  // The type is fixed after creation (and not updatable by the API role).
  const columns: Database["public"]["Tables"]["wishlist_items"]["Update"] = toItemColumns(values)
  delete columns.item_type
  const { data, error } = await db
    .from("wishlist_items")
    .update(columns)
    .eq("id", itemId)
    .eq("wedding_id", wedding.id)
    .select("id")
    .maybeSingle()
  if (error) return dbFailure(error, "updateItem")
  if (!data) return NOT_FOUND

  if (values.imageUrl !== existing.data.image_url) {
    await removeReplacedImages(db, [existing.data.image_url], scope)
  }
  return ok({ itemId })
}

export async function setItemStatus(
  db: Db,
  { wedding }: Pick<WeddingContext, "wedding">,
  itemId: string,
  status: ItemStatus
): Promise<ActionResult> {
  const { data, error } = await db
    .from("wishlist_items")
    .update({ status })
    .eq("id", itemId)
    .eq("wedding_id", wedding.id)
    .select("id")
    .maybeSingle()
  if (error) return dbFailure(error, "setItemStatus")
  return data ? ok(undefined) : NOT_FOUND
}

/**
 * Deletes an item that has no money or reservations attached; otherwise archives it, because
 * financial history must never be removed. The database guard makes this safe under races.
 */
export async function removeItem(
  db: Db,
  { wedding }: WeddingContext,
  userId: string,
  itemId: string
): Promise<ActionResult<{ outcome: "deleted" | "archived" }>> {
  const existing = await loadItem(db, wedding.id, itemId)
  if (existing.error) return dbFailure(existing.error, "removeItem.load")
  if (!existing.data) return NOT_FOUND

  const { data, error } = await db
    .from("wishlist_items")
    .delete()
    .eq("id", itemId)
    .eq("wedding_id", wedding.id)
    .select("id")
    .maybeSingle()

  if (error?.code === PG_ERROR.foreignKeyViolation) {
    const archived = await setItemStatus(db, { wedding }, itemId, "archived")
    return archived.ok ? ok({ outcome: "archived" }) : archived
  }
  if (error) return dbFailure(error, "removeItem")
  if (!data) return NOT_FOUND

  await removeReplacedImages(db, [existing.data.image_url], { weddingId: wedding.id, userId })
  return ok({ outcome: "deleted" })
}

/** Saves a new display order in one atomic database call. */
export async function reorderItems(
  db: Db,
  { wedding }: WeddingContext,
  itemIds: string[]
): Promise<ActionResult> {
  const { error } = await db.rpc("reorder_wishlist_items", {
    p_wedding_id: wedding.id,
    p_item_ids: itemIds,
  })
  if (error?.code === PG_ERROR.noDataFound || error?.code === PG_ERROR.invalidParameter) {
    return fail("CONFLICT", "Your wishlist changed in the meantime. Please refresh and try again.")
  }
  if (error) return dbFailure(error, "reorderItems")
  return ok(undefined)
}
