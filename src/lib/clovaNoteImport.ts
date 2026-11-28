import type { Participant, TurnSegment } from "@/types/meeting";

/**
 * 네이버 클로바노트 "전체 음성 기록 텍스트 복사" 결과를 트랜스크립트로 바꾼다.
 *
 *   참석자 1 / 00:01
 *   첫 줄 발화
 *   같은 화자의 다음 줄
 *
 *   홍길동 / 1:02:03
 *   다른 화자 발화
 *
 * - 머리줄 `<화자> / <시간>` 아래, 다음 빈 줄이나 다음 머리줄까지가 한 발화다.
 *   블록 안 줄들은 공백 하나로 이어 붙인다.
 * - 첫 머리줄 이전 내용(제목·날짜 등)은 버린다.
 */

// 화자이름(1~40자) + 일반/전각 슬래시 + 시간(m:ss, mm:ss, h:mm:ss, hh:mm:ss)
const HEADER_RE = /^(.{1,40}?)\s*[/／]\s*(\d{1,2}:\d{2}(?::\d{2})?)$/;
const DEFAULT_NAME_RE = /^참석자\s*(\d+)$/;

export interface ClovaNoteImport {
  turns: TurnSegment[];
  /** 사용자가 바꾼 실명만 담는다. "참석자 N"은 이름 없이 sp=N으로 둔다. */
  participants: Participant[];
}

function normalizeLine(line: string): string {
  // NBSP·전각 공백을 일반 공백으로, 연속 공백은 하나로
  return line.replace(/[ 　]/g, " ").replace(/\s+/g, " ").trim();
}

function parseHeader(line: string): { name: string; time: string } | null {
  const m = normalizeLine(line).match(HEADER_RE);
  if (!m) return null;
  const name = m[1].trim();
  if (!name) return null;
  return { name, time: m[2] };
}

/**
 * 클로바노트 시간 → 앱의 TurnSegment.t 관례(formatTime과 같은 "MM:SS", 60분을 넘으면 분이 계속 늘어남).
 * 예: "0:05" → "00:05", "1:02:03" → "62:03"
 */
export function normalizeClovaTime(raw: string): string {
  const parts = raw.split(":").map((p) => parseInt(p, 10));
  let minutes: number;
  let seconds: number;
  if (parts.length === 3) {
    minutes = parts[0] * 60 + parts[1];
    seconds = parts[2];
  } else {
    minutes = parts[0];
    seconds = parts[1];
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * 클로바노트 복사 형식인지 판단한다. 첫 줄이 머리줄이거나 머리줄이 2개 이상일 때만 그렇다고 본다.
 * 일반 메모 중간의 "회의 / 10:30" 한 줄 때문에 앞 내용이 버려지지 않게 하려는 것.
 */
export function isClovaNoteText(text: string): boolean {
  const lines = text.replace(/^﻿/, "").split(/\r\n|\r|\n/).filter((l) => normalizeLine(l));
  if (!lines.length) return false;
  if (parseHeader(lines[0])) return true;
  let count = 0;
  for (const line of lines) {
    if (parseHeader(line) && ++count >= 2) return true;
  }
  return false;
}

export function parseClovaNoteText(text: string): ClovaNoteImport {
  const lines = text.replace(/^﻿/, "").split(/\r\n|\r|\n/);

  // 1) 머리줄 단위로 블록을 모은다.
  const blocks: { name: string; time: string; lines: string[] }[] = [];
  let current: (typeof blocks)[number] | null = null;
  for (const raw of lines) {
    const header = parseHeader(raw);
    if (header) {
      current = { ...header, lines: [] };
      blocks.push(current);
      continue;
    }
    const line = normalizeLine(raw);
    if (!line) {
      // 빈 줄에서 블록이 끝난다. 이후 머리줄 없는 줄은 버린다.
      current = null;
      continue;
    }
    if (current) current.lines.push(line);
    // current가 없으면 첫 머리줄 이전(제목·날짜) 또는 블록 밖 줄 → 버림
  }

  // 2) 화자 번호 배정. "참석자 N"은 N을 예약하고, 실명은 등장 순서대로 비어 있는 가장 작은 번호.
  const spByName = new Map<string, number>();
  const used = new Set<number>();
  for (const b of blocks) {
    const m = b.name.match(DEFAULT_NAME_RE);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > 0 && !used.has(n)) {
        spByName.set(b.name, n);
        used.add(n);
      }
    }
  }
  const participants: Participant[] = [];
  let candidate = 1;
  for (const b of blocks) {
    if (spByName.has(b.name)) continue;
    while (used.has(candidate)) candidate++;
    spByName.set(b.name, candidate);
    used.add(candidate);
    // "참석자 0" 같은 예외도 여기로 오지만 이름은 그대로 보존한다.
    participants.push({ sp: candidate, name: b.name, role: "", initials: b.name[0] ?? "" });
  }

  // 3) 발화 생성. 본문 없는 블록은 건너뛴다.
  const turns: TurnSegment[] = [];
  let id = 0;
  for (const b of blocks) {
    const body = b.lines.join(" ").trim();
    if (!body) continue;
    turns.push({ id: id++, sp: spByName.get(b.name)!, t: normalizeClovaTime(b.time), text: body });
  }

  // 발화가 하나도 없는 화자는 참석자에서 뺀다.
  const spoken = new Set(turns.map((t) => t.sp));
  return { turns, participants: participants.filter((p) => spoken.has(p.sp)) };
}
