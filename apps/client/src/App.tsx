import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Outlet, Routes, Route } from "react-router";
import SignLoginPage from "./pages/SignLoginPage";
import NotFoundPage from "./pages/NotFoundPage";
import { WorkHomePage } from "./pages/WorkHomePage";
import { DashboardPage } from "./pages/DashboardPage";
import { LandingPage } from "./pages/LandingPage";
import { ProtectedRoute } from "./router/ProtectedRoute";
import { AppLayout } from "./components/layout/AppLayout";
import ProjectsPage from "./pages/ProjectsPage";
import GoalsPage from "./pages/GoalsPage";
import HabitsPage from "./pages/HabitsPage";
import ConfigurationPage from "./pages/ConfigurationPage";
import HelpSupportPage from "./pages/HelpSupportPage";
import AdminSupportPage from "./pages/AdminSupportPage";
import AdminManagementPage from "./pages/AdminManagementPage";
import { StatisticsPage } from "./pages/StatisticsPage";
import TermsOfServicePage from "./pages/TermsOfServicePage";
import ProjectDetailPage from "./pages/ProjectDetailPage";
import { useEffect } from "react";
import FinancialPage from "./pages/FinancialPage";
import FinancialEntriesPage from "./pages/FinancialEntriesPage";
import FinancialInvestmentsPage from "./pages/FinancialInvestmentsPage";
import AllDataPage from "./pages/AllDataPage";
import EntertainmentLibraryPage from "./pages/EntertainmentLibraryPage";
import EntertainmentReleasesPage from "./pages/EntertainmentReleasesPage";
import EntertainmentHistoryPage from "./pages/EntertainmentHistoryPage";
import EntertainmentCollectionsPage from "./pages/EntertainmentCollectionsPage";
import EntertainmentCollectionPage from "./pages/EntertainmentCollectionPage";
import EntertainmentItemPage from "./pages/EntertainmentItemPage";
import EntertainmentSearchPage from "./pages/EntertainmentSearchPage";
import EntertainmentSummaryPage from "./pages/EntertainmentSummaryPage";
import HealthSummaryPage from "./pages/HealthSummaryPage";
import HealthNutritionPage from "./pages/HealthNutritionPage";
import HealthEvolutionPage from "./pages/HealthEvolutionPage";
import HealthWorkoutsPage from "./pages/HealthWorkoutsPage";
import HealthLiveWorkoutPage from "./pages/HealthLiveWorkoutPage";
import { HealthTour } from "./components/health/HealthTour";

import { HEALTH_ENABLED } from "@/lib/features";
import { queryClient } from "@/lib/query-client";

const App = () => {

  useEffect(() => {
    document.body.style.backgroundColor = "";
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Sonner />
        <BrowserRouter>
          <>
            <Routes>
              {/* Public routes */}
              <Route path="/auth" element={<SignLoginPage />} />
              <Route path="/" element={<LandingPage />} />
              <Route path="/terms" element={<TermsOfServicePage />} />

              {/* Protected Route / Tasks */}
              <Route element={<ProtectedRoute />}>
                {/* Shell único (SPEC §10.2): as URLs não mudam. */}
                <Route element={<AppLayout />}>
                  <Route path="/home" element={<WorkHomePage />} />
                  <Route path="/tasks" element={<DashboardPage />} />
                  <Route path="/projects" element={<ProjectsPage />} />
                  <Route path="/goals" element={<GoalsPage />} />
                  <Route path="/habits" element={<HabitsPage />} />
                  <Route path="/stats" element={<StatisticsPage />} />
                  <Route path="/config" element={<ConfigurationPage />} />
                  <Route path="/tasks/project/:id" element={<ProjectDetailPage />} />
                  <Route path="/financial" element={<FinancialPage />} />
                  <Route path="/financial/entries" element={<FinancialEntriesPage />} />
                  <Route path="/financial/investments" element={<FinancialInvestmentsPage />} />
                  <Route path="/all-data" element={<AllDataPage />} />
                  <Route path="/entertainment" element={<EntertainmentSummaryPage />} />
                  <Route path="/entertainment/library" element={<EntertainmentLibraryPage />} />
                  <Route path="/entertainment/library/:entryId" element={<EntertainmentItemPage />} />
                  <Route path="/entertainment/search" element={<EntertainmentSearchPage />} />
                  <Route path="/entertainment/releases" element={<EntertainmentReleasesPage />} />
                  <Route path="/entertainment/collections" element={<EntertainmentCollectionsPage />} />
                  <Route path="/entertainment/collections/:collectionId" element={<EntertainmentCollectionPage />} />
                  <Route path="/entertainment/history" element={<EntertainmentHistoryPage />} />
                  {HEALTH_ENABLED && (
                    <Route element={<HealthTour><Outlet /></HealthTour>}>
                      <Route path="/health" element={<HealthSummaryPage />} />
                      <Route path="/health/workouts" element={<HealthWorkoutsPage />} />
                      <Route path="/health/nutrition" element={<HealthNutritionPage />} />
                      <Route path="/health/evolution" element={<HealthEvolutionPage />} />
                    </Route>
                  )}
                  <Route path="/support" element={<HelpSupportPage />} />
                  <Route path="/admin/support" element={<AdminSupportPage />} />
                  <Route path="/admin/management" element={<AdminManagementPage />} />
                </Route>
                {/* O treino ao vivo ocupa a tela inteira, sem o menu do app. */}
                {HEALTH_ENABLED && <Route path="/health/workouts/live/:sessionId" element={<HealthLiveWorkoutPage />} />}
              </Route>

              {/* Catch-All "*" Route */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
