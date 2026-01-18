# SurveyForge

Open-source survey platform with a paid hosting business model. Free to self-host, with a managed hosted version available for a monthly fee.

## Tech Stack

- **Backend**: Django 4.2 + Django REST Framework + SQLite (dev) / PostgreSQL (prod)
- **Frontend**: React 18 + React Router + Axios
- **Styling**: Custom CSS with CSS variables (no Tailwind/Bootstrap)

## Features

- 9 question types: short text, long text, single choice, multiple choice, rating, yes/no, email, number, date
- Drag-and-drop question reordering
- Survey publishing with shareable public links
- Response analytics with visualizations
- CSV export for responses
- Editorial design aesthetic with Fraunces + DM Sans fonts

## Quick Start

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

### Frontend (separate terminal)

```bash
cd frontend
npm install
npm start
```

The frontend runs on http://localhost:3000 and proxies API requests to the Django backend on http://localhost:8000.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/surveys/` | List user's surveys |
| POST | `/api/surveys/` | Create survey |
| GET | `/api/surveys/{id}/` | Get survey detail |
| PATCH | `/api/surveys/{id}/` | Update survey |
| DELETE | `/api/surveys/{id}/` | Delete survey |
| POST | `/api/surveys/{id}/publish/` | Publish survey |
| GET | `/api/surveys/{id}/responses/` | Get responses |
| GET | `/api/surveys/{id}/analytics/` | Get analytics |
| GET | `/api/surveys/{id}/export/` | Export CSV |
| GET | `/api/public/surveys/{id}/` | Get published survey (public) |
| POST | `/api/public/surveys/{id}/submit/` | Submit response (public) |

## License

MIT
