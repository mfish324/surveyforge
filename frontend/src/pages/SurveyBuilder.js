import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { getSurvey, updateSurvey, publishSurvey, unpublishSurvey } from '../api';

const QUESTION_TYPES = [
  { value: 'short_text', label: 'Short Text' },
  { value: 'long_text', label: 'Long Text' },
  { value: 'single_choice', label: 'Single Choice' },
  { value: 'multiple_choice', label: 'Multiple Choice' },
  { value: 'rating', label: 'Rating (1-5)' },
  { value: 'yes_no', label: 'Yes/No' },
  { value: 'email', label: 'Email' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
];

function SortableQuestion({ question, index, onUpdate, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: question.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const hasChoices = ['single_choice', 'multiple_choice'].includes(question.question_type);

  const addChoice = () => {
    const newChoices = [...(question.choices || []), { text: '', order: question.choices?.length || 0 }];
    onUpdate({ ...question, choices: newChoices });
  };

  const updateChoice = (choiceIndex, text) => {
    const newChoices = question.choices.map((c, i) => i === choiceIndex ? { ...c, text } : c);
    onUpdate({ ...question, choices: newChoices });
  };

  const removeChoice = (choiceIndex) => {
    const newChoices = question.choices.filter((_, i) => i !== choiceIndex);
    onUpdate({ ...question, choices: newChoices });
  };

  return (
    <div ref={setNodeRef} style={style} className={`question-card ${isDragging ? 'dragging' : ''}`}>
      <div className="question-header">
        <span className="question-number">Question {index + 1}</span>
        <div className="flex gap-sm">
          <span className="drag-handle" {...attributes} {...listeners}>⋮⋮</span>
          <button className="btn btn-sm btn-ghost" onClick={() => onDelete(question.id)}>×</button>
        </div>
      </div>

      <div className="form-group">
        <input
          type="text"
          className="form-input"
          value={question.text}
          onChange={e => onUpdate({ ...question, text: e.target.value })}
          placeholder="Enter your question..."
        />
      </div>

      <div className="flex gap-md">
        <div className="form-group" style={{ flex: 1 }}>
          <select
            className="form-select"
            value={question.question_type}
            onChange={e => onUpdate({ ...question, question_type: e.target.value, choices: [] })}
          >
            {QUESTION_TYPES.map(type => (
              <option key={type.value} value={type.value}>{type.label}</option>
            ))}
          </select>
        </div>
        <label className="flex gap-sm" style={{ alignItems: 'center' }}>
          <input
            type="checkbox"
            checked={question.is_required}
            onChange={e => onUpdate({ ...question, is_required: e.target.checked })}
          />
          Required
        </label>
      </div>

      {hasChoices && (
        <div className="choice-list">
          {(question.choices || []).map((choice, choiceIndex) => (
            <div key={choiceIndex} className="choice-item">
              <input
                type="text"
                className="form-input choice-input"
                value={choice.text}
                onChange={e => updateChoice(choiceIndex, e.target.value)}
                placeholder={`Choice ${choiceIndex + 1}`}
              />
              <button className="btn btn-sm btn-ghost" onClick={() => removeChoice(choiceIndex)}>×</button>
            </div>
          ))}
          <button className="btn btn-sm btn-secondary" onClick={addChoice}>+ Add Choice</button>
        </div>
      )}
    </div>
  );
}

function SurveyBuilder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [survey, setSurvey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    loadSurvey();
  }, [id]);

  const loadSurvey = async () => {
    try {
      const response = await getSurvey(id);
      setSurvey(response.data);
    } catch (error) {
      console.error('Failed to load survey:', error);
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const questionsWithOrder = survey.questions.map((q, i) => ({ ...q, order: i }));
      await updateSurvey(id, { ...survey, questions: questionsWithOrder });
    } catch (error) {
      console.error('Failed to save survey:', error);
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    try {
      await handleSave();
      if (survey.is_published) {
        await unpublishSurvey(id);
        setSurvey({ ...survey, is_published: false });
      } else {
        await publishSurvey(id);
        setSurvey({ ...survey, is_published: true });
      }
    } catch (error) {
      console.error('Failed to publish survey:', error);
    }
  };

  const addQuestion = () => {
    const newQuestion = {
      id: `temp-${Date.now()}`,
      text: '',
      question_type: 'short_text',
      is_required: false,
      order: survey.questions.length,
      choices: [],
    };
    setSurvey({ ...survey, questions: [...survey.questions, newQuestion] });
  };

  const updateQuestion = (updatedQuestion) => {
    setSurvey({
      ...survey,
      questions: survey.questions.map(q => q.id === updatedQuestion.id ? updatedQuestion : q),
    });
  };

  const deleteQuestion = (questionId) => {
    setSurvey({
      ...survey,
      questions: survey.questions.filter(q => q.id !== questionId),
    });
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (active.id !== over.id) {
      const oldIndex = survey.questions.findIndex(q => q.id === active.id);
      const newIndex = survey.questions.findIndex(q => q.id === over.id);
      setSurvey({
        ...survey,
        questions: arrayMove(survey.questions, oldIndex, newIndex),
      });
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
          <div className="flex gap-md">
            <button className="btn btn-secondary" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button className="btn btn-primary" onClick={handlePublish}>
              {survey.is_published ? 'Unpublish' : 'Publish'}
            </button>
          </div>
        </div>

        <div className="builder-layout">
          <div className="builder-main">
            <div className="card">
              <div className="form-group">
                <label className="form-label">Survey Title</label>
                <input
                  type="text"
                  className="form-input"
                  value={survey.title}
                  onChange={e => setSurvey({ ...survey, title: e.target.value })}
                  placeholder="Enter survey title..."
                />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-textarea"
                  value={survey.description}
                  onChange={e => setSurvey({ ...survey, description: e.target.value })}
                  placeholder="Enter survey description..."
                />
              </div>
            </div>

            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={survey.questions.map(q => q.id)} strategy={verticalListSortingStrategy}>
                {survey.questions.map((question, index) => (
                  <SortableQuestion
                    key={question.id}
                    question={question}
                    index={index}
                    onUpdate={updateQuestion}
                    onDelete={deleteQuestion}
                  />
                ))}
              </SortableContext>
            </DndContext>

            <button className="btn btn-secondary" onClick={addQuestion}>
              + Add Question
            </button>
          </div>

          <div className="builder-sidebar">
            <div className="card">
              <h4 style={{ marginBottom: 'var(--space-md)' }}>Survey Link</h4>
              {survey.is_published ? (
                <>
                  <p className="text-muted" style={{ marginBottom: 'var(--space-sm)', fontSize: '0.875rem' }}>
                    Share this link with respondents:
                  </p>
                  <input
                    type="text"
                    className="form-input"
                    value={`${window.location.origin}/s/${survey.id}`}
                    readOnly
                    onClick={e => e.target.select()}
                  />
                  <a
                    href={`/s/${survey.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary mt-lg"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    Preview Survey
                  </a>
                </>
              ) : (
                <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                  Publish your survey to get a shareable link.
                </p>
              )}
            </div>

            <div className="card" style={{ marginTop: 'var(--space-lg)' }}>
              <h4 style={{ marginBottom: 'var(--space-md)' }}>Statistics</h4>
              <p><strong>{survey.response_count}</strong> responses</p>
              <Link to={`/surveys/${survey.id}/responses`} className="btn btn-secondary mt-lg" style={{ width: '100%', justifyContent: 'center' }}>
                View Responses
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SurveyBuilder;
