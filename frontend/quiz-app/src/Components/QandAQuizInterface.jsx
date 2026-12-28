import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import "../Styles/QandAQuizInterface.css";

// const API = "https://quiz-app-backend-m5sm.onrender.com";

const QandAQuizInterface = () => {
  const { quizLink } = useParams();
  const navigate = useNavigate();
  const [quizData, setQuizData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [timer, setTimer] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [intervalId, setIntervalId] = useState(null);
  const [selectedOptions, setSelectedOptions] = useState({});

    //start screen state
  const [participant, setParticipant] = useState("");
  const [started, setStarted] = useState(false);
  const [checking, setChecking] = useState(false);
  const [startError, setStartError] = useState("");

   const [alreadyAttempted] = useState(
    () => localStorage.getItem(`attempted-${quizLink}`) === "true"
  );

  useEffect(() => {
    if (alreadyAttempted) {
      setLoading(false); 
      return
    }
    const fetchQuiz = async () => {
      try {
        const response = await axios.get(
          `https://quiz-app-backend-m5sm.onrender.com/api/qanda/get-quiz/${quizLink}`
        );
        setQuizData(response.data.quiz);
        setLoading(false);
      } catch (error) {
        console.error("Error fetching quiz:", error);
        setLoading(false);
      }
    };

    fetchQuiz();
  }, [quizLink]);

  useEffect(() => {
    if (!quizData) return;
    const currentQ = quizData.questions[currentQuestionIndex];

    if (!currentQ) return;

    if (intervalId) {
      clearInterval(intervalId);
    }

    if (currentQ.timer && currentQ.timer > 0) {
      setTimer(currentQ.timer);

      const id = setInterval(() => {
        setTimer((prev) => {
          if (prev <= 1) {
            clearInterval(id);
            handleAutoNext();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      setIntervalId(id);

      return () => clearInterval(id);
    } else {
      setTimer(0);
    }
  }, [quizData, currentQuestionIndex, started]); 


   const handleStart = async () => {
    const name = participant.trim();
    if (!name) {
      setStartError("Please enter your name or email.");
      return;
    }
    setChecking(true);
    setStartError("");
    try {
      const res = await axios.post(`https://quiz-app-backend-m5sm.onrender.com/api/qanda/check-attempt`, {
        quizId: quizData._id,
        participant: name,
      });
      if (res.data.attempted) {
        setStartError("This name or email has already attempted this quiz.");
      } else {
        setStarted(true);
      }
    } catch (error) {
      console.error("Check attempt failed:", error);
      setStartError("Could not start the quiz. Please try again.");
    } finally {
      setChecking(false);
    }
  };


  const handleAutoNext = () => {
    setSelectedOptions((prev) => {
      if (prev[currentQuestionIndex] === undefined) {
        return { ...prev, [currentQuestionIndex]: null };
      }
      return prev;
    });

    const nextIndex = currentQuestionIndex + 1;
    if (quizData && nextIndex < quizData.questions.length) {
      setCurrentQuestionIndex(nextIndex);
    } else {
      handleSubmit();
    }
  };

  const handleOptionSelect = (optionIndex) => {
    setSelectedOptions((prev) => ({
      ...prev,
      [currentQuestionIndex]: optionIndex,
    }));
  };

  const handleNext = () => {
    if (currentQuestionIndex < quizData.questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  };

  // const handleSubmit = async () => {
  //   let answers = [];

  //   quizData.questions.forEach((question, index) => {
  //     const selected = selectedOptions[index];
  //     const correct = question.correctAnswer;

  //     answers.push({
  //       questionIndex: index,
  //       selectedOption: selected,
  //       isCorrect: selected !== undefined && selected === correct,
  //     });
  //   });

  //   try {
  //     await axios.post("https://quiz-app-backend-m5sm.onrender.com/api/qanda/save-response", {
  //       quizId: quizData._id,
  //       answers,
  //     });
  //   } catch (err) {
  //     console.error("Failed to save response", err);
  //   }

  //   localStorage.setItem(`attempted-${quizLink}`, "true")

  //   const score = answers.filter((a) => a.isCorrect).length;
  //   navigate("/score-qanda", {
  //     state: { score, total: quizData.questions.length },
  //     replace: true,
  //   });
  // };

  const handleSubmit = async () => {
    const answers = quizData.questions.map((_, index) => ({
      questionIndex: index,
      selectedOption: selectedOptions[index] ?? null,
    }));

    try {
      const res = await axios.post(
        "https://quiz-app-backend-m5sm.onrender.com/api/qanda/save-response",
        {
          quizId: quizData._id,
          participant: participant.trim(),
          answers,
        }
      );

      localStorage.setItem(`attempted-${quizLink}`, "true");

      navigate("/score-qanda", {
        state: { score: res.data.score, total: res.data.total },
        replace: true,
      });
    } catch (err) {
      console.error("Failed to save response", err);
      alert("Could not submit your answers. Please check your internet and try again.");
    }
  };

    if (alreadyAttempted) {
    return (
      <div style={{ textAlign: "center", marginTop: "100px", fontFamily: "Poppins, sans-serif" }}>
        <h2>You have already attempted this quiz.</h2>
        <p>Each student can attempt a quiz only once.</p>
      </div>
    );
  }

  if (loading) return <p>Loading...</p>;
  if (!quizData) return <p>Quiz not found!</p>;

  if (!started) {
    return (
      <div style={{ textAlign: "center", marginTop: "100px", fontFamily: "Poppins, sans-serif" }}>
        <h2>Before you start</h2>
        <p>Enter your name or email. You can attempt this quiz only once.</p>
        <input
          type="text"
          value={participant}
          onChange={(e) => setParticipant(e.target.value)}
          placeholder="Your name or email"
          style={{ padding: "10px", width: "260px", borderRadius: "8px", border: "1px solid #888" }}
        />
        <br />
        <button
          onClick={handleStart}
          disabled={checking}
          style={{ marginTop: "16px", padding: "10px 28px", borderRadius: "8px", cursor: "pointer" }}
        >
          {checking ? "Checking..." : "Start Quiz"}
        </button>
        {startError && <p style={{ color: "red", marginTop: "12px" }}>{startError}</p>}
      </div>
    );
  }


  const currentQuestion = quizData?.questions?.[currentQuestionIndex];

  if (!currentQuestion) {
    return <p>Loading next question...</p>;
  }

  return (
    <div className="qanda-quiz-interface-modal">
      <div className="qanda-quiz-interface-container">
        <div className="qanda-quiz-interface-number-time">
          <p className="qanda-quiz-interface-para-text">
            {currentQuestionIndex + 1 <= quizData.questions.length
              ? currentQuestionIndex + 1
              : quizData.questions.length}
            /{quizData.questions.length}
          </p>

          {currentQuestion && currentQuestion.timer > 0 && (
            <p className="qanda-quiz-interface-timer">
              {" "}
              {timer > 0 ? timer : "Time's up!"}
            </p>
          )}
        </div>

        {currentQuestion && (
          <div className="qanda-quiz-interface-question-option-container">
            <h2 className="qanda-quiz-interface-question">
              Q{currentQuestionIndex + 1}. {currentQuestion.question}
            </h2>
            <ul
              className={`qanda-quiz-interface-option-ul option-count-${currentQuestion.options.length}`}
            >
              {currentQuestion.options.map((opt, index) => (
                <li
                  key={index}
                  onClick={() => handleOptionSelect(index)}
                  className={`qanda-quiz-interface-option-item-list ${
                    selectedOptions[currentQuestionIndex] === index
                      ? "selected"
                      : ""
                  }`}
                >
                  {opt.image && opt.text ? (
                    <div className="qanda-quiz-interface-text-image-option-box">
                      <div className="qanda-quiz-interface-image-box">
                        <img
                          src={opt.image}
                          alt="option"
                          className="qanda-quiz-interface-image"
                        />
                      </div>
                      <div className="qanda-quiz-interface-text-box">
                        <span className="qanda-quiz-interface-option-item">
                          {opt.text}
                        </span>
                      </div>
                    </div>
                  ) : opt.image ? (
                    <img
                      src={opt.image}
                      alt="option"
                      className="qanda-quiz-interface-image"
                    />
                  ) : (
                    <span className="qanda-quiz-interface-option-item">
                      {opt.text}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="qanda-quiz-interface-next-submit-container">
          <button
            onClick={
              currentQuestionIndex < quizData.questions.length - 1
                ? handleNext
                : handleSubmit
            }
            className={
              currentQuestionIndex < quizData.questions.length - 1
                ? "qanda-quiz-interface-next-btn"
                : "qanda-quiz-interface-submit-btn"
            }
            disabled={
              currentQuestion &&
              currentQuestion.timer > 0 &&
              selectedOptions[currentQuestionIndex] === undefined
            }
          >
            {" "}
            {currentQuestionIndex < quizData.questions.length - 1
              ? "Next"
              : "Submit"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default QandAQuizInterface;
