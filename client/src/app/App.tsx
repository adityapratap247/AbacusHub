import { Navigate, Route, Routes } from 'react-router-dom';
import LandingPage from '../pages/LandingPage';
import CentrePage from '../pages/CentrePage';
import { PracticeDojoPage, StudentLoginPage } from '../pages/DojoPage';
import ParentPortalPage from '../pages/ParentPortalPage';
import ArenaPage from '../pages/ArenaPage';
import RoadmapPage from '../pages/RoadmapPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/register" element={<Navigate to="/app" replace />} />
      <Route path="/app" element={<CentrePage />} />
      <Route path="/play" element={<StudentLoginPage />} />
      <Route path="/play/drill" element={<PracticeDojoPage />} />
      <Route path="/parent" element={<ParentPortalPage />} />
      <Route path="/arena" element={<ArenaPage />} />
      <Route path="/roadmap" element={<RoadmapPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
