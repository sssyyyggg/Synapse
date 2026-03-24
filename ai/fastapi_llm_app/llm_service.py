from typing import List, Dict
from openai import OpenAI
from config import settings


def build_context(notes: List[Dict]) -> str:
    chunks = []

    for note in notes[: settings.MAX_NOTE_COUNT]:
        note_id = note["note_id"]
        content = (note.get("content") or "").strip()
        content = content[: settings.MAX_CONTENT_CHARS_PER_NOTE]

        chunks.append(
            f"[NOTE ID: {note_id}]\n"
            f"{content}"
        )

    return "\n\n---\n\n".join(chunks)


def ask_llm(client: OpenAI, notes: List[Dict], user_prompt: str) -> str:
    note_context = build_context(notes)

    system_prompt = (
        "당신은 사용자가 제공한 노트들을 바탕으로 답변하는 어시스턴트입니다. "
        "반드시 제공된 노트 내용에 근거해서 답변하세요."
        "노트에 없는 내용을 추측해서 단정하지 말고, 부족하면 부족하다고 명시하세요."
        "답변은 한국어로 작성하세요."
    )

    user_message = f"""
다음은 사용자가 선택한 노트들입니다.

{note_context}

사용자 요청:
{user_prompt}

지시사항:
1. 위 노트 내용만 근거로 답변하세요.
2. 필요한 경우 note id를 언급하며 근거를 설명하세요.
3. 노트들 사이 공통점, 차이점, 핵심 요약이 있으면 함께 정리하세요.
4. 사용자의 요청이 새로운 생성을 요청할 경우, 노트에 근거하여 대답해줘.
""".strip()

    response = client.chat.completions.create(
        model=settings.OPENAI_MODEL,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
    )

    return response.choices[0].message.content.strip()