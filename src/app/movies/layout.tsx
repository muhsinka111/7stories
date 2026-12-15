import "./movies.css";
export default function MovieLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="reels23">
      <nav>
        <a href="/">
          <img src="/logo.svg" width="140" alt="7Stories" />
        </a>
        <a href="/movies">All movies</a>
        <a className="create23" href="/dashboard?create=video">
          Make my movie
        </a>
      </nav>
      {children}
    </main>
  );
}
