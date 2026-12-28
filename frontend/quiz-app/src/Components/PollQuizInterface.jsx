import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "../Styles/PollQuizInterface.css";
import axios from "axios";

const PollQuizInterface = () => {
  const { quizLink } = useParams();
  const navigate = useNavigate();
  const [pollData, setPollData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [responses, setResponses] = useState([]);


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
      return;
    }

    console.log("Fetching quiz data for:", quizLink);
    const fetchPollData = async () => {
      try {
        const response = await axios.get(
          `https://quiz-app-backend-m5sm.onrender.com/api/pollQuiz/get-quiz/${quizLink}`
        );
console.log("Fetch poll data:", response.data);
        setPollData(response.data);
      } catch (error) {
        console.error("Error fetching poll data", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPollData();
  }, [quizLink]);


  const handleStart = async () => {
    const name = participant.trim();
    if (!name) {
      setStartError("Please enter your name or email.");
      return;
    }
    setChecking(true);
    setStartError("");
    try {
      const res = await axios.post(`https://quiz-app-backend-m5sm.onrender.com/api/pollQuiz/check-attempt`, {
        quizId: pollData._id,
        participant: name,
      });
      if (res.data.attempted) {
        setStartError("This name or email has already responded to this poll.");
      } else {
        setStarted(true);
      }
    } catch (error) {
      console.error("Check attempt failed:", error);
      setStartError("Could not start the poll. Please try again.");
    } finally {
      setChecking(false);
    }
  };


  const handleOptionClick = (index) => {
    setSelectedOption(index);
  };

  const handleNextOrSubmit = async () => {
    if (selectedOption === null) {
      alert("Please select an option.");
      return;
    }

    const updatedResponses = [
      ...responses,
      {
        questionIndex: currentQuestionIndex,
        selectedOptionIndex: selectedOption,
      },
    ];
    setResponses(updatedResponses);

    if (currentQuestionIndex < pollData.questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      setSelectedOption(null);
    } else {
      try {
        await axios.post("https://quiz-app-backend-m5sm.onrender.com/api/pollQuiz/submit-response", {
          quizId: pollData._id,
          participant: participant.trim(),
          answers: updatedResponses,
        });

        localStorage.setItem(`attempted-${quizLink}`, "true");
        navigate("/thanks-poll", { replace: true });
      } catch (error) {
        console.log("Failed to submit response:", error);
        alert(
          error.response?.data?.message ||
            "Could not submit your response. Please try again."   
        );
      }
    }
  };


   if (alreadyAttempted) {
    return (
      <div style={{ textAlign: "center", marginTop: "100px", fontFamily: "Poppins, sans-serif" }}>
        <h2>You have already responded to this poll.</h2>
        <p>Thank you for participating.</p>
      </div>
    );
  }

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!pollData) {
    return <div>Poll not found</div>;
  }

  if (!started) {
    return (
      <div style={{ textAlign: "center", marginTop: "100px", fontFamily: "Poppins, sans-serif" }}>
        <h2>Before you start</h2>
        <p>Enter your name or email. You can respond to this poll only once.</p>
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
          {checking ? "Checking..." : "Start Poll"}
        </button>
        {startError && <p style={{ color: "red", marginTop: "12px" }}>{startError}</p>}
      </div>
    );
  }

  const currentQuestion = pollData.questions[currentQuestionIndex];

  return (
    <div className="poll-quiz-interface-modal">
      <div className="poll-quiz-interface-container">
        <p className="poll-quiz-interface-para-text">
          {currentQuestionIndex + 1}/{pollData.questions.length}
        </p>

        <div className="poll-quiz-interface-question-option-container">
          <h2 className="poll-quiz-interface-question">
            Q{currentQuestionIndex + 1}. {currentQuestion.question}
          </h2>
          <div
            className={`poll-quiz-interface-option-item option-count-${currentQuestion.options.length}`}
          >
            {currentQuestion.options.map((opt, idx) => (
              <div
                key={idx}
                className={`poll-quiz-interface-option ${
                  selectedOption === idx ? "selected" : ""
                }`}
                onClick={() => handleOptionClick(idx)}
              >
                {pollData.optionType === "text" && (
                  <p className="poll-quiz-interface-text-item">{opt.text}</p>
                )}
                {pollData.optionType === "image" && (
                  <img
                    src={opt.image}
                    alt={`option-${idx}`}
                    className="poll-quiz-interface-image-item"
                  />
                )}
                {pollData.optionType === "text-image" && (
                  <div className="poll-quiz-interface-text-image-item">
                    <img
                      src={opt.image}
                      alt={`option-${idx}`}
                      className="poll-quiz-interface-text-image-img"
                    />
                    <p className="poll-quiz-interface-text-image-text">
                      {opt.text}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={handleNextOrSubmit}
          className="poll-quiz-interface-next-submit-button"
        >
          {currentQuestionIndex === pollData.questions.length - 1
            ? "Submit"
            : "Next"}
        </button>
      </div>
    </div>
  );
};

export default PollQuizInterface;
