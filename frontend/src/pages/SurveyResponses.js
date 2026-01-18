import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getSurvey, getSurveyResponses, getSurveyAnalytics, exportSurveyCSV } from '../api';

function SurveyResponses() {
  const { id } = useParams();
  const [survey, setSurvey] = useState(null);
  const [responses, setResponses] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('analytics');

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      const [surveyRes, responsesRes, analyticsRes] = await Promise.all([
        getSurvey(id),
        getSurveyResponses(id),
        getSurveyAnalytics(id),
      ]);
      setSurvey(surveyRes.data);
      setResponses(responsesRes.data);
      setAnalytics(analyticsRes.data);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const response = await exportSurveyCSV(id);
      const blob = new Blob([response.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${survey.title}_responses.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export:', error);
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

  return (
    <div className="page">
      <div className="container">
        <div className="header">
          <Link to="/" className="logo">SurveyForge</Link>
          <Link to={`/surveys/${id}/edit`} className="btn btn-secondary">
            Back to Editor
          </Link>
        </div>

        <div className="responses-header">
          <div>
            <h1>{survey.title}</h1>
            <p className="text-muted">{analytics.total_responses} responses</p>
          </div>
          <div className="flex gap-md">
            <div className="flex gap-sm">
              <button
                className={`btn ${view === 'analytics' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setView('analytics')}
              >
                Analytics
              </button>
              <button
                className={`btn ${view === 'individual' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setView('individual')}
              >
                Individual
              </button>
            </div>
            <button className="btn btn-secondary" onClick={handleExport}>
              Export CSV
            </button>
          </div>
        </div>

        {analytics.total_responses === 0 ? (
          <div className="empty-state">
            <h3>No responses yet</h3>
            <p>Share your survey to start collecting responses.</p>
            {survey.is_published && (
              <div className="mt-lg">
                <input
                  type="text"
                  className="form-input"
                  style={{ maxWidth: '400px', margin: '0 auto' }}
                  value={`${window.location.origin}/s/${survey.id}`}
                  readOnly
                  onClick={e => e.target.select()}
                />
              </div>
            )}
          </div>
        ) : view === 'analytics' ? (
          <div>
            <div className="stats-grid">
              <div className="card stat-card">
                <div className="stat-value">{analytics.total_responses}</div>
                <div className="stat-label">Total Responses</div>
              </div>
            </div>

            {analytics.questions.map(question => (
              <div key={question.id} className="card mb-lg">
                <h3 style={{ marginBottom: 'var(--space-md)' }}>{question.text}</h3>

                {question.choice_counts && (
                  <div>
                    {Object.entries(question.choice_counts).map(([choice, count]) => (
                      <div key={choice} className="flex-between" style={{ marginBottom: 'var(--space-sm)' }}>
                        <span>{choice}</span>
                        <div className="flex gap-sm" style={{ alignItems: 'center' }}>
                          <div
                            style={{
                              width: `${Math.max(20, (count / analytics.total_responses) * 200)}px`,
                              height: '8px',
                              backgroundColor: 'var(--color-primary)',
                              borderRadius: 'var(--radius-sm)',
                            }}
                          />
                          <span className="text-muted">{count} ({Math.round((count / analytics.total_responses) * 100)}%)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {question.type === 'rating' && (
                  <div>
                    <p><strong>Average:</strong> {question.average.toFixed(1)} / 5</p>
                    <p className="text-muted">{question.count} ratings</p>
                  </div>
                )}

                {question.type === 'yes_no' && (
                  <div className="flex gap-md">
                    <div className="card stat-card" style={{ flex: 1 }}>
                      <div className="stat-value" style={{ color: 'var(--color-success)' }}>{question.yes_count}</div>
                      <div className="stat-label">Yes</div>
                    </div>
                    <div className="card stat-card" style={{ flex: 1 }}>
                      <div className="stat-value" style={{ color: 'var(--color-error)' }}>{question.no_count}</div>
                      <div className="stat-label">No</div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="card">
            <table className="response-table">
              <thead>
                <tr>
                  <th>Submitted</th>
                  {survey.questions.map(q => (
                    <th key={q.id}>{q.text}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {responses.map(response => (
                  <tr key={response.id}>
                    <td>{new Date(response.submitted_at).toLocaleString()}</td>
                    {survey.questions.map(q => {
                      const answer = response.answers.find(a => a.question === q.id);
                      return (
                        <td key={q.id}>
                          {answer
                            ? answer.choice_values?.length > 0
                              ? answer.choice_values.map(cv => {
                                  const choice = q.choices?.find(c => c.id === cv);
                                  return choice?.text || cv;
                                }).join(', ')
                              : answer.text_value
                            : '-'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default SurveyResponses;
