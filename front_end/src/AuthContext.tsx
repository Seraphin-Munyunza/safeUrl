import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { hasSessionHint } from "./auth";
import { refreshTokens } from "./authPost";

// ready: false while the app is asking the back end for a new access token after a page reload
// slow:  true if that takes more than a few seconds (the free server may be waking up)
type AuthValue = {
  ready: boolean;
  slow: boolean;
};

const AuthContext = createContext<AuthValue>({ ready: true, slow: false });

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

type Props = {
  children: ReactNode;
};

export function AuthProvider({ children }: Props) {
  // If this browser never had a session, there is nothing to restore
  const [ready, setReady] = useState(!hasSessionHint());
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (ready) {
      return;
    }

    let cancelled = false;
    const slowTimer = setTimeout(() => setSlow(true), 4000);

    async function restoreSession() {
      // Try up to 3 times, because the free server can need a minute to wake up
      for (let attempt = 1; attempt <= 3; attempt++) {
        const outcome = await refreshTokens();

        if (cancelled) {
          return;
        }

        if (outcome !== "error") {
          break;
        }

        if (attempt < 3) {
          await wait(2000);
        }
      }

      if (!cancelled) {
        setReady(true);
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
    };
  }, [ready]);

  return <AuthContext.Provider value={{ ready, slow }}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}