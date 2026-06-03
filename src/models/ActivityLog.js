import mongoose from "mongoose";

const activityLogSchema = new mongoose.Schema(
{
  logId: {
    type: String,
    unique: true,
    sparse: true
  },

  issue: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Issue",
    required: true
  },

  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },

  action: {
    type: String,
    required: true
  },

  previousStatus: {
    type: String,
    default: null
  },

  newStatus: {
    type: String,
    default: null
  },

  timestamp: {
    type: Date,
    default: Date.now
  }
},
{
  timestamps: true
}
);

export default mongoose.model("ActivityLog", activityLogSchema);
