import { useEffect, useState } from 'react';

export type ScreenTier = 'small' | 'medium' | 'large' | 'wide';

export interface ViewportProfile {
  width: number;
  height: number;
  tier: ScreenTier;
  isCompact: boolean;
  isMedium: boolean;
  isDesktop: boolean;
  recommendedColumns: 1 | 2 | 3;
}

function computeProfile(width: number, height: number): ViewportProfile {
  let tier: ScreenTier = 'large';
  if (width < 640) tier = 'small';
  else if (width < 1024) tier = 'medium';
  else if (width < 1480) tier = 'large';
  else tier = 'wide';

  return {
    width,
    height,
    tier,
    isCompact: tier === 'small',
    isMedium: tier === 'medium',
    isDesktop: tier === 'large' || tier === 'wide',
    recommendedColumns: tier === 'small' ? 1 : tier === 'medium' ? 2 : 3,
  };
}

export function useViewportProfile(): ViewportProfile {
  const [profile, setProfile] = useState<ViewportProfile>(() =>
    typeof window !== 'undefined'
      ? computeProfile(window.innerWidth, window.innerHeight)
      : computeProfile(1280, 800),
  );

  useEffect(() => {
    const onResize = () => {
      setProfile(computeProfile(window.innerWidth, window.innerHeight));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return profile;
}
