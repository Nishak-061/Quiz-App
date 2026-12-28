import express from "express";
import QandAQuiz from "../models/QandAQuiz.js";
import Quiz from "../models/Quiz.js";
import QandAResponse from "../models/QandAResponse.js";
import { protect } from "../middlewares/authMiddlewares.js";

const router = express.Router();

//Create new QandA Quiz
router.post("/create",protect, async (req, res) => {
  try {
     const owned = await Quiz.findOne({
      _id: req.body.quizId,
      createdBy: req.user._id,
    });
    if (!owned) return res.status(403).json({ message: "Not allowed" });

    const { questions, optionType, link, quizId } = req.body;

    if (!questions || !optionType) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const newQuiz = new QandAQuiz({
      questions,
      optionType,
      link,
      quizId,
    });
    await newQuiz.save();
    res
      .status(201)
      .json({ message: "Quiz created successfully", quiz: newQuiz });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Fetch Q&A quiz by link
router.get("/get-quiz/:link", async (req, res) => {
  try {
    // const link = `http://localhost:5173/qanda-quiz-interface/${req.params.link}`;
    const quiz = await QandAQuiz.findOne({ link: req.params.link });

    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found" });
    }

    const safeQuiz = quiz.toObject();

    safeQuiz.questions = safeQuiz.questions.map(
      ({ correctAnswer, ...rest }) => rest
    );

    res.status(200).json({ quiz: safeQuiz });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// Fetch full Q&A quiz for its owner (teacher edit screen) - includes correct answers
router.get("/owner-quiz/:id", protect, async (req, res) => {
  try {
    const owned = await Quiz.findOne({
      _id: req.params.id,
      createdBy: req.user._id,
    });
    if (!owned) return res.status(403).json({ message: "Not allowed" });

    const quiz = await QandAQuiz.findOne({ quizId: req.params.id });
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });

    res.status(200).json({ quiz });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// PUT - Edit Q&A Quiz
router.put("/edit/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    console.log("Received ID:", id);
    const owned = await Quiz.findOne({ _id: id, createdBy: req.user._id });
    if (!owned) return res.status(403).json({ message: "Not allowed" });

    const { questions, optionType } = req.body;
    console.log("Request Body:", req.body);

    if (!questions || !optionType) {
      return res.status(400).json({ message: "All fields are required" });
    }

    questions.forEach((question, index) => {
      if (question.timer && typeof question.timer === "number") {
        questions[index].timer = question.timer;
      }
    });

    const updatedQuiz = await QandAQuiz.findOneAndUpdate(
      { quizId: id },
      { questions, optionType, updatedAt: new Date() },
      { new: true }
    );

    if (!updatedQuiz) {
      return res.status(404).json({ message: "Quiz not found" });
    }

    res
      .status(200)
      .json({ message: "Q&A quiz updated successfully", quiz: updatedQuiz });
  } catch (error) {
    console.error("Failed to update Q&A quiz:", error);
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/analysis/:quizId", protect, async (req, res) => {
  const { quizId } = req.params;
  try {
    const quizMeta = await Quiz.findOne({ _id: quizId, createdBy: req.user._id });
    // const quizMeta = await Quiz.findById(quizId);

    if (!quizMeta) return res.status(404).json({ message: "Quiz not found" });

    const qandaData = await QandAQuiz.findOne({ quizId });
    if (!qandaData)
      return res.status(404).json({ message: "Q&A data not found" });
    const responses = await QandAResponse.find({ quizId: qandaData._id });

    const questionStats = qandaData.questions.map((q, idx) => {
      const attempts = responses.filter((r) =>
        r.answers.some((a) => a.questionIndex === idx)
      );
      const correct = attempts.filter(
        (r) => r.answers.find((a) => a.questionIndex === idx)?.isCorrect
      ).length;
      const total = attempts.length;

      return {
        question: q.question,
        options: q.options,
        correctCount: correct,
        incorrectCount: total - correct,
        totalAttempts: total,
      };
    });

    res.json({
      name: quizMeta.name,
      questions: questionStats,
      optionType: qandaData.optionType,
      createdAt: quizMeta.createdAt,
    });
  } catch (error) {
    console.error("Error fetching Q&A analysis:", error);
    res.status(500).json({ message: "Failed to fetch analysis" });
  }
});

// router.post("/save-response", async (req, res) => {
//   try {
//     const { quizId, answers } = req.body;
//     const newResponse = new QandAResponse({ quizId, answers });
//     await newResponse.save();
//     res.status(201).json({ message: "Response saved" });
//   } catch (error) {
//     console.error("Error saving response:", error);
//     res.status(500).json({ message: "Error saving response" });
//   }
// });


// Check if this name/email already attempted the quiz
router.post("/check-attempt", async (req, res) => {
  try {
    const { quizId, participant } = req.body;
    const name = String(participant || "").trim().toLowerCase();
    if (!quizId || !name) {
      return res.status(400).json({ message: "Name or email is required" });
    }
    const existing = await QandAResponse.findOne({ quizId, participant: name });
    res.json({ attempted: !!existing });
  } catch (error) {
    console.error("Error checking attempt:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Save a student's response - the SERVER checks the answers and calculates the score
router.post("/save-response", async (req, res) => {
  try {
    const { quizId, answers, participant } = req.body;
    const name = String(participant || "").trim().toLowerCase();
    if (!name) {
      return res.status(400).json({ message: "Name or email is required" });
    }

    const quiz = await QandAQuiz.findById(quizId);
    if (!quiz) return res.status(400).json({ message: "Invalid quizId" });

    const already = await QandAResponse.findOne({
      quizId: quiz._id,
      participant: name,
    });
    if (already) {
      return res
        .status(409)
        .json({ message: "This name or email has already attempted this quiz." });
    }

    const checkedAnswers = quiz.questions.map((q, index) => {
      const given = Array.isArray(answers)
        ? answers.find((a) => a.questionIndex === index)
        : null;
      const selected =
        given && Number.isInteger(given.selectedOption)
          ? given.selectedOption
          : null;

      return {
        questionIndex: index,
        selectedOption: selected,
        isCorrect: selected !== null && selected === q.correctAnswer,
      };
    });

    await new QandAResponse({
      quizId: quiz._id,
      participant: name,
      answers: checkedAnswers,
    }).save();

    const score = checkedAnswers.filter((a) => a.isCorrect).length;
    res.status(201).json({
      message: "Response saved",
      score,
      total: quiz.questions.length,
    });
  } catch (error) {
    console.error("Error saving response:", error);
    res.status(500).json({ message: "Error saving response" });
  }
});

export default router;