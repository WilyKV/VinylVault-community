// Pages
export { default as DashboardPage } from './pages/DashboardPage';

// Components
export { StatsBoard } from './components/StatsBoard';
export { StatsPreview } from './components/StatsPreview';
export { RecentAdditions } from './components/RecentAdditions';
export { RecommendationWidget } from './components/RecommendationWidget';
export { RecommendedVinyls } from './components/RecommendedVinyls';
export { TrendingVinyls } from './components/TrendingVinyls';
export { AppLauncher } from './components/AppLauncher';

// Hooks
export { useRecommendations } from './hooks/useRecommendations';
export { useDiscogsRecommendations } from './hooks/useDiscogsRecommendations';
export { useDiscogsTrending } from './hooks/useDiscogsTrending';

// API
export { recommendationApi } from './api/recommendationApi';
