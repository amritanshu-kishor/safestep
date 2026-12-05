import { RouterProvider } from "react-router";
import { ErrorBoundary } from "@/components/feedback/ErrorBoundary";
import { appRouter } from "@/app/routes/router";
import { AuthProvider } from "@/services/auth/AuthContext";
import { ThemeProvider } from "@/services/theme/ThemeContext";

export function App() {
  return (
    <ThemeProvider>
      <ErrorBoundary fallbackTitle="ScamShield Sentinel encountered an unexpected error">
        <AuthProvider>
          <RouterProvider router={appRouter} />
        </AuthProvider>
      </ErrorBoundary>
    </ThemeProvider>
  );
}

export default App;
