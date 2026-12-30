// 서버(app/schemas의 auth.py, chat.py, learning.py)와 같은 값이어야 한다
export const NICKNAME_MAX_LENGTH = 50;
export const MESSAGE_MAX_LENGTH = 2000;
export const DESCRIPTION_MAX_LENGTH = 2000;
/** 목표 제목과 일정 내용 */
export const TITLE_MAX_LENGTH = 255;

/** 띄어쓰기만 넣은 값을 막는 input pattern (required는 통과시킨다) */
export const NOT_BLANK_PATTERN = '.*\\S.*';

/** 서버와 같은 방식으로 글자 수를 센다. length는 이모지 하나를 2로 센다. */
export const countChars = (text: string) => Array.from(text).length;
