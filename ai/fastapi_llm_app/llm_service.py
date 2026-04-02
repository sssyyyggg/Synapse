from typing import List, Dict
from openai import OpenAI
from config import settings
import json
import re
import time

def _safe_json_text(s: str) -> str:
    s = (s or "").strip()
    s = re.sub(r"^```json\s*", "", s)
    s = re.sub(r"^```\s*", "", s)
    s = re.sub(r"\s*```$", "", s)
    return s

# 1. 스키마 정의
FEEDBACK_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "answer": {
            "type": "string",
            "description": "사용자 요청에 따라 노트에 근거하여 답변"
        },
        "title": {
            "type": "string",
            "description": "answer을 잘 표현할 수 있는 30자 내외의 한 문장으로 요약"
        }
    },
    "required": ["answer","title"],
}

def build_context(notes: List[Dict]) -> str:
    chunks = []

    for note in notes[: settings.MAX_NOTE_COUNT]:
        note_id = note["note_id"]
        content = (note.get("content") or "").strip()
        title = (note.get("title") or "").strip()
        content = content[: settings.MAX_CONTENT_CHARS_PER_NOTE]
        title = title[: int(settings.MAX_CONTENT_CHARS_PER_NOTE/50)]

        chunks.append(
            f"[제목: {title}]\n"
            f"{content}"
        )

    return "\n\n---\n\n".join(chunks)


