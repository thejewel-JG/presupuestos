/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { ObraFlowProvider, useObraFlow } from '@/src/context/ObraFlowContext';
import { LandingPage } from '@/src/components/LandingPage';
import { AppShell } from '@/src/components/AppShell';
import { DashboardView } from '@/src/components/DashboardView';
import { AiGeneratorView } from '@/src/components/AiGeneratorView';
import { BudgetEditorView } from '@/src/components/BudgetEditorView';
import { PublicPortalView } from '@/src/components/PublicPortalView';
import { AuthModal } from '@/src/components/AuthModal';
import {
  CalendarView,
  ClientsView,
  FinanceView,
  PriceBaseView,
  SettingsView,
  WorksView,
} from '@/src/components/SecondaryModules';

const AppRouter: React.FC = () => {
  const { route, toastMessage } = useObraFlow();

  let content: React.ReactNode = null;

  if (route === 'landing') {
    content = <LandingPage />;
  } else if (route === 'portal') {
    content = <PublicPortalView />;
  } else if (route === 'editor') {
    content = <BudgetEditorView />;
  } else {
    let inner: React.ReactNode = <DashboardView />;
    if (route === 'ai-generator') inner = <AiGeneratorView />;
    else if (route === 'clients') inner = <ClientsView />;
    else if (route === 'works') inner = <WorksView />;
    else if (route === 'price-base') inner = <PriceBaseView />;
    else if (route === 'finance') inner = <FinanceView />;
    else if (route === 'calendar') inner = <CalendarView />;
    else if (route === 'settings') inner = <SettingsView />;
    content = <AppShell>{inner}</AppShell>;
  }

  return (
    <>
      {content}
      <AuthModal />
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-light-secondary text-light-on-secondary shadow-lg font-label text-label-md border border-dark-outline-variant no-print"
        >
          {toastMessage}
        </div>
      )}
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ObraFlowProvider>
        <AppRouter />
      </ObraFlowProvider>
    </ErrorBoundary>
  );
}
