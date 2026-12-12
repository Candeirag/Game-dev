import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useGameStore } from '@/store/gameStore';
import { careerCurrency } from '@/engine';
import { setDisplayCurrency } from './format';
import { setPlayerHelmet, setPlayerShopLook } from './race/liveries';
import { playerLook, useShopStore } from '@/store/shopStore';
import { shopLookFor } from './shop/playerLook';
import { SandboxPurchaseSheet, sandboxSheetEnabled } from './shop/SandboxPurchaseSheet';
import { shopRouteEnabled } from './shop/shopAccess';
import { MenuShopScreen, ShopScreen } from './screens/ShopScreen';
import { ModesScreen } from './screens/ModesScreen';
import { ModeOutcomeHost } from './modes/ModeCards';
import { isFeatureEnabled } from '@/config/featureFlags';
import { useReminderScheduling } from './notifications/reminders';
import { AchievementsScreen, MenuAchievementsScreen } from './screens/AchievementsScreen';
import { AwardsScreen } from './screens/AwardsScreen';
import { HallOfFameScreen, MenuHallOfFameScreen } from './screens/HallOfFameScreen';
import { CareerLayout } from './layout/CareerLayout';
import { BirthScreen } from './screens/BirthScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { CareerScreen } from './screens/CareerScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { DriverScreen } from './screens/DriverScreen';
import { DynastyScreen } from './screens/DynastyScreen';
import { ExecutiveCareerScreen, ExecutiveDashboardScreen, ExecutiveWeekendScreen } from './screens/ExecutiveScreens';
import { FamilyScreen } from './screens/FamilyScreen';
import { FinanceScreen } from './screens/FinanceScreen';
import { HelpScreen } from './screens/HelpScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { LifeScreen } from './screens/LifeScreen';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { ManagementScreen } from './screens/ManagementScreen';
import { NewCareerScreen } from './screens/NewCareerScreen';
import { PathsScreen } from './screens/PathsScreen';
import { SavesScreen } from './screens/SavesScreen';
import { MenuSettingsScreen, SettingsScreen } from './screens/SettingsScreen';
import { GuardianScreen, MenuGuardianScreen } from './screens/GuardianScreen';
import { MenuPrivacyScreen, PrivacyScreen } from './screens/PrivacyScreen';
import { AdHost } from './ads/AdHost';
import { monetizationUi } from './monetization';
import { StandingsScreen } from './screens/StandingsScreen';
import { TeamScreen } from './screens/TeamScreen';
import { WeekendScreen } from './screens/WeekendScreen';

// A interface escreve os valores na moeda da carreira aberta. A assinatura é feita antes de qualquer
// componente, então a moeda já está certa quando as telas redesenham.
const syncCurrency = (career: ReturnType<typeof useGameStore.getState>['career']) => setDisplayCurrency(career ? careerCurrency(career) : 'BRL');
syncCurrency(useGameStore.getState().career);
useGameStore.subscribe((state) => syncCurrency(state.career));

// O capacete escolhido nas conquistas (Fase 7) vai no carro do piloto do jogador; com a loja (Fase 9),
// também o capacete, a pintura e o número comprados (sem a flag `shop`, `playerLook()` é o padrão).
const syncLook = () => {
  const { career, progress } = useGameStore.getState();
  setPlayerHelmet(career?.playerDriverId ?? null, progress.helmet);
  setPlayerShopLook(shopLookFor(career, playerLook()));
};
syncLook();
useGameStore.subscribe(syncLook);
useShopStore.subscribe(syncLook);

/**
 * Catálogo dos componentes: só existe no servidor de desenvolvimento (`npm run dev`, em
 * `#/dev/catalogo`). No build de produção a condição é falsa, a rota não é registrada e o
 * arquivo nem entra no pacote.
 */
const Catalog = import.meta.env.DEV ? lazy(() => import('./dev/CatalogScreen')) : null;

/** Responsáveis e Privacidade e anúncios (Fase 9): só existem com alguma flag da monetização ligada. */
const GUARDIAN_ROUTES = monetizationUi().any;

