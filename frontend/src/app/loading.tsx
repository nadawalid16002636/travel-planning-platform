/** Loading state while a server-rendered page is fetching its data. */
export default function Loading() {
  return (
    <main className="page-width page-pad">
      <div className="loading-state" role="status" aria-live="polite">
        Loading…
      </div>
    </main>
  );
}
