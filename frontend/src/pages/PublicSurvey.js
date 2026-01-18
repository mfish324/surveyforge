import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { getPublicSurvey, submitResponse } from '../api';

function PublicSurvey() {
  const { id } = useParams();
  const [survey, setSurvey] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadSurvey();
  }, [id]);

  const loadSurvey = async () => {
    try {
      const response = await getPublicSurvey(id);
      setSurvey(response.data);
      const initialAnswers = {};
      response.data.questions.forEach(q => {
        if (q.question_type === 'multiple_choice') {
          initialAnswers[q.id] = [];
        } else {
          initialAnswers[q.id] = '';
        }
      });
      setAnswers(initialAnswers);
    } catch (error) {
      setError('Survey not found or not published.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const missingRequired = survey.questions.filter(q => {
      if (!q.is_required) return false;
      const answer = answers[q.id];
      if (Array.isArray(answer)) return answer.length === 0;
      return !answer;
    });

    if (missingRequired.length > 0) {
      setError('Please answer all required questions.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const formattedAnswers = survey.questions.map(q => {
        const answer = answers[q.id];
        if (q.question_type === 'single_choice') {
          return {
            question: q.id,
            text_value: '',
            choice_values: answer ? [answer] : [],
          };
        } else if (q.question_type === 'multiple_choice') {
          return {
            question: q.id,
            text_value: '',
            choice_values: answer || [],
          };
        } else {
          return {
            question: q.id,
            text_value: String(answer || ''),
            choice_values: [],
          };
        }
      });

      await submitResponse(id, { answers: formattedAnswers });
      setSubmitted(true);
    } catch (error) {
      setError('Failed to submit response. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateAnswer = (questionId, value) => {
    setAnswers({ ...answers, [questionId]: value });
  };

  const toggleChoice = (questionId, choiceId) => {
    const current = answers[questionId] || [];
    if (current.includes(choiceId)) {
      updateAnswer(questionId, current.filter(c => c !== choiceId));
    } else {
      updateAnswer(questionId, [...current, choiceId]);
    }
  };

  if (loading) {
    return (
      <div className="page">
        <div className="container">
          <div className="loading">Loading...</div>
        </div>
      </div>
    );
  }

  if (error && !survey) {
    return (
      <div className="page">
        <div className="container public-survey">
          <div className="card text-center">
            <h2>Survey Not Found</h2>
            <p className="text-muted mt-lg">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="page">
        <div className="container public-survey">
          <div className="success-page">
            <div className="success-icon">✓</div>
            <h2>Thank you!</h2>
            <p className="text-muted mt-lg">Your response has been submitted successfully.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="container public-survey">
        <div className="survey-header">
          <h1 className="survey-title">{survey.title}</h1>
          {survey.description && (
            <p className="survey-description">{survey.description}</p>
          )}
        </div>

        {error && (
          <div className="card" style={{ backgroundColor: '#fef2f2', borderColor: 'var(--color-error)', marginBottom: 'var(--space-lg)' }}>
            <p style={{ color: 'var(--color-error)' }}>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {survey.questions.map((question, index) => (
            <div key={question.id} className="question-wrapper card">
              <p className="question-text">
                {index + 1}. {question.text}
                {question.is_required && <span className="required-mark"> *</span>}
              </p>

              {question.question_type === 'short_text' && (
                <input
                  type="text"
                  className="form-input"
                  value={answers[question.id] || ''}
                  onChange={e => updateAnswer(question.id, e.target.value)}
                  placeholder="Your answer..."
                />
              )}

              {question.question_type === 'long_text' && (
                <textarea
                  className="form-textarea"
                  value={answers[question.id] || ''}
                  onChange={e => updateAnswer(question.id, e.target.value)}
                  placeholder="Your answer..."
                />
              )}

              {question.question_type === 'email' && (
                <input
                  type="email"
                  className="form-input"
                  value={answers[question.id] || ''}
                  onChange={e => updateAnswer(question.id, e.target.value)}
                  placeholder="your@email.com"
                />
              )}

              {question.question_type === 'number' && (
                <input
                  type="number"
                  className="form-input"
                  value={answers[question.id] || ''}
                  onChange={e => updateAnswer(question.id, e.target.value)}
                  placeholder="0"
                />
              )}

              {question.question_type === 'date' && (
                <input
                  type="date"
                  className="form-input"
                  value={answers[question.id] || ''}
                  onChange={e => updateAnswer(question.id, e.target.value)}
                />
              )}

              {question.question_type === 'single_choice' && (
                <div className="radio-group">
                  {question.choices.map(choice => (
                    <label key={choice.id} className="radio-option">
                      <input
                        type="radio"
                        name={question.id}
                        checked={answers[question.id] === choice.id}
                        onChange={() => updateAnswer(question.id, choice.id)}
                      />
                      {choice.text}
                    </label>
                  ))}
                </div>
              )}

              {question.question_type === 'multiple_choice' && (
                <div className="checkbox-group">
                  {question.choices.map(choice => (
                    <label key={choice.id} className="checkbox-option">
                      <input
                        type="checkbox"
                        checked={(answers[question.id] || []).includes(choice.id)}
                        onChange={() => toggleChoice(question.id, choice.id)}
                      />
                      {choice.text}
                    </label>
                  ))}
                </div>
              )}

              {question.question_type === 'rating' && (
                <div className="rating-group">
                  {[1, 2, 3, 4, 5].map(rating => (
                    <button
                      key={rating}
                      type="button"
                      className={`rating-btn ${answers[question.id] === String(rating) ? 'selected' : ''}`}
                      onClick={() => updateAnswer(question.id, String(rating))}
                    >
                      {rating}
                    </button>
                  ))}
                </div>
              )}

              {question.question_type === 'yes_no' && (
                <div className="yes-no-group">
                  <button
                    type="button"
                    className={`yes-no-btn ${answers[question.id] === 'yes' ? 'selected' : ''}`}
                    onClick={() => updateAnswer(question.id, 'yes')}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    className={`yes-no-btn ${answers[question.id] === 'no' ? 'selected' : ''}`}
                    onClick={() => updateAnswer(question.id, 'no')}
                  >
                    No
                  </button>
                </div>
              )}
            </div>
          ))}

          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%', justifyContent: 'center', padding: 'var(--space-md)' }}>
            {submitting ? 'Submitting...' : 'Submit'}
          </button>
        </form>

        <p className="text-center text-muted mt-lg" style={{ fontSize: '0.875rem' }}>
          Powered by SurveyForge
        </p>
      </div>
    </div>
  );
}

export default PublicSurvey;
