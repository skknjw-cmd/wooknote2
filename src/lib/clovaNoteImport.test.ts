import { describe, it, expect } from "vitest";
import { isClovaNoteText, parseClovaNoteText, normalizeClovaTime } from "./clovaNoteImport";

describe("normalizeClovaTime", () => {
  it("mm:ss는 두 자리로 맞춘다", () => {
    expect(normalizeClovaTime("00:01")).toBe("00:01");
    expect(normalizeClovaTime("1:03")).toBe("01:03");
  });

  it("h:mm:ss / hh:mm:ss는 formatTime처럼 분을 누적한다", () => {
    expect(normalizeClovaTime("1:02:03")).toBe("62:03");
    expect(normalizeClovaTime("01:00:00")).toBe("60:00");
  });
});

describe("isClovaNoteText", () => {
  it("머리줄이 있으면 감지한다", () => {
    expect(isClovaNoteText("참석자 1 / 00:01\n안녕하세요")).toBe(true);
  });

  it("기존 [화자 N] / 이름: 내용 형식은 감지하지 않는다", () => {
    expect(isClovaNoteText("[화자 1] 안녕하세요\n[화자 2] 반가워요")).toBe(false);
    expect(isClovaNoteText("철수: 사과 두 개\n영희: 배 하나")).toBe(false);
    expect(isClovaNoteText("그냥 메모 한 줄")).toBe(false);
  });
});

describe("parseClovaNoteText", () => {
  it("블록 안 여러 줄을 공백 하나로 이어 붙인다", () => {
    const text = "참석자 1 / 00:01\n사과가 맛있어요\n배도 좋아요\n\n참석자 2 / 01:03\n저는 귤이요";
    const { turns, participants } = parseClovaNoteText(text);
    expect(turns).toEqual([
      { id: 0, sp: 1, t: "00:01", text: "사과가 맛있어요 배도 좋아요" },
      { id: 1, sp: 2, t: "01:03", text: "저는 귤이요" },
    ]);
    expect(participants).toEqual([]);
  });

  it("참석자 N은 N을 sp로 그대로 쓴다", () => {
    const text = "참석자 3 / 00:01\n하나\n\n참석자 1 / 00:05\n둘";
    expect(parseClovaNoteText(text).turns.map((t) => t.sp)).toEqual([3, 1]);
  });

  it("바꾼 실명은 비어 있는 번호를 등장 순서대로 받고 참석자로 등록된다", () => {
    const text = [
      "홍길동 / 00:01", "점심 뭐 먹죠", "",
      "참석자 1 / 00:04", "국수요", "",
      "김영희 / 00:09", "저도요", "",
      "홍길동 / 00:12", "좋아요",
    ].join("\n");
    const { turns, participants } = parseClovaNoteText(text);
    // 참석자 1이 1을 예약 → 홍길동 2, 김영희 3
    expect(turns.map((t) => t.sp)).toEqual([2, 1, 3, 2]);
    expect(participants).toEqual([
      { sp: 2, name: "홍길동", role: "", initials: "홍" },
      { sp: 3, name: "김영희", role: "", initials: "김" },
    ]);
  });

  it("첫 머리줄 이전의 제목·날짜는 버린다", () => {
    const text = "주간 회의\n2026.01.02 오전 10:00\n\n참석자 1 / 00:01\n시작합니다";
    const { turns } = parseClovaNoteText(text);
    expect(turns).toEqual([{ id: 0, sp: 1, t: "00:01", text: "시작합니다" }]);
  });

  it("CRLF, 앞뒤 공백, 전각 슬래시, 1시간 넘는 시간을 견딘다", () => {
    const text = "﻿  참석자 1 ／ 1:00:05  \r\n  첫 줄  \r\n두 번째 줄\r\n\r\n참석자 2/12:34:56\r\n끝";
    const { turns } = parseClovaNoteText(text);
    expect(turns).toEqual([
      { id: 0, sp: 1, t: "60:05", text: "첫 줄 두 번째 줄" },
      { id: 1, sp: 2, t: "754:56", text: "끝" },
    ]);
  });

  it("다음 머리줄이 빈 줄 없이 바로 와도 블록이 나뉜다", () => {
    const text = "참석자 1 / 00:01\n하나\n참석자 2 / 00:02\n둘";
    expect(parseClovaNoteText(text).turns.map((t) => t.text)).toEqual(["하나", "둘"]);
  });

  it("본문 없는 블록은 건너뛰고, 말이 없는 실명 화자는 참석자에서 뺀다", () => {
    const text = "홍길동 / 00:01\n\n참석자 1 / 00:02\n말했어요";
    const { turns, participants } = parseClovaNoteText(text);
    expect(turns).toEqual([{ id: 0, sp: 1, t: "00:02", text: "말했어요" }]);
    expect(participants).toEqual([]);
  });
});

describe("isClovaNoteText 감지 범위", () => {
  it("일반 메모 중간의 '이름 / 시간' 한 줄만으로는 클로바노트로 보지 않는다", () => {
    expect(isClovaNoteText("오늘 할 일 정리\n회의 / 10:30\n자료 준비")).toBe(false);
  });
  it("첫 줄이 머리줄이면 블록이 하나여도 클로바노트로 본다", () => {
    expect(isClovaNoteText("참석자 1 / 00:01\n안녕하세요")).toBe(true);
  });
  it("제목 줄 뒤에 머리줄이 두 개 이상이면 클로바노트로 본다", () => {
    expect(isClovaNoteText("주간 회의\n\n참석자 1 / 00:01\n가\n\n참석자 2 / 00:05\n나")).toBe(true);
  });
});
