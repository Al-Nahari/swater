/**
 * شريط تقدّم القراءة أعلى الصفحة — يعطي إحساساً بطول المحتوى وموقع الزائر فيه.
 * يُحرَّك بـ CSS scroll-driven animation دون أي JavaScript أو حالة React،
 * والمتصفحات التي لا تدعمه تُبقي الشريط مخفيًا (transform: scaleX(0)).
 */
export default function ScrollProgress() {
  return (
    <div className="scroll-progress-track" aria-hidden="true">
      <div className="scroll-progress-bar" />
    </div>
  );
}
