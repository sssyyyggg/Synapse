package com.ssafy.synapse.domain.note.repository;

import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.jpa.impl.JPAQueryFactory;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.note.entity.QNote;
import com.ssafy.synapse.global.enums.NoteSearchType;
import lombok.RequiredArgsConstructor;

import java.util.List;

@RequiredArgsConstructor
public class NoteRepositoryImpl implements NoteRepositoryCustom {

    private final JPAQueryFactory queryFactory;

    @Override
    public List<Note> searchNotes(Long userId, String keyword, NoteSearchType type) {

        QNote note = QNote.note;

        BooleanBuilder builder = new BooleanBuilder();

        // 기본 조건
        builder.and(note.user.userId.eq(userId));
        builder.and(note.deletedAt.isNull());

        // 검색 조건
        if (keyword != null && !keyword.isBlank() && type != NoteSearchType.AUTHOR) {
            builder.and(buildSearchCondition(note, keyword, type));
        }

        return queryFactory
                .selectFrom(note)
                .leftJoin(note.category).fetchJoin()
                .leftJoin(note.user).fetchJoin()
                .where(builder)
                .orderBy(
                        note.isCore.desc(),   // 핵심 노트 우선
                        note.createdAt.desc()
                )
                .fetch();
    }

    private BooleanExpression buildSearchCondition(QNote note, String keyword, NoteSearchType type) {

        return switch (type) {
            case TITLE -> note.title.containsIgnoreCase(keyword);

            case CONTENT -> note.content.containsIgnoreCase(keyword);

            case TITLE_CONTENT -> note.title.containsIgnoreCase(keyword)
                    .or(note.content.containsIgnoreCase(keyword));

            case CATEGORY -> note.category.categoryName.containsIgnoreCase(keyword);

            case AUTHOR -> null;
        };
    }
}
