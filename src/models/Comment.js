import mongoose from "mongoose";

const commentSchema = new mongoose.Schema(
{
  commentId: {
    type: String,
    unique: true
  },

  message: {
    type: String,
    required: true
  },

  issue: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Issue"
  },

  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
}
);

export default mongoose.model("Comment", commentSchema);