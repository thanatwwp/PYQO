export const screens=['home','dot','invest','activity','key','checkout','settings','onboarding'] as const;
export type Screen=(typeof screens)[number];