/** A Loja (Fase 9): só existe com a flag `premium` ou `shop`; no build normal, `/loja` volta ao início. */
const SHOP_ROUTES = shopRouteEnabled();
/** A folha da loja simulada, que faz o papel da janela da loja de aplicativos no build de teste. */
const SANDBOX_SHEET = sandboxSheetEnabled();
/** Modos de jogo (Fase 9): desafios e desafio semanal, só com a flag `premium`. */
const MODES_ROUTE = isFeatureEnabled('premium');

/** Escolhe a tela pelo modo da carreira: piloto ou dirigente. */
function ByMode({ driver, executive }: { driver: ReactNode; executive: ReactNode }) {
  const mode = useGameStore((s) => s.career?.mode);
  return <>{mode === 'executive' ? executive : driver}</>;
}

export function App() {
  const initStorage = useGameStore((s) => s.initStorage);
  useEffect(() => {
    void initStorage();
  }, [initStorage]);
  // Avisos do aplicativo (Fase 7): agendados ao sair, cancelados na volta.
  useReminderScheduling();

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<MainMenuScreen />} />
        <Route path="/new" element={<BirthScreen />} />
        <Route path="/new/piloto" element={<NewCareerScreen />} />
        <Route path="/ajustes" element={<MenuSettingsScreen />} />
        <Route path="/menu/conquistas" element={<MenuAchievementsScreen />} />
        <Route path="/menu/hall-da-fama" element={<MenuHallOfFameScreen />} />
        {GUARDIAN_ROUTES && <Route path="/menu/responsaveis" element={<MenuGuardianScreen />} />}
        {GUARDIAN_ROUTES && <Route path="/menu/privacidade" element={<MenuPrivacyScreen />} />}
        {SHOP_ROUTES && <Route path="/menu/loja" element={<MenuShopScreen />} />}
        {MODES_ROUTE && <Route path="/modos" element={<ModesScreen />} />}
        {Catalog && (
          <Route
            path="/dev/catalogo"
            element={
              <Suspense fallback={null}>
                <Catalog />
              </Suspense>
            }
          />
        )}
        <Route element={<CareerLayout />}>
          <Route path="/dashboard" element={<ByMode driver={<DashboardScreen />} executive={<ExecutiveDashboardScreen />} />} />
          <Route path="/weekend" element={<ByMode driver={<WeekendScreen />} executive={<ExecutiveWeekendScreen />} />} />
          <Route path="/driver" element={<ByMode driver={<DriverScreen />} executive={<Navigate to="/dashboard" replace />} />} />
          <Route path="/team" element={<ByMode driver={<TeamScreen />} executive={<ManagementScreen />} />} />
          <Route path="/career" element={<ByMode driver={<CareerScreen />} executive={<ExecutiveCareerScreen />} />} />
          <Route path="/paths" element={<ByMode driver={<PathsScreen />} executive={<Navigate to="/dashboard" replace />} />} />
          <Route path="/life" element={<LifeScreen />} />
          <Route path="/finance" element={<FinanceScreen />} />
          <Route path="/family" element={<FamilyScreen />} />
          <Route path="/dinastia" element={<DynastyScreen />} />
          <Route path="/help" element={<HelpScreen />} />
          <Route path="/calendar" element={<CalendarScreen />} />
          <Route path="/standings" element={<StandingsScreen />} />
          <Route path="/history" element={<HistoryScreen />} />
          <Route path="/premios" element={<AwardsScreen />} />
          <Route path="/conquistas" element={<AchievementsScreen />} />
          <Route path="/hall-da-fama" element={<HallOfFameScreen />} />
          <Route path="/saves" element={<SavesScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          {GUARDIAN_ROUTES && <Route path="/responsaveis" element={<GuardianScreen />} />}
          {GUARDIAN_ROUTES && <Route path="/privacidade" element={<PrivacyScreen />} />}
          {SHOP_ROUTES && <Route path="/loja" element={<ShopScreen />} />}
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {/* O anúncio de teste e o cartão de consentimento (Fase 9); sem a flag `ads`, nada. */}
      <AdHost />
      {/* O aviso de fim do desafio (Fase 9): só abre numa carreira de desafio. */}
      <ModeOutcomeHost />
      {SANDBOX_SHEET && <SandboxPurchaseSheet />}
    </HashRouter>
  );
}
