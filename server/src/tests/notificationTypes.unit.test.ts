// The Notification model declares its allowed types twice: once as the TypeScript union that
// callers are checked against, and once as the Mongoose `enum` that validates a save. They had
// drifted: four types the code sends (`SESSION_LINK_REQUIRED`, `SESSION_MOM_ADDED`,
// `SESSION_MOM_REMINDER`, `PAYOUT_PROCESSED`) type-checked fine and then failed validation at
// save time, so the notification was silently never created. There is now one list; these tests
// keep the schema and the list in step.
import assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const mongoose = require("mongoose");

const NotificationModule = require("../client/models/Notification");
const Notification = NotificationModule.default;
const { NOTIFICATION_TYPES } = NotificationModule;

const validate = (type: string) =>
  new Notification({
    userId: new mongoose.Types.ObjectId(),
    type,
    category: "BOOKING",
    title: "t",
    message: "m",
  }).validateSync();

describe("Notification type validation", () => {
  for (const type of [
    "SESSION_LINK_REQUIRED",
    "SESSION_MOM_ADDED",
    "SESSION_MOM_REMINDER",
    "PAYOUT_PROCESSED",
  ]) {
    it(`accepts ${type}, which the expert and coach jobs send`, () => {
      assert.equal(validate(type), undefined);
    });
  }

  it("still rejects a type that is not in the list", () => {
    const error = validate("NOT_A_REAL_TYPE");
    assert.ok(error, "an unknown type must fail validation");
    assert.ok(error.errors.type);
  });

  it("accepts every type in the shared list", () => {
    assert.ok(Array.isArray(NOTIFICATION_TYPES) && NOTIFICATION_TYPES.length > 0);
    for (const type of NOTIFICATION_TYPES) {
      assert.equal(validate(type), undefined, `${type} should validate`);
    }
  });

  it("has no duplicate types in the shared list", () => {
    assert.equal(new Set(NOTIFICATION_TYPES).size, NOTIFICATION_TYPES.length);
  });
});
