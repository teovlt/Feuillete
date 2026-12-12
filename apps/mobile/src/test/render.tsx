import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react-native";
import { type ReactElement } from "react";

import { ToastProvider } from "@/components/Toast";

/** Rendu d'un écran avec ses fournisseurs : requêtes (sans nouvel essai) et toasts. */
export async function renderScreen(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } },
  });
  const view = await render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
  return Object.assign(view, { queryClient });
}
