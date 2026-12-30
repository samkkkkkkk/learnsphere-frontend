import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import MarkdownRenderer from '../components/MarkdownRenderer';
import LessonChatPanel from '../components/chat/LessonChatPanel';
import { fetchLessonIndex, fetchLessonDetail } from '../api/lessonApi';
import type { LessonDetail, LessonIndex } from '../api/lessonApi';
import Skeleton from '../components/ui/Skeleton';
import Modal from '../components/ui/Modal';
import Breadcrumb from '../components/ui/Breadcrumb';
import Quiz from '../components/Quiz';
import {
  getQuizProgress, listGuestQuizLessonIds, moveGuestQuiz, QUIZ_PROGRESS_EVENT, removeGuestQuiz,
} from '../components/quizProgress';
import * as learningApi from '../api/learningApi';
import { useAuth } from '../contexts/AuthContext';
import './ReactLearnPage.css';

// 학습 수준을 위한 타입 정의
// MainPage의 과목 목록을 반영
const topics = [
  { key: 'react', label: 'React', desc: '프론트엔드 라이브러리', available: true, hasLevels: true },
  { key: 'python', label: 'Python', desc: '프로그래밍 언어', available: false, hasLevels: false },
];
type Level = '초급' | '중급' | '고급';

/**
 * React 학습 자료 생성기 메인 UI 컴포넌트
 */
// 마지막 학습 위치 저장 키
const LAST_LESSON_KEY = 'learnsphere.lastLesson';
// 퀴즈 기록을 계정별로 나누기 전 버전이 남긴 표시. 있으면 키에 계정이 없는 기록이
// 누구 것인지 알 수 없다 (로그인한 사용자의 기록도 같은 키에 저장했다).
const LEGACY_QUIZ_MARKER = 'learnsphere.quiz.uploaded';

/**
 * 로그인하지 않고 푼 퀴즈 기록을 이 계정으로 옮긴다. 서버에 올린 기록이 있으면 true.
 *
 * 서버에 올린 뒤에만 로컬 기록을 옮긴다. 실패하면 그대로 남아 다음 방문에 다시 시도한다.
 */
async function claimGuestQuizzes(
  userId: number,
  serverItems: learningApi.LessonProgressItem[],
): Promise<boolean> {
  const isLegacy = localStorage.getItem(LEGACY_QUIZ_MARKER) !== null;
  const mine: learningApi.LessonProgressItem[] = [];
  const worse: number[] = [];

  for (const lessonId of listGuestQuizLessonIds()) {
    const progress = getQuizProgress(`lesson-${lessonId}`);
    if (!progress) continue;
    const saved = serverItems.find(item => item.lesson_id === lessonId);
    if (isLegacy) {
      // 서버에 있는 이 계정의 기록과 같을 때만 이 계정의 것으로 본다
      if (saved && saved.done === progress.done && saved.correct === progress.correct
        && saved.total === progress.total) {
        moveGuestQuiz(lessonId, userId);
      }
    } else if (saved && saved.done > progress.done) {
      worse.push(lessonId); // 계정에 더 많이 푼 기록이 있다
    } else {
      mine.push({ lesson_id: lessonId, ...progress });
    }
  }

  if (mine.length > 0) await learningApi.importLessonProgress(mine);
  mine.forEach(item => moveGuestQuiz(item.lesson_id, userId));
  worse.forEach(removeGuestQuiz);
  if (listGuestQuizLessonIds().length === 0) localStorage.removeItem(LEGACY_QUIZ_MARKER);
  window.dispatchEvent(new CustomEvent(QUIZ_PROGRESS_EVENT));
  return mine.length > 0;
}

function loadLastLesson(): { level: Level; lessonId: number } | null {
  try {
    return JSON.parse(localStorage.getItem(LAST_LESSON_KEY) ?? 'null');
  } catch {
    return null;
  }
}

/** 레슨 제목이 보이도록 화면을 옮긴다. 이미 화면 위쪽에 보이면 그대로 둔다. */
function scrollToLesson(lesson: HTMLElement | null) {
  if (!lesson) return;
  // 상단 메뉴는 화면에 붙어 있고 폭에 따라 높이가 다르다
  const headerHeight = document.querySelector('.header')?.getBoundingClientRect().height ?? 0;
  const { top } = lesson.getBoundingClientRect();
  if (top >= headerHeight && top < window.innerHeight / 2) return;
  window.scrollTo(0, window.scrollY + top - headerHeight - 16);
}

