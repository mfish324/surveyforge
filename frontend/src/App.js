import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import SurveyList from './pages/SurveyList';
import SurveyBuilder from './pages/SurveyBuilder';
import SurveyResponses from './pages/SurveyResponses';
import PublicSurvey from './pages/PublicSurvey';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<SurveyList />} />
        <Route path="/surveys/:id/edit" element={<SurveyBuilder />} />
        <Route path="/surveys/:id/responses" element={<SurveyResponses />} />
        <Route path="/s/:id" element={<PublicSurvey />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
