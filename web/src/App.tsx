import Noise from "./components/background/Noise"
import AudioRecorder from "./components/ui/audio-recorder"
import ThemeToggle from "./components/ui/theme-toggle"


function App() {

  return (
    <div className="h-screen flex justify-center items-center bg-background-light dark:bg-background-dark text-foreground font-bn">
      <nav className="fixed top-0 w-full h-24 flex justify-between items-center p-8 text-5xl sm:text-6xl">
        PitchFlux
        <ThemeToggle />
      </nav>
      <Noise
        patternSize={100}//10
        patternScaleX={1}//1
        patternScaleY={1}//1
        patternRefreshInterval={1}//0.1
        patternAlpha={33}//20
      />
      <AudioRecorder />
    </div>
  )
}

export default App
