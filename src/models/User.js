import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
{
  userId: {
    type: String,
    unique: true
  },

  name: {
    type: String,
    required: true
  },

  email: {
    type: String,
    required: true,
    unique: true
  },

  password: {
    type: String
  },

  role: {
    type: String,
    enum: ["admin", "manager", "developer", "tester"],
    required: true
  },

  department: String,

  status: {
    type: String,
    default: "active"
  }
},
{
  timestamps: true
}
);

export default mongoose.model("User", userSchema);