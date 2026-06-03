import mongoose from "mongoose";

const issueSchema = new mongoose.Schema(
{
  issueId: {
    type: String,
    unique: true
  },

  title: {
    type: String,
    required: true
  },

  description: String,

  priority: {
    type: String,
    enum: ["low", "medium", "high", "critical"]
  },

  severity: String,

  status: {
    type: String,
    enum: [
      "open",
      "in-progress",
      "testing",
      "resolved",
      "closed"
    ],
    default: "open"
  },

  dueDate: Date,

  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Project"
  },

  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },

  reportedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  }
},
{
  timestamps: true
}
);

export default mongoose.model("Issue", issueSchema);