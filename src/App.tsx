import { useEffect } from 'react'
import HoloTicketCard from './components/HoloTicketCard'
import ConsentBanner from './components/ConsentBanner'
import { hasIntroPlayed, markIntroPlayed } from './lib/introState'
import './App.css'
import './intro.css'

const INTRO_TOTAL_MS = 2800;

export default function App() {
  useEffect(() => {
    if (hasIntroPlayed()) return;
    document.body.classList.add('intro-play');
    const timer = window.setTimeout(() => {
      document.body.classList.remove('intro-play');
      markIntroPlayed();
    }, INTRO_TOTAL_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      <HoloTicketCard />
      <ConsentBanner />
    </>
  );
}