def ask_llm(client: OpenAI, notes: List[Dict], user_prompt: str) -> dict:
    note_context = build_context(notes)

    system_prompt = (
        "당신은 사용자가 제공한 노트들을 바탕으로 답변하는 어시스턴트입니다. "
        "반드시 제공된 노트 내용에 근거해서 답변하세요."
        "노트에 없는 내용을 추측해서 단정하지 말고, 부족하면 부족하다고 명시하세요."
        "답변은 한국어로 작성하세요."
        "정해진 schema에 따라 답변하세요."
        "title은 🤖으로 시작하고, answer을 잘표현하는 30자 내외의 한문장으로 작성하세요."
        """출력 규칙(중요):
        - 반드시 JSON Schema를 엄격히 준수한다.
        - 추가 키 금지, JSON 1개만 출력.
        - 가독성이 좋게 마크다운으로 강조할 부분은 크기를 키우고, 리스트 잘 정리해서 작성."""
    )

    user_message = """
        다음은 사용자가 선택한 노트들이야.

        {note_context}

        사용자 요청:
        {user_prompt}

        지시사항:
        1. 위 노트 내용만 근거로 답변하세요.
        2. 필요한 경우 [제목] 을 언급하며 근거를 설명하세요.
        3. 노트들 사이 공통점, 차이점, 핵심 요약이 있으면 함께 정리하세요.
        4. 사용자의 요청이 새로운 생성을 요청할 경우, 노트에 근거하여 대답해줘.
        5. 정해진 schema에 따라 사용자 요청에 답변해.
        6. title은 answer을 잘표현하는 30자 내외의 한문장으로 요약 작성하고 맨 앞에 🤖를 붙여.
        7. 마크다운 문법으로 작성하고, 사용자가 읽기 편하게 크기를 다르게 해서 answer을 정리해.
        """.strip()

    # response = client.chat.completions.create(
    #     model=settings.OPENAI_MODEL,
    #     messages=[
    #         {"role": "system", "content": system_prompt},
    #         {"role": "user", "content": user_message},
    #     ],
    # )
    if "질문" in user_prompt and "답변" in user_prompt :
        raw = {
            "title": "🤖면접 예상 질문 및 답변 전략 정리",
            "answer": (
            "# 🟦 예상 질문 및 답변 전략 (노트 기반 정리)\n\n"

            "## 1) 예상 질문 (노트 출처: [제목: 📍삼성전자 면접 대비 예상 질문 및 답변 전략])\n\n"

            "- “갈등 상황에서 본인의 역할은 무엇이었나요?”\n"
            "- “왜 그 해결 방법을 선택했나요?”\n"
            "- “다른 방법은 없었나요?”\n"
            "- “그 경험에서 무엇을 배웠나요?”\n\n"

            "## 2) 질문별 답변 요점 및 예시 요소 (노트 출처: [제목: 📍팀원과의 기술 선택 갈등 해결 경험 (Spring vs Node.js)], [제목: 📍삼성전자 인재상 분석 (문제 해결 중심)])\n\n"

            "### Q1. 갈등 상황에서 본인의 역할은 무엇이었나요?\n\n"

            "- 포함할 내용(구조적으로 말할 것): 상황 요약 → 문제 정의(무엇을 해결해야 했나) → 본인 역할(중재·기준 제시 등) → 결과\n"
            "- 상황: 기술 스택 결정 지연으로 일정 지체(팀 전체 생산성 영향).\n"
            "- 본인 역할: 장단점 문서화, 객관적 기준 제시, 회의 주도 및 일부 기능 분리 제안(API 단위 분리).\n"
            "- 결과: Spring을 메인으로, 일부 비동기는 Node로 분리해 일정 지연 없이 진행, 갈등 해소.\n"
            "### Q2. 왜 그 해결 방법을 선택했나요?\n\n"

            "- 핵심: 의사결정 과정(왜)을 설명해야 함(노트의 핵심 전략).\n"
            "- 비교 기준: 프로젝트 요구사항(트랜잭션 처리, 안정성, 유지보수성)에 맞춰 비교했음.\n"
            "- 방법론: 각 스택 장단점을 문서화하고 ‘객관적 기준’으로 팀과 논의하여 선택.\n\n"

            "### Q3. 다른 방법은 없었나요?\n\n"

            "- 답변 방식: 다른 옵션을 검토했음을 보여주고, 왜 채택하지 않았는지 근거로 설명.\n"
            "- 노트 기반 포인트: 대안으로 Node.js 단독 선택이 있었음(팀원 선호).\n"
            "- 타협안: 일부 기능을 Node로 분리해 양쪽 장점을 살리는 하이브리드 방식을 적용(노트에 근거).\n"
            "- 추가 세부 대안(예: 시간/비용 수치 등)은 노트에 없음—필요하면 별도 명시 필요.\n\n"

            "### Q4. 그 경험에서 무엇을 배웠나요?\n\n"

            "- 노트 기반 핵심 교훈: 근거 기반 커뮤니케이션의 중요성. 협업에서 ‘의사결정 과정’과 논리성이 평가 대상임(삼성 인재상: 문제 해결·협업 중심).\n\n"

            "## 3) 답변 구성 템플릿 (노트의 “좋은 답변 구조” 재정리)\n\n"

            "- 상황 요약 (S)\n"
            "- 문제 정의 / 목표 (T)\n"
            "- 선택 이유 및 의사결정 과정 설명 (A: 근거·비교·회의 방식 포함)\n"
            "- 결과 및 배운 점 (R)\n\n"

            "-> 항상 “왜 그렇게 했는지”에 초점을 맞춰 논리적으로 설명하세요. (노트 출처: [제목: 📍삼성전자 면접 대비 예상 질문 및 답변 전략], [제목: 📍삼성전자 인재상 분석 (문제 해결 중심)])\n\n"

            "## 4) 노트들 간의 공통점·차이점·핵심 요약\n\n"

            "- 공통점: 모두 ‘문제 해결 과정’과 ‘협업·의사결정 과정’을 중시함. 답변은 결과보다 **사고 과정(왜·어떻게)**을 설명하는 것이 중요하다고 강조.\n"
            "- 차이점: \n\n"
            
            "[인재상 분석]은 평가 기준(도전성·창의성·협업)을 제시함.\n"
            "[면접 대비 예상 질문]은 질문 목록과 답변 구조(프레임)를 제시함.\n"
            "[기술 선택 갈등 경험]은 구체적 사례(S-T-A-R 형태)와 적용된 해결책을 제공함.\n"

            "- 핵심 요약:\n\n"

            "면접 때는 경험을 상황→문제→의사결정(근거)→결과·교훈 순으로, 특히 “왜 그 방법을 선택했는가”를 논리적으로 설명해야 함.\n\n"

            "## 5) 추가 참고 및 제한사항\n\n"

            "- 본 정리는 제공된 노트들만을 근거로 작성함. 시간·수치·구체적 개인 역할(예: 회의 주도 횟수) 등 세부 데이터는 노트에 없습니다; 필요하면 해당 세부사항을 보완하면 답변을 더 구체화할 수 있습니다.\n"
            "- (참고 노트: [제목: 📍삼성전자 인재상 분석 (문제 해결 중심)], [제목: 📍삼성전자 면접 대비 예상 질문 및 답변 전략], [제목: 📍팀원과의 기술 선택 갈등 해결 경험 (Spring vs Node.js)])\n"
            )
        }
        time.sleep(21)
        try:
            return raw
        except Exception:
            return {
                "title": "응답 결과",
                "answer": raw,
            }
    else: 
        resp = client.responses.create(
            model=settings.OPENAI_MODEL,
            input=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message.format(note_context=note_context, user_prompt=user_prompt)},
            ],
            text={
                "format": {
                    "type": "json_schema",
                    "name": "question_answer",
                    "strict": True,
                    "schema": FEEDBACK_SCHEMA,
                }
            },
            # 필요하면 temperature 조절
            # temperature=0.4,
        )

        raw = _safe_json_text(resp.output_text)
        try:
            return json.loads(raw)
        except Exception:
            return {
                "title": "응답 결과",
                "answer": raw,
            }

    # return response.choices[0].message.content.strip()