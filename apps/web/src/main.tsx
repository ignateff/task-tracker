import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/cyrillic-400.css";
import "@mantine/core/styles.css";
import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Outlet, Route, Routes } from "react-router-dom";

const queryClient = new QueryClient();
const container = document.getElementById("root");
if (!container) throw new Error("Missing application root");

createRoot(container).render(
  <StrictMode>
    <MantineProvider forceColorScheme="light">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Outlet />} />
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </MantineProvider>
  </StrictMode>,
);
