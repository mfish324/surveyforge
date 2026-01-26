import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getSurveys, createSurvey, deleteSurvey, importSurvey } from '../api';
import { useAuth } from '../AuthContext';

function SurveyList() {
  const [surveys, setSurveys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [importFile, setImportFile] = useState(null);
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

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

  const handleImport = async (e) => {
    e.preventDefault();
    if (!importFile) return;

    setImportError('');
    setImporting(true);

    try {
      const response = await importSurvey(importFile);
      setShowImportModal(false);
      setImportFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      navigate(`/surveys/${response.data.id}/edit`);
    } catch (error) {
      setImportError(error.response?.data?.error || 'Failed to import survey');
    } finally {
      setImporting(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const validExtensions = ['.csv', '.json'];
      const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
      if (!validExtensions.includes(ext)) {
        setImportError('Please select a .csv or .json file');
        setImportFile(null);
        return;
      }
      setImportError('');
      setImportFile(file);
    }
  };

  const closeImportModal = () => {
    setShowImportModal(false);
    setImportFile(null);
    setImportError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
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
          <div className="flex gap-md" style={{ alignItems: 'center' }}>
            <span style={{ color: 'var(--color-text-muted)' }}>{user?.username}</span>
            <button className="btn btn-secondary" onClick={() => setShowImportModal(true)}>
              Import
            </button>
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              + New Survey
            </button>
            <button className="btn btn-secondary" onClick={handleLogout}>
              Logout
            </button>
          </div>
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

        {showImportModal && (
          <div className="modal-overlay" onClick={closeImportModal}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <h2 className="modal-title">Import Survey</h2>
              <form onSubmit={handleImport}>
                <div className="form-group">
                  <label className="form-label">Select File</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="form-input"
                    accept=".csv,.json"
                    onChange={handleFileChange}
                  />
                  <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', marginTop: 'var(--space-sm)' }}>
                    Supported formats: CSV, JSON
                  </p>
                </div>

                {importError && (
                  <div style={{
                    padding: 'var(--space-md)',
                    backgroundColor: '#fef2f2',
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--color-error)',
                    marginBottom: 'var(--space-lg)'
                  }}>
                    {importError}
                  </div>
                )}

                <details style={{ marginBottom: 'var(--space-lg)' }}>
                  <summary style={{ cursor: 'pointer', color: 'var(--color-text-muted)' }}>
                    File format examples
                  </summary>
                  <div style={{ marginTop: 'var(--space-md)', fontSize: '0.875rem' }}>
                    <p><strong>CSV format:</strong></p>
                    <pre style={{ background: 'var(--color-bg-secondary)', padding: 'var(--space-sm)', borderRadius: 'var(--radius-sm)', overflow: 'auto' }}>
{`question,type,required,choices
"Your name?",short_text,true,
"Satisfaction?",rating,true,
"Color?",single_choice,false,"Red|Green|Blue"`}
                    </pre>
                    <p style={{ marginTop: 'var(--space-md)' }}><strong>JSON format:</strong></p>
                    <pre style={{ background: 'var(--color-bg-secondary)', padding: 'var(--space-sm)', borderRadius: 'var(--radius-sm)', overflow: 'auto' }}>
{`{
  "title": "My Survey",
  "questions": [
    {"text": "Your name?", "type": "short_text", "required": true},
    {"text": "Color?", "type": "single_choice", "choices": ["Red", "Green"]}
  ]
}`}
                    </pre>
                  </div>
                </details>

                <div className="modal-actions">
                  <button type="button" className="btn btn-secondary" onClick={closeImportModal}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={!importFile || importing}>
                    {importing ? 'Importing...' : 'Import'}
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
