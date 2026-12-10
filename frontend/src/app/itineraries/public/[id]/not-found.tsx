import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="page-width itn-page">
      <div className="empty-state">
        <h1 className="console-title">Itinerary not found</h1>
        <p>It may be private now, or it was deleted.</p>
        <Link className="button button-dark" href="/itineraries/explore">
          Explore other trips
        </Link>
      </div>
    </main>
  );
}
