export default function FullPageLoader() {
  return (
    <div className="fullload" role="status" aria-live="polite">
      <span className="spin dark" />
      <span className="sr">Loading</span>
    </div>
  );
}
