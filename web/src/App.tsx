import Noise from "./components/background/Noise"
import AudioRecorder from "./components/ui/audio-recorder"
import ThemeToggle from "./components/ui/theme-toggle"

function App() {
  return (
    <div className="relative min-h-screen bg-bg-light dark:bg-bg-dark text-text-light dark:text-text-dark font-body transition-colors duration-300">
      <Noise
        patternSize={100}
        patternScaleX={1}
        patternScaleY={1}
        patternRefreshInterval={1}
        patternAlpha={20}
      />

      <nav className="fixed top-0 left-0 right-0 z-50 h-16 flex justify-between items-center px-5 sm:px-8 backdrop-blur-lg bg-bg-light/80 dark:bg-bg-dark/80 border-b border-border-light/60 dark:border-border-dark/60">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-3xl sm:text-4xl text-accent tracking-wide select-none">
            PitchFlux
          </span>
          <span className="hidden sm:inline text-[11px] font-medium text-muted-light dark:text-muted-dark tracking-widest uppercase">
            Voice to 808
          </span>
        </div>
        <ThemeToggle />
      </nav>

      <main className="relative z-10 flex justify-center items-start px-4 pt-24 pb-16 min-h-screen">
        <div className="w-full max-w-xl">
          <AudioRecorder />
        </div>
      </main>
    </div>
  )
}

export default App
