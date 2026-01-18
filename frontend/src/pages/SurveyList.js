import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getSurveys, createSurvey, deleteSurvey } from '../api';

function SurveyList() {
  const [surveys, setSurveys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    loadSurveys();
  }, []);

  const loadSurveys = async () => {
    try {
      const response = await getSurveys();
      setSurveys(response.data);
    } catch (error) {
      console.error('Failed to load surveys:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      const response = await createSurvey({ title: newTitle, description: '' });
      setShowModal(false);
      setNewTitle('');
      navigate(`/surveys/${response.data.id}/edit`);
    } catch (error) {
      console.error('Failed to create survey:', error);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this survey?')) return;

    try {
      await deleteSurvey(id);
      setSurveys(surveys.filter(s => s.id !== id));
    } catch (error) {
      console.error('Failed to delete survey:', error);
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
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            + New Survey
          </button>
        </div>

        {surveys.length === 0 ? (
          <div className="empty-state">
            <h3>No surveys yet</h3>
            <p>Create your first survey to get started</p>
            <button className="btn btn-primary mt-lg" onClick={() => setShowModal(true)}>
              Create Survey
            </button>
          </div>
        ) : (
          <div className="survey-grid">
            {surveys.map(survey => (
              <div key={survey.id} className="card card-hover survey-card">
                <h3 className="survey-card-title">{survey.title}</h3>
                <p className="survey-card-description">
                  {survey.description || 'No description'}
                </p>
                <div className="survey-card-meta">
                  <div className="flex gap-sm">
                    <span className={`badge ${survey.is_published ? 'badge-success' : 'badge-warning'}`}>
                      {survey.is_published ? 'Published' : 'Draft'}
                    </span>
                    <span>{survey.response_count} responses</span>
                  </div>
                  <div className="survey-card-actions">
                    <Link to={`/surveys/${survey.id}/edit`} className="btn btn-sm btn-secondary">
                      Edit
                    </Link>
                    <Link to={`/surveys/${survey.id}/responses`} className="btn btn-sm btn-secondary">
                      Responses
                    </Link>
                    <button
                      className="btn btn-sm btn-ghost"
                      onClick={() => handleDelete(survey.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {showModal && (
          <div className="modal-overlay" onClick={() => setShowModal(false)}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <h2 className="modal-title">Create New Survey</h2>
              <form onSubmit={handleCreate}>
                <div className="form-group">
                  <label className="form-label">Survey Title</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newTitle}
                    onChange={e => setNewTitle(e.target.value)}
                    placeholder="Enter survey title..."
                    autoFocus
                  />
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Create
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SurveyList;
