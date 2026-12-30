import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const SITE_NAME = 'LearnSphere';
const PAGE_TITLES: Record<string, string> = {
  '/': '',
  '/react-learn': '학습하기',
  '/learning-manager': '학습관리',
  '/login': '로그인',
  '/admin': '관리자',
};

/** 화면을 옮길 때 브라우저 탭 제목을 바꾸고 맨 위부터 보여준다. */
export default function RouteEffects() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const lastPathRef = useRef(pathname);

  useEffect(() => {
    const title = PAGE_TITLES[pathname.replace(/\/+$/, '') || '/'] ?? '페이지를 찾을 수 없음';
    document.title = title ? `${title} | ${SITE_NAME}` : SITE_NAME;
  }, [pathname]);

  useEffect(() => {
    if (lastPathRef.current === pathname) return;
    lastPathRef.current = pathname;
    // 뒤로·앞으로 가기의 위치는 브라우저에 맡긴다
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return null;
}
