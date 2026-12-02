import { DEFAULT_SUGGESTED_AMOUNTS } from "@/config/contributions"
import type { ItemFormValues } from "@/features/wishlist/schemas"
import type { DashboardItem, ItemType } from "@/features/wishlist/types"
import type { Paise } from "@/lib/money"
import { paiseToRupeeInput } from "@/lib/validation/rupees"

/** Initial form state for a new item; default suggestions respect the wedding's contribution limits. */
export function newItemDefaults(
  itemType: ItemType,
  limits: { minContribution: Paise; maxContribution: Paise }
): ItemFormValues {
  return {
    itemType,
    title: "",
    description: "",
    categoryId: "",
    imageUrl: null,
    isPublic: true,
    suggestedAmounts: DEFAULT_SUGGESTED_AMOUNTS.filter(
      (amount) => amount >= limits.minContribution && amount <= limits.maxContribution
    ).map(paiseToRupeeInput),
    targetAmount: "",
    allowContributions: itemType === "cash",
    allowOverfunding: false,
    productPrice: "",
    externalUrl: "",
    allowReservation: itemType === "physical",
  }
}

export function itemToFormValues(item: DashboardItem): ItemFormValues {
  return {
    itemType: item.itemType,
    title: item.title,
    description: item.description ?? "",
    categoryId: item.categoryId ?? "",
    imageUrl: item.imageUrl,
    isPublic: item.isPublic,
    suggestedAmounts: item.suggestedAmounts.map(paiseToRupeeInput),
    targetAmount: paiseToRupeeInput(item.targetAmount),
    allowContributions: item.allowContributions,
    allowOverfunding: item.allowOverfunding,
    productPrice: paiseToRupeeInput(item.productPrice),
    externalUrl: item.externalUrl ?? "",
    allowReservation: item.allowReservation,
  }
}
