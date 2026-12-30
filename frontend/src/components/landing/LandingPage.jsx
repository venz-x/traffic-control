import { useState } from 'react';
import {
  PIPELINE_CONNECTORS,
  toggleFlowMode,
} from '../../lib/landingPipeline';
import FluidPipeConnector from './FluidPipeConnector';
import LandingFooter from './LandingFooter';
import LandingHero from './LandingHero';
import LandingNavbar from './LandingNavbar';
import {
  StageOpsModule,
  StagePcuModule,
  StageTimingModule,
  StageVisionModule,
  TerminalArchitectureRack,
} from './PipelineHardwareModules';

function getInitialFlowMode() {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'static';
  }
  return 'live';
}

export default function LandingPage({
  currentRoute,
  isAuthenticated,
  user,
  onNavigate,
  onNavigateAnchor,
}) {
  const [flowMode, setFlowMode] = useState(getInitialFlowMode);

  const [
    heroToCam,
    camToPcu,
    pcuToSig,
    sigToOps,
    opsToBus,
  ] = PIPELINE_CONNECTORS;

  const handleToggleFlowMode = () => {
    setFlowMode((prev) => toggleFlowMode(prev));
  };

  return (
    <div className="min-h-screen bg-base text-primary hw-landing-dot-grid">
      <LandingNavbar
        currentRoute={currentRoute}
        isAuthenticated={isAuthenticated}
        user={user}
        onNavigate={onNavigate}
        onNavigateAnchor={onNavigateAnchor}
      />

      <main className="pb-16">
        <LandingHero
          isAuthenticated={isAuthenticated}
          onNavigate={onNavigate}
          onNavigateAnchor={onNavigateAnchor}
        />

        {/* Connected Zig-Zag Hardware Pipeline plugged flush into OUT-01 // PIPELINE BUS */}
        <section
          aria-label="Adaptive intersection telemetry pipeline"
          className="mx-auto max-w-[1360px] px-3 sm:px-4 lg:px-6"
        >
          <FluidPipeConnector
            variant={heroToCam.variant}
            fromPort={heroToCam.fromPort}
            toPort={heroToCam.toPort}
            flowMode={flowMode}
          />

          <StageVisionModule
            flowMode={flowMode}
            onToggleFlowMode={handleToggleFlowMode}
          />

          <FluidPipeConnector
            variant={camToPcu.variant}
            fromPort={camToPcu.fromPort}
            toPort={camToPcu.toPort}
            flowMode={flowMode}
          />

          <StagePcuModule />

          <FluidPipeConnector
            variant={pcuToSig.variant}
            fromPort={pcuToSig.fromPort}
            toPort={pcuToSig.toPort}
            flowMode={flowMode}
          />

          <StageTimingModule />

          <FluidPipeConnector
            variant={sigToOps.variant}
            fromPort={sigToOps.fromPort}
            toPort={sigToOps.toPort}
            flowMode={flowMode}
          />

          <StageOpsModule />

          <FluidPipeConnector
            variant={opsToBus.variant}
            fromPort={opsToBus.fromPort}
            toPort={opsToBus.toPort}
            flowMode={flowMode}
          />

          <TerminalArchitectureRack
            isAuthenticated={isAuthenticated}
            onNavigate={onNavigate}
          />
        </section>
      </main>

      <LandingFooter
        isAuthenticated={isAuthenticated}
        onNavigate={onNavigate}
        onNavigateAnchor={onNavigateAnchor}
      />
    </div>
  );
}
