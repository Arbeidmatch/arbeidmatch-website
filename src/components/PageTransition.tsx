"use client";

import { motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { EASE_PREMIUM, getPageTransitionMs } from "@/lib/animationConstants";

/**
 * The page the visitor lands on is not faded in: its server HTML would carry
 * opacity 0 until the scripts ran, so a phone painted nothing for seconds
 * (ORDER 713, largest paint). Pages reached by a click inside the site fade in.
 */
let landed = false;

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    landed = true;
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const fn = () => setIsMobile(mq.matches);
    fn();
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);

  const duration = getPageTransitionMs(isMobile) / 1000;

  if (reduce) {
    return <>{children}</>;
  }

  return (
    <motion.div
      key={pathname}
      initial={landed ? { opacity: 0, scale: 0.98 } : false}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration, ease: EASE_PREMIUM }}
      className="w-full min-w-0 flex-1"
    >
      {children}
    </motion.div>
  );
}
