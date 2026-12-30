import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Header from './components/Header';
import RouteEffects from './components/RouteEffects';
import ErrorBoundary from './components/ErrorBoundary';
import Spinner from './components/ui/Spinner';
import { FocusManagerProvider } from './contexts/FocusManagerContext';
import { ChatWidgetProvider } from './contexts/ChatWidgetContext';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './components/ui/ToastContext';
import FocusManagerModal from './pages/FocusManagerModal';
import ChatWidget from './components/chat/ChatWidget';

// 라우트별 code splitting — 초기 번들에서 페이지 코드를 분리한다
const MainPage = lazy(() => import('./pages/MainPage'));
const ReactLearnPage = lazy(() => import('./pages/ReactLearnPage'));
const LearningManagerPage = lazy(() => import('./pages/LearningManagerPage'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function App() {
  return (
    <AuthProvider>
    <ToastProvider>
    <FocusManagerProvider>
      <ChatWidgetProvider>
        <a href="#main-content" className="skip-link">본문으로 건너뛰기</a>
        <RouteEffects />
        <Header />
        <ErrorBoundary>
          <main id="main-content">
          <Suspense fallback={<Spinner label="페이지를 불러오는 중" />}>
            <Routes>
              <Route path="/" element={<MainPage />} />
              {/* 로드맵은 연결을 끊었다. 예전 주소로 오면 학습하기를 보여준다 */}
              <Route path="/roadmap" element={<Navigate to="/react-learn" replace />} />
              <Route path="/learning-manager" element={<LearningManagerPage />} />
              <Route path="/react-learn" element={<ReactLearnPage />} />
              <Route path="/admin" element={<AdminPanel />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
          </main>
        </ErrorBoundary>
        <FocusManagerModal />
        <ChatWidget />
      </ChatWidgetProvider>
    </FocusManagerProvider>
    </ToastProvider>
    </AuthProvider>
  );
}

export default App;
