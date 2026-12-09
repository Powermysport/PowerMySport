import mongoose, { Document, Model, Schema } from "mongoose";

/**
 * The one list of notification types. The TypeScript type below and the Mongoose `enum` on the
 * schema are both derived from it, so a type that type-checks can no longer fail validation at
 * save time. (They used to be two hand-written lists that had drifted apart, so notifications of
 * the session-link, session-notes and expert-payout kinds were silently never created.)
 */
export const NOTIFICATION_TYPES = [
  "FRIEND_REQUEST",
  "FRIEND_REQUEST_ACCEPTED",
  "FRIEND_REQUEST_DECLINED",
  "FRIEND_REMOVED",
  "BOOKING_INVITATION",
  "BOOKING_CONFIRMED",
  "BOOKING_CANCELLED",
  "BOOKING_STATUS_UPDATED",
  "BOOKING_REMINDER",
  "SESSION_LINK_REQUIRED",
  "SESSION_MOM_ADDED",
  "SESSION_MOM_REMINDER",
  "INVITATION_EXPIRY",
  "PAYMENT_FAILED",
  "PAYMENT_CONFIRMED",
  "PAYMENT_REFUND",
  "PAYMENT_SPLIT_RECEIVED",
  "PAYOUT_PROCESSED",
  "REVIEW_POSTED",
  "REVIEW_RESPONSE",
  "REVIEW_REMINDER",
  "COACH_VERIFICATION_PENDING",
  "COACH_VERIFICATION_REVIEW",
  "COACH_VERIFICATION_VERIFIED",
  "COACH_VERIFICATION_REJECTED",
  "VENUE_APPROVAL_PENDING",
  "VENUE_APPROVAL_APPROVED",
  "VENUE_APPROVAL_REJECTED",
  "VENUE_MARKED_FOR_REVIEW",
  "ACADEMY_APPROVED",
  "ACADEMY_REJECTED",
  "DISPUTE_FILED",
  "DISPUTE_RESOLVED",
  "MESSAGE_RECEIVED",
  "PLAN_CHECKIN",
  "EXPERIENCE_NUDGE",
  "RANKING_DIGEST",
  "OPPORTUNITY_ALERT",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/**
 * "RANKING" is its own category rather than being folded into an existing one.
 * The categories drive how the notification centre groups things, and a ranking
 * update is not social, not a booking and not administrative — filing it under
 * any of those would put a child's standing in a list a parent scrolls past.
 *
 * "PLAN" is the same call for plan check-ins ("how did the trial go?"). They
 * rode in BOOKING by default and showed up under a "Booking" badge for a nudge
 * that has nothing to do with a booking.
 */
export type NotificationCategory =
  | "SOCIAL"
  | "BOOKING"
  | "Admin"
  | "REVIEW"
  | "PAYMENT"
  | "COMMUNITY"
  | "RANKING"
  | "PLAN"
  | "OPPORTUNITY";

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  type: NotificationType;
  category: NotificationCategory;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  expiresAt?: Date;
  deletedAt?: Date;
}

// Query helpers interface
interface NotificationQueryHelpers {
  active(
    this: mongoose.Query<any, any, NotificationQueryHelpers>
  ): mongoose.Query<any, any, NotificationQueryHelpers>;
}

const notificationSchema = new Schema<INotification, {}, {}, NotificationQueryHelpers>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [...NOTIFICATION_TYPES],
      required: true,
    },
    category: {
      type: String,
      enum: [
        "SOCIAL",
        "BOOKING",
        "Admin",
        "REVIEW",
        "PAYMENT",
        "COMMUNITY",
        "RANKING",
        "PLAN",
        "OPPORTUNITY",
      ],
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: true,
      maxlength: 1000,
    },
    data: {
      type: Schema.Types.Mixed,
      default: {},
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days from creation
      // Don't add index: true here - we define a TTL index below
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for efficient queries
notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, category: 1, createdAt: -1 });
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index

// Soft delete query helper
notificationSchema.query.active = function (
  this: mongoose.Query<any, any, NotificationQueryHelpers>
) {
  return this.where({ deletedAt: null });
};

const Notification: Model<INotification> =
  mongoose.models.Notification || mongoose.model<INotification>("Notification", notificationSchema);

export default Notification;
