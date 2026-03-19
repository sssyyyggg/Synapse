package com.ssafy.synapse.domain.note.repository;

import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.jpa.impl.JPAQueryFactory;
import com.ssafy.synapse.domain.note.dto.request.NoteSearchCondition;
import com.ssafy.synapse.domain.note.entity.Note;
import com.ssafy.synapse.domain.note.entity.QNote;
import com.ssafy.synapse.global.enums.NoteSearchType;
import com.ssafy.synapse.global.enums.Visibility;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.PageImpl;

import java.util.List;

@RequiredArgsConstructor
public class NoteRepositoryImpl implements NoteRepositoryCustom {

    private final JPAQueryFactory queryFactory;

    @Override
    public List<Note> searchNotes(NoteSearchCondition condition) {

        QNote note = QNote.note;

        return queryFactory
                .selectFrom(note)
                .leftJoin(note.category).fetchJoin()
                .leftJoin(note.user).fetchJoin()
                .where(buildCondition(condition))
                .orderBy(
                        note.isCore.desc(),
                        note.createdAt.desc()
                )
                .fetch();
    }

    @Override
    public Page<Note> searchNotesPage(NoteSearchCondition condition, Pageable pageable) {

        QNote note = QNote.note;

        List<Note> content = queryFactory
                .selectFrom(note)
                .leftJoin(note.category).fetchJoin()
                .leftJoin(note.user).fetchJoin()
                .where(buildCondition(condition))
                .offset(pageable.getOffset())
                .limit(pageable.getPageSize())
                .orderBy(
                        note.isCore.desc(),
                        note.createdAt.desc()
                )
                .fetch();

        Long total = queryFactory
                .select(note.count())
                .from(note)
                .where(buildCondition(condition))
                .fetchOne();

        return new PageImpl<>(content, pageable, total != null ? total : 0);
    }

    private BooleanBuilder buildCondition(NoteSearchCondition condition) {

        QNote note = QNote.note;
        BooleanBuilder builder = new BooleanBuilder();

        // 공통 조건
        builder.and(note.deletedAt.isNull());

        // 개인 노트
        if (condition.getUserId() != null) {
            builder.and(note.user.userId.eq(condition.getUserId()));
        }

        // 공개 노트
        if (condition.getVisibility() != null) {
            builder.and(note.visibility.eq(condition.getVisibility()));
        }

        // 검색 조건
        if (condition.getKeyword() != null && !condition.getKeyword().isBlank()) {
            builder.and(buildSearchCondition(note, condition));
        }

        return builder;
    }

    private BooleanExpression buildSearchCondition(QNote note, NoteSearchCondition condition) {

        String keyword = condition.getKeyword();
        NoteSearchType type = condition.getType();

        return switch (type) {

            case TITLE -> note.title.containsIgnoreCase(keyword);

            case CONTENT -> note.content.containsIgnoreCase(keyword);

            case TITLE_CONTENT -> note.title.containsIgnoreCase(keyword)
                    .or(note.content.containsIgnoreCase(keyword));

            case CATEGORY -> note.category.categoryName.containsIgnoreCase(keyword);

            case AUTHOR -> note.user.nickname.containsIgnoreCase(keyword);
        };
    }
}
