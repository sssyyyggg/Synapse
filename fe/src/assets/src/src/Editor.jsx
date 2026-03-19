import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import './Editor.css'; // 아래 3번 항목에서 만들 스타일 파일

const Editor = () => {
  const editor = useEditor({
    extensions: [StarterKit],
    content: '<h1>새 페이지</h1><p>여기에 내용을 입력하거나 <b>#</b>을 눌러 제목을 만드세요.</p>',
    // 실시간으로 데이터가 변할 때 실행 (DB 저장 등에 활용)
    onUpdate: ({ editor }) => {
      console.log(editor.getHTML());
    },
  });

  return (
    <div className="editor-wrapper">
      <EditorContent editor={editor} />
    </div>
  );
};

export default Editor;