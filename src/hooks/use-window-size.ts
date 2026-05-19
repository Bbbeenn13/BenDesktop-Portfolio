import { useEffect, useState } from "react";

interface WindowSize {
  width: number;
  height: number;
}

const getWindowSize = (): WindowSize => ({
  width: typeof window === "undefined" ? 0 : window.innerWidth,
  height: typeof window === "undefined" ? 0 : window.innerHeight,
});

export const useWindowSize = () => {
  const [size, setSize] = useState<WindowSize>(() => getWindowSize());

  useEffect(() => {
    const updateSize = () => {
      setSize(getWindowSize());
    };

    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  return size;
};
