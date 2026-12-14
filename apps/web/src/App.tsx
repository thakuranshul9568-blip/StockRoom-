import { useEffect, useState } from 'react';

export default function App() {
  const [apiStatus, setApiStatus] = useState('Checking API…');

  useEffect(() => {
    fetch('http://localhost:4000/health')
      .then((response) => {
        if (!response.ok) throw new Error('API unavailable');
        return response.json();
      })
      .then((data) => setApiStatus(data.status))
      .catch(() => setApiStatus('API not reachable — start the backend'));
  }, []);

  return (
    <main className="container">
      <p className="eyebrow">STOCKROOM</p>
      <h1>Inventory workspace</h1>
      <p className="intro">Your StockRoom application is ready for development.</p>
      <section className="status">
        <h2>Development API</h2>
        <p>{apiStatus}</p>
      </section>
    </main>
  );
}