function saveLastLesson(level: Level, lessonId: number) {
  localStorage.setItem(LAST_LESSON_KEY, JSON.stringify({ level, lessonId }));
}

/**
 * 다른 화면이 이 페이지로 넘어올 때 실어 보내는 값.
 * level: 로드맵에서 고른 레벨 / lessonId: 열어 달라는 레슨 (챗 출처 칩)
 */
type LearnLocationState = { level?: Level; lessonId?: number } | null;

export default function ReactLearn() {
  const navigate = useNavigate();
  const location = useLocation();
  // 우선순위: 로드맵에서 넘어온 레벨 > 마지막 학습 위치 > 초급
  const lastLesson = loadLastLesson();
  const initialLevel =
    (location.state as LearnLocationState)?.level ?? lastLesson?.level ?? '초급';
  // 컴포넌트의 상태 관리
  const [selectedTopic, setSelectedTopic] = useState<string>('react');
  const [level, setLevel] = useState<Level>(initialLevel);
  const [lessonIndex, setLessonIndex] = useState<LessonIndex | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<LessonDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLessonLoading, setIsLessonLoading] = useState<boolean>(false);
  // 레슨을 연달아 누르면 응답 순서가 뒤바뀔 수 있다. 마지막 요청의 응답만 화면에 반영한다
  const lessonRequestRef = useRef(0);
  const lessonDetailRef = useRef<HTMLDivElement>(null);
  // 사용자가 고른 레슨이 열리면 제목으로 이동한다 (화면에 처음 들어왔을 때는 옮기지 않는다)
  const scrollOnLoadRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  // 튜터 패널을 연 레슨의 id (닫혀 있으면 null). 패널은 그 레슨에 묶여 있다.
  const [lessonChatFor, setLessonChatFor] = useState<number | null>(null);
  // 레슨이 바뀌면 — 목록 선택·이전/다음·레벨 변경 등 어느 경로든 — 패널을 닫는다.
  // effect가 아니라 렌더 중에 맞춘다. effect로 닫으면 패널이 새 레슨으로 한 번
  // 마운트되면서 그 레슨의 대화 세션을 쓸데없이 만든다.
  if (lessonChatFor !== null && lessonChatFor !== selectedLesson?.id) {
    setLessonChatFor(null);
  }
  const isLessonChatOpen = lessonChatFor !== null;
  // 튜터가 열린 동안에는 본문 폭을 지키려고 레슨 목록을 접는다. 사용자가 다시 펼치면 true.
  const [showListWithChat, setShowListWithChat] = useState(false);
  const openLessonChat = (lessonId: number) => {
    setShowListWithChat(false);
    setLessonChatFor(lessonId);
  };
  // 퀴즈 진도가 바뀌면 레슨 목록 완료 뱃지를 다시 그린다
  const [quizVersion, setQuizVersion] = useState(0);

  useEffect(() => {
    const onQuizUpdate = () => setQuizVersion(v => v + 1);
    window.addEventListener(QUIZ_PROGRESS_EVENT, onQuizUpdate);
    return () => window.removeEventListener(QUIZ_PROGRESS_EVENT, onQuizUpdate);
  }, []);

  const { user } = useAuth();
  // 서버에 저장된 레슨별 완료 여부 — 다른 기기의 기록도 뱃지에 반영된다
  const [serverCompleted, setServerCompleted] = useState<Record<number, boolean> | null>(null);

  useEffect(() => {
    if (!user) {
      setServerCompleted(null);
      return;
    }
    let cancelled = false;
    const load = async () => {
      try {
        let list = await learningApi.fetchLessonProgress();
        if (cancelled) return;
        if (await claimGuestQuizzes(user.id, list)) {
          list = await learningApi.fetchLessonProgress();
        }
        if (!cancelled) {
          setServerCompleted(Object.fromEntries(
            list.map(p => [p.lesson_id, p.completed])));
        }
      } catch {
        // 서버 조회 실패 시 로컬 기록만으로 뱃지를 그린다
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [user]);

  // 뱃지: 이 브라우저 기록(즉시 반영) 또는 서버 기록(다른 기기 포함)
  const isLessonCompleted = (lessonId: number) =>
    (getQuizProgress(`lesson-${lessonId}`, user?.id)?.completed ?? false) ||
    (serverCompleted?.[lessonId] ?? false);

  /**
   * 레슨 인덱스를 로드하는 함수
   */
  const loadLessonIndex = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const index = await fetchLessonIndex();
      setLessonIndex(index);
    } catch (err) {
      setError('레슨 목록을 불러오는데 실패했습니다.');
      console.error('레슨 인덱스 로드 실패:', err);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * 특정 레슨을 로드하는 함수
   */
  const loadLessonDetail = async (lessonId: number) => {
    const request = ++lessonRequestRef.current;
    const isLatest = () => request === lessonRequestRef.current;
    try {
      setIsLessonLoading(true);
      setError(null);
      const lesson = await fetchLessonDetail(lessonId);
      if (!isLatest()) return;
      setSelectedLesson(lesson);
      // 마지막 학습 위치 저장 — 다음 방문 시 이어서 학습
      saveLastLesson(lesson.level as Level, lesson.id);
    } catch (err) {
      if (!isLatest()) return;
      scrollOnLoadRef.current = false;
      setError('레슨 내용을 불러오는데 실패했습니다.');
      console.error('레슨 상세 로드 실패:', err);
    } finally {
      if (isLatest()) setIsLessonLoading(false);
    }
  };

  /** 사용자가 목록이나 이전/다음 버튼으로 고른 레슨을 연다 */
  const openLesson = (lessonId: number) => {
    scrollOnLoadRef.current = true;
    void loadLessonDetail(lessonId);
  };

  useEffect(() => {
    if (!selectedLesson || !scrollOnLoadRef.current) return;
    scrollOnLoadRef.current = false;
    scrollToLesson(lessonDetailRef.current);
  }, [selectedLesson]);

  // 모달 열기 핸들러
  const handleOpenModal = () => {
    setShowModal(true);
  };
  // 모달 닫기 핸들러
  const handleCloseModal = () => {
    setShowModal(false);
  };

  /**
   * 과목 변경 핸들러
   */
  const handleTopicChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newTopic = e.target.value;
    setSelectedTopic(newTopic);
    setSelectedLesson(null);
    setLessonIndex(null);
    // React만 레벨별 자료 제공, 그 외는 향후 확장
    if (newTopic === 'react') {
      setLevel('초급');
      loadLessonIndex();
    } else {
      setLevel('초급');
    }
  };

  /**
   * 레벨 변경 시 해당 레벨의 레슨 목록 표시. 첫 번째 레슨은 아래 자동 로드 effect가 연다
   */
  const handleLevelChange = (newLevel: Level) => {
    lessonRequestRef.current++; // 이전 레벨에서 받던 레슨은 버린다
    setIsLessonLoading(false);
    scrollOnLoadRef.current = false;
    setLevel(newLevel);
    setSelectedLesson(null);
  };

  /**
   * 특정 레슨을 열어 달라는 요청 처리 (예: 챗 답변의 출처 칩)
   *
   * 직접 불러오지 않고 '마지막 학습 위치'로 기록한 뒤 선택을 비운다. 그러면 아래
   * 자동 로드 effect가 그 레슨을 이어서 연다 — 레슨 인덱스가 아직 없는 첫 방문과
   * 이미 다른 레슨을 보고 있는 경우 모두 같은 경로로 처리되어 로드가 경합하지 않는다.
   */
  useEffect(() => {
    const requested = location.state as LearnLocationState;
    if (requested?.lessonId == null || !requested.level) return;

    // 요청은 한 번만 쓴다 — 새로고침·뒤로가기 때 다시 이 레슨으로 끌려가지 않도록
    navigate(location.pathname, { replace: true, state: { level: requested.level } });

    if (selectedLesson?.id === requested.lessonId) {
      scrollToLesson(lessonDetailRef.current);
      return;
    }
    scrollOnLoadRef.current = true;
    saveLastLesson(requested.level, requested.lessonId);
    setLevel(requested.level);
    setSelectedLesson(null);
    // 같은 경로로 다시 이동해도 key는 바뀐다. 요청마다 한 번씩만 실행한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  /**
   * 컴포넌트 마운트 시 레슨 인덱스 로드
   */
  useEffect(() => {
    if (selectedTopic === 'react') {
      loadLessonIndex();
    }
  }, [selectedTopic]);
  
  /**
   * 레슨 인덱스가 로드되면 첫 번째 레슨을 자동으로 로드
   */
  useEffect(() => {
    if (lessonIndex && lessonIndex[level] && lessonIndex[level].length > 0 && !selectedLesson) {
      // 마지막으로 본 레슨이 현재 레벨에 있으면 이어서 학습, 없으면 첫 레슨
      const saved = loadLastLesson();
      const resume =
        saved && saved.level === level
          ? lessonIndex[level].find(lesson => lesson.id === saved.lessonId)
          : undefined;
      loadLessonDetail((resume ?? lessonIndex[level][0]).id);
    }
  }, [lessonIndex, level, selectedLesson]);

  // 이전/다음 레슨 (#8) — 현재 레벨 목록 기준
  const levelLessons = lessonIndex?.[level] ?? [];
  const lessonPos = selectedLesson
    ? levelLessons.findIndex(lesson => lesson.id === selectedLesson.id)
    : -1;
  const prevLesson = lessonPos > 0 ? levelLessons[lessonPos - 1] : null;
  const nextLesson =
    lessonPos >= 0 && lessonPos < levelLessons.length - 1 ? levelLessons[lessonPos + 1] : null;

  return (
    (
      <div className="react-learn-container">
        <header className="react-learn-header">
          <h1>React 학습 자료 📚</h1>
          <p>AI가 생성한 React 학습 자료를 확인하고 학습하세요.</p>
        </header>
        <div className="react-learn-controls">
          <div className="topic-level-selector" style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <div className="topic-selector">
              <label htmlFor="topic-select">과목</label>
              <select
                id="topic-select"
                value={selectedTopic}
                onChange={handleTopicChange}
              >
                {topics.map((topic) => (
                  <option key={topic.key} value={topic.key} disabled={!topic.available}>
                    {topic.label}
                  </option>
                ))}
              </select>
            </div>
            {/* 학습 수준은 해당 과목이 레벨 분류가 있을 때만 노출 */}
            {topics.find(t => t.key === selectedTopic)?.hasLevels && (
              <div className="level-selector">
                <label htmlFor="level-select">학습 수준</label>
                <select
                  id="level-select"
                  value={level}
                  onChange={(e) => handleLevelChange(e.target.value as Level)}
                >
                  <option value="초급">초급</option>
                  <option value="중급">중급</option>
                  <option value="고급">고급</option>
                </select>
              </div>
            )}
          </div>
          <button
            className="modal-btn"
            onClick={handleOpenModal}
            disabled={!selectedLesson}
          >
            크게보기
          </button>
        </div>

        {error && <div className="react-learn-error-message">{error}</div>}

        <div
          className={`react-learn-content${
            isLessonChatOpen ? ' react-learn-content--tutor-open' : ''
          }${showListWithChat ? ' react-learn-content--list-shown' : ''}`}
        >
          {/* 레슨 목록 */}
          <div className="lesson-list" id="lesson-list">
            <h3>{level} 레벨 레슨 목록</h3>
            {isLoading ? (
              <div className="lesson-grid" aria-busy="true">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} height={64} radius="var(--r-md)" />
                ))}
              </div>
            ) : lessonIndex && lessonIndex[level] ? (
              <div className="lesson-grid" data-quiz-version={quizVersion}>
                {lessonIndex[level].map((lesson) => (
                  <button
                    type="button"
                    key={lesson.id}
                    className={`lesson-card ${selectedLesson && selectedLesson.id === lesson.id ? 'active' : ''}`}
                    onClick={() => openLesson(lesson.id)}
                  >
                    <div className="lesson-number">{lesson.number}</div>
                    <div className="lesson-title">{lesson.title}</div>
                    {isLessonCompleted(lesson.id) && (
                      <span className="lesson-done" title="퀴즈 완료" role="img" aria-label="퀴즈 완료">✓</span>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <div className="no-lessons">
                {level} 레벨의 레슨이 아직 준비되지 않았어요. 다른 레벨을 먼저 살펴보세요.
              </div>
            )}
          </div>

          {/* 선택된 레슨 상세 내용 */}
          {selectedLesson && (
            <div className="lesson-with-chat">
            <div className="lesson-detail" ref={lessonDetailRef} aria-busy={isLessonLoading}>
              <Breadcrumb
                items={[
                  { label: '홈', to: '/' },
                  { label: 'React 학습', to: '/react-learn' },
                  { label: level },
                  { label: selectedLesson.title },
                ]}
              />
              <h2>{selectedLesson.title}</h2>
              <div className="lesson-level">레벨: {selectedLesson.level}</div>

              {isLessonChatOpen ? (
                <button
                  type="button"
                  className="lesson-list-toggle"
                  aria-expanded={showListWithChat}
                  aria-controls="lesson-list"
                  onClick={() => setShowListWithChat(prev => !prev)}
                >
                  ☰ {showListWithChat ? '레슨 목록 접기' : '레슨 목록 보기'}
                </button>
              ) : (
                <button
                  className="lesson-chat-open-button"
                  onClick={() => openLessonChat(selectedLesson.id)}
                >
                  💬 이 레슨에 대해 질문하기
                </button>
              )}

              {/* 핵심 개념 */}
              <section className="lesson-section">
                <h3>핵심 개념</h3>
                <div className="core-concepts">
                  <MarkdownRenderer>{selectedLesson.core_concepts}</MarkdownRenderer>
                </div>
              </section>

              {/* 코드 예시 */}
              {selectedLesson.code_examples.length > 0 && (
                <section className="lesson-section">
                  <h3>코드 예시</h3>
                  {selectedLesson.code_examples.map((example, index) => (
                    <div key={index} className="code-example">
                      <h4><MarkdownRenderer inline>{example.description}</MarkdownRenderer></h4>
                      <MarkdownRenderer>{example.code}</MarkdownRenderer>
                    </div>
                  ))}
                </section>
              )}

              {/* 퀴즈 — 자가 채점, 결과는 레슨 id 기준으로 저장 */}
              {selectedLesson.quizzes.length > 0 && (
                <section className="lesson-section">
                  <h3>퀴즈</h3>
                  <Quiz
                    quizzes={selectedLesson.quizzes}
                    storageKey={`lesson-${selectedLesson.id}`}
                  />
                </section>
              )}

              {/* 이전/다음 레슨 이동 (#8) */}
              {(prevLesson || nextLesson) && (
                <nav className="lesson-navigation" aria-label="레슨 이동">
                  {prevLesson ? (
                    <button
                      type="button"
                      className="lesson-nav-btn"
                      onClick={() => openLesson(prevLesson.id)}
                    >
                      ← 이전: {prevLesson.title}
                    </button>
                  ) : (
                    <span />
                  )}
                  {nextLesson && (
                    <button
                      type="button"
                      className="lesson-nav-btn"
                      onClick={() => openLesson(nextLesson.id)}
                    >
                      다음: {nextLesson.title} →
                    </button>
                  )}
                </nav>
              )}
            </div>

            {isLessonChatOpen && (
              // key로 레슨이 바뀌면 대화를 새로 시작한다
              <LessonChatPanel
                key={selectedLesson.id}
                lessonId={selectedLesson.id}
                lessonTitle={selectedLesson.title}
                onClose={() => setLessonChatFor(null)}
              />
            )}
            </div>
          )}
        </div>

        {/* 모달: 레슨 상세 자료 크게 보기 */}
        {selectedLesson && (
          <Modal
            open={showModal}
            onClose={handleCloseModal}
            title={selectedLesson.title}
            maxWidth={880}
          >
              <div className="lesson-detail modal-lesson-detail">
                <div className="lesson-level">레벨: {selectedLesson.level}</div>
                <section className="lesson-section">
                  <h3>핵심 개념</h3>
                  <div className="core-concepts">
                    <MarkdownRenderer>{selectedLesson.core_concepts}</MarkdownRenderer>
                  </div>
                </section>
                {selectedLesson.code_examples.length > 0 && (
                  <section className="lesson-section">
                    <h3>코드 예시</h3>
                    {selectedLesson.code_examples.map((example, index) => (
                      <div key={index} className="code-example">
                        <h4><MarkdownRenderer inline>{example.description}</MarkdownRenderer></h4>
                        <MarkdownRenderer>{example.code}</MarkdownRenderer>
                      </div>
                    ))}
                  </section>
                )}
                {selectedLesson.quizzes.length > 0 && (
                  <section className="lesson-section">
                    <h3>퀴즈</h3>
                    <Quiz
                      quizzes={selectedLesson.quizzes}
                      storageKey={`lesson-${selectedLesson.id}`}
                    />
                  </section>
                )}
              </div>
          </Modal>
        )}
      </div>
    )
  );
}
