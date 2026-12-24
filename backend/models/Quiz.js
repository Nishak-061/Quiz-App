import mongoose from "mongoose";

const quizSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },

  type: {
    type: String,
    enum: ["Q&A", "Poll"],
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId, 
    ref: "User", 
    required: true,
  },
});

export default mongoose.model("Quiz", quizSchema);
