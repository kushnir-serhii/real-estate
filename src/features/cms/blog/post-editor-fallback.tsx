/** Editor-sized placeholder while the editor chunk loads (it can't render on the server). */
export const PostEditorFallback = () => (
  <div role="status" aria-label="Завантаження редактора" className="dh-editor dh-editor--loading">
    <div className="dh-editor__toolbar" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className="dh-editor__tool dh-skeleton" />
      ))}
    </div>
    <div className="dh-editor__scroll">
      <div className="dh-skeleton dh-editor__skeleton-body" />
    </div>
  </div>
);
