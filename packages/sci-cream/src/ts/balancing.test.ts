import { expect, test } from "vitest";

import { FpdKey, getTsEnumStringKeys, PropKey } from "../../dist/index";

import { fpdToPropKey } from "./prop-key";
import { getWasmEnums } from "./util";

import {
  getAllBalanceableKeys,
  getAllNativeBalancingKeys,
  getTypicalBalancingKeys,
  isBalanceableKey,
} from "./balancing";

test("getAllBalanceableKeys returns valid PropKey values", () => {
  const balanceableKeys = getAllBalanceableKeys();
  expect(balanceableKeys).toContain(PropKey.MilkFat);
  expect(balanceableKeys).toContain(PropKey.MSNF);
  expect(balanceableKeys).toContain(PropKey.AbsNetPAC);
  expect(balanceableKeys).toContain(PropKey.ServingTemp);
});

test("getAllBalanceableKeys includes every FpdKey", () => {
  const balanceableKeys = getAllBalanceableKeys();
  for (const fpdKey of getTsEnumStringKeys(FpdKey)) {
    expect(balanceableKeys).toContain(fpdKey);
  }
});

test("getAllNativeBalancingKeys returns valid PropKey values", () => {
  const nativeKeys = getAllNativeBalancingKeys();
  expect(nativeKeys).toContain(PropKey.MilkFat);
  expect(nativeKeys).toContain(PropKey.MSNF);
  expect(nativeKeys).toContain(PropKey.AbsNetPAC);
});

test("getAllNativeBalancingKeys is a subset of getAllBalanceableKeys", () => {
  const balanceableKeys = getAllBalanceableKeys();
  for (const key of getAllNativeBalancingKeys()) {
    expect(balanceableKeys).toContain(key);
  }
});

test("getAllNativeBalancingKeys does not return keys with proxies", () => {
  const nativeKeys = getAllNativeBalancingKeys();

  // @todo Consider exposing proxy information from Rust/WASM
  for (const key of [PropKey.ABV, ...getTsEnumStringKeys(FpdKey)]) {
    expect(nativeKeys).not.toContain(key);
  }
});

test("getTypicalBalancingKeys returns valid PropKey values", () => {
  const typicalKeys = getTypicalBalancingKeys();
  expect(typicalKeys).toContain(PropKey.TotalFats);
  expect(typicalKeys).toContain(PropKey.MSNF);
  expect(typicalKeys).toContain(PropKey.YolkSolids);
  expect(typicalKeys).toContain(PropKey.ABV);
  expect(typicalKeys).toContain(PropKey.ServingTemp);
});

test("getTypicalBalancingKeys is a subset of getAllBalanceableKeys", () => {
  const balanceableKeys = getAllBalanceableKeys();
  for (const key of getTypicalBalancingKeys()) {
    expect(balanceableKeys).toContain(key);
  }
});

test("isBalanceableKey returns true for every key in getAllBalanceableKeys", () => {
  for (const key of getAllBalanceableKeys()) {
    expect(isBalanceableKey(key)).toBe(true);
  }
});

test("isBalanceableKey returns true for every FpdKey", () => {
  for (const key of getWasmEnums(FpdKey)) {
    expect(isBalanceableKey(fpdToPropKey(key))).toBe(true);
  }
});

test("isBalanceableKey returns true for known balanceable keys", () => {
  expect(isBalanceableKey(PropKey.MilkFat)).toBe(true);
  expect(isBalanceableKey(PropKey.MSNF)).toBe(true);
  expect(isBalanceableKey(PropKey.ABV)).toBe(true);
  expect(isBalanceableKey(PropKey.AbsNetPAC)).toBe(true);
  expect(isBalanceableKey(PropKey.ServingTemp)).toBe(true);
});
