import assert from "node:assert/strict";
import test from "node:test";
import {
  basketsForPincode,
  collectBasketProductIds,
  filterCategoryGroupProducts,
} from "./urgentDeliveryBaskets.mjs";

test("a pin inside a saved hyphen range gets that basket's merchant products", () => {
  const expanded = [];
  for (let code = 190001; code <= 190014; code += 1) expanded.push(String(code));
  const baskets = [
    { id: "range-basket", pincodes: expanded },
    { id: "other-basket", pincodes: ["190010"] },
  ];

  assert.deepEqual(
    basketsForPincode(baskets, "190007").map((basket) => basket.id),
    ["range-basket"],
  );
  assert.deepEqual(
    basketsForPincode(baskets, "190010")
      .map((basket) => basket.id)
      .sort(),
    ["other-basket", "range-basket"],
  );

  const selectedMerchantProducts = [
    { id: "store-a", user_id: "merchant-1" },
    { id: "store-b", user_id: "merchant-1" },
    { id: "other-store", user_id: "merchant-2" },
  ].filter((product) => product.user_id === "merchant-1");
  const ids = collectBasketProductIds({
    areaProductIds: [],
    merchantProducts: selectedMerchantProducts,
    categoryProducts: [],
    categoryIds: [],
    subcategories: [],
  });
  assert.deepEqual(ids.sort(), ["store-a", "store-b"]);
});

test("a pincode only receives the basket that lists it", () => {
  const baskets = [
    { id: "same-day-1", pincodes: ["19003", "19004"] },
    { id: "same-day-2", pincodes: ["14003", "14004"] },
  ];

  assert.deepEqual(
    basketsForPincode(baskets, "19004").map((basket) => basket.id),
    ["same-day-1"],
  );
  assert.deepEqual(
    basketsForPincode(baskets, "14003").map((basket) => basket.id),
    ["same-day-2"],
  );
  assert.deepEqual(basketsForPincode(baskets, "999999"), []);
  assert.deepEqual(basketsForPincode(baskets, null), []);
  assert.deepEqual(
    basketsForPincode([{ id: "everywhere", pincodes: [] }], "19004"),
    [],
  );
  assert.deepEqual(
    basketsForPincode([{ id: "everywhere", pincodes: [] }], null),
    [],
  );
});

test("merchant and category groups stay inside one basket", () => {
  const ids = collectBasketProductIds({
    areaProductIds: ["sku-1"],
    merchantProducts: [{ id: "merchant-item", user_id: "shop", subcategory_ids: ["boots"] }],
    categoryProducts: [
      { id: "sneaker", category_id: "shoes", subcategory_ids: ["sneakers"] },
      { id: "boot", category_id: "shoes", subcategory_ids: ["boots"] },
      { id: "apple", category_id: "grocery", subcategory_ids: ["fruit"] },
    ],
    categoryIds: ["shoes", "grocery"],
    subcategories: [{ id: "sneakers", category_id: "shoes" }],
  });

  assert.deepEqual(ids.sort(), ["apple", "merchant-item", "sku-1", "sneaker"].sort());
  assert.equal(ids.includes("boot"), false);
});

test("a category without a subcategory keeps the whole category", () => {
  const rows = filterCategoryGroupProducts(
    [
      { id: "a", category_id: "shoes", subcategory_ids: ["sneakers"] },
      { id: "b", category_id: "shoes", subcategory_ids: ["boots"] },
    ],
    ["shoes"],
    [],
  );
  assert.deepEqual(
    rows.map((row) => row.id),
    ["a", "b"],
  );
});
