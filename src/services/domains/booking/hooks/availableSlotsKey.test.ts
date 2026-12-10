import { expect, it } from "vitest";
import { availableSlotsKey } from "./availableSlotsKey";

it("keeps slots for a different service order in a different cache entry", () => {
  const slotRequest = {
    salonPublicId: "salon",
    branchPublicId: "branch",
    date: "2027-01-10",
    offeringPublicIds: ["first", "second"],
  };

  expect(availableSlotsKey.list(slotRequest)).not.toEqual(
    availableSlotsKey.list({ ...slotRequest, offeringPublicIds: ["second", "first"] })
  );
});
