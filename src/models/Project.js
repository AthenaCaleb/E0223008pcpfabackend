import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
{
  projectId: {
    type: String,
    unique: true
  },

  title: {
    type: String,
    required: true
  },

  description: String,

  category: String,

  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },

  members: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  ],

  status: {
    type: String,
    default: "active"
  },

  startDate: Date
},
{
  timestamps: true
}
);

export default mongoose.model("Project", projectSchema);