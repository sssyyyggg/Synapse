from typing import List, Dict
from openai import OpenAI
from config import settings
import json
import re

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