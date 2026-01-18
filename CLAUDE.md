# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Run Commands

### Backend (Django)
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver  # Runs on http://localhost:8000
```

### Frontend (React)
```bash
cd frontend
npm install
npm start  # Runs on http://localhost:3000, proxies /api to backend
```

### Running Tests
```bash
# Backend
cd backend && python manage.py test

# Frontend
cd frontend && npm test
```

## Architecture

### Backend (`/backend`)
- **surveyforge/**: Django project settings, WSGI config, root URL routing
- **surveys/**: Main app containing all survey logic
  - `models.py`: Survey, Question, Choice, Response, Answer (all use UUIDs as primary keys)
  - `serializers.py`: DRF serializers with nested question/choice handling
  - `views.py`: ViewSets for authenticated CRUD, plus public endpoints for survey-taking
  - `urls.py`: Uses drf-nested-routers for `/surveys/{id}/questions/` pattern

### Frontend (`/frontend/src`)
- **App.js**: React Router setup with 4 routes
- **api.js**: Axios client with CSRF token handling, all API functions exported
- **pages/**: Main views
  - `SurveyList.js`: Dashboard with survey cards, create modal
  - `SurveyBuilder.js`: Edit survey with drag-and-drop questions (@dnd-kit)
  - `SurveyResponses.js`: Analytics view and individual response table
  - `PublicSurvey.js`: Public-facing survey form (no auth required)
- **styles/main.css**: CSS variables for theming, component styles

### Key Patterns
- Questions support 9 types: `short_text`, `long_text`, `single_choice`, `multiple_choice`, `rating`, `yes_no`, `email`, `number`, `date`
- Choice-based questions store selected choice UUIDs in `Answer.choice_values` (JSON array)
- Text-based answers use `Answer.text_value`
- Frontend uses session authentication with CSRF tokens
- Public survey endpoints (`/api/public/`) require no authentication

## Code Style

- **Python**: PEP 8, type hints where helpful
- **JavaScript**: Functional components with hooks, no class components
- **CSS**: Use existing CSS variables from main.css, avoid inline styles except one-offs
- Keep components under ~150 lines; extract when larger
