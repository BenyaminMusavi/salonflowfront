import { afterEach, expect, it } from "vitest";
import { useTokenStore } from "./useTokenStore";

afterEach(() => {
  useTokenStore.getState().clear();
  useTokenStore.persist.clearStorage();
});

it("drops the prior tab token when logout storage omits the token property", async () => {
  useTokenStore.getState().setToken({ accessToken: "previous", refreshToken: "previous-refresh" }, true);
  localStorage.setItem(useTokenStore.persist.getOptions().name!, JSON.stringify({
    state: { isLoggedIn: false }, version: 0,
  }));

  await useTokenStore.persist.rehydrate();

  expect(useTokenStore.getState().isLoggedIn).toBe(false);
  expect(useTokenStore.getState().token).toBeUndefined();
});
