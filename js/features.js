// Loads optional features on demand so ordinary adult visits never download coach, TV, kids, adaptive or privacy code.
export const features = { coach: null, kids: null, privacy: null, adaptive: null };

let coachLoading = null;
let kidsLoading = null;
let privacyLoading = null;
let adaptiveLoading = null;

export function loadCoachTools() {
  coachLoading ||= Promise.all([
    import('./lesson.js'), import('./designer.js'), import('./coach-games.js'), import('./tv.js'),
  ]).then(([lesson, designer, coachGames, tv]) => {
    features.coach = { lesson, designer, coachGames, tv };
    return features.coach;
  }).catch((error) => {
    coachLoading = null;
    throw error;
  });
  return coachLoading;
}

export function loadKidsFeature() {
  kidsLoading ||= import('./kids.js').then((kids) => {
    features.kids = kids;
    return kids;
  }).catch((error) => {
    kidsLoading = null;
    throw error;
  });
  return kidsLoading;
}

export function loadPrivacyFeature() {
  privacyLoading ||= import('./privacy.js').then((privacy) => {
    features.privacy = privacy;
    return privacy;
  }).catch((error) => {
    privacyLoading = null;
    throw error;
  });
  return privacyLoading;
}

export function loadAdaptiveFeature() {
  adaptiveLoading ||= import('./adaptive.js').then(async (adaptive) => {
    await adaptive.loadAdaptive();
    features.adaptive = adaptive;
    return adaptive;
  }).catch((error) => {
    adaptiveLoading = null;
    throw error;
  });
  return adaptiveLoading;
}
