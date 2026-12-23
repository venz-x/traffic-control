import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import HeroTrafficReveal from '../components/HeroTrafficReveal';
import GlowParticleCard from '../components/GlowParticleCard';
import DashboardPreview from '../components/DashboardPreview';
import { APP_NAME } from '../config';

export default function Home() {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash !== '#dashboard') return undefined;
    const id = setTimeout(() => {
      document.getElementById('dashboard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => clearTimeout(id);
  }, [hash]);

  return (
    <main>
      <HeroTrafficReveal />

      <section id="dashboard" className="relative mx-auto max-w-[1240px] scroll-mt-24 px-4 pb-28 pt-4 sm:px-6">
        <div className="mb-14 text-center">
          <h2 className="text-[clamp(1.6rem,3vw,2.1rem)] font-semibold tracking-tight text-white">
            Clear roads, not guesswork.
          </h2>
          <p className="mt-2 text-[clamp(1.1rem,2.2vw,1.5rem)] text-[#8A8F98]">
            One console, every signal you need.
          </p>
        </div>

        <GlowParticleCard glow="signal" particles={90}>
          <div className="p-2.5 sm:p-3">
            <DashboardPreview />
          </div>
        </GlowParticleCard>
      </section>

      <footer className="border-t border-white/[0.06] px-6 py-8 text-center text-xs text-[#6B7079]">
        © {new Date().getFullYear()} {APP_NAME}. Demo interface with mock data.
      </footer>
    </main>
  );
}
