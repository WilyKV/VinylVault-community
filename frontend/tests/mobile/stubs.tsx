export const useAuth=()=>({user:{id:innerWidth,emailVerified:true,displayName:'Test'}});
export const useSubscription=()=>({tier:'free',remainingTrialsCount:3});
export const useModal=()=>({editingVinyl:null,activeBlindTestId:null,finishedBlindTest:null,subscriptionError:null,isModalOpen:()=>false});
export const useVinylData=()=>({vinyls:[],sortBy:'title',searchQuery:''});
export const CookieBanner=()=>null;
export {CookieBanner as default,CookieBanner as InstallPWA,CookieBanner as PWAPrompt,CookieBanner as GrandfatheringBanner,CookieBanner as OfflineIndicator,CookieBanner as GlobalToastHost};

export { CookieBanner as AuthProvider, CookieBanner as SubscriptionProvider, CookieBanner as VinylDataProvider, CookieBanner as ModalProvider };
