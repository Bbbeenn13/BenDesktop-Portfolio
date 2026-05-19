import { Canvas } from "@/canvas/components/canvas";
import { ErrorBoundary } from "@/components/error-boundary";
import { GlobalCursor } from "@/components/global-cursor";
import { MusicPlayer } from "@/components/music-player";
import { VideoBackground } from "@/components/video-background";
import { initialItems } from "@/scenes/home-scene";
import { TooltipProvider } from "./components/ui/tooltip";

export const App = () => {
  return (
    <ErrorBoundary>
      <VideoBackground />
      <TooltipProvider closeDelay={0} delay={0} timeout={0}>
        <Canvas initialItems={initialItems} />
      </TooltipProvider>
      <MusicPlayer />
      <GlobalCursor />
    </ErrorBoundary>
  );
};
